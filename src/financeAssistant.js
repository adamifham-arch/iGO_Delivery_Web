import { buildReports } from './financialReportMath.js';

const cents = v => Math.round(Number(v || 0) * 100);
const mvr = v => v / 100;
const sum = (rows, fn) => rows.reduce((n, row) => n + fn(row), 0);
const day = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Indian/Maldives', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const dateOf = v => !v ? '' : /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : Number.isFinite(Date.parse(v)) ? new Intl.DateTimeFormat('sv-SE',{timeZone:'Indian/Maldives',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v)) : '';
const shift = (d,n) => { const x = new Date(d+'T00:00:00Z'); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); };
const validDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d+'T00:00:00Z').toISOString().slice(0,10) === d;
export function financePeriod(message, today=day()) {
  const q=message.toLowerCase(), month=today.slice(0,7), year=today.slice(0,4);
  let from=month+'-01', to=today, label='this month (default)';
  const explicit=q.match(/\b\d{4}-\d{2}-\d{2}\b/g)||[];
  if(explicit.length){
    if(explicit.length>2 || explicit.some(d=>!validDay(d))) return {error:'Please specify a valid date or date range (YYYY-MM-DD).'};
    from=explicit[0];to=explicit[1]||explicit[0];label='requested date range';
    if(/\bas of\b|\bup to\b/.test(q)&&explicit.length===1){from=explicit[0].slice(0,7)+'-01';to=explicit[0];label='month to requested as-of date';}
  } else if(/\blast month\b|\bprevious month\b/.test(q)){to=shift(month+'-01',-1);from=to.slice(0,7)+'-01';label='last month';}
  else if(/\byesterday\b/.test(q)){from=to=shift(today,-1);label='yesterday';}
  else if(/\btoday\b/.test(q)){from=to=today;label='today';}
  else if(/\blast year\b/.test(q)){const y=String(Number(year)-1);from=y+'-01-01';to=y+'-12-31';label='last year';}
  else if(/\bthis year\b|\byear to date\b|\bytd\b/.test(q)){from=year+'-01-01';label='this year';}
  else if(/\ball time\b|\bsince inception\b|\bsince we started\b/.test(q)){from='1900-01-01';label='all time';}
  else if(/\bthis quarter\b/.test(q)){from=year+'-'+String(Math.floor((Number(month.slice(5))-1)/3)*3+1).padStart(2,'0')+'-01';label='this quarter';}
  else if(/\bthis week\b|\blast week\b/.test(q)){const weekday=(new Date(today+'T00:00:00Z').getUTCDay()+6)%7;from=shift(today,-weekday);if(/\blast week\b/.test(q)){to=shift(from,-1);from=shift(from,-7);}label='requested week';}
  else {
    const names=['january','february','march','april','may','june','july','august','september','october','november','december'];
    const match=q.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)(?:\s+(\d{4}))?\b/);
    if(match){const y=match[2]||year;const m=names.indexOf(match[1])+1;from=y+'-'+String(m).padStart(2,'0')+'-01';to=shift(m===12?(Number(y)+1)+'-01-01':y+'-'+String(m+1).padStart(2,'0')+'-01',-1);if(from<=today&&to>today)to=today;label='requested month';}
    else if(/\b(?:in|for|during)\s+(20\d{2})\b/.test(q)){const y=q.match(/\b(?:in|for|during)\s+(20\d{2})\b/)[1];from=y+'-01-01';to=y===year?today:y+'-12-31';label='requested year';}
  }
  if(from>to||to>today)return {error:'The requested period is invalid or extends into the future. Please provide historical dates.'};
  return {from,to,label};
}
const grouped=(rows,key,value)=>Object.entries(rows.reduce((out,r)=>{const k=String(key(r)||'Unspecified');out[k]=(out[k]||0)+value(r);return out;},Object.create(null))).map(([label,n])=>({label,amount_mvr:mvr(n)}));
const statusTotals=(rows,amount)=>Object.entries(rows.reduce((out,r)=>{const k=String(r.status||'unknown');const x=out[k]||{count:0,amount:0};x.count++;x.amount+=amount(r);out[k]=x;return out;},Object.create(null))).map(([status,x])=>({status,count:x.count,amount_mvr:mvr(x.amount)}));
function details(rows, message, fields, max=15) {
  const q=message.toLowerCase(), tokens=q.match(/[a-z0-9][a-z0-9-]{2,}/g)||[];
  const score=r=>fields.reduce((n,k)=>{const v=String(r[k]||'').toLowerCase();return n+(v.length>=3&&q.includes(v)?100:tokens.filter(t=>v.includes(t)).length);},0);
  return {total_records:rows.length, detail_limit:max, rows:rows.map(r=>({r,s:score(r)})).sort((a,b)=>b.s-a.s).slice(0,max).map(x=>x.r)};
}
export async function getFinanceFacts(ctx,message,request,conversationQuestion=message){
  const today=day(), ownPeriod=financePeriod(message,today), period=ownPeriod.label==='this month (default)'&&!/\bthis month\b/i.test(message)?financePeriod(conversationQuestion,today):ownPeriod, facts={as_of:today,currency:'MVR',period,scope:ctx.role==='admin'?'authorised admin Finance records':'authorised staff Finance records only',ledger_access:ctx.ledger,notice:'Read-only. All monetary summaries use database records. Ledger reports are provisional; bank ledger is not a verified bank statement. Detail lists are limited; aggregates are not samples.',unavailable:[]};
  const load=async(name,table,columns,order='id')=>{
    try {
      const all=[];
      for(let offset=0;offset<10000;offset+=500){
        const data=await request('/rest/v1/'+table+'?select='+encodeURIComponent(columns)+'&order='+order.split(',').map(x=>x+'.asc').join(',')+'&limit=500&offset='+offset,ctx.token);
        if(!Array.isArray(data))throw Error('Invalid response');
        all.push(...data);
        if(data.length<500)return all;
      }
      throw Error('Record limit exceeded');
    } catch {facts.unavailable.push(name+' (unavailable or exceeds safe query limit)');return null;}
  };
  const inPeriod=(rows,key)=>period.error?[]:rows.filter(r=>dateOf(r[key])>=period.from&&dateOf(r[key])<=period.to);
  const jobs=[];
  const invoicePromise=ctx.role==='admin'?load('invoices','invoices','id,invoice_number,partner_id,subtotal,paid_amount,status,due_date,generated_at,historical_imported_at'):Promise.resolve(null);
  const partnersPromise=ctx.role==='admin'?load('customer accounts','partners','id,name,approval_status'):Promise.resolve(null);
  const packagePromise=ctx.role==='admin'?load('COD and commission packages','packages','id,partner_id,assigned_driver_id,status,cod_collected_at,cod_collected_amount,cod_received_by_igo_at,partners(name),drivers:drivers!packages_assigned_driver_id_fkey(name)'):Promise.resolve(null);
  const withdrawalPromise=load('rider withdrawals','driver_withdrawal_requests','id,amount,status,requested_at,drivers(name)');
  if(ctx.ledger)jobs.push((async()=>{
    const [accounts,journals]=await Promise.all([load('ledger accounts','igo_ledger_accounts','code,name,account_type,parent_code,is_hidden','code'),load('journals','igo_ledger_journals','id,entry_date,description,source_kind,source_id,lines')]);
    if(!accounts?.length||!journals){facts.unavailable.push('financial statements');return;}
    if(period.error)return;
    const result=buildReports(accounts,journals,period.from,period.to);
    const current=buildReports(accounts,journals,today.slice(0,7)+'-01',today);
    const compact=r=>Object.fromEntries(Object.entries(r.reports).map(([k,sections])=>[k,sections.map(s=>({section:s.title,rows:s.rows.map(x=>({label:x.label,amount_mvr:mvr(x.amount)}))}))]));
    facts.ledger={period_metrics_mvr:Object.fromEntries(Object.entries(result.metrics).map(([k,v])=>[k,mvr(v)])),current_balances_mvr:Object.fromEntries(['asset','liability','equity','cashClosing','bank','recon'].map(k=>[k,mvr(current.metrics[k])])),reports:compact(result)};
    const map=new Map(accounts.map(a=>[a.code,{code:a.code,name:a.name,type:a.account_type,parent:a.parent_code,hidden:a.is_hidden,debit:0,credit:0}]));
    for(const j of journals.filter(j=>j.entry_date<=period.to))for(const l of j.lines){const a=map.get(l.code);if(a){a.debit+=cents(l.debit);a.credit+=cents(l.credit);}}
    facts.trial_balance={debits_mvr:mvr(sum([...map.values()],a=>a.debit)),credits_mvr:mvr(sum([...map.values()],a=>a.credit)),accounts:details([...map.values()].map(a=>({code:a.code,name:a.name,type:a.type,parent:a.parent,hidden:a.hidden,debit_mvr:mvr(a.debit),credit_mvr:mvr(a.credit),net_debit_mvr:mvr(a.debit-a.credit)})),message,['code','name'],25)};
    facts.journal_entries=details(journals.filter(j=>j.entry_date<=today).sort((a,b)=>b.entry_date.localeCompare(a.entry_date)).map(j=>({id:j.id,date:j.entry_date,description:String(j.description||'').slice(0,180),source:j.source_kind,lines:j.lines.map(l=>({account:l.code,debit_mvr:Number(l.debit||0),credit_mvr:Number(l.credit||0)}))})),message,['id','description','source'],12);
    if(ctx.role==='admin'){
      const [invoices,partners,packages]=await Promise.all([invoicePromise,partnersPromise,packagePromise]);
      if(invoices&&partners&&packages){
        const names=new Map(partners.map(p=>[p.id,p.name])),inv=new Map(invoices.map(i=>[i.id,i])),pkg=new Map(packages.map(p=>[p.id,p])),byCode=new Map(accounts.map(a=>[a.code,a])),profit=new Map(),riders=new Map();
        for(const j of inPeriod(journals,'entry_date')){
          const rev=sum(j.lines,l=>byCode.get(l.code)?.account_type==='revenue'?cents(l.credit)-cents(l.debit):0);
          const direct=sum(j.lines,l=>['5000','5010'].includes(l.code)?cents(l.debit)-cents(l.credit):0);
          let id=j.source_kind==='invoice'?inv.get(j.source_id)?.partner_id:j.source_kind==='rider_commission'?pkg.get(j.source_id)?.partner_id:null;
          if(!id&&String(j.description).includes('INV-2026-005-REDBOX'))id=invoices.find(i=>i.invoice_number==='INV-2026-005')?.partner_id;
          if(rev||direct){const key=id||'unknown';const r=profit.get(key)||{name:names.get(id)||'Unallocated / unknown',rev:0,direct:0};r.rev+=rev;r.direct+=direct;profit.set(key,r);}
          if(j.source_kind==='rider_commission'){const name=pkg.get(j.source_id)?.drivers?.name||'Unallocated rider';const cost=sum(j.lines,l=>byCode.get(l.code)?.account_type==='expense'?cents(l.debit)-cents(l.credit):0);riders.set(name,(riders.get(name)||0)+cost);}
        }
        facts.customer_profitability={basis:'Posted revenue less identifiable direct costs, before overhead, same allocation basis as Financial Reports',period,details:details([...profit.values()].map(r=>({customer:r.name,revenue_mvr:mvr(r.rev),direct_cost_mvr:mvr(r.direct),contribution_mvr:mvr(r.rev-r.direct)})),message,['customer'],25)};
        facts.posted_rider_commissions={period,total_mvr:mvr(sum([...riders.values()],x=>x)),by_rider:details([...riders].map(([rider,n])=>({rider,amount_mvr:mvr(n)})),message,['rider'],25),basis:'Posted commission expense only; current liability balances are in the ledger report; withdrawals are separate.'};
      }
    }
  })());
  jobs.push((async()=>{
    const rows=await load('payment requests','payment_requests','id,category,amount,status,due_date,created_at,departments(name)');
    if(rows)facts.payment_requests={visible_status_totals:statusTotals(rows,r=>cents(r.amount)),details:details(rows.map(r=>({id:r.id,category:r.category,department:r.departments?.name,amount_mvr:Number(r.amount),status:r.status,due_date:r.due_date})),message,['id','category','department','status'])};
  })());
  if(ctx.role==='admin') {
    jobs.push((async()=>{
      const [invoices,credits,partners]=await Promise.all([invoicePromise,load('customer credits','partner_credit_ledger','id,partner_id,amount'),partnersPromise]);
      const names=new Map((partners||[]).map(p=>[p.id,p.name]));const name=r=>names.get(r.partner_id)||'Unidentified customer';
      if(partners)facts.customer_accounts=details(partners.map(p=>({name:p.name,status:p.approval_status})),message,['name'],25);
      if(invoices){
        const due=invoices.filter(i=>i.status!=='void'&&cents(i.subtotal)>cents(i.paid_amount)), owing=i=>cents(i.subtotal)-cents(i.paid_amount);
        const totals=rows=>({invoiced_mvr:mvr(sum(rows,r=>cents(r.subtotal))),applied_mvr:mvr(sum(rows,r=>cents(r.paid_amount))),outstanding_mvr:mvr(sum(rows,r=>Math.max(0,owing(r)))),count:rows.length});
        const ageing=i=>{if(!i.due_date)return 'No due date';const n=Math.floor((Date.parse(today)-Date.parse(i.due_date))/86400000);return n<=0?'Not due':n<=30?'1–30 days':n<=60?'31–60 days':n<=90?'61–90 days':'Over 90 days';};
        facts.invoices={overview_all:totals(invoices),period:period.error?null:totals(inPeriod(invoices,'generated_at')),current_nonvoid_outstanding_mvr:mvr(sum(due,owing)),current_ageing:grouped(due,ageing,owing),outstanding_by_customer:details(grouped(due,name,owing),message,['label'],25),historical_count:invoices.filter(i=>i.historical_imported_at).length,details:details(invoices.map(i=>({number:i.invoice_number,customer:name(i),amount_mvr:Number(i.subtotal),paid_mvr:Number(i.paid_amount),outstanding_mvr:mvr(Math.max(0,owing(i))),status:i.status,due_date:i.due_date,generated_at:i.generated_at})),message,['number','customer','status'],25)};
      }
      if(credits)facts.credits={total_mvr:mvr(sum(credits,r=>cents(r.amount))),by_customer:details(grouped(credits,name,r=>cents(r.amount)),message,['label'],25)};
    })());
    jobs.push((async()=>{
      const [payments,expenses,withdrawals]=await Promise.all([load('invoice payments','payments','id,amount,verified_amount,status,transfer_date,submitted_at,partners(name)'),load('business expenses','business_expenses','id,expense_date,category,description,amount,reference'),withdrawalPromise]);
      if(payments)facts.invoice_payments={current_status_totals:statusTotals(payments,r=>cents(r.status==='confirmed'?r.verified_amount??r.amount:r.amount)),period_status_totals:period.error?null:statusTotals(inPeriod(payments,'transfer_date'),r=>cents(r.status==='confirmed'?r.verified_amount??r.amount:r.amount)),details:details(payments.map(p=>({customer:p.partners?.name,status:p.status,amount_mvr:Number(p.status==='confirmed'?p.verified_amount??p.amount:p.amount),transfer_date:p.transfer_date})),message,['customer','status'])};
      if(expenses){const rows=inPeriod(expenses,'expense_date');facts.expenses={all_recorded_mvr:mvr(sum(expenses,r=>cents(r.amount))),period_recorded_mvr:period.error?null:mvr(sum(rows,r=>cents(r.amount))),period_by_category:grouped(rows,r=>r.category,r=>cents(r.amount)),details:details(rows.map(r=>({date:r.expense_date,category:r.category,description:String(r.description||'').slice(0,180),amount_mvr:Number(r.amount),reference:r.reference})),message,['category','description','reference'])};}
      if(withdrawals)facts.rider_withdrawals={status_totals:statusTotals(withdrawals,r=>cents(r.amount)),details:details(withdrawals.map(r=>({rider:r.drivers?.name,status:r.status,amount_mvr:Number(r.amount),requested_at:r.requested_at})),message,['rider','status'])};
    })());
    jobs.push((async()=>{
      const [packages,requests,allocations,payouts]=await Promise.all([packagePromise,load('COD settlements','cod_invoice_settlement_requests','id,partner_id,status,requested_amount,partners(name)'),load('COD cash allocations','cod_invoice_settlement_cash_allocations','settlement_id,package_id,amount','settlement_id,package_id'),load('COD payouts','cod_payout_requests','id,partner_id,status,amount,partners(name)')]);
      if(!packages||!requests||!allocations||!payouts)return;
      const collected=packages.filter(p=>p.status==='delivered'&&p.cod_collected_at&&p.cod_collected_amount!=null), used=new Map();
      for(const a of allocations)used.set(a.package_id,(used.get(a.package_id)||0)+cents(a.amount));
      const groups=new Map();const get=r=>{const k=r.partner_id;if(!groups.has(k))groups.set(k,{name:r.partners?.name||'Partner',collected:0,verified:0,used:0,pending:0,payoutPending:0,payoutPaid:0});return groups.get(k);};
      for(const p of collected){const x=get(p);x.collected+=cents(p.cod_collected_amount);if(p.cod_received_by_igo_at)x.verified+=cents(p.cod_collected_amount);x.used+=used.get(p.id)||0;}
      for(const r of requests.filter(r=>r.status==='pending'))get(r).pending+=cents(r.requested_amount);
      for(const r of payouts){if(r.status==='paid')get(r).payoutPaid+=cents(r.amount);else if(['pending','processing'].includes(r.status))get(r).payoutPending+=cents(r.amount);}
      const rows=[...groups.values()].map(r=>({...r,available:Math.max(0,r.verified-r.used-r.pending-r.payoutPending-r.payoutPaid)}));
      const keys=['collected','verified','used','pending','payoutPending','payoutPaid','available'];
      facts.cod={totals_mvr:Object.fromEntries(keys.map(k=>[k,mvr(sum(rows,r=>r[k]))])),by_partner:details(rows.map(r=>({name:r.name,...Object.fromEntries(keys.map(k=>[k+'_mvr',mvr(r[k])]))})),message,['name'],25),settlement_status_totals:statusTotals(requests,r=>cents(r.requested_amount)),payout_status_totals:statusTotals(payouts,r=>cents(r.amount))};
    })());
  }
  if(ctx.role==='staff')jobs.push((async()=>{const rows=await withdrawalPromise;if(rows)facts.rider_withdrawals={visible_status_totals:statusTotals(rows,r=>cents(r.amount)),details:details(rows.map(r=>({rider:r.drivers?.name,status:r.status,amount_mvr:Number(r.amount),requested_at:r.requested_at})),message,['rider','status'])};})());
  await Promise.all(jobs);
  return facts;
}
