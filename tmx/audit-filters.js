// KM Odometer Audit filters (PM/Admin page and Finance page):
// - Engineer / Driver / Project / Paid By lists: alphabetical, several names can be ticked.
//   The chosen names are kept in the original input joined by "|".
// - Date filter: one or more months, or a date range ("2026-12-01..2026-12-15").
// - Newest first / Oldest first toggle for the results.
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
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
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
 function context(prefix){
  const g=groups[prefix],q={};
  for(const k of KINDS)q[k]=picked($(g[k])?.value).map(low);
  q.period=period($(g.month)?.value);return q;
 }
 function options(kind,prefix){
  const q=context(prefix),all=pm?combos:filterCombos,payers=pm?engineers:configEngineers;
  const rows=all.filter(c=>{
   if(!inPeriod(c.date||c.month,q.period))return false;
   for(const k of KINDS)if(k!==kind&&q[k].length&&!q[k].includes(low(c[k])))return false;
   return true;
  });
  if(kind==='paidBy'){
   const narrowed=q.period.months.length||q.period.from||q.period.to||['engineer','driver','project'].some(k=>q[k].length);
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
 // Replace the page's single-choice versions (they are called by name from the page code).
 if(pm){relCtx=context;related=options;refreshRelated=tidy;v8311MonthRelation=p=>tidy(null,p||'')}
 else{relationContext=context;relationalOptions=options;sanitizeRelational=tidy;v8311FinanceMonthRelation=p=>tidy(null,p||'')}

 // Keep the custom display in step when page code sets input.value directly (e.g. Clear).
 function watch(inp,cb){
  const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  Object.defineProperty(inp,'value',{configurable:true,get(){return d.get.call(this)},set(v){d.set.call(this,v);cb()}});
 }
 const pops=new Set();
 function closeAll(except){pops.forEach(p=>{if(p!==except)p.classList.remove('open')})}
 document.addEventListener('click',()=>closeAll());

 function multi(inp,kind,prefix){
  const holder=inp.closest('.search')||inp.parentElement;
  inp.style.display='none';
  // The page still wires its old suggestion box; it stays hidden.
  holder.querySelector('.opts')?.classList.add('tmx-pick-hidden');
  holder.classList.add('tmx-mm-wrap');
  const show=document.createElement('button');show.type='button';show.className='input tmx-mm-input tmx-pick';
  const pop=document.createElement('div');pop.className='tmx-mm-pop tmx-pick-pop';pops.add(pop);
  inp.after(show,pop);
  let search='';
  function label(){
   const v=picked(inp.value);
   show.textContent=!v.length?'All '+NOUN[kind]:v.length<=2?v.join(', '):v[0]+' + '+(v.length-1)+' more';
   show.title=v.join('\n');show.classList.toggle('has-value',v.length>0);
  }
  function set(vals){inp.value=sorted(vals).join('|');tidy(kind,prefix);inp.dispatchEvent(new Event('change',{bubbles:true}))}
  function draw(){
   const chosen=picked(inp.value),on=new Set(chosen.map(low));
   const list=sorted([...chosen,...options(kind,prefix)]).filter(x=>!search||low(x).includes(low(search)));
   pop.querySelector('.tmx-mm-list').innerHTML=list.map(x=>'<label class="tmx-mm-item"><input type="checkbox" value="'+esc(x)+'" '+(on.has(low(x))?'checked':'')+'><span>'+esc(x)+'</span></label>').join('')||'<div class="tmx-pick-none">No related matches</div>';
   pop.querySelector('.tmx-pick-count').textContent=chosen.length?chosen.length+' selected':'';
  }
  pop.innerHTML='<input type="text" class="tmx-pick-search" placeholder="Search '+NOUN[kind]+'…" autocomplete="off">'+
   '<div class="tmx-mm-head"><span class="tmx-pick-count"></span><span><button type="button" class="tmx-mm-btn pk-all">Select shown</button> <button type="button" class="tmx-mm-btn pk-clear">Clear</button></span></div>'+
   '<div class="tmx-mm-list"></div><div class="tmx-mm-actions"><button type="button" class="tmx-mm-btn primary pk-done">Done</button></div>';
  const box=pop.querySelector('.tmx-pick-search');
  box.oninput=()=>{search=box.value;draw()};
  pop.addEventListener('click',e=>e.stopPropagation());
  pop.addEventListener('change',e=>{
   if(!e.target.matches('.tmx-mm-list input'))return;
   const vals=picked(inp.value).filter(v=>low(v)!==low(e.target.value));
   if(e.target.checked)vals.push(e.target.value);set(vals);draw();
  });
  pop.querySelector('.pk-all').onclick=()=>{set([...picked(inp.value),...[...pop.querySelectorAll('.tmx-mm-list input')].map(x=>x.value)]);draw()};
  pop.querySelector('.pk-clear').onclick=()=>{set([]);draw()};
  pop.querySelector('.pk-done').onclick=()=>pop.classList.remove('open');
  show.onclick=e=>{e.stopPropagation();closeAll(pop);const open=!pop.classList.contains('open');pop.classList.toggle('open',open);if(open){search='';box.value='';draw();box.focus()}};
  watch(inp,label);inp.addEventListener('input',label);label();
 }

 const monthName=v=>{const [y,m]=v.split('-').map(Number);return new Date(y,m-1,1).toLocaleString('en',{month:'short',year:'numeric'})};
 const dayName=v=>v?new Date(v+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 function dates(inp,prefix){
  inp.dataset.mmReady='1';inp.style.display='none';
  const title=inp.closest('.field,div')?.parentElement?.querySelector('label')||inp.closest('.field')?.querySelector('label');
  if(title&&/month/i.test(title.textContent))title.textContent='Date';
  const wrap=document.createElement('div');wrap.className='tmx-mm-wrap';inp.before(wrap);wrap.append(inp);
  const show=document.createElement('button');show.type='button';show.className='input tmx-mm-input tmx-pick';
  const pop=document.createElement('div');pop.className='tmx-mm-pop tmx-pick-pop tmx-period-pop';pops.add(pop);
  wrap.append(show,pop);
  let mode='months';
  function label(){
   const p=period(inp.value);
   show.textContent=p.from||p.to?(p.from?dayName(p.from):'Start')+' → '+(p.to?dayName(p.to):'Today')
    :!p.months.length?'All dates':p.months.length<=2?p.months.map(monthName).join(', '):p.months.length+' months';
   show.classList.toggle('has-value',!!(p.from||p.to||p.months.length));
  }
  function draw(){
   const p=period(inp.value),sel=new Set(p.months),list=[],d=new Date();d.setDate(1);d.setMonth(d.getMonth()+1);
   for(let i=0;i<40;i++){list.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'));d.setMonth(d.getMonth()-1)}
   pop.innerHTML='<div class="tmx-period-tabs"><button type="button" data-mode="months" class="tmx-mm-btn'+(mode==='months'?' primary':'')+'">Months</button><button type="button" data-mode="range" class="tmx-mm-btn'+(mode==='range'?' primary':'')+'">Date range</button></div>'+
    (mode==='months'
     ?'<div class="tmx-mm-list">'+list.map(v=>'<label class="tmx-mm-item"><input type="checkbox" value="'+v+'" '+(sel.has(v)?'checked':'')+'><span>'+monthName(v)+'</span></label>').join('')+'</div>'
     :'<div class="tmx-period-quick"><button type="button" class="tmx-mm-btn" data-q="7">Last 7 days</button><button type="button" class="tmx-mm-btn" data-q="30">Last 30 days</button><button type="button" class="tmx-mm-btn" data-q="this">This month</button><button type="button" class="tmx-mm-btn" data-q="last">Last month</button></div>'+
      '<label class="tmx-period-field">From<input type="date" class="pd-from" value="'+esc(p.from)+'"></label><label class="tmx-period-field">To<input type="date" class="pd-to" value="'+esc(p.to)+'"></label>')+
    '<div class="tmx-mm-actions"><button type="button" class="tmx-mm-btn pd-clear">Clear</button><button type="button" class="tmx-mm-btn pd-cancel">Cancel</button><button type="button" class="tmx-mm-btn primary pd-done">Done</button></div>';
  }
  function set(v){inp.value=v;tidy(null,prefix);inp.dispatchEvent(new Event('change',{bubbles:true}));pop.classList.remove('open')}
  pop.addEventListener('click',e=>{
   e.stopPropagation();const b=e.target.closest('button');if(!b)return;
   if(b.dataset.mode){mode=b.dataset.mode;draw();return}
   if(b.dataset.q){
    const t=new Date();let from,to=iso(t);
    if(b.dataset.q==='this')from=iso(new Date(t.getFullYear(),t.getMonth(),1));
    else if(b.dataset.q==='last'){from=iso(new Date(t.getFullYear(),t.getMonth()-1,1));to=iso(new Date(t.getFullYear(),t.getMonth(),0))}
    else from=iso(new Date(t.getFullYear(),t.getMonth(),t.getDate()-Number(b.dataset.q)+1));
    pop.querySelector('.pd-from').value=from;pop.querySelector('.pd-to').value=to;return;
   }
   if(b.classList.contains('pd-clear'))return set('');
   if(b.classList.contains('pd-cancel'))return pop.classList.remove('open');
   if(b.classList.contains('pd-done')){
    if(mode==='months')return set([...pop.querySelectorAll('.tmx-mm-list input:checked')].map(x=>x.value).sort().reverse().join(','));
    let from=pop.querySelector('.pd-from').value,to=pop.querySelector('.pd-to').value;
    if(from&&to&&from>to)[from,to]=[to,from];
    return set(from||to?from+'..'+to:'');
   }
  });
  show.onclick=e=>{e.stopPropagation();closeAll(pop);const open=!pop.classList.contains('open');if(open){mode=period(inp.value).from||period(inp.value).to?'range':'months';draw()}pop.classList.toggle('open',open)};
  watch(inp,label);inp.addEventListener('input',label);label();
 }

 // Newest / oldest first. The choice is sent with each trip request and remembered.
 const SORTED=new Set(['adminTrips','financeTrips','adminApprovedSummary','financeSummary']);
 const order=()=>{try{return localStorage.getItem('tmx.audit.order')==='oldest'?'oldest':'newest'}catch{return 'newest'}};
 const loaded={};
 const original=post;
 post=function(action,extra={}){
  if(SORTED.has(action)){loaded[action.includes('Summary')?'s':'']=true;extra={...extra,sortOrder:order()}}
  return original.call(this,action,extra);
 };
 function sortButton(prefix){
  const apply=$(groups[prefix].apply);if(!apply)return;
  const b=document.createElement('button');b.type='button';b.className='btn tmx-order';
  const sync=()=>{b.textContent=order()==='oldest'?'↑ Oldest first':'↓ Newest first';b.title='Click to show '+(order()==='oldest'?'newest':'oldest')+' first'};
  b.onclick=()=>{try{localStorage.setItem('tmx.audit.order',order()==='oldest'?'newest':'oldest')}catch{}
   document.querySelectorAll('.tmx-order').forEach(x=>x.dispatchEvent(new Event('tmx-sync')));if(loaded[prefix])apply.click()};
  b.addEventListener('tmx-sync',sync);sync();apply.after(' ',b);
 }

 // The old month picker must not take these inputs; the page's clear (×) buttons are added first.
 for(const g of Object.values(groups)){const m=$(g.month);if(m)m.dataset.mmReady='1'}
 function boot(){
  for(const [prefix,g] of Object.entries(groups)){
   for(const k of KINDS){const el=$(g[k]);if(el)multi(el,k,prefix)}
   const m=$(g.month);if(m)dates(m,prefix);
   sortButton(prefix);
  }
 }
 // Deferred script: build after the page's own DOMContentLoaded set-up (clear buttons etc.).
 if(document.readyState==='complete')boot();else document.addEventListener('DOMContentLoaded',boot);
})();
