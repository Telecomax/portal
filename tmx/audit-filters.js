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
 // Admin/PM audit only: Status, Trip Type and Statics pickers (several can be ticked, like the names).
 const TYPE_NAMES={normal:'Normal Trip',engineer_only:'Engineer Only',unlocated_car:'Unlocated car',item_transfer:'Driver Only'};
 const EXTRA={
  status:{id:'auditStatus',noun:'statuses',of:c=>c.status||'Pending'},
  tripType:{id:'auditTripType',noun:'trip types',of:c=>TYPE_NAMES[c.tripType||'normal']||c.tripType},
  statics:{id:'auditStatics',noun:'statics',allText:'Both',of:c=>c.statics==='with'?'With static hours':'No static hours'},
 };
 const extraOn=prefix=>pm&&prefix==='';
 function context(prefix){
  const g=groups[prefix],q={};
  for(const k of KINDS)q[k]=picked($(g[k])?.value).map(low);
  for(const [k,e] of Object.entries(EXTRA))q[k]=extraOn(prefix)?picked($(e.id)?.value).map(low):[];
  q.period=period($(g.month)?.value);return q;
 }
 function matching(prefix,except){
  const q=context(prefix),all=pm?combos:filterCombos;
  return all.filter(c=>{
   if(!inPeriod(c.date||c.month,q.period))return false;
   for(const k of KINDS)if(k!==except&&q[k].length&&!q[k].includes(low(c[k])))return false;
   for(const [k,e] of Object.entries(EXTRA))if(k!==except&&q[k].length&&!q[k].includes(low(e.of(c))))return false;
   return true;
  });
 }
 function options(kind,prefix){
  const q=context(prefix),payers=pm?engineers:configEngineers;
  const rows=matching(prefix,kind);
  if(EXTRA[kind])return sorted(rows.map(EXTRA[kind].of));
  if(kind==='paidBy'){
   const narrowed=q.period.months.length||q.period.from||q.period.to||['engineer','driver','project'].some(k=>q[k].length)||['status','tripType','statics'].some(k=>q[k].length);
   if(!narrowed)return sorted(payers);
   const ok=new Set(rows.map(c=>low(c.paidBy)));return sorted(payers.filter(e=>ok.has(low(e))));
  }
  return sorted(rows.map(c=>c[kind]));
 }
 function tidy(changed,prefix){
  const g=groups[prefix];
  for(const k of [...KINDS,...(extraOn(prefix)?Object.keys(EXTRA):[])]){
   if(k===changed)continue;const el=$(EXTRA[k]&&extraOn(prefix)?EXTRA[k].id:g[k]);if(!el)continue;const vals=picked(el.value);if(!vals.length)continue;
   const ok=new Set(options(k,prefix).map(low)),keep=vals.filter(v=>ok.has(low(v)));
   if(keep.length!==vals.length)el.value=keep.join('|');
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
   if(extraOn(prefix))for(const [k,e] of Object.entries(EXTRA)){const el=$(e.id);if(el)TMXPick.multi(el,{noun:e.noun,allText:e.allText,options:()=>options(k,prefix),onChange:()=>tidy(k,prefix)})}
   const apply=$(g.apply);
   if(apply)TMXPick.order(apply,{onChange:()=>{if(loaded[prefix])apply.click()}});
  }
 }
 // Deferred script: build after the page's own DOMContentLoaded set-up (clear buttons etc.).
 if(document.readyState==='complete')boot();else document.addEventListener('DOMContentLoaded',boot);
})();
