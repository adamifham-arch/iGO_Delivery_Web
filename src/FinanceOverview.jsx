import { useEffect, useState } from 'react';
import { supabase } from './supabase';
const money = n => 'MVR ' + (n/100).toLocaleString('en-MV',{minimumFractionDigits:2,maximumFractionDigits:2});
const cents = v => Math.round(Number(v || 0)*100);
async function all(table, columns, order='id') {
 const rows=[];
 for(let offset=0;;offset+=500){
   const {data,error}=await supabase.from(table).select(columns).order(order).range(offset,offset+499);
   if(error)throw error; rows.push(...data); if(data.length<500)return rows;
 }
}
export default function FinanceOverview({view='overview',isSuperadmin=false,onNavigate}) {
 const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [search,setSearch]=useState(''),[name,setName]=useState(''),[phone,setPhone]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 async function refresh(){
   setLoading(true);setError('');
   try{
     const [customers,invoices,credits,expenses]=await Promise.all([
       all('partners','id,name,owner_id,approval_status'),
       all('invoices','id,partner_id,subtotal,paid_amount,status,historical_imported_at'),
       all('partner_credit_ledger','id,partner_id,amount'),
       all('business_expenses','id,amount')
     ]);
     setData({customers,invoices,credits,expenses});
   }catch(e){setData(null);setError(e.message||'Unable to load finance records.');}finally{setLoading(false);}
 }
 useEffect(()=>{void refresh();},[]);
 async function create(e){e.preventDefault();if(!isSuperadmin||busy||!name.trim())return;setBusy(true);setError('');setNotice('');
   try{const {error}=await supabase.rpc('create_historical_igo_customer',{p_name:name.trim(),p_phone:phone.trim()});if(error)throw error;setName('');setPhone('');setNotice('Customer account created without a login.');await refresh();}
   catch(e){setError(e.message||'Could not create customer.');}finally{setBusy(false);}
 }
 const totals=(invoices,credits)=>({billed:invoices.reduce((s,i)=>s+cents(i.subtotal),0),paid:invoices.reduce((s,i)=>s+cents(i.paid_amount),0),due:invoices.reduce((s,i)=>s+Math.max(0,cents(i.subtotal)-cents(i.paid_amount)),0),credit:credits.reduce((s,i)=>s+cents(i.amount),0)});
 const t=data&&totals(data.invoices,data.credits);
 return <section className={view === 'overview' ? 'accounting-workspace financial-overview-panel' : 'accounting-workspace'} aria-label="Finance records">
  {view === 'overview' ? (
    <div className="financial-overview-toolbar">
      <p>Operational records in MVR. Not a reconciled general ledger.</p>
      <button type="button" onClick={refresh} disabled={loading||busy}>Refresh records</button>
    </div>
  ) : <>
    <header><h2>{view==='credits'?'Customer credits':'Customer accounts'}</h2><p>Operational records · MVR · not a reconciled general ledger.</p></header>
    <button type="button" onClick={refresh} disabled={loading||busy}>Refresh records</button>
  </>}
  {error&&<p role="alert" className="notice">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {loading?<p>Loading finance records…</p>:data&&<>
   {view==='overview'?<>
    <div className="stats-grid finance-metrics">
     {[['Total invoiced',money(t.billed),'All Invoices'],['Applied to invoices',money(t.paid),'Settled Invoices'],['Outstanding receivables',money(t.due),'Outstanding Invoices'],['Customer credit',money(t.credit),'Customer Credits'],['Recorded business expenses',money(data.expenses.reduce((s,i)=>s+cents(i.amount),0)),'Business Expenses'],['Historical invoices',String(data.invoices.filter(i=>i.historical_imported_at).length),'Historical Invoices']].map(([label,value,page])=><button type="button" className="stat-card finance-metric" key={label} aria-label={label+' '+value+' — view details'} onClick={()=>onNavigate(page)}><span>{label}</span><strong>{value}</strong><small>View details ›</small></button>)}
    </div>
    <p className="notice">These are invoice and expense totals, not a bank balance or a profit figure. Automatic journals are available in Ledger Accounts. Reconcile actual funds and opening balances separately.</p>
    <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{['Invoices & Payments','Customer Accounts','Business Expenses','Payment Approvals','Rider Commissions','COD Collections','Cash & Bank','Financial Reports',...(isSuperadmin?['Ledger Accounts']:[])].map(page=><button type="button" key={page} onClick={()=>onNavigate(page)}>{page}</button>)}</div>
   </>:<>
    <label>Search customer<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Customer name"/></label>
    <div className="accounting-table"><table><thead><tr><th>Customer</th><th>Account access</th><th>Invoiced</th><th>Paid</th><th>Outstanding</th><th>Available credit</th></tr></thead><tbody>
    {data.customers.filter(c=>c.name.toLowerCase().includes(search.toLowerCase())&&(view!=='credits'||totals([],data.credits.filter(i=>i.partner_id===c.id)).credit!==0)).sort((a,b)=>a.name.localeCompare(b.name)).map(c=>{const b=totals(data.invoices.filter(i=>i.partner_id===c.id),data.credits.filter(i=>i.partner_id===c.id));return <tr key={c.id}><td>{c.name}</td><td>{c.owner_id?'Registered · '+c.approval_status:'No login'}</td><td>{money(b.billed)}</td><td>{money(b.paid)}</td><td>{money(b.due)}</td><td>{money(b.credit)}</td></tr>})}
    </tbody></table></div>
    {view==='credits'&&!data.customers.some(c=>totals([],data.credits.filter(i=>i.partner_id===c.id)).credit!==0)&&<p>No customers have an available credit balance.</p>}
    {isSuperadmin&&view==='customers'&&<form className="accounting-form" onSubmit={create}><h3>Create offline customer</h3><label>Customer name<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><label>Phone (optional)<input value={phone} onChange={e=>setPhone(e.target.value)}/></label><button disabled={busy||!name.trim()}>Create customer</button><p>Keep the same customer ID for future invoices. Login linking is not available yet; verify identity before linking a registration.</p></form>}
   </>}
  </>}
 </section>;
}
