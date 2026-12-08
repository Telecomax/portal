// Custody Review / Transfers filters (PM and Finance pages):
// - Engineer / Project / Status: A–Z lists, several can be ticked (stored joined by "|").
// - Receipt Review: Newest first / Oldest first toggle.
// - Transfers tab: several engineers, a date filter (months or range) and newest/oldest for batches.
(function(){
 if(!window.TMXPick)return;
 const P=TMXPick,low=P.low,picked=P.picked,$=id=>document.getElementById(id);
 const STATUSES=['Pending','Approved','Rejected','Needs Clarification'];
 const IDS={engineer:'fEngineer',project:'fProject',status:'fStatus'};
 const NOUN={engineer:'engineers',project:'projects',status:'statuses'};
 const combos=()=>{
  try{if(typeof pmFilterCombos!=='undefined'&&pmFilterCombos.length)return pmFilterCombos}catch{}
  try{if(typeof financeFilterCombos!=='undefined'&&financeFilterCombos.length)return financeFilterCombos}catch{}
  return null;
 };
 const statusOf=r=>String(r.status??r.pmStatus??r.pm??'Pending')||'Pending';
 function context(){
  const q={};for(const k of Object.keys(IDS))q[k]=picked($(IDS[k])?.value).filter(v=>low(v)!=='all').map(low);
  q.from=$('fFrom')?.value||'';q.to=$('fTo')?.value||'';return q;
 }
 function related(kind){
  if(kind==='status')return STATUSES;
  const q=context(),source=combos()||(typeof allRows!=='undefined'?allRows:[]);
  return P.sorted(source.filter(r=>{
   if(q.from&&String(r.date||'')<q.from)return false;
   if(q.to&&String(r.date||'')>q.to)return false;
   if(kind!=='engineer'&&q.engineer.length&&!q.engineer.includes(low(r.engineer)))return false;
   if(kind!=='project'&&q.project.length&&!q.project.includes(low(r.project)))return false;
   if(combos()&&q.status.length&&!q.status.includes(low(statusOf(r))))return false;
   return true;
  }).map(r=>r[kind]).filter(v=>v&&!/^(All|AllAll|Non SelectedAll)$/i.test(String(v))));
 }
 function tidy(changed){
  for(const k of ['engineer','project']){
   if(k===changed)continue;const el=$(IDS[k]);if(!el)continue;const vals=picked(el.value);if(!vals.length)continue;
   const ok=new Set(related(k).map(low)),keep=vals.filter(v=>ok.has(low(v)));
   if(keep.length!==vals.length)el.value=keep.join('|');
  }
 }
 // Replace the page's single-choice versions (called by name from the page code).
 if(typeof pmRelated==='function'){pmCtx=context;pmRelated=related;refreshPmRelations=c=>tidy(c)}
 if(typeof financeRelated==='function'){financeFilterContext=context;financeRelated=related;refreshFinanceRelations=c=>tidy(c)}
 if(typeof applyLocalFilters==='function'){
  applyLocalFilters=function(){
   const q=context();
   shownRows=allRows.filter(x=>(!q.engineer.length||q.engineer.includes(low(x.engineer)))&&(!q.project.length||q.project.includes(low(x.project))));
   renderedCount=0;$('feed').innerHTML='';
   $('feedEmpty').classList.toggle('hidden',shownRows.length!==0);
   renderMore();
  };
 }
 // Newest / oldest is applied where the receipts are read.
 const reviewed=new Set(['getPMExpenses','getFinanceExpenses']);let reviewLoaded=false;
 const originalApi=api;
 api=function(action,data={}){
  if(reviewed.has(action)){reviewLoaded=true;data={...data,filters:{...(data.filters||{}),sortOrder:P.getOrder()}}}
  return originalApi.call(this,action,data);
 };

 // Transfers tab: several engineers + date filter + newest/oldest for transferred batches.
 function transfers(){
  const eng=$('transferEngineerFilter');if(!eng||typeof renderTransferEngineerSummary!=='function')return;
  eng.removeAttribute('list');eng.removeAttribute('oninput');
  const cell=eng.parentElement,dateCell=document.createElement('div');
  dateCell.innerHTML='<label>Date</label><input id="transferPeriod" type="text">';
  cell.after(dateCell);
  const status=()=>$('transferStatusFilter')?.value||'';
  const rerender=()=>renderTransferEngineerSummary(status());
  P.multi(eng,{noun:'engineers',options:()=>(typeof transferViewRows!=='undefined'?transferViewRows:[]).map(x=>x.engineer),onChange:rerender});
  P.period($('transferPeriod'),{onChange:rerender});
  const original=renderTransferEngineerSummary,native=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  renderTransferEngineerSummary=function(s){
   const all=transferViewRows,names=picked(eng.value).map(low),p=P.parsePeriod($('transferPeriod').value),typed=native.get.call(eng);
   transferViewRows=all.filter(x=>(!names.length||names.includes(low(x.engineer)))&&P.inPeriod(x.date||x.transferDate,p));
   native.set.call(eng,'');
   try{original.call(this,s)}finally{transferViewRows=all;native.set.call(eng,typed)}
   if(s==='Transferred'&&P.getOrder()==='oldest'){const body=$('transferEngineerTable');[...body.children].reverse().forEach(r=>body.append(r))}
   if(orderBtn)orderBtn.style.display=s==='Transferred'?'':'none';
  };
  let orderBtn=null;
  const anchor=$('transferApplyBtn')||$('transferStatusFilter');
  if(anchor)orderBtn=P.order(anchor,{onChange:rerender}),orderBtn.style.display=status()==='Transferred'?'':'none';
 }

 function boot(){
  for(const [kind,id] of Object.entries(IDS)){
   const el=$(id);if(!el)continue;
   el.parentElement.querySelectorAll('.search-menu,.dropdown-menu').forEach(m=>m.classList.add('tmx-pick-hidden'));
   P.multi(el,{noun:NOUN[kind],options:()=>related(kind),onChange:()=>{
    tidy(kind);
    if(typeof applyLocalFilters==='function'&&!$('pmApplyFilters')&&!$('financeApplyFilters')){
     if(kind==='status')loadQueue();else applyLocalFilters();
    }
   }});
  }
  const apply=$('pmApplyFilters')||$('financeApplyFilters')||document.querySelector('#reviewTab .refresh button');
  if(apply){
   // Its own row under the filter card, so the filter grid keeps its columns.
   const row=document.createElement('div');row.className='tmx-order-row';const mark=document.createElement('span');row.append(mark);
   (apply.closest('.card')||apply.parentElement).after(row);
   P.order(mark,{onChange:()=>{if(reviewLoaded)apply.click()}});
  }
  transfers();
 }
 if(document.readyState==='complete')boot();else document.addEventListener('DOMContentLoaded',boot);
})();
