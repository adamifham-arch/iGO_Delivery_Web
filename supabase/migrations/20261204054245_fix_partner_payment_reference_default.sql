-- Default blank reference fields for staff-recorded partner payments.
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
