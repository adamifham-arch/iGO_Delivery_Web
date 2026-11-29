-- Review and test before applying. Does not alter any existing invoice.
begin;
alter table public.invoices
  add column historical_imported_at timestamptz,
  add column historical_imported_by uuid,
  add column historical_paid_amount numeric(12,2) not null default 0 check (historical_paid_amount>=0),
  add column historical_payment_note text;

create schema if not exists igo_invoice_private;
revoke all on schema igo_invoice_private from public, anon, authenticated;
create table igo_invoice_private.year_counters(issue_year text primary key, last_serial bigint not null check(last_serial between 0 and 999999));
revoke all on igo_invoice_private.year_counters from public, anon, authenticated;
-- Numbers 001–012 exist on historical documents supplied by the owner.
insert into igo_invoice_private.year_counters values ('2026',12);

-- Offline customer records may omit phone numbers, but registered accounts may not.
alter table public.partners drop constraint partners_phone_not_blank;
alter table public.partners add constraint partners_phone_not_blank check (owner_id is null or length(btrim(phone))>0);

create function public.create_historical_igo_customer(p_name text, p_phone text default '') returns uuid
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not public.is_igo_full_admin() or not public.is_igo_superadmin() then raise exception 'Only superadmins may create historical customers.'; end if;
 if p_name is null or length(btrim(p_name)) not between 1 and 100 then raise exception 'Enter a customer name.'; end if;
 perform pg_catalog.pg_advisory_xact_lock(8427319001);
 if exists(select 1 from public.partners p where lower(btrim(p.name))=lower(btrim(p_name))) then raise exception 'A customer with this name exists. Verify the existing account before creating another.'; end if;
 insert into public.partners(name,phone,approval_status,owner_id) values(btrim(p_name),coalesce(btrim(p_phone),''),'approved',null) returning id into v_id;
 return v_id;
end $$;
revoke all on function public.create_historical_igo_customer(text,text) from public,anon;
grant execute on function public.create_historical_igo_customer(text,text) to authenticated;

-- Normalize sequence suffix for historical and generated references without changing stored numbers.
create function public.igo_invoice_serial(p_reference text) returns bigint
language sql immutable set search_path = '' as $$
select case when p_reference ~ '^(INV-([0-9]{4}|[0-9]{8})-)?[0-9]{1,6}$'
then substring(p_reference from '[0-9]{1,6}$')::bigint else null end;
$$;
revoke all on function public.igo_invoice_serial(text) from public, anon, authenticated;

-- Keep existing invoice numbers untouched. Use local issue year, and continue
-- after the highest issued/imported serial for that year (including legacy date prefixes).
create function public.igo_assign_yearly_invoice_number() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_year text;
  v_max bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(8427319001);
  v_year := pg_catalog.to_char(new.generated_at at time zone 'Indian/Maldives','YYYY');
  select coalesce(max(public.igo_invoice_serial(i.invoice_number)),0)
    into v_max from public.invoices i
    where pg_catalog.to_char(i.generated_at at time zone 'Indian/Maldives','YYYY')=v_year;
  if new.historical_imported_at is not null then
    if public.igo_invoice_serial(new.invoice_number) is null or public.igo_invoice_serial(new.invoice_number)=0 then
      raise exception 'Enter an original invoice number containing 1 to 6 digits.';
    end if;
    if new.invoice_number like 'INV-%' and substring(new.invoice_number from 5 for 4)<>v_year then
      raise exception 'Invoice reference year must match issue date.';
    end if;
    if exists(select 1 from public.invoices i where pg_catalog.to_char(i.generated_at at time zone 'Indian/Maldives','YYYY')=v_year
      and public.igo_invoice_serial(i.invoice_number)=public.igo_invoice_serial(new.invoice_number)) then
      raise exception 'This invoice sequence number already exists for the issue year.';
    end if;
    insert into igo_invoice_private.year_counters(issue_year,last_serial) values(v_year,greatest(v_max,public.igo_invoice_serial(new.invoice_number)))
      on conflict(issue_year) do update set last_serial=greatest(igo_invoice_private.year_counters.last_serial,excluded.last_serial);
  elsif new.invoice_number ~ '^INV-[0-9]{8}-[0-9]{6}$' then
    insert into igo_invoice_private.year_counters(issue_year,last_serial) values(v_year,v_max+1)
      on conflict(issue_year) do update set last_serial=greatest(igo_invoice_private.year_counters.last_serial,v_max)+1
      returning last_serial into v_max;
    new.invoice_number := 'INV-'||v_year||'-'||pg_catalog.lpad(v_max::text,6,'0');
  end if;
  return new;
end;
$$;
revoke all on function public.igo_assign_yearly_invoice_number() from public, anon, authenticated;
create trigger igo_assign_yearly_invoice_number before insert on public.invoices
for each row execute function public.igo_assign_yearly_invoice_number();

-- Manual import is atomic, does not create delivery packages or fake receipts.
create function public.record_historical_igo_invoice(
  p_partner_id uuid, p_invoice_number text, p_issue_date date, p_due_date date,
  p_lines jsonb, p_paid numeric, p_payment_note text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_line jsonb;
  v_amount numeric;
  v_total numeric :=0;
  v_issue timestamptz;
  v_credit numeric;
  v_applied numeric;
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'admin'::public.app_role
    or not public.is_igo_superadmin() then
    raise exception 'Only superadmins may import historical invoices.';
  end if;
  if p_issue_date is null or p_issue_date > (now() at time zone 'Indian/Maldives')::date
     or p_due_date is null or p_due_date<p_issue_date then
    raise exception 'Enter a valid original issue date and due date.';
  end if;
  if p_invoice_number is null or public.igo_invoice_serial(btrim(p_invoice_number)) is null then
    raise exception 'Enter the original invoice number.';
  end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 100 then
    raise exception 'Enter 1 to 100 invoice lines.';
  end if;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    if jsonb_typeof(v_line->'amount') is distinct from 'number'
       or jsonb_typeof(v_line->'description') is distinct from 'string'
       or length(btrim(v_line->>'description')) not between 1 and 160 then
      raise exception 'Each line needs a description and amount.';
    end if;
    v_amount := (v_line->>'amount')::numeric;
    if v_amount<=0 or v_amount<>round(v_amount,2) then raise exception 'Invalid line amount.'; end if;
    v_total := v_total+v_amount;
  end loop;
  if v_total>9999999999.99 or p_paid is null or p_paid<0 or p_paid>9999999999.99 or p_paid<>round(p_paid,2) then
    raise exception 'Invalid invoice total or confirmed historical paid amount.';
  end if;
  if p_paid>0 and coalesce(length(btrim(p_payment_note)),0)<3 then
    raise exception 'Record the source of the confirmed historical payment.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(8427319001);
  perform 1 from public.partners where id=p_partner_id for update;
  if not found then raise exception 'Partner not found.'; end if;
  select coalesce(sum(amount),0) into v_credit from public.partner_credit_ledger where partner_id=p_partner_id;
  if v_credit>0 and p_paid<v_total then
    raise exception 'Partner has existing credit. Reconcile it before importing an outstanding invoice.';
  end if;
  v_issue := p_issue_date::timestamp at time zone 'Indian/Maldives';
  v_applied := least(p_paid,v_total);
  insert into public.invoices(partner_id,invoice_number,period_start,period_end,subtotal,paid_amount,status,generated_at,due_date,historical_imported_at,historical_imported_by,historical_paid_amount,historical_payment_note)
  values(p_partner_id,btrim(p_invoice_number),v_issue,v_issue,v_total,v_applied,
    (case when v_applied=v_total then 'paid' when v_applied>0 then 'partially_paid' else 'unpaid' end)::public.invoice_status,
    v_issue,p_due_date,now(),auth.uid(),v_applied,nullif(btrim(p_payment_note),''))
  returning id into v_id;
  insert into public.invoice_charges(invoice_id,description,amount,created_by)
  select v_id,btrim(value->>'description'),(value->>'amount')::numeric,auth.uid() from jsonb_array_elements(p_lines);
  if p_paid>v_total then
    insert into public.partner_credit_ledger(partner_id,invoice_id,entry_type,amount) values(p_partner_id,v_id,'payment_overage',p_paid-v_total);
  end if;
  return v_id;
end;
$$;
revoke all on function public.record_historical_igo_invoice(uuid,text,date,date,jsonb,numeric,text) from public,anon;
grant execute on function public.record_historical_igo_invoice(uuid,text,date,date,jsonb,numeric,text) to authenticated;
commit;