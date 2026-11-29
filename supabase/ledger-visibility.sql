alter table public.igo_ledger_accounts add column is_hidden boolean not null default false;
-- Retain original accounts and all journal references. Hide only original starter accounts with no journal activity.
update public.igo_ledger_accounts a set is_hidden=true
where a.code in ('1010','1020','1030','1040','1050','1060','2010','2020','2030','2040','2050','3010','3020','4010','4020','4030','5010','5020','5030','5040','5050','5060','5070','5080','5090')
and not exists(select 1 from public.igo_ledger_journals j cross join lateral jsonb_array_elements(j.lines) l where l->>'code'=a.code);
insert into public.igo_ledger_accounts(code,name,account_type) values
('1000','Cash & Bank','asset'),
('1100','Customer Receivables','asset'),
('1200','COD Funds Held','asset'),
('2000','Accounts Payable','liability'),
('2100','Rider Commissions Payable','liability'),
('2200','COD Payable to Partners','liability'),
('2300','Customer Credits','liability'),
('3000','Shareholder Capital','equity'),
('3100','Shareholder Current Accounts','equity'),
('4000','Delivery & Service Income','revenue'),
('5000','Direct Delivery Costs','expense'),
('5100','Operating Expenses','expense')
on conflict (code) do nothing;
grant update (is_hidden) on public.igo_ledger_accounts to authenticated;
create policy ledger_accounts_visibility_update on public.igo_ledger_accounts for update to authenticated
using ((select igo_ledger_private.can_access()))
with check ((select igo_ledger_private.can_access()));