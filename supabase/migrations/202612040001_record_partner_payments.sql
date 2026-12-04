-- Staff-recorded partner payments from a slip received outside iGO.
alter table public.payments add column if not exists payment_method text not null default 'Bank transfer';

create or replace function public.can_record_partner_payment()
returns boolean language sql stable security definer set search_path = '' as $function$
  select auth.uid() is not null and (
    public.current_user_role() = 'admin'::public.app_role
    or (
      public.current_user_role() = 'staff'::public.app_role
      and (
        public.has_staff_role('finance_approver',(select d.id from public.departments d where d.name='Finance'))
        or public.has_staff_role('payment_officer',(select d.id from public.departments d where d.name='Finance'))
      )
    )
  );
$function$;
revoke all on function public.can_record_partner_payment() from public, anon;
grant execute on function public.can_record_partner_payment() to authenticated;

drop policy if exists "Finance staff read partners for payment recording" on public.partners;
create policy "Finance staff read partners for payment recording" on public.partners
  for select to authenticated using (public.can_record_partner_payment());
drop policy if exists "Finance staff read invoices for payment recording" on public.invoices;
create policy "Finance staff read invoices for payment recording" on public.invoices
  for select to authenticated using (public.can_record_partner_payment());
drop policy if exists "Finance staff read payments for payment recording" on public.payments;
create policy "Finance staff read payments for payment recording" on public.payments
  for select to authenticated using (public.can_record_partner_payment());
drop policy if exists "Finance staff record partner payments" on public.payments;
create policy "Finance staff record partner payments" on public.payments
  for insert to authenticated with check (
    public.can_record_partner_payment()
    and status = 'confirmed'::public.payment_status
    and pg_catalog.current_setting('igo.record_partner_payment',true) = 'yes'
  );
grant insert on public.payments to authenticated;
drop policy if exists "Finance staff read payment allocations" on public.payment_allocations;
create policy "Finance staff read payment allocations" on public.payment_allocations
  for select to authenticated using (public.can_record_partner_payment());
drop policy if exists "Finance staff read partner credit ledger" on public.partner_credit_ledger;
create policy "Finance staff read partner credit ledger" on public.partner_credit_ledger
  for select to authenticated using (public.can_record_partner_payment());
drop policy if exists "Finance staff read partner payment slips" on storage.objects;
create policy "Finance staff read partner payment slips" on storage.objects
  for select to authenticated using (
    bucket_id = 'igo-delivery-files'
    and public.can_record_partner_payment()
    and exists (select 1 from public.payments p where p.receipt_path = name)
  );

-- The trigger accepts confirmed inserts only during the role-checked RPC below.
create or replace function public.guard_igo_payment_review()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare
  v_role public.app_role;
  v_partner_id uuid;
  v_invoice_ids uuid[];
  v_unique_count integer;
  v_valid_count integer;
begin
  v_role := public.current_user_role();
  if tg_op = 'INSERT'
     and pg_catalog.current_setting('igo.record_partner_payment',true) = 'yes' then
    if not public.can_record_partner_payment()
      or new.status is distinct from 'confirmed'::public.payment_status
      or new.verified_by is distinct from auth.uid()
      or new.verified_amount is distinct from new.amount
      or new.receipt_path is null then
      raise exception 'This staff-recorded payment is not authorized';
    end if;
    v_invoice_ids := coalesce(new.invoice_ids,'{}'::uuid[]);
    select count(distinct selected.invoice_id) into v_unique_count
      from unnest(v_invoice_ids) as selected(invoice_id);
    if cardinality(v_invoice_ids)=0 or v_unique_count<>cardinality(v_invoice_ids) then
      raise exception 'Choose each outstanding invoice only once';
    end if;
    select count(*) into v_valid_count from public.invoices i
      where i.id=any(v_invoice_ids) and i.partner_id=new.partner_id
        and i.status in ('unpaid'::public.invoice_status,'partially_paid'::public.invoice_status)
        and i.subtotal>i.paid_amount;
    if v_valid_count<>cardinality(v_invoice_ids) then
      raise exception 'Choose only outstanding invoices belonging to the selected partner';
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' and v_role in ('partner'::public.app_role,'admin'::public.app_role) then
    v_partner_id := public.current_partner_id();
    if v_partner_id is null or new.partner_id is distinct from v_partner_id
      or new.status is distinct from 'pending_verification'::public.payment_status
      or new.verified_by is not null or new.verified_at is not null or new.rejection_reason is not null then
      raise exception 'Payments can be submitted only for the signed-in user''s partner workspace';
    end if;
    if new.target_invoice_id is not null then v_invoice_ids:=array[new.target_invoice_id];
    else v_invoice_ids:=coalesce(new.invoice_ids,'{}'::uuid[]); end if;
    select count(distinct selected.invoice_id) into v_unique_count from unnest(v_invoice_ids) as selected(invoice_id);
    if cardinality(v_invoice_ids)=0 or v_unique_count<>cardinality(v_invoice_ids) then
      raise exception 'Choose each outstanding invoice only once';
    end if;
    select count(*) into v_valid_count from public.invoices i where i.id=any(v_invoice_ids)
      and i.partner_id=v_partner_id and i.status in ('unpaid'::public.invoice_status,'partially_paid'::public.invoice_status)
      and i.subtotal>i.paid_amount;
    if v_valid_count<>cardinality(v_invoice_ids) then raise exception 'Choose only outstanding invoices from your partner workspace'; end if;
    if new.target_invoice_id is null then new.invoice_ids:=v_invoice_ids; end if;
    return new;
  elsif tg_op='UPDATE' and v_role='admin'::public.app_role then
    if old.status is distinct from 'pending_verification'::public.payment_status
      or new.status not in ('confirmed'::public.payment_status,'rejected'::public.payment_status)
      or (to_jsonb(new)-array['status','verified_by','verified_at','verified_amount','rejection_reason','clarification_note'])
        is distinct from (to_jsonb(old)-array['status','verified_by','verified_at','verified_amount','rejection_reason','clarification_note']) then
      raise exception 'Admins may only approve or reject a pending payment';
    end if;
    new.verified_by:=auth.uid(); new.verified_at:=pg_catalog.now(); return new;
  end if;
  raise exception 'Only partners may submit payments; authorized Finance staff may record payments and admins may review submissions';
end;
$function$;

create or replace function public.record_partner_payment(
  p_partner_id uuid,
  p_invoice_ids uuid[],
  p_amount numeric,
  p_payment_method text,
  p_transfer_date date,
  p_reference text,
  p_receipt_path text
)
returns uuid language plpgsql security invoker set search_path = '' as $function$
declare
  v_payment_id uuid;
  v_invoice_count integer;
  v_unique_count integer;
  v_partner_approved boolean;
begin
  if not public.can_record_partner_payment() then raise exception 'Only admins and Finance approvers/payment officers may record partner payments'; end if;
  if p_partner_id is null or coalesce(cardinality(p_invoice_ids),0)=0 then raise exception 'Choose a partner and at least one invoice'; end if;
  if p_amount is null or p_amount<=0 then raise exception 'Enter a positive payment total'; end if;
  if p_payment_method not in ('Bank transfer','Cash','Card','Mobile payment','Other') then raise exception 'Choose a valid payment method'; end if;
  if nullif(pg_catalog.btrim(coalesce(p_receipt_path,'')),'') is null then raise exception 'Attach the payment slip'; end if;
  select count(distinct selected.invoice_id) into v_unique_count from unnest(p_invoice_ids) as selected(invoice_id);
  if v_unique_count<>cardinality(p_invoice_ids) then raise exception 'An invoice can only be selected once'; end if;
  if not exists(select 1 from storage.objects o where o.bucket_id='igo-delivery-files'
      and o.name=p_receipt_path and (storage.foldername(o.name))[1]=auth.uid()::text) then
    raise exception 'The uploaded payment slip could not be verified';
  end if;
  select p.approval_status='approved' into v_partner_approved from public.partners p where p.id=p_partner_id for update;
  if not coalesce(v_partner_approved,false) then raise exception 'Choose an approved partner'; end if;
  perform i.id from public.invoices i where i.id=any(p_invoice_ids) order by i.created_at,i.id for update;
  select count(*) into v_invoice_count from public.invoices i where i.id=any(p_invoice_ids)
    and i.partner_id=p_partner_id and i.status in ('unpaid'::public.invoice_status,'partially_paid'::public.invoice_status)
    and i.subtotal>i.paid_amount;
  if v_invoice_count<>cardinality(p_invoice_ids) then raise exception 'Choose only unpaid invoices for the selected partner'; end if;

  perform pg_catalog.set_config('igo.record_partner_payment','yes',true);
  insert into public.payments(
    partner_id,target_invoice_id,invoice_ids,amount,verified_amount,payment_method,
    reference_number,transfer_date,note,receipt_path,status,verified_by,verified_at
  ) values (
    p_partner_id,null,p_invoice_ids,p_amount,p_amount,p_payment_method,
    coalesce(nullif(pg_catalog.btrim(coalesce(p_reference,'')),''),'Staff recorded payment'),
    coalesce(p_transfer_date,(pg_catalog.now() at time zone 'Indian/Maldives')::date),
    'Recorded by staff from external payment slip',
    p_receipt_path,'confirmed',auth.uid(),pg_catalog.now()
  ) returning id into v_payment_id;
  return v_payment_id;
end;
$function$;
revoke all on function public.record_partner_payment(uuid,uuid[],numeric,text,date,text,text) from public, anon;
grant execute on function public.record_partner_payment(uuid,uuid[],numeric,text,date,text,text) to authenticated;
