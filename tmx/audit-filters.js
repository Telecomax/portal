// KM Odometer Audit filters (PM/Admin page and Finance page):
// - Engineer / Driver / Project / Paid By lists: alphabetical, several names can be ticked.
//   The chosen names are kept in the original input joined by "|".
// - Date filter: one or more months, or a date range ("2026-12-01..2026-12-15").
// - Newest first / Oldest first toggle for the results.
// The pickers themselves live in /tmx/ui/pickers.js.
(function(){
 const pm=!!document.getElementById('eng');
 const groups={
  '':pm?{engineer:'eng',driver:'drv',project:'proj',paidBy:'paidBy',month:'month',apply:'auditApply'}
       :{engineer:'engineer',driver:'driver',project:'project',paidBy:'paidBy',month:'month',apply:'apply'},
  's':pm?{engineer:'sEng',driver:'sDrv',project:'sProj',paidBy:'sPaidBy',month:'sMonth',apply:'sApply'}
        :{engineer:'sEngineer',driver:'sDriver',project:'sProject',paidBy:'sPaidBy',month:'sMonth',apply:'sApply'}
 };
 const KINDS=['engineer','driver','project','paidBy'];
 const NOUN={engineer:'engineers',driver:'drivers',project:'projects',paidBy:'payers'};
 const $=id=>document.getElementById(id);
 const low=v=>String(v||'').trim().toLowerCase();
 const picked=v=>String(v||'').split('|').map(x=>x.trim()).filter(Boolean);
 const sorted=a=>{const seen=new Map();for(const x of a){const t=String(x||'').trim();if(t&&!seen.has(t.toLowerCase()))seen.set(t.toLowerCase(),t)}
  return [...seen.values()].sort((x,y)=>x.localeCompare(y,'en',{sensitivity:'base'}))};

 // Date filter value: "2026-12,2026-11" (months) or "2026-12-01..2026-12-15" (range).
 function period(v){
  const s=String(v||'').trim();
  if(s.includes('..')){const [from,to]=s.split('..');return {from:from||'',to:to||'',months:[]}}
  return {months:s.split(',').map(x=>x.trim()).filter(Boolean),from:'',to:''};
 }
 function inPeriod(date,p){
  date=String(date||'');
  if(p.from||p.to)return !!date&&(!p.from||date>=p.from)&&(!p.to||date<=p.to);
  return !p.months.length||p.months.includes(date.slice(0,7));
 }

 // Related lists: each list only shows names that appear together with the other choices.
 // Admin/PM audit only: Trip Type and Statics (with / without static hours) dropdowns.
 const SELECTS={tripType:'auditTripType',statics:'auditStatics'};
 function context(prefix){
  const g=groups[prefix],q={};
  for(const k of KINDS)q[k]=picked($(g[k])?.value).map(low);
  for(const [k,id] of Object.entries(SELECTS))q[k]=pm&&prefix===''?low($(id)?.value):'';
  q.period=period($(g.month)?.value);return q;
 }
 function matching(prefix,except){
  const q=context(prefix),all=pm?combos:filterCombos;
  return all.filter(c=>{
   if(!inPeriod(c.date||c.month,q.period))return false;
   for(const k of KINDS)if(k!==except&&q[k].length&&!q[k].includes(low(c[k])))return false;
   for(const k of Object.keys(SELECTS))if(k!==except&&q[k]&&low(c[k]||(k==='tripType'?'normal':''))!==q[k])return false;
   return true;
  });
 }
 function options(kind,prefix){
  const q=context(prefix),payers=pm?engineers:configEngineers;
  const rows=matching(prefix,kind);
  if(kind==='paidBy'){
   const narrowed=q.period.months.length||q.period.from||q.period.to||['engineer','driver','project'].some(k=>q[k].length)||q.tripType||q.statics;
   if(!narrowed)return sorted(payers);
   const ok=new Set(rows.map(c=>low(c.paidBy)));return sorted(payers.filter(e=>ok.has(low(e))));
  }
  return sorted(rows.map(c=>c[kind]));
 }
 function tidy(changed,prefix){
  const g=groups[prefix];
  for(const k of KINDS){
   if(k===changed)continue;const el=$(g[k]);if(!el)continue;const vals=picked(el.value);if(!vals.length)continue;
   const ok=new Set(options(k,prefix).map(low)),keep=vals.filter(v=>ok.has(low(v)));
   if(keep.length!==vals.length)el.value=keep.join('|');
  }
 }
 // The two dropdowns only offer choices that exist with the other filters (others are greyed out).
 function markSelects(){
  if(!pm)return;
  for(const [k,id] of Object.entries(SELECTS)){
   const el=$(id);if(!el)continue;
   const have=new Set(matching('',k).map(c=>low(c[k]||(k==='tripType'?'normal':''))));
   for(const o of el.options)if(o.value)o.disabled=!have.has(o.value)&&o.value!==el.value;
  }
 }
 // Replace the page's single-choice versions (they are called by name from the page code).
 if(pm){relCtx=context;related=options;refreshRelated=tidy;v8311MonthRelation=p=>tidy(null,p||'')}
 else{relationContext=context;relationalOptions=options;sanitizeRelational=tidy;v8311FinanceMonthRelation=p=>tidy(null,p||'')}

 // Newest / oldest first. The choice is sent with each trip request.
 const SORTED=new Set(['adminTrips','financeTrips','adminApprovedSummary','financeSummary']);
 const loaded={};
 const original=post;
 post=function(action,extra={}){
  if(SORTED.has(action)){loaded[action.includes('Summary')?'s':'']=true;extra={...extra,sortOrder:TMXPick.getOrder()}}
  return original.call(this,action,extra);
 };

 // The old month picker must not take these inputs; the page's clear (×) buttons are added first.
 for(const g of Object.values(groups)){const m=$(g.month);if(m)m.dataset.mmReady='1'}
 function boot(){
  for(const [prefix,g] of Object.entries(groups)){
   for(const k of KINDS){
    const el=$(g[k]);if(!el)continue;
    // The page still wires its old suggestion box; it stays hidden.
    el.closest('.search')?.querySelector('.opts')?.classList.add('tmx-pick-hidden');
    TMXPick.multi(el,{noun:NOUN[k],options:()=>options(k,prefix),onChange:()=>tidy(k,prefix)});
   }
   const m=$(g.month);
   if(m){
    const title=m.closest('div')?.parentElement?.querySelector('label');
    if(title&&/month/i.test(title.textContent))title.textContent='Date';
    TMXPick.period(m,{onChange:()=>tidy(null,prefix)});
   }
   if(pm&&prefix===''){
    for(const id of Object.values(SELECTS)){const el=$(id);if(!el)continue;
     el.addEventListener('change',()=>{tidy(null,'');markSelects()});
     el.addEventListener('mousedown',markSelects);el.addEventListener('focus',markSelects);el.addEventListener('keydown',markSelects);}
   }
   const apply=$(g.apply);
   if(apply)TMXPick.order(apply,{onChange:()=>{if(loaded[prefix])apply.click()}});
  }
 }
 // Deferred script: build after the page's own DOMContentLoaded set-up (clear buttons etc.).
 if(document.readyState==='complete')boot();else document.addEventListener('DOMContentLoaded',boot);
})();
