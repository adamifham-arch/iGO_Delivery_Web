import test from 'node:test';
import assert from 'node:assert/strict';
import {financePeriod,getFinanceFacts} from '../src/financeAssistant.js';
import {getContext} from '../api/igo-assistant.js';
test('date ranges and invalid periods',()=>{
 assert.deepEqual(financePeriod('last month','2026-11-30'),{from:'2026-10-01',to:'2026-10-31',label:'last month'});
 assert.equal(financePeriod('2026-02-30','2026-11-30').error.length>0,true);
 assert.equal(financePeriod('2027-01-01','2026-11-30').error.length>0,true);
 assert.equal(financePeriod('November 2026','2026-11-30').to,'2026-11-30');
});
test('anonymous cannot use finance',async()=>assert.equal((await getContext(null,'Finance')).workspace,'Denied'));
test('authenticated non-finance roles are denied, admin requires Admin grant',async()=>{
 const previous=globalThis.fetch; const origUrl=process.env.SUPABASE_URL, origKey=process.env.SUPABASE_PUBLISHABLE_KEY;
 process.env.SUPABASE_URL='https://example.invalid';process.env.SUPABASE_PUBLISHABLE_KEY='test-key';
 let role='partner',access=[],finance=false,assignments=[];
 globalThis.fetch=async(url)=>new Response(JSON.stringify(url.includes('/auth/v1/user')?{id:'user'}:url.includes('/profiles?')?[{id:'user',role}]:url.includes('get_igo_current_workspace_access')?{workspace_access:access}:url.includes('is_igo_finance_admin')?finance:url.includes('staff_role_assignments')?assignments:[]),{status:200});
 try{
   assert.equal((await getContext('Bearer test','Finance')).workspace,'Denied');
   role='driver';assert.equal((await getContext('Bearer test','Finance')).workspace,'Denied');
   role='admin';assert.equal((await getContext('Bearer test','Finance')).workspace,'Denied');
   access=['Admin'];assert.equal((await getContext('Bearer test','Finance')).ledger,false);
   finance=true;assert.equal((await getContext('Bearer test','Finance')).ledger,true);
   role='staff';assert.equal((await getContext('Bearer test','Finance')).workspace,'Denied');
   assignments=[{role:'finance_approver',department_id:'department'}];assert.equal((await getContext('Bearer test','Finance')).ledger,false);
   assignments=[{role:'finance_approver',department_id:null}];assert.equal((await getContext('Bearer test','Finance')).ledger,true);
 }finally{globalThis.fetch=previous;if(origUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=origUrl;if(origKey===undefined)delete process.env.SUPABASE_PUBLISHABLE_KEY;else process.env.SUPABASE_PUBLISHABLE_KEY=origKey;}
});
test('staff queries only their allowed finance tables',async()=>{
 const tables=[];const facts=await getFinanceFacts({role:'staff',ledger:false,token:'staff'},'today',async(path,token)=>{assert.equal(token,'staff');tables.push(path.split('?')[0]);return [];});
 assert.deepEqual(tables.sort(),['/rest/v1/driver_withdrawal_requests','/rest/v1/payment_requests']);assert.equal(facts.ledger,undefined);assert.equal(facts.invoices,undefined);
});
test('shared ledger math, invoice amounts, COD reservations, pagination, and no sample totals',async()=>{
 const accounts=[{code:'1000-BAIRUHA',name:'BAIRUHA bank',account_type:'asset',parent_code:'1000'},{code:'4000',name:'Revenue',account_type:'revenue'},{code:'5000',name:'Direct expenses',account_type:'expense'},{code:'1000',name:'Bank',account_type:'asset'}];
 const journals=[{id:'j1',entry_date:'2026-11-01',description:'Revenue',source_kind:'invoice',source_id:'i1',lines:[{code:'1000-BAIRUHA',debit:100,credit:0},{code:'4000',debit:0,credit:100}]},{id:'j2',entry_date:'2026-11-01',description:'Cost',source_kind:'rider_commission',source_id:'p1',lines:[{code:'5000',debit:20,credit:0},{code:'1000-BAIRUHA',debit:0,credit:20}]}];
 const invoices=Array.from({length:501},(_,i)=>({id:'i'+(i+1),invoice_number:'INV-'+i,partner_id:'x',subtotal:100,paid_amount:20,status:'partially_paid',generated_at:'2026-11-01',due_date:'2026-11-01'}));
 const table={igo_ledger_accounts:accounts,igo_ledger_journals:journals,invoices,partners:[{id:'x',name:'Example'}],packages:[{id:'p1',partner_id:'x',drivers:{name:'Rider'},partners:{name:'Example'},status:'delivered',cod_collected_at:'2026-11-01',cod_received_by_igo_at:'2026-11-01',cod_collected_amount:200}],cod_invoice_settlement_cash_allocations:[{package_id:'p1',amount:50}],cod_invoice_settlement_requests:[{partner_id:'x',status:'pending',requested_amount:30}],cod_payout_requests:[{partner_id:'x',status:'paid',amount:10}]};
 const facts=await getFinanceFacts({role:'admin',ledger:true,token:'finance'},'2026-11-01',async(path,token)=>{assert.equal(token,'finance');const u=new URL('https://example.invalid'+path),rows=table[u.pathname.split('/').at(-1)]||[];const offset=Number(u.searchParams.get('offset'));return rows.slice(offset,offset+500);});
 assert.equal(facts.ledger.period_metrics_mvr.profit,80);
 assert.equal(facts.ledger.period_metrics_mvr.bank,80);
 assert.equal(facts.trial_balance.debits_mvr,facts.trial_balance.credits_mvr);
 assert.equal(facts.invoices.overview_all.count,501);
 assert.equal(facts.invoices.current_nonvoid_outstanding_mvr,40080);
 assert.equal(facts.cod.totals_mvr.available,110);
 assert.equal(facts.customer_profitability.details.rows[0].contribution_mvr,80);
 assert.equal(facts.posted_rider_commissions.total_mvr,20);
});
test('denied ledger queries are unavailable, not reported as zero',async()=>{
 const facts=await getFinanceFacts({role:'staff',ledger:true,token:'staff'},'today',async(path)=>{if(path.includes('igo_ledger'))throw Error('denied');return [];});
 assert.equal(facts.ledger,undefined);assert.ok(facts.unavailable.includes('financial statements'));
});
