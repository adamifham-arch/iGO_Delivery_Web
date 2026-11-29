import { useEffect, useState } from 'react';
import { supabase } from './supabase';
const fresh=()=>({partner:'',number:'',date:'',due:'',status:'',paid:'',note:'',lines:[{description:'',amount:''}]});
const money=v=>'MVR '+Number(v).toFixed(2);
export default function HistoricalInvoiceForm({onSaved}){
  const [partners,setPartners]=useState([]),[draft,setDraft]=useState(fresh),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  useEffect(()=>{let active=true;(async()=>{try{const {data,error}=await supabase.from('partners').select('id,name').order('name');if(error)throw error;if(active)setPartners(data||[]);}catch(e){if(active)setError(e.message);}})();return()=>{active=false;};},[]);
  const total=draft.lines.reduce((n,l)=>n+Math.round(Number(l.amount||0)*100),0)/100;
  const paid=draft.status==='paid'?total:draft.status==='partial'||draft.status==='overpaid'?Number(draft.paid):0;
  const [newCustomer,setNewCustomer]=useState(''),[newPhone,setNewPhone]=useState('');
  async function createCustomer(){if(busy||!newCustomer.trim())return;setBusy(true);setError('');try{const {data,error}=await supabase.rpc('create_historical_igo_customer',{p_name:newCustomer.trim(),p_phone:newPhone.trim()});if(error)throw error;setPartners(p=>[...p,{id:data,name:newCustomer.trim()}].sort((a,b)=>a.name.localeCompare(b.name)));field('partner',data);setNewCustomer('');setNewPhone('');setNotice('Offline customer created.');}catch(e){setError(e.message||'Could not create customer.');}finally{setBusy(false);}}
  function field(k,v){setDraft(d=>({...d,[k]:v}));}
  function edit(i,k,v){setDraft(d=>({...d,lines:d.lines.map((l,n)=>i===n?{...l,[k]:v}:l)}));}
  async function submit(e){e.preventDefault();if(busy)return;
    setError('');setNotice('');
    if(!draft.status||!(total>0)||draft.lines.some(l=>!l.description.trim()||!(Number(l.amount)>0))||!Number.isFinite(paid)||(draft.status==='partial'&&!(paid>0&&paid<total))||(draft.status==='overpaid'&&!(paid>total))){setError('Check all amounts and select the confirmed payment status.');return;}
    if(!window.confirm('Record original invoice '+draft.number+' for '+money(total)+' with '+money(paid)+' already paid? No new packages or bank receipts will be generated.'))return;
    setBusy(true);
    try{const {error}=await supabase.rpc('record_historical_igo_invoice',{p_partner_id:draft.partner,p_invoice_number:draft.number.trim(),p_issue_date:draft.date,p_due_date:draft.due,p_lines:draft.lines.map(l=>({description:l.description.trim(),amount:Number(l.amount)})),p_paid:paid,p_payment_note:draft.note.trim()});if(error)throw error;setDraft(fresh());setNotice('Historical invoice recorded.');try{await onSaved?.();}catch{setNotice('Historical invoice recorded. Refresh to load updated balances.');}}catch(e){setError(e.message||'Could not record invoice.');}finally{setBusy(false);}
  }
  return <details className="card" style={{padding:14,margin:'12px 0',minWidth:0}}><summary style={{fontWeight:700,cursor:'pointer'}}>Record historical invoice</summary>
    <p>Use the original invoice and verified payment records. This does not create delivery packages or new bank receipts.</p>
    <form onSubmit={submit} style={{display:'grid',gap:10}}>
      <label>Partner<select value={draft.partner} onChange={e=>field('partner',e.target.value)} required><option value="">Select partner</option>{partners.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <details><summary>Create customer without login</summary><label>Customer name<input value={newCustomer} onChange={e=>setNewCustomer(e.target.value)} /></label><label>Phone (optional)<input value={newPhone} onChange={e=>setNewPhone(e.target.value)} /></label><button type="button" disabled={busy||!newCustomer.trim()} onClick={createCustomer}>Create offline customer</button></details>
      <label>Original invoice number<input required value={draft.number} onChange={e=>field('number',e.target.value)} placeholder="004" maxLength={24}/></label>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(145px,1fr))',gap:8}}><label>Original invoice date<input type="date" required value={draft.date} onChange={e=>field('date',e.target.value)}/></label><label>Original due date<input type="date" required min={draft.date} value={draft.due} onChange={e=>field('due',e.target.value)}/></label></div>
      {draft.lines.map((l,i)=><fieldset key={i} style={{display:'grid',gap:6,minWidth:0}}><legend>Invoice line {i+1}</legend><label>Description<input required maxLength={160} value={l.description} onChange={e=>edit(i,'description',e.target.value)}/></label><label>Line total (MVR)<input type="number" required min=".01" step=".01" value={l.amount} onChange={e=>edit(i,'amount',e.target.value)}/></label>{draft.lines.length>1&&<button type="button" onClick={()=>setDraft(d=>({...d,lines:d.lines.filter((_,n)=>n!==i)}))}>Remove</button>}</fieldset>)}
      <button type="button" disabled={draft.lines.length>=100} onClick={()=>setDraft(d=>({...d,lines:[...d.lines,{description:'',amount:''}]}))}>+ Add line</button>
      <label>Confirmed historical payment status<select required value={draft.status} onChange={e=>field('status',e.target.value)}><option value="">Select after verifying</option><option value="unpaid">Unpaid</option><option value="partial">Partially paid</option><option value="paid">Paid in full</option><option value="overpaid">Paid with excess credit</option></select></label>
      {['partial','overpaid'].includes(draft.status)&&<label>Amount already paid (MVR)<input type="number" required min=".01" step=".01" value={draft.paid} onChange={e=>field('paid',e.target.value)}/></label>}
      {['paid','partial','overpaid'].includes(draft.status)&&<label>Payment evidence / reference note<input required minLength={3} maxLength={300} value={draft.note} onChange={e=>field('note',e.target.value)} placeholder="Verified bank transfer reference or record"/></label>}
      <p>Total: {money(total)} · Outstanding: {draft.status?money(Math.max(0,total-paid)):'Confirm payment status'}{paid>total?' · Available credit: '+money(paid-total):''}</p>
      {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
      <button disabled={busy||!draft.status}>{busy?'Recording…':'Record historical invoice'}</button>
    </form></details>;
}