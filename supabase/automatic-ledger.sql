
-- Automatic journals: append-only, source-linked, delta posting; no cash balance inferred.
-- Run atomically under migration transaction.
lock table public.invoices,public.payment_allocations,public.partner_credit_ledger,public.business_expenses,public.packages,public.driver_withdrawal_requests,public.cod_invoice_settlement_invoice_allocations,public.cod_payout_requests in share row exclusive mode;
do $$ begin
 if exists(select 1 from public.igo_ledger_journals) then raise exception 'Existing journals must be reconciled before automatic backfill'; end if;
end $$;
insert into public.igo_ledger_accounts(code,name,account_type,parent_code) values
 ('1000-RECON','Funds pending reconciliation','asset','1000')
on conflict(code) do nothing;
alter table public.igo_ledger_journals alter column posted_by drop not null;
alter table public.igo_ledger_journals add column source_kind text,add column source_id uuid,add column source_revision integer;
alter table public.igo_ledger_journals add constraint igo_journal_source_shape check (
 (source_kind is null and source_id is null and source_revision is null and posted_by is not null)
 or (source_kind is not null and source_id is not null and source_revision>0)
);
create unique index igo_journal_source_once on public.igo_ledger_journals(source_kind,source_id,source_revision) where source_kind is not null;
create table igo_ledger_private.source_balances(
 kind text not null,source_id uuid not null,amount numeric(14,2) not null default 0,
 revision integer not null default 0, debit_code text not null,credit_code text not null,
 primary key(kind,source_id)
);
create table igo_ledger_private.commission_basis(
 package_id uuid primary key,driver_id uuid not null,share_percent numeric not null check(share_percent between 0 and 100)
);
revoke all on igo_ledger_private.source_balances,igo_ledger_private.commission_basis from public,anon,authenticated;
create function igo_ledger_private.sync_amount(k text,s uuid,a numeric,d text,c text,dt date,descr text) returns void
language plpgsql security definer set search_path='' as $$
declare st igo_ledger_private.source_balances%rowtype; delta numeric; today date:=(now() at time zone 'Indian/Maldives')::date;
begin
 a:=coalesce(a,0);
 if a<0 or a<>round(a,2) then raise exception 'Invalid automated ledger amount: %',k; end if;
 insert into igo_ledger_private.source_balances(kind,source_id,debit_code,credit_code) values(k,s,d,c) on conflict do nothing;
 select * into strict st from igo_ledger_private.source_balances where kind=k and source_id=s for update;
 if st.debit_code<>d or st.credit_code<>c then raise exception 'Unexpected ledger mapping for %',k; end if;
 delta:=a-st.amount;
 if delta=0 then return; end if;
 insert into public.igo_ledger_journals(entry_date,description,lines,posted_by,source_kind,source_id,source_revision)
 values(case when st.revision=0 then coalesce(dt,today) else today end,
 left(case when st.revision>0 then 'Source adjustment · ' else '' end||descr,300),
 jsonb_build_array(
 jsonb_build_object('code',d,'debit',greatest(delta,0),'credit',greatest(-delta,0)),
 jsonb_build_object('code',c,'debit',greatest(-delta,0),'credit',greatest(delta,0))),
 auth.uid(),k,s,st.revision+1);
 update igo_ledger_private.source_balances set amount=a,revision=st.revision+1 where kind=k and source_id=s;
end $$;
revoke all on function igo_ledger_private.sync_amount(text,uuid,numeric,text,text,date,text) from public,anon,authenticated;
create function igo_ledger_private.sync_record(t text,s uuid) returns void
language plpgsql security definer set search_path='' as $$
declare i public.invoices%rowtype; pa public.payment_allocations%rowtype; pay public.payments%rowtype;
 cr public.partner_credit_ledger%rowtype; ex public.business_expenses%rowtype; pkg public.packages%rowtype;
 w public.driver_withdrawal_requests%rowtype; co public.cod_invoice_settlement_invoice_allocations%rowtype;
 req public.cod_invoice_settlement_requests%rowtype; po public.cod_payout_requests%rowtype;
 r numeric; today date:=(now() at time zone 'Indian/Maldives')::date;
begin
 case t
 when 'invoices' then
  select * into i from public.invoices where id=s;
  perform igo_ledger_private.sync_amount('invoice',s,i.subtotal,'1100','4000',(i.generated_at at time zone 'Indian/Maldives')::date,'Invoice · '||coalesce(i.invoice_number,s::text));
  perform igo_ledger_private.sync_amount('historical_payment',s,i.historical_paid_amount,'1000-RECON','1100',today,'Historical confirmed settlement · '||coalesce(i.invoice_number,s::text)||' · actual receipt date/account unverified');
 when 'payment_allocations' then
  select * into pa from public.payment_allocations where id=s;
  select * into pay from public.payments where id=pa.payment_id;
  perform igo_ledger_private.sync_amount('payment_allocation',s,case when pay.status::text='confirmed' then pa.amount else 0 end,'1000-RECON','1100',(pay.verified_at at time zone 'Indian/Maldives')::date,'Verified payment applied · '||coalesce(pay.reference_number,pa.payment_id::text,s::text));
 when 'partner_credit_ledger' then
  select * into cr from public.partner_credit_ledger where id=s;
  perform igo_ledger_private.sync_amount('customer_overpayment',s,case when cr.entry_type='payment_overage' then cr.amount else 0 end,'1000-RECON','2300',(cr.created_at at time zone 'Indian/Maldives')::date,'Customer overpayment · '||coalesce(cr.invoice_id::text,cr.payment_id::text,s::text));
  perform igo_ledger_private.sync_amount('customer_credit_applied',s,case when cr.entry_type='invoice_application' then -cr.amount else 0 end,'2300','1100',(cr.created_at at time zone 'Indian/Maldives')::date,'Customer credit applied · '||coalesce(cr.invoice_id::text,s::text));
 when 'business_expenses' then
  select * into ex from public.business_expenses where id=s;
  perform igo_ledger_private.sync_amount('expense',s,ex.amount,'5100','1000-RECON',ex.expense_date,'Paid business expense · '||coalesce(ex.category,'')||' · '||coalesce(ex.reference,ex.description,s::text));
 when 'packages' then
  select * into pkg from public.packages where id=s;
  r:=null;
  if pkg.status::text='delivered' and pkg.assigned_driver_id is not null then
   select share_percent into r from igo_ledger_private.commission_basis where package_id=s and driver_id=pkg.assigned_driver_id;
   if r is null then
    select ds.share_percent into r from public.drivers d join public.driver_settings ds on ds.user_id=d.user_id where d.id=pkg.assigned_driver_id;
    if r is not null then
     insert into igo_ledger_private.commission_basis(package_id,driver_id,share_percent) values(s,pkg.assigned_driver_id,r)
     on conflict(package_id) do update set driver_id=excluded.driver_id,share_percent=excluded.share_percent;
    end if;
   end if;
  end if;
  perform igo_ledger_private.sync_amount('rider_commission',s,case when pkg.status::text='delivered' then round(pkg.delivery_fee*r/100,2) else 0 end,'5000','2100',(pkg.delivered_at at time zone 'Indian/Maldives')::date,'Rider commission · IGO-'||coalesce(pkg.package_number::text,s::text)||case when r is null then '' else ' · '||r::text||'%' end);
  perform igo_ledger_private.sync_amount('cod_collected',s,case when pkg.cod_collected_at is not null then pkg.cod_collected_amount else 0 end,'1200','2200',(pkg.cod_collected_at at time zone 'Indian/Maldives')::date,'COD collected · IGO-'||coalesce(pkg.package_number::text,s::text));
 when 'driver_withdrawal_requests' then
  select * into w from public.driver_withdrawal_requests where id=s;
  perform igo_ledger_private.sync_amount('rider_payout',s,case when w.status='paid' then w.amount else 0 end,'2100','1000-RECON',(w.paid_at at time zone 'Indian/Maldives')::date,'Rider withdrawal paid · '||coalesce(w.paid_reference,s::text));
 when 'cod_invoice_settlement_invoice_allocations' then
  select * into co from public.cod_invoice_settlement_invoice_allocations where id=s;
  select * into req from public.cod_invoice_settlement_requests where id=co.settlement_id;
  perform igo_ledger_private.sync_amount('cod_invoice_offset',s,case when req.status='approved' then co.amount else 0 end,'2200','1100',(req.reviewed_at at time zone 'Indian/Maldives')::date,'COD applied to invoice · '||coalesce(co.invoice_id::text,s::text));
  perform igo_ledger_private.sync_amount('cod_reclass',s,case when req.status='approved' then co.amount else 0 end,'1000-RECON','1200',(req.reviewed_at at time zone 'Indian/Maldives')::date,'COD released to company funds · '||coalesce(co.invoice_id::text,s::text));
 when 'cod_payout_requests' then
  select * into po from public.cod_payout_requests where id=s;
  perform igo_ledger_private.sync_amount('cod_payout',s,case when po.status='paid' then po.amount else 0 end,'2200','1200',(po.reviewed_at at time zone 'Indian/Maldives')::date,'COD transferred to partner · '||coalesce(po.transfer_reference,s::text));
 else raise exception 'Unknown ledger source';
 end case;
end $$;
revoke all on function igo_ledger_private.sync_record(text,uuid) from public,anon,authenticated;
create function igo_ledger_private.sync_trigger() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then perform igo_ledger_private.sync_record(tg_table_name,old.id); return old; end if;
 perform igo_ledger_private.sync_record(tg_table_name,new.id); return new;
end $$;
revoke all on function igo_ledger_private.sync_trigger() from public,anon,authenticated;
-- Deferred: read final source values after allocation/approval functions finish.
do $$ declare t text; begin
 foreach t in array array['invoices','payment_allocations','partner_credit_ledger','business_expenses','packages','driver_withdrawal_requests','cod_invoice_settlement_invoice_allocations','cod_payout_requests'] loop
 execute format('create constraint trigger igo_auto_journal after insert or update or delete on public.%I deferrable initially deferred for each row execute function igo_ledger_private.sync_trigger()',t);
 end loop;
end $$;
-- Source-linked entries must be corrected by the operational transaction, not by manual reversal.
create function igo_ledger_private.prevent_auto_reversal() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.reversal_of is not null and exists(select 1 from public.igo_ledger_journals where id=new.reversal_of and source_kind is not null) then
 raise exception 'Automatic journals must be corrected at their source.';
 end if;
 return new;
end $$;
revoke all on function igo_ledger_private.prevent_auto_reversal() from public,anon,authenticated;
create trigger igo_prevent_auto_reversal before insert on public.igo_ledger_journals for each row execute function igo_ledger_private.prevent_auto_reversal();
-- Backfill actual recorded events. Historical receipt dates are unknown: use migration posting date, not invoice date.
do $$ declare t text; s uuid; begin
 foreach t in array array['invoices','payment_allocations','partner_credit_ledger','business_expenses','packages','driver_withdrawal_requests','cod_invoice_settlement_invoice_allocations','cod_payout_requests'] loop
 for s in execute format('select id from public.%I order by id',t) loop
 perform igo_ledger_private.sync_record(t,s);
 end loop;
 end loop;
end $$;
