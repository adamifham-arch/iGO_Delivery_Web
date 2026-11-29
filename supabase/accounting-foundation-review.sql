-- REVIEW DRAFT: apply to a test database before production. No opening balances
-- or operational posting hooks are created by this script.
begin;
create schema if not exists igo_ledger_private;
revoke all on schema igo_ledger_private from public, anon;
grant usage on schema igo_ledger_private to authenticated;

create function igo_ledger_private.can_access() returns boolean
language sql stable security definer set search_path = '' as $$
select auth.uid() is not null and (
  public.is_igo_superadmin() or exists (
    select 1 from public.staff_role_assignments s
    join public.profiles p on p.id=s.user_id
    where s.user_id=auth.uid() and p.role::text='staff'
      and s.active and s.role='finance_approver' and s.department_id is null
  )
);
$$;
revoke all on function igo_ledger_private.can_access() from public, anon;
grant execute on function igo_ledger_private.can_access() to authenticated;

create table public.igo_ledger_accounts (
  code text primary key check (code ~ '^[1-5][0-9]{3}(-[A-Z0-9]{1,12})?$'),
  name text not null check (length(btrim(name)) between 1 and 100),
  account_type text not null check (account_type in ('asset','liability','equity','revenue','expense')),
  parent_code text references public.igo_ledger_accounts(code),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  check (left(code,1)=case account_type when 'asset' then '1' when 'liability' then '2' when 'equity' then '3' when 'revenue' then '4' when 'expense' then '5' end),
  check (parent_code is null or (position('-' in code)>0 and split_part(code,'-',1)=parent_code))
);

create table public.igo_ledger_journals (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null,
  description text not null check (length(btrim(description)) between 1 and 300),
  lines jsonb not null check (jsonb_typeof(lines)='array'),
  reversal_of uuid unique references public.igo_ledger_journals(id),
  posted_at timestamptz not null default now(),
  posted_by uuid not null default auth.uid()
);

create function igo_ledger_private.validate_journal() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  line jsonb;
  d numeric;
  c numeric;
  total_d numeric := 0;
  total_c numeric := 0;
  original public.igo_ledger_journals%rowtype;
  expected jsonb;
begin
  if jsonb_typeof(new.lines) <> 'array' or jsonb_array_length(new.lines) not between 2 and 100 then
    raise exception 'Use 2 to 100 journal lines.';
  end if;
  if new.entry_date > (now() at time zone 'Indian/Maldives')::date then
    raise exception 'Future journal dates are not permitted.';
  end if;
  for line in select value from jsonb_array_elements(new.lines) loop
    if jsonb_typeof(line) <> 'object' or jsonb_typeof(line->'code') is distinct from 'string'
       or jsonb_typeof(line->'debit') is distinct from 'number'
       or jsonb_typeof(line->'credit') is distinct from 'number'
       or (line - 'code' - 'debit' - 'credit') <> '{}'::jsonb then
      raise exception 'Invalid journal line.';
    end if;
    d := (line->>'debit')::numeric; c := (line->>'credit')::numeric;
    if d < 0 or c < 0 or d > 999999999999 or c > 999999999999
       or d <> round(d,2) or c <> round(c,2)
       or (d>0 and c>0) or (d=0 and c=0) then
      raise exception 'Enter a positive debit OR credit with at most two decimal places.';
    end if;
    if not exists (select 1 from public.igo_ledger_accounts a where a.code=line->>'code') then
      raise exception 'Unknown account: %', line->>'code';
    end if;
    total_d := total_d+d; total_c := total_c+c;
  end loop;
  if total_d=0 or total_d<>total_c then raise exception 'Debits must equal credits.'; end if;
  if new.reversal_of is not null then
    select * into original from public.igo_ledger_journals where id=new.reversal_of;
    if not found or original.reversal_of is not null or new.entry_date<original.entry_date then
      raise exception 'Invalid reversal.';
    end if;
    select jsonb_agg(jsonb_build_object('code',v->'code','debit',v->'credit','credit',v->'debit') order by n)
    into expected from jsonb_array_elements(original.lines) with ordinality as t(v,n);
    if expected is distinct from new.lines then raise exception 'Reversal must exactly offset the original entry.'; end if;
  end if;
  new.posted_at := now();
  return new;
end;
$$;
revoke all on function igo_ledger_private.validate_journal() from public, anon;
grant execute on function igo_ledger_private.validate_journal() to authenticated;
create trigger igo_validate_journal before insert on public.igo_ledger_journals for each row execute function igo_ledger_private.validate_journal();

alter table public.igo_ledger_accounts enable row level security;
alter table public.igo_ledger_journals enable row level security;
revoke all on public.igo_ledger_accounts, public.igo_ledger_journals from public, anon, authenticated;
grant select on public.igo_ledger_accounts, public.igo_ledger_journals to authenticated;
grant insert (code,name,account_type,parent_code) on public.igo_ledger_accounts to authenticated;
grant insert (entry_date,description,lines,reversal_of) on public.igo_ledger_journals to authenticated;
create policy ledger_accounts_read on public.igo_ledger_accounts for select to authenticated using ((select igo_ledger_private.can_access()));
create policy ledger_accounts_insert on public.igo_ledger_accounts for insert to authenticated with check ((select igo_ledger_private.can_access()) and created_by=auth.uid());
create policy ledger_journals_read on public.igo_ledger_journals for select to authenticated using ((select igo_ledger_private.can_access()));
create policy ledger_journals_insert on public.igo_ledger_journals for insert to authenticated with check ((select igo_ledger_private.can_access()) and posted_by=auth.uid());
create index igo_ledger_journals_date_idx on public.igo_ledger_journals(entry_date,id);

insert into public.igo_ledger_accounts(code,name,account_type) values
('1010','Cash in hand','asset'),('1020','Bank accounts','asset'),('1030','Accounts receivable','asset'),('1040','COD cash held by riders','asset'),('1050','Prepaid expenses','asset'),('1060','Equipment','asset'),
('2010','Accounts payable','liability'),('2020','Driver commissions payable','liability'),('2030','COD payable to partners','liability'),('2040','Partner advance payments','liability'),('2050','Taxes payable','liability'),
('3010','Shareholder capital','equity'),('3020','Retained earnings','equity'),
('4010','Delivery revenue','revenue'),('4020','Additional service revenue','revenue'),('4030','Other income','revenue'),
('5010','Driver commissions','expense'),('5020','Salaries and wages','expense'),('5030','Marketing expenses','expense'),('5040','Website and hosting','expense'),('5050','Software subscriptions','expense'),('5060','Bank charges','expense'),('5070','Office expenses','expense'),('5080','Transport expenses','expense'),('5090','Other expenses','expense');
commit;