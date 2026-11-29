-- Review and test before applying. Does not alter any existing invoice.
begin;
alter table public.invoices
  add column historical_imported_at timestamptz,
  add column historical_imported_by uuid,
  add column historical_paid_amount numeric(12,2) not null default 0 check (historical_paid_amount>=0),
  add column historical_payment_note text;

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
  elsif new.invoice_number ~ '^INV-[0-9]{8}-[0-9]{6}$' then
    if v_max>=999999 then raise exception 'Annual invoice number limit reached.'; end if;
    new.invoice_number := 'INV-'||v_year||'-'||pg_catalog.lpad((v_max+1)::text,6,'0');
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
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'admin'::public.app_role
    or not public.current_user_is_superadmin() then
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
  if v_total>9999999999.99 or p_paid is null or p_paid<0 or p_paid>v_total or p_paid<>round(p_paid,2) then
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
  insert into public.invoices(partner_id,invoice_number,period_start,period_end,subtotal,paid_amount,status,generated_at,due_date,historical_imported_at,historical_imported_by,historical_paid_amount,historical_payment_note)
  values(p_partner_id,btrim(p_invoice_number),v_issue,v_issue,v_total,p_paid,
    (case when p_paid=v_total then 'paid' when p_paid>0 then 'partially_paid' else 'unpaid' end)::public.invoice_status,
    v_issue,p_due_date,now(),auth.uid(),p_paid,nullif(btrim(p_payment_note),''))
  returning id into v_id;
  insert into public.invoice_charges(invoice_id,description,amount,created_by)
  select v_id,btrim(value->>'description'),(value->>'amount')::numeric,auth.uid() from jsonb_array_elements(p_lines);
  return v_id;
end;
$$;
revoke all on function public.record_historical_igo_invoice(uuid,text,date,date,jsonb,numeric,text) from public,anon;
grant execute on function public.record_historical_igo_invoice(uuid,text,date,date,jsonb,numeric,text) to authenticated;
commit;