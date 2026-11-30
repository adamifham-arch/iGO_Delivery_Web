
create table if not exists igo_ledger_private.finance_admin_grants(
 user_id uuid primary key references public.profiles(id) on delete cascade,
 granted_by uuid not null references auth.users(id),granted_at timestamptz not null default now()
);
revoke all on igo_ledger_private.finance_admin_grants from public,anon,authenticated;
create or replace function public.is_igo_finance_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and public.current_user_role() = 'admin'::public.app_role
 and (public.is_igo_superadmin() or exists(select 1 from igo_ledger_private.finance_admin_grants where user_id=auth.uid()));
$$;
revoke all on function public.is_igo_finance_admin() from public,anon;
grant execute on function public.is_igo_finance_admin() to authenticated;
do $$ declare v_target uuid; v_owner uuid; begin
 select id into strict v_target from public.profiles where id='6ff8e3cc-4934-4ed8-bee3-9de715548633' and full_name='Easa Mohamed' and role='admin';
 select user_id into strict v_owner from public.igo_superadmins;
 insert into igo_ledger_private.finance_admin_grants(user_id,granted_by) values(v_target,v_owner) on conflict(user_id) do nothing;
end $$;
do $$ declare fn text; def text; newdef text; begin
 foreach fn in array array[
 'igo_ledger_private.can_access()',
 'public.create_historical_igo_customer(text,text)',
 'public.record_historical_igo_invoice(uuid,text,date,date,jsonb,numeric,text)',
 'public.set_igo_invoice_due_date(uuid,date)',
 'public.add_invoice_charge(uuid,text,numeric)'
 ] loop
 select pg_get_functiondef(fn::regprocedure) into def;
 newdef:=replace(replace(def,'public.is_igo_superadmin()','public.is_igo_finance_admin()'),'public.current_user_is_superadmin()','public.is_igo_finance_admin()');
 if newdef=def then raise exception 'Expected finance guard not found: %',fn; end if;
 newdef:=replace(replace(replace(replace(newdef,'Only superadmins may','Only authorised finance admins may'),'Only an iGO superadmin may','Only an authorised finance admin may'),'Only the Superadmin can','Only an authorised finance admin can'),'Only superadmins may import','Only authorised finance admins may import');
 execute newdef;
 end loop;
end $$;
