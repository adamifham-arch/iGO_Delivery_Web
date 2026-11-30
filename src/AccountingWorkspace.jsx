import { useEffect, useState, useMemo } from 'react';
import { supabase } from './supabase';
import './AccountingWorkspace.css';
const types=['asset','liability','equity','revenue','expense'];
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Indian/Maldives',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const money=n=>Number(n/100).toLocaleString('en-MV',{minimumFractionDigits:2,maximumFractionDigits:2});
const cents=v=>Math.round(Number(v||0)*100);
const line=()=>({code:'',debit:'',credit:''});
const emptyDraft=()=>({entry_date:today(),description:'',lines:[line(),line()]});
async function readAll(table,order){
  const result=[];
  for(let offset=0;;offset+=500){
    let query=supabase.from(table).select('*').order(order);
    if(order!=='code')query=query.order('id');
    const {data,error}=await query.range(offset,offset+499);
    if(error)throw error;
    result.push(...data);
    if(data.length<500)return result;
  }
}
export default function AccountingWorkspace(){
  const [tab,setTab]=useState('accounts'),[accounts,setAccounts]=useState([]),[entries,setEntries]=useState([]);
  const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
  const [hideZero,setHideZero]=useState(false),[showHidden,setShowHidden]=useState(false);
  const [selected,setSelected]=useState(''),[draft,setDraft]=useState(emptyDraft),[account,setAccount]=useState({code:'',name:'',account_type:'asset',parent_code:''});
  async function refresh(){
    setReady(false);setError('');
    try{
      if(!supabase)throw Error('Sign in to access accounting.');
      const [a,j]=await Promise.all([readAll('igo_ledger_accounts','code'),readAll('igo_ledger_journals','entry_date')]);
      if(!a.length)throw Error('Accounting access is unavailable or accounts are not configured.');
      setAccounts(a);setEntries(j);setReady(true);
    }catch(e){setAccounts([]);setEntries([]);setError(e.message||'Unable to load accounting.');}
  }
  useEffect(()=>{void refresh();},[]);
  const accountMap=useMemo(()=>Object.fromEntries(accounts.map(a=>[a.code,a])),[accounts]);
  const totals=useMemo(()=>{
    const t={};for(const e of entries)for(const l of e.lines){const x=t[l.code]||{debit:0,credit:0};x.debit+=cents(l.debit);x.credit+=cents(l.credit);t[l.code]=x;}return t;
  },[entries]);
  const hiddenCount=accounts.filter(a=>a.is_hidden).length;
  const visibleAccounts=accounts.filter(a=>showHidden||!a.is_hidden);
  const hasBalance=a=>(totals[a.code]?.debit||0)!==(totals[a.code]?.credit||0);
  const trialAccounts=accounts.filter(a=>(showHidden||!a.is_hidden||hasBalance(a))&&(!hideZero||hasBalance(a)));
  async function toggleAccount(a){
    if(busy||!ready)return;
    setBusy(true);setError('');setNotice('');
    try{
      const {data,error}=await supabase.from('igo_ledger_accounts').update({is_hidden:!a.is_hidden}).eq('code',a.code).select('code,is_hidden').single();
      if(error)throw error;
      setAccounts(rows=>rows.map(r=>r.code===a.code?{...r,is_hidden:data.is_hidden}:r));
      setNotice(data.is_hidden?'Account hidden. Its financial history is unchanged.':'Account restored.');
    }catch(e){setError(e.message||'Unable to change visibility.');}finally{setBusy(false);}
  }
  const debits=draft.lines.reduce((n,l)=>n+cents(l.debit),0),credits=draft.lines.reduce((n,l)=>n+cents(l.credit),0);
  const balanced=debits>0&&debits===credits&&draft.lines.every(l=>accountMap[l.code]&&[l.debit,l.credit].every(v=>v===''||/^\d+(?:\.\d{1,2})?$/.test(v))&&((cents(l.debit)>0)!==(cents(l.credit)>0)));
  const reversed=new Set(entries.filter(e=>e.reversal_of).map(e=>e.reversal_of));
  const automaticCount=entries.filter(e=>e.source_kind).length;
  const recon=(totals['1000-RECON']?.debit||0)-(totals['1000-RECON']?.credit||0);
  async function save(table,record,message){
    if(busy||!ready)return false;setBusy(true);setError('');setNotice('');
    try{const {error}=await supabase.from(table).insert(record);if(error)throw error;setNotice(message);await refresh();return true;}
    catch(e){setError(e.message||'Could not save.');return false;}finally{setBusy(false);}
  }
  async function addAccount(e){e.preventDefault();if(await save('igo_ledger_accounts',{...account,code:account.code.trim().toUpperCase(),name:account.name.trim(),parent_code:account.parent_code||null},'Account created.'))setAccount({code:'',name:'',account_type:'asset',parent_code:''});}
  async function post(e){e.preventDefault();if(!balanced)return;if(!window.confirm('Post this balanced entry? Posted entries can only be corrected by reversal.'))return;
    if(await save('igo_ledger_journals',{entry_date:draft.entry_date,description:draft.description.trim(),lines:draft.lines.map(l=>({code:l.code,debit:cents(l.debit)/100,credit:cents(l.credit)/100}))},'Journal posted.')){setDraft(emptyDraft());setTab('journals');}}
  async function reverse(e){if(!window.confirm('Post an exact reversal dated today?'))return;await save('igo_ledger_journals',{entry_date:today(),description:'Reversal · '+e.description.slice(0,285),reversal_of:e.id,lines:e.lines.map(l=>({code:l.code,debit:l.credit,credit:l.debit}))},'Reversal posted.');}
  function changeLine(i,key,value){setDraft(d=>({...d,lines:d.lines.map((l,n)=>n===i?{...l,[key]:value}:l)}));}
  const ledgerCodes=new Set(selected?[selected]:[]);
  // Include descendants, even hidden ones, in a parent-account ledger.
  for(let changed=true;changed;){
    changed=false;
    for(const a of accounts)if(a.parent_code&&ledgerCodes.has(a.parent_code)&&!ledgerCodes.has(a.code)){ledgerCodes.add(a.code);changed=true;}
  }
  let running=0;const ledger=entries.flatMap(e=>e.lines.filter(l=>ledgerCodes.has(l.code)).map(l=>{running+=cents(l.debit)-cents(l.credit);return {e,l,running};}));
  const debitTotal=Object.values(totals).reduce((n,x)=>n+x.debit,0),creditTotal=Object.values(totals).reduce((n,x)=>n+x.credit,0);
  return <section className="accounting-workspace">
    <header><h2>Accounts &amp; Finance</h2><p>General accounting · MVR</p><p className="notice">{entries.length===0&&ready?'No journals posted yet. Zero balances do not mean there has been no business activity.':'Balances include posted journals only.'} {automaticCount>0?'Operational journals are posted automatically.':'Automatic entries appear when qualifying transactions are posted.'} Reconcile opening balances and funds pending reconciliation before using these reports as official accounts.</p></header>
    <button type="button" onClick={refresh} disabled={busy}>Refresh accounts</button>
    {ready&&<section className="accounting-visibility"><p><strong>{automaticCount} automatic journal entries</strong></p><p>BAIRUHA BML ledger: MVR {money((totals['1000-BAIRUHA']?.debit||0)-(totals['1000-BAIRUHA']?.credit||0))}</p><p>Funds pending reconciliation: MVR {money(Math.abs(recon))} {recon<0?'Cr':recon>0?'Dr':''}. {recon===0?'No unmatched recorded funds.':'Not a confirmed bank balance.'}</p><p>Historical receipt dates are unknown. Historical commissions and shareholder contributions require confirmation.</p></section>}
    {error&&<p role="alert" className="notice">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {!ready?<p>Accounting requires the reviewed database setup and authorised access. No estimated or demo balances are displayed.</p>:<>
    <nav aria-label="Accounting sections">{[['accounts','Chart of accounts'],['new','New journal'],['journals','Journal entries'],['ledger','General ledger'],['trial','Trial balance']].map(([id,label])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</nav>
    {['accounts','new','ledger','trial'].includes(tab)&&<div className="accounting-visibility"><label><input type="checkbox" checked={showHidden} onChange={e=>setShowHidden(e.target.checked)}/> Show hidden accounts ({hiddenCount})</label><p>{accounts.length-hiddenCount} visible · {hiddenCount} hidden. Visibility is shared across authorised finance users; nothing is deleted.</p></div>}
    {tab==='accounts'&&<><details><summary>Create ledger account</summary><form onSubmit={addAccount} className="accounting-form"><h3>Create ledger account</h3><label>Code<input required value={account.code} onChange={e=>setAccount(a=>({...a,code:e.target.value}))} placeholder="1000-001"/></label><label>Name<input required maxLength={100} value={account.name} onChange={e=>setAccount(a=>({...a,name:e.target.value}))}/></label><label>Type<select value={account.account_type} onChange={e=>setAccount(a=>({...a,account_type:e.target.value,parent_code:''}))}>{types.map(t=><option key={t}>{t}</option>)}</select></label><label>Parent account (optional)<select value={account.parent_code} onChange={e=>setAccount(a=>({...a,parent_code:e.target.value}))}><option value="">None</option>{visibleAccounts.filter(a=>!a.parent_code&&a.account_type===account.account_type).map(a=><option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select></label><button disabled={busy}>Create account</button></form></details>
    {!visibleAccounts.length&&<p>No visible accounts. Turn on Show hidden accounts to restore one.</p>}
    {types.filter(t=>visibleAccounts.some(a=>a.account_type===t)).map(t=><section key={t}><h3>{t.toUpperCase()}</h3>{visibleAccounts.filter(a=>a.account_type===t).map(a=><div className="accounting-account-row" key={a.code}><button className="accounting-account" type="button" onClick={()=>{setSelected(a.code);setTab('ledger');}}><span>{a.code} · {a.name}{a.is_hidden?' (hidden)':''}</span><span>View ledger ›</span></button><button type="button" className="accounting-hide" aria-label={(a.is_hidden?'Restore ':'Hide ')+a.name} disabled={busy} onClick={()=>toggleAccount(a)}>{a.is_hidden?'Show':'Hide'}</button></div>)}</section>)}</>}
    {tab==='new'&&<form className="accounting-form" onSubmit={post}><h3>Post journal</h3><label>Date<input type="date" required max={today()} value={draft.entry_date} onChange={e=>setDraft(d=>({...d,entry_date:e.target.value}))}/></label><label>Description<input required maxLength={300} value={draft.description} onChange={e=>setDraft(d=>({...d,description:e.target.value}))}/></label>{draft.lines.map((l,i)=><fieldset key={i}><legend>Line {i+1}</legend><label>Account<select required value={l.code} onChange={e=>changeLine(i,'code',e.target.value)}><option value="">Select account</option>{accounts.filter(a=>showHidden||!a.is_hidden||a.code===l.code).map(a=><option key={a.code} value={a.code}>{a.code} · {a.name}{a.is_hidden?' (hidden)':''}</option>)}</select></label><div className="accounting-two"><label>Debit<input type="number" min="0" step=".01" value={l.debit} onChange={e=>changeLine(i,'debit',e.target.value)}/></label><label>Credit<input type="number" min="0" step=".01" value={l.credit} onChange={e=>changeLine(i,'credit',e.target.value)}/></label></div>{draft.lines.length>2&&<button type="button" onClick={()=>setDraft(d=>({...d,lines:d.lines.filter((_,n)=>n!==i)}))}>Remove line</button>}</fieldset>)}<button type="button" disabled={draft.lines.length>=100} onClick={()=>setDraft(d=>({...d,lines:[...d.lines,line()]}))}>+ Add line</button><p>Debit MVR {money(debits)} · Credit MVR {money(credits)} · {balanced?'Balanced':'Not ready to post'}</p><button disabled={!balanced||busy}>Post journal</button></form>}
    {tab==='journals'&&<section><h3>Posted journal entries</h3>{!entries.length&&<p>No posted journals.</p>}{[...entries].reverse().map(e=><details key={e.id}><summary>{e.entry_date} · {e.description} {e.source_kind?' · Automatic':''} {reversed.has(e.id)?' · Reversed':e.reversal_of?' · Reversal':''}</summary><p>Entry ID: {e.id}</p>{e.source_kind&&<p>Source: {e.source_kind.replaceAll('_',' ')} · {e.source_id} · Revision {e.source_revision}</p>}<p>Posted by: {e.posted_by||'System automation'} · {new Date(e.posted_at).toLocaleString('en-GB',{timeZone:'Indian/Maldives'})}</p><div className="accounting-table"><table><thead><tr><th>Account</th><th>Debit</th><th>Credit</th></tr></thead><tbody>{e.lines.map((l,i)=><tr key={i}><td>{l.code} · {accountMap[l.code]?.name}</td><td>{money(cents(l.debit))}</td><td>{money(cents(l.credit))}</td></tr>)}</tbody></table></div>{!e.source_kind&&!e.reversal_of&&!reversed.has(e.id)&&<button type="button" disabled={busy} onClick={()=>reverse(e)}>Reverse entry</button>}</details>)}</section>}
    {tab==='ledger'&&<section><h3>General ledger</h3><label>Ledger account<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose account</option>{accounts.filter(a=>showHidden||!a.is_hidden||a.code===selected).map(a=><option key={a.code} value={a.code}>{a.code} · {a.name}{a.is_hidden?' (hidden)':''}</option>)}</select></label>{selected&&<><p><strong>Balance: MVR {money(Math.abs(running))} {running<0?'Cr':running>0?'Dr':''}</strong></p>{ledgerCodes.size>1&&<p>Includes all subaccounts. Select an individual account to see its own activity.</p>}<div className="accounting-table"><table><thead><tr><th>Date / description</th><th>Debit</th><th>Credit</th><th>Balance (Dr/Cr)</th></tr></thead><tbody>{ledger.map(({e,l,running:r},i)=><tr key={e.id+i}><td>{e.entry_date} · {e.description}{ledgerCodes.size>1&&<small style={{display:'block',marginTop:4}}>{accountMap[l.code]?.name||l.code}</small>}</td><td>{money(cents(l.debit))}</td><td>{money(cents(l.credit))}</td><td>{money(Math.abs(r))} {r<0?'Cr':r>0?'Dr':''}</td></tr>)}</tbody></table></div>{!ledger.length&&<p>No posted activity in this account.</p>}</>}</section>}
    {tab==='trial'&&<section><h3>Trial balance</h3><p>All posted dates · MVR. Direct balances only, to avoid counting subaccounts twice. Hidden accounts with non-zero balances remain included.</p><label style={{display:'flex',alignItems:'center',gap:8}}><input style={{width:'auto'}} type="checkbox" checked={hideZero} onChange={e=>setHideZero(e.target.checked)}/> Hide zero balances</label>{hideZero&&!accounts.some(a=>{const t=totals[a.code];return t&&t.debit!==t.credit;})&&<p>No non-zero balances.</p>}<div className="accounting-table trial-balance-table"><table><thead><tr><th>Account</th><th>Debit balance</th><th>Credit balance</th></tr></thead><tbody>{trialAccounts.map(a=>{const t=totals[a.code]||{debit:0,credit:0};const b=t.debit-t.credit;return <tr key={a.code}><td>{a.code} · {a.name}{a.is_hidden?' (hidden)':''}</td><td>{money(Math.max(b,0))}</td><td>{money(Math.max(-b,0))}</td></tr>})}</tbody><tfoot><tr><th>Total</th><th>{money(Object.values(totals).reduce((n,x)=>n+Math.max(x.debit-x.credit,0),0))}</th><th>{money(Object.values(totals).reduce((n,x)=>n+Math.max(x.credit-x.debit,0),0))}</th></tr></tfoot></table></div><p>{debitTotal===creditTotal?'Balanced':'Out of balance — investigate'}. Journal activity: MVR {money(debitTotal)} debit / {money(creditTotal)} credit.</p></section>}
    </>}
  </section>;
}