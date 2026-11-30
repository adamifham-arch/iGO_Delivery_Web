import {useEffect,useMemo,useState} from 'react';
import {supabase} from './supabase';
import {buildReports} from './financialReportMath';
import './FinancialReportsCentre.css';
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Indian/Maldives',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dateOf=v=>v?new Intl.DateTimeFormat('sv-SE',{timeZone:'Indian/Maldives',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v)):'';
const cents=v=>Math.round(Number(v||0)*100);
const money=v=>Number(v/100).toLocaleString('en-MV',{minimumFractionDigits:2,maximumFractionDigits:2});
const addDays=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const range=(preset,today)=>{const y=today.slice(0,4),m=Number(today.slice(5,7));if(preset==='today')return [today,today];if(preset==='quarter')return [y+'-'+String(Math.floor((m-1)/3)*3+1).padStart(2,'0')+'-01',today];if(preset==='year')return [y+'-01-01',today];if(preset==='lastMonth'){const end=addDays(today.slice(0,7)+'-01',-1);return [end.slice(0,7)+'-01',end]}return [today.slice(0,7)+'-01',today]};
const tabs=[['cashflow','Cash flow statement'],['balance','Balance sheet'],['income','Income statement'],['equity','Changes in equity'],['receivables','Receivables ageing'],['payables','Payables & liabilities'],['reconciliation','Bank reconciliation'],['budget','Budget vs actual'],['forecast','Cash flow forecast'],['profitability','Customer profitability'],['expenses','Expense breakdown']];
async function rows(table,select,order='id'){
 const all=[];for(let offset=0;;offset+=500){const {data,error}=await supabase.from(table).select(select).order(order).range(offset,offset+499);if(error)throw error;all.push(...(data||[]));if((data||[]).length<500)return all}
}
const amountRow=(label,amount,ids=[],codes=null,total=false)=>({label,amount,ids,codes,total});
const sec=(title,rows)=>({title,rows});
const csvCell=v=>'"'+(typeof v==='number'?String(v):String(v??'').replace(/^[\s]*[=+@-]/,"'$&")).replaceAll('"','""')+'"';
function downloadCSV(name,data){
 const content='\uFEFF'+data.map(row=>row.map(csvCell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8;'}));
 const link=document.createElement('a');link.href=url;link.download=name+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function ReportTable({sections,compare,onDetails}){
 return <div className="frc-sections">{sections.map((s,i)=><section className="frc-report-section" key={s.title+i}><h3>{s.title}</h3><table><thead><tr><th>Account / item</th><th>MVR</th>{compare&&<th>Previous</th>}</tr></thead><tbody>{s.rows.map((r,k)=><tr className={r.total?'frc-total':''} key={r.label+k}><td>{r.label}</td><td>{r.ids?.length?<button type="button" className="frc-value" onClick={()=>onDetails(r)}>{money(r.amount)} ›</button>:money(r.amount)}</td>{compare&&<td>{money(compare.find(x=>x.title===s.title)?.rows.find(x=>x.label===r.label)?.amount||0)}</td>}</tr>)}</tbody></table></section>)}</div>
}
export default function FinancialReportsCentre({canAccessLedger,isAdmin,operationalReports}){
 const [tab,setTab]=useState(canAccessLedger?'cashflow':'operations');
 const [preset,setPreset]=useState('month'),[from,setFrom]=useState(()=>range('month',day())[0]),[to,setTo]=useState(day);
 const [compare,setCompare]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[data,setData]=useState(null),[detail,setDetail]=useState(null),[detailPage,setDetailPage]=useState(1);
 const [bank,setBank]=useState(''),[budgetRevenue,setBudgetRevenue]=useState(''),[budgetCost,setBudgetCost]=useState(''),[futureIn,setFutureIn]=useState(''),[futureOut,setFutureOut]=useState('');
 const valid=Boolean(from&&to&&from<=to&&to<=day());
 const load=async()=>{setLoading(true);setError('');try{
   const [accounts,journals]=await Promise.all([rows('igo_ledger_accounts','*','code'),rows('igo_ledger_journals','*')]);
   if(!accounts.length)throw Error('Ledger access is unavailable.');
   let invoices=[],partners=[],packages=[],expenses=[],supplementError='';
   if(isAdmin)try{[invoices,partners,packages,expenses]=await Promise.all([rows('invoices','id,invoice_number,partner_id,subtotal,paid_amount,status,due_date,generated_at'),rows('partners','id,name'),rows('packages','id,partner_id'),rows('business_expenses','id,expense_date,category,description,amount,reference')])}catch(e){supplementError=e.message||'Operational details unavailable.'}
   setData({accounts,journals,invoices,partners,packages,expenses,supplementError});
 }catch(e){setData(null);setError(e.message||'Unable to load ledger reports.')}finally{setLoading(false)}};
 useEffect(()=>{if(canAccessLedger)void load()},[canAccessLedger,isAdmin]);
 useEffect(()=>{setDetail(null);setDetailPage(1)},[tab,from,to]);
 const computed=useMemo(()=>valid&&data?buildReports(data.accounts,data.journals,from,to):null,[valid,data,from,to]);
 const previous=useMemo(()=>{if(!computed||!compare)return null;const length=Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;return buildReports(data.accounts,data.journals,addDays(from,-length),addDays(from,-1))},[computed,compare,data,from,to]);
 const names=useMemo(()=>Object.fromEntries((data?.partners||[]).map(p=>[p.id,p.name])),[data]);
 const operational=useMemo(()=>{
 if(!data||!computed)return {};
 const {invoices,journals,packages,expenses}=data,inv=Object.fromEntries(invoices.map(i=>[i.id,i])),pkg=Object.fromEntries(packages.map(p=>[p.id,p])),ex=Object.fromEntries(expenses.map(e=>[e.id,e]));
 const allDue=invoices.filter(i=>i.status!=='void'&&cents(i.subtotal)>cents(i.paid_amount));
 const asOf=day(),buckets={'Not due':0,'1–30 days':0,'31–60 days':0,'61–90 days':0,'Over 90 days':0,'No due date':0};
 for(const i of allDue){const days=i.due_date?Math.floor((Date.parse(asOf)-Date.parse(i.due_date))/86400000):null;const key=days===null?'No due date':days<=0?'Not due':days<=30?'1–30 days':days<=60?'31–60 days':days<=90?'61–90 days':'Over 90 days';buckets[key]+=cents(i.subtotal)-cents(i.paid_amount)}
 const profit={};const get=id=>profit[id]||(profit[id]={name:names[id]||'Unallocated / unknown',revenue:0,cost:0,ids:[]});
 const expensesBy={};let unallocated=0;
 const inPeriod=journals.filter(j=>j.entry_date>=from&&j.entry_date<=to);
 for(const j of inPeriod){
  const revenue=j.lines.reduce((n,l)=>n+(data.accounts.find(a=>a.code===l.code)?.account_type==='revenue'?cents(l.credit)-cents(l.debit):0),0);
  const direct=j.lines.reduce((n,l)=>n+(['5000','5010'].includes(l.code)?cents(l.debit)-cents(l.credit):0),0);
  if(revenue||direct){let id=j.source_kind==='invoice'?inv[j.source_id]?.partner_id:j.source_kind==='rider_commission'?pkg[j.source_id]?.partner_id:null;
   // Explicit historical shipping reference, not an inferred customer allocation.
   if(!id&&j.description.includes('INV-2026-005-REDBOX'))id=invoices.find(i=>i.invoice_number==='INV-2026-005')?.partner_id;
   const r=get(id||'unknown');r.revenue+=revenue;r.cost+=direct;r.ids.push(j.id);}
  const totalCost=j.lines.reduce((n,l)=>n+(data.accounts.find(a=>a.code===l.code)?.account_type==='expense'?cents(l.debit)-cents(l.credit):0),0);
  if(totalCost){const category=j.source_kind==='expense'?ex[j.source_id]?.category||'Uncategorised paid expense':j.source_kind==='rider_commission'?'Rider commissions':'Other ledger adjustments';const e=expensesBy[category]||(expensesBy[category]={amount:0,ids:[]});e.amount+=totalCost;e.ids.push(j.id)}
 }
 const profitSections=Object.values(profit).sort((a,b)=>b.revenue-a.revenue).map(r=>sec(r.name,[amountRow('Posted revenue',r.revenue,r.ids),amountRow('Identifiable direct costs',r.cost,r.ids),amountRow('Recorded contribution (before overhead)',r.revenue-r.cost,r.ids,null,true)]));
 return {due:allDue,receivables:[sec('Outstanding by due date',Object.entries(buckets).map(([k,v])=>amountRow(k,v)).concat(amountRow('Total outstanding',allDue.reduce((n,i)=>n+cents(i.subtotal)-cents(i.paid_amount),0),[],null,true)))],profitability:profitSections,expenses:[sec('Posted costs by category',Object.entries(expensesBy).map(([k,v])=>amountRow(k,v.amount,v.ids)).concat(amountRow('Total posted expenses',computed.metrics.cost,[],null,true)))]};
 },[data,computed,from,to,names]);
 const scenarios=computed?{
  budget:[sec('Budget comparison',[amountRow('Actual revenue',computed.metrics.revenue),amountRow('Actual expenses',computed.metrics.cost),...(budgetRevenue!==''&&budgetCost!==''?[amountRow('Planned revenue',cents(budgetRevenue)),amountRow('Planned expenses',cents(budgetCost)),amountRow('Revenue variance',computed.metrics.revenue-cents(budgetRevenue)),amountRow('Expense variance',cents(budgetCost)-computed.metrics.cost)]:[])])],
  forecast:[sec('Cash flow scenario',[amountRow('Starting company funds',computed.metrics.cashClosing),...(futureIn!==''&&futureOut!==''?[amountRow('Expected receipts',cents(futureIn)),amountRow('Expected payments',cents(futureOut)),amountRow('Projected closing funds',computed.metrics.cashClosing+cents(futureIn)-cents(futureOut),[],null,true)]:[])])],
  reconciliation:[...computed.reports.reconciliation,...(bank!==''?[sec('Statement comparison (manual input)',[amountRow('Statement ending balance',cents(bank)),amountRow('BAIRUHA bank ledger',computed.metrics.bank),amountRow('Difference',cents(bank)-computed.metrics.bank,[],null,true)])]:[])]
 }: {};
 const rawSections=computed?(scenarios[tab]||computed.reports[tab]||operational[tab]||[]):[];
 const sections=rawSections.map(s=>{
   const prior=previous?.reports[tab]?.find(x=>x.title===s.title);
   if(!compare||!prior)return s;
   const extra=prior.rows.filter(r=>!s.rows.some(x=>x.label===r.label)).map(r=>({...r,amount:0,ids:[]}));
   return {...s,rows:[...s.rows.filter(r=>!r.total),...extra.filter(r=>!r.total),...s.rows.filter(r=>r.total)]};
 });
 const compareSections=compare?previous?.reports[tab]:null;
 const showDetails=r=>{setDetail(r);setDetailPage(1)};
 const details=detail&&data?data.journals.filter(j=>detail.ids.includes(j.id)).sort((a,b)=>b.entry_date.localeCompare(a.entry_date)||String(b.posted_at).localeCompare(String(a.posted_at))):[];
 const reportTitle=tabs.find(t=>t[0]===tab)?.[1]||'Operational reports';
 const reportDate=['receivables'].includes(tab)?'Current snapshot '+day():['balance','reconciliation','payables'].includes(tab)?'As of '+to:from+' to '+to;
 const exportReport=()=>downloadCSV('iGO-'+tab+'-'+to,[['iGO Delivery · '+reportTitle],['Period',reportDate],['Provisional management report; historical receipt dates and opening balances unverified'],['Section','Item','MVR',...(compareSections?['Previous period MVR']:[])],...sections.flatMap(s=>s.rows.map(r=>[s.title,r.label,r.amount/100,...(compareSections?[(compareSections.find(x=>x.title===s.title)?.rows.find(x=>x.label===r.label)?.amount||0)/100]:[])])),...(tab==='receivables'?(operational.due||[]).map(i=>['Outstanding invoice',i.invoice_number+' · '+(names[i.partner_id]||''),(cents(i.subtotal)-cents(i.paid_amount))/100]):[])]);
 const print=()=>{
  const source=document.querySelector('.frc-print-area');
  if(!source)return;
  const root=document.createElement('div');root.id='frc-print-root';
  const copy=source.cloneNode(true);copy.querySelectorAll('input,select,button').forEach(el=>{
    if(el.tagName==='BUTTON'){const text=document.createTextNode(el.textContent.replace(' ›',''));el.replaceWith(text)}
    else if(el.closest('.frc-compare'))el.closest('.frc-compare').remove();
    else {const value=document.createElement('span');value.textContent=el.value||'Not entered';el.replaceWith(value)}
  });
  root.appendChild(copy);document.body.appendChild(root);
  const clean=()=>root.remove();window.addEventListener('afterprint',clean,{once:true});
  try{window.print()}finally{clean()}
 };
 return <section className="accounting-workspace frc">
 <header><h2>Financial Reports Centre</h2><p>Ledger statements and existing operational reports</p></header>
 <nav className="frc-tabs" aria-label="Financial report types">{(canAccessLedger?tabs.filter(([id])=>isAdmin||!['receivables','profitability','expenses'].includes(id)):[]).concat(isAdmin?[['operations','Operational reports']]:[]).map(([id,label])=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</nav>
 {tab==='operations'?operationalReports:!canAccessLedger?<p>Formal statements require authorised ledger access.</p>:<>
 <div className="frc-filters"><label>Period<select value={preset} onChange={e=>{setPreset(e.target.value);if(e.target.value!=='custom'){const [a,b]=range(e.target.value,day());setFrom(a);setTo(b)}}}><option value="today">Today</option><option value="month">This month</option><option value="lastMonth">Last month</option><option value="quarter">This quarter</option><option value="year">This year</option><option value="custom">Custom period</option></select></label><label>From<input type="date" value={from} max={to} onChange={e=>{setFrom(e.target.value);setPreset('custom')}}/></label><label>To<input type="date" value={to} max={day()} onChange={e=>{setTo(e.target.value);setPreset('custom')}}/></label><button type="button" disabled={loading} onClick={load}>Refresh</button></div>
 {!valid&&<p role="alert">Choose a valid date range ending no later than today.</p>}
 {error&&<p role="alert">{error}</p>}{loading&&<p>Loading financial records…</p>}
 {computed&&<><div className="frc-kpis">{[['Company funds',computed.metrics.cashClosing,'cashflow'],['Bank ledger',computed.metrics.bank,'reconciliation'],['Revenue',computed.metrics.revenue,'income'],['Provisional profit',computed.metrics.profit,'income']].map(([label,value,target])=><button type="button" key={label} onClick={()=>setTab(target)}><small>{label}</small><strong>MVR {money(value)}</strong></button>)}</div>
 <p className="frc-warning">Provisional management accounts. Historical receipts use their posting date, not their unverified receipt date; earlier daily balances may be misleading. Opening capital, historical commissions, taxes and any missing expenses must be confirmed. COD held for partners is excluded from company cash flow.</p>
 <div className="frc-print-area">
 <header><h2>{reportTitle}</h2><p>iGO Delivery · BAIRUHA Investments · MVR · {reportDate}</p><p>Provisional · posted ledger records, not audited statements. Historical receipt dates and opening balances require confirmation.</p></header>
 {['balance','income','cashflow','equity','reconciliation','payables'].includes(tab)&&<label className="frc-compare"><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/> Compare with preceding equal-length period</label>}
 {tab==='cashflow'&&<p>Cash movements include the temporary funds reconciliation account. Internal transfers between company cash accounts are excluded. Mixed or uncertain cash movements appear as unclassified.</p>}
 {tab==='balance'&&<p>Includes hidden accounts with balances. Cumulative profit not yet closed is included in equity; account classifications follow the chart of accounts.</p>}
 {tab==='equity'&&<p>Shareholder investments and withdrawals appear only if posted to equity accounts; individual shareholder allocations are not inferred.</p>}
 {['receivables','profitability','expenses'].includes(tab)&&data.supplementError?<p role="alert">{data.supplementError}</p>:<>
 {sections.length>0&&<ReportTable sections={sections} compare={compare&&compareSections?compareSections:null} onDetails={showDetails}/>}
 {tab==='receivables'&&<><p>Current invoice balances only; historical ageing snapshots are not yet supported. Credits and COD balances are separate.</p><div className="frc-invoice-list">{(operational.due||[]).slice(0,50).map(i=><div key={i.id}><strong>{i.invoice_number} · {names[i.partner_id]}</strong><small>Due {i.due_date||'not recorded'} · MVR {money(cents(i.subtotal)-cents(i.paid_amount))}</small></div>)}</div>{(operational.due||[]).length>50&&<p>First 50 invoices shown; CSV includes the full list.</p>}</>}
 {tab==='payables'&&<p>Supplier bills and due dates have not been implemented. This is a liability balance report, not a supplier ageing schedule.</p>}
 {tab==='profitability'&&<p>Contribution only: posted revenue less identifiable direct costs. Shared expenses, unrecorded commissions and other unallocated costs are not assigned to customers; this is not full customer net profit.</p>}
 {tab==='reconciliation'&&<div className="frc-scenario"><label>BAIRUHA bank statement ending balance (MVR)<input type="number" step=".01" value={bank} onChange={e=>setBank(e.target.value)} placeholder="Enter actual bank balance"/></label><p>Bank ledger: MVR {money(computed.metrics.bank)}</p><p>{bank!==''?'Difference: MVR '+money(cents(bank)-computed.metrics.bank):'Enter the actual statement balance to compare.'}</p><p>Comparison only; no bank statement imported or transaction matching performed. Values are not saved.</p></div>}
 {tab==='budget'&&<div className="frc-scenario"><label>Planned revenue (MVR)<input type="number" min="0" step=".01" value={budgetRevenue} onChange={e=>setBudgetRevenue(e.target.value)}/></label><label>Planned expenses (MVR)<input type="number" min="0" step=".01" value={budgetCost} onChange={e=>setBudgetCost(e.target.value)}/></label><p>Actual revenue: MVR {money(computed.metrics.revenue)} · Actual expenses: MVR {money(computed.metrics.cost)}</p>{budgetRevenue!==''&&budgetCost!==''&&<p>Revenue variance MVR {money(computed.metrics.revenue-cents(budgetRevenue))} · Expense variance MVR {money(cents(budgetCost)-computed.metrics.cost)} (positive favourable)</p>}<p>Session-only planning inputs; no saved budget or approval workflow yet.</p></div>}
 {tab==='forecast'&&<div className="frc-scenario"><p>Starting point: company funds as of {to}, MVR {money(computed.metrics.cashClosing)}</p><label>Expected future receipts (MVR)<input type="number" min="0" step=".01" value={futureIn} onChange={e=>setFutureIn(e.target.value)}/></label><label>Expected future payments (MVR)<input type="number" min="0" step=".01" value={futureOut} onChange={e=>setFutureOut(e.target.value)}/></label>{futureIn!==''&&futureOut!==''&&<p><strong>Projected closing funds: MVR {money(computed.metrics.cashClosing+cents(futureIn)-cents(futureOut))}</strong></p>}<p>Scenario only, not an automated prediction. Enter expected receipts and payments without double counting. Inputs are not saved.</p></div>}
 </>}
 </div>
 <div className="frc-export"><button type="button" disabled={!sections.length||(['receivables','profitability','expenses'].includes(tab)&&!!data.supplementError)} onClick={exportReport}>Export CSV (Excel)</button><button type="button" onClick={print}>Print / Save PDF</button></div>
 {detail&&<section className="frc-drill"><div className="frc-drill-heading"><h3>{detail.label} · transaction detail</h3><button type="button" onClick={()=>setDetail(null)}>Close</button></div><p>{details.length} journal entries. Totals may include multiple accounts and internal transfers.</p>{details.slice((detailPage-1)*10,detailPage*10).map(j=><details key={j.id}><summary>{j.entry_date} · {j.description}</summary>{j.lines.filter(l=>!detail.codes||detail.codes.includes(l.code)).map((l,i)=><p key={i}>{l.code} · {data.accounts.find(a=>a.code===l.code)?.name} · Dr {money(cents(l.debit))} / Cr {money(cents(l.credit))}</p>)}<small>{j.source_kind||'Manual journal'} · {j.id}</small></details>)}<div className="frc-export"><button disabled={detailPage===1} onClick={()=>setDetailPage(p=>p-1)}>Previous</button><span>Page {detailPage} of {Math.max(1,Math.ceil(details.length/10))}</span><button disabled={detailPage*10>=details.length} onClick={()=>setDetailPage(p=>p+1)}>Next</button></div></section>}
 </>}
 </>}
 </section>
}
