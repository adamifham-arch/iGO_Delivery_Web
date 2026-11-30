export function buildReports(accounts,journals,from,to){
 const byCode=Object.fromEntries(accounts.map(a=>[a.code,a]));
 const cash=new Set(['1000','1010','1020']);
 for(let change=true;change;){change=false;for(const a of accounts)if(a.parent_code&&cash.has(a.parent_code)&&!cash.has(a.code)){cash.add(a.code);change=true;}}
 const net=l=>Math.round(Number(l.debit||0)*100)-Math.round(Number(l.credit||0)*100);
 const before=journals.filter(j=>j.entry_date<from), period=journals.filter(j=>j.entry_date>=from&&j.entry_date<=to), end=journals.filter(j=>j.entry_date<=to);
 const sum=(js,predicate)=>js.reduce((s,j)=>s+j.lines.reduce((n,l)=>n+(predicate(l)?net(l):0),0),0);
 const row=(label,amount,js=[],codes=null)=>({label,amount,ids:js.map(j=>j.id),codes});
 const byType=(js,t,sign=1)=>sum(js,l=>byCode[l.code]?.account_type===t)*sign;
 const accountRows=(js,t,sign=1,pred=()=>true)=>accounts.filter(a=>a.account_type===t&&pred(a)).map(a=>row(a.name,sum(js,l=>l.code===a.code)*sign,js.filter(j=>j.lines.some(l=>l.code===a.code)),[a.code])).filter(r=>r.amount!==0);
 const total=(label,amount,js=[],codes=null)=>({...row(label,amount,js,codes),total:true});
 const section=(title,rows)=>({title,rows});
 const direct=a=>['5000','5010'].includes(a.code)||a.parent_code==='5000';
 const revenue=byType(period,'revenue',-1),cost=byType(period,'expense'),profit=revenue-cost;
 const directCost=accountRows(period,'expense',1,direct).reduce((n,r)=>n+r.amount,0);
 const asset=byType(end,'asset'),liability=byType(end,'liability',-1),postedEquity=byType(end,'equity',-1),earned=byType(end,'revenue',-1)-byType(end,'expense');
 const openingEquity=byType(before,'equity',-1)+byType(before,'revenue',-1)-byType(before,'expense');
 const cashOpening=sum(before,l=>cash.has(l.code)),cashClosing=sum(end,l=>cash.has(l.code));
 const flow={Operating:[],Investing:[],Financing:[],Unclassified:[]};
 const classify=(j)=>{
   if(j.source_kind==='cod_reclass')return 'Operating';
   const others=j.lines.filter(l=>!cash.has(l.code)&&net(l)!==0).map(l=>byCode[l.code]);
   if(!others.length)return 'Unclassified';
   const groups=new Set(others.map(a=>{
     if(!a)return 'Unclassified';
     if(a.account_type==='equity')return 'Financing';
     if(a.code==='1060'||a.parent_code==='1060')return 'Investing';
     if(a.account_type==='revenue'||a.account_type==='expense'||['1100','1030','2000','2010','2020','2030','2040','2050','2100','2200','2300','1050','1200','1040'].includes(a.code))return 'Operating';
     return 'Unclassified';
   }));
   return groups.size===1?[...groups][0]:'Unclassified';
 };
 for(const j of period){const delta=sum([j],l=>cash.has(l.code));if(delta)flow[classify(j)].push({j,delta});}
 const flowRows=Object.entries(flow).map(([name,items])=>{
   const positive=items.filter(x=>x.delta>0),negative=items.filter(x=>x.delta<0);
   return section(name,[row('Cash inflows',positive.reduce((n,x)=>n+x.delta,0),positive.map(x=>x.j),[...cash]),row('Cash outflows',-negative.reduce((n,x)=>n+x.delta,0),negative.map(x=>x.j),[...cash]),total('Net '+name.toLowerCase()+' cash flow',items.reduce((n,x)=>n+x.delta,0),items.map(x=>x.j),[...cash])]);
 });
 const equityMovements=accountRows(period,'equity',-1);
 const reports={
 cashflow:[section('Opening cash',[total('Opening company funds',cashOpening,before,[...cash])]),...flowRows,section('Closing cash',[total('Net movement',cashClosing-cashOpening,period,[...cash]),total('Closing company funds',cashClosing,end,[...cash]),row('Of which BAIRUHA bank',sum(end,l=>l.code==='1000-BAIRUHA'),end.filter(j=>j.lines.some(l=>l.code==='1000-BAIRUHA')),['1000-BAIRUHA']),row('Of which pending reconciliation',sum(end,l=>l.code==='1000-RECON'),end.filter(j=>j.lines.some(l=>l.code==='1000-RECON')),['1000-RECON'])])],
 balance:[section('Assets',[...accountRows(end,'asset'),total('Total assets',asset,end)]),section('Liabilities',[...accountRows(end,'liability',-1),total('Total liabilities',liability,end)]),section('Equity',[...accountRows(end,'equity',-1),row('Cumulative earnings not yet closed',earned,end.filter(j=>j.lines.some(l=>['revenue','expense'].includes(byCode[l.code]?.account_type)))),total('Total equity',postedEquity+earned,end),total('Liabilities + equity',liability+postedEquity+earned,end),total('Balance sheet difference',asset-liability-postedEquity-earned,end)])],
 income:[section('Revenue',[...accountRows(period,'revenue',-1),total('Total revenue',revenue,period)]),section('Direct delivery costs',[...accountRows(period,'expense',1,direct),total('Direct costs',directCost,period)]),section('Gross result',[total('Gross profit',revenue-directCost,period)]),section('Other expenses',[...accountRows(period,'expense',1,a=>!direct(a)),total('Other expenses',cost-directCost,period)]),section('Net result',[total('Total expenses',cost,period),total('Provisional net profit / loss',profit,period)])],
 equity:[section('Equity movement',[total('Opening equity',openingEquity,before),...equityMovements,row('Period profit / loss',profit,period),total('Closing equity',postedEquity+earned,end)])],
 reconciliation:[section('Cash ledger balances',[...accounts.filter(a=>cash.has(a.code)).map(a=>row(a.name,sum(end,l=>l.code===a.code),end.filter(j=>j.lines.some(l=>l.code===a.code)),[a.code])).filter(r=>r.amount!==0||r.codes[0]==='1000-RECON'),total('Total company funds',cashClosing,end,[...cash])])],
 payables:[section('Recorded liability balances (not aged)',[...accountRows(end,'liability',-1),total('Total liabilities',liability,end)])]
 };
 return {reports,metrics:{revenue,cost,profit,asset,liability,equity:postedEquity+earned,cashOpening,cashClosing,bank:sum(end,l=>l.code==='1000-BAIRUHA'),recon:sum(end,l=>l.code==='1000-RECON'),directCost},cashCodes:[...cash]};
}
