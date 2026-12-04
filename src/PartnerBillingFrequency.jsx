import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import './PartnerBillingFrequency.css';

const labels = {daily:'Every day',weekly:'Every Saturday',monthly:'Last day of each month'};
export default function PartnerBillingFrequency({adminUser}) {
  const [rows,setRows]=useState([]);
  const [drafts,setDrafts]=useState({});
  const [cutoffDrafts,setCutoffDrafts]=useState({});
  const [busy,setBusy]=useState('');
  const [feedback,setFeedback]=useState('');
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [search,setSearch]=useState('');
  const load=async()=>{
    const {data,error}=await supabase.from('partners').select('id,name,invoice_frequency,invoice_cutoff,approval_status').eq('approval_status','approved').order('name');
    if(error)throw error;
    setRows(data||[]);
  };
  useEffect(()=>{
    if(!adminUser||!supabase)return;
    setLoading(true);
    load().then(()=>setError('')).catch(e=>setError(e.message||'Could not load billing schedules.')).finally(()=>setLoading(false));
  },[adminUser?.id]);
  const save=async row=>{
    const frequency=drafts[row.id];
    const cutoff=cutoffDrafts[row.id];
    const nextFrequency=frequency||row.invoice_frequency;
    const nextCutoff=cutoff===undefined?String(row.invoice_cutoff||'').slice(0,5):cutoff;
    if(nextFrequency===row.invoice_frequency&&nextCutoff===String(row.invoice_cutoff||'').slice(0,5))return;
    if(!nextCutoff){setError('Set a daily cutoff time to enable automatic billing for '+row.name+'.');return;}
    setBusy(row.id);setError('');setFeedback('');
    try{
      const {data,error}=await supabase.from('partners').update({invoice_frequency:nextFrequency,invoice_cutoff:nextCutoff}).eq('id',row.id).select('id,invoice_frequency,invoice_cutoff').single();
      if(error)throw error;
      if(data?.invoice_frequency!==nextFrequency||String(data?.invoice_cutoff||'').slice(0,5)!==nextCutoff)throw new Error('The billing schedule was not saved.');
      await load();
      setDrafts(prev=>{const next={...prev};delete next[row.id];return next;});
      setCutoffDrafts(prev=>{const next={...prev};delete next[row.id];return next;});
      setFeedback(row.name+' — billing schedule saved. Existing invoices are unchanged.');
    }catch(e){setError(e.message||'Could not save billing frequency.');}
    finally{setBusy('');}
  };
  if(!adminUser||!supabase)return null;
  return <section className="ready-partners partner-billing-compact" aria-label="Partner billing schedules">
    <details className="partner-billing-disclosure">
      <summary>Partner billing frequency</summary>
      <div className="partner-billing-content">
        <details className="partner-billing-help"><summary>Automatic invoicing rules</summary><p className="muted">Only delivered, uninvoiced packages up to each partner’s daily cutoff (Maldives time) are included. Weekly invoices run on Saturdays; monthly invoices run on the last calendar day. Manual generation is still available.</p></details>
        <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search partners" aria-label="Search partner billing schedules" />
        {loading&&<p className="muted">Loading billing schedules…</p>}
        {error&&<p role="alert" style={{color:'#8a2d2d'}}>{error}</p>}
        {feedback&&<p role="status">{feedback}</p>}
        {!loading&&rows.filter(row=>row.name.toLowerCase().includes(search.trim().toLowerCase())).map(row=>{
          const selected=drafts[row.id]||row.invoice_frequency;
          const cutoff= cutoffDrafts[row.id]===undefined?String(row.invoice_cutoff||'').slice(0,5):cutoffDrafts[row.id];
          const unchanged=selected===row.invoice_frequency&&cutoff===String(row.invoice_cutoff||'').slice(0,5);
          return <article key={row.id} className="partner-billing-row">
            <div className="partner-billing-name"><strong>{row.name}</strong><small className="muted">{row.invoice_cutoff?labels[row.invoice_frequency]+' · '+String(row.invoice_cutoff).slice(0,5)+' Maldives time':'Automatic billing off · set a cutoff'}</small></div>
            <div className="partner-billing-controls">
              <select aria-label={'Billing frequency for '+row.name} value={selected} disabled={Boolean(busy)} onChange={e=>setDrafts(prev=>({...prev,[row.id]:e.target.value}))}>
                <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
              </select>
              <input type="time" step="60" aria-label={'Daily cutoff time in Maldives time for '+row.name} value={cutoff} disabled={Boolean(busy)} onChange={e=>setCutoffDrafts(prev=>({...prev,[row.id]:e.target.value}))} />
              <button type="button" className="secondary-btn partner-billing-save" aria-label={'Save billing schedule for '+row.name} disabled={Boolean(busy)||unchanged} onClick={()=>save(row)}>{busy===row.id?'Saving…':'Save'}</button>
            </div>
          </article>;
        })}
        {!loading&&!rows.filter(row=>row.name.toLowerCase().includes(search.trim().toLowerCase())).length&&<p className="muted">No approved partners match.</p>}
      </div>
    </details>
  </section>;
}
