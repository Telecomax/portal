// Admin "Edit trip" and "Delete" on the KM Odometer Audit page (PM/Admin), matching the Android app.
// PM keeps the simple "Edit KM". Changes are staged and sent with "Save Changes" like the other edits.
(function(){
 let state=null;try{state=JSON.parse(sessionStorage.getItem('telecomax.web.session.v1')||'null')}catch{}
 const admin=!!state?.user?.roles?.some(r=>r==='admin'||r==='super_admin');
 if(!admin||!document.getElementById('auditList'))return;
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const TYPES=[['normal','Normal Trip'],['engineer_only','Engineer Only'],['unlocated_car','Unlocated car'],['item_transfer','Driver Only']];
 const GOVS=['Alexandria','Assiut','Aswan','Beheira','Beni Suef','Cairo','Dakahlia','Damietta','Fayoum','Gharbia','Giza','Ismailia','Kafr El Sheikh','Luxor','Matrouh','Minya','Monufia','New Valley','North Sinai','Port Said','Qalyubia','Qena','Red Sea','Sharqia','Sohag','South Sinai','Suez'];
 const sortAZ=a=>[...new Set(a.filter(Boolean))].sort((x,y)=>String(x).localeCompare(String(y),'en',{sensitivity:'base'}));
 let cfg=null;
 async function config(){if(!cfg){const c=await post('adminPortalConfig');cfg={drivers:sortAZ(c.drivers||[]),projects:sortAZ(c.projects||[]),vehicles:c.driverVehicles||{}}}return cfg}
 const rowFor=id=>(typeof v830AuditRows!=='undefined'?v830AuditRows:[]).find(t=>String(t.tripId)===String(id));
 const num=v=>{if(v===''||v==null)return null;const n=Number(v);return Number.isFinite(n)?n:null};
 const opts=(list,current)=>sortAZ([...list,current]).map(v=>'<option'+(v===current?' selected':'')+'>'+esc(v)+'</option>').join('');

 // Modal
 const bg=document.createElement('div');bg.className='tmx-edit-bg';bg.innerHTML='<div class="tmx-edit" role="dialog" aria-modal="true" aria-labelledby="tmxEditTitle"><div class="tmx-edit-head"><h3 id="tmxEditTitle"></h3><button type="button" class="tmx-edit-x" aria-label="Close">×</button></div><div class="tmx-edit-body"></div><div class="tmx-edit-err" role="alert"></div><div class="tmx-edit-foot"><button type="button" class="btn tmx-edit-cancel">Cancel</button><button type="button" class="btn primary tmx-edit-ok"></button></div></div>';
 document.body.append(bg);
 let onOk=null;
 const close=()=>{bg.classList.remove('open');onOk=null};
 bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('.tmx-edit-x,.tmx-edit-cancel'))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&bg.classList.contains('open'))close()});
 bg.querySelector('.tmx-edit-ok').onclick=async()=>{const err=bg.querySelector('.tmx-edit-err');err.textContent='';try{if(onOk&&await onOk()!==false)close()}catch(e){err.textContent=e.message}};
 function open(title,ok,html,danger){bg.querySelector('h3').textContent=title;const b=bg.querySelector('.tmx-edit-ok');b.textContent=ok;b.classList.toggle('danger',!!danger);bg.querySelector('.tmx-edit-body').innerHTML=html;bg.querySelector('.tmx-edit-err').textContent='';bg.classList.add('open')}
 const need=(ok,msg)=>{if(!ok)throw Error(msg)};

 async function editTrip(id){
  const t=rowFor(id);if(!t)return toast('Trip not found. Refresh the list.');
  let c;try{c=await config()}catch(e){return toast('Could not load drivers and projects')}
  const s=stagedAudit[id]||{},cur=t.trip_type||'normal',fromEO=cur==='engineer_only';
  const v=(k,fallback)=>s[k]!==undefined?s[k]:fallback;
  const start=v('startKm',fromEO?'':t.startKm),finish=v('finishKm',fromEO?'':t.finishKm);
  open('Edit trip · '+(t.date||'')+' · '+(t.engineer||''),'Stage changes',
   '<label class="tmx-f">Trip type<select data-k="tripType">'+TYPES.map(([k,l])=>'<option value="'+k+'"'+(k===v('tripType',cur)?' selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
   '<p class="tmx-note" data-show="toEO">Engineer Only clears the driver, readings and amount for this trip.</p>'+
   '<div class="tmx-sec" data-show="readings">Odometer</div><div class="tmx-grid" data-show="readings"><label class="tmx-f">Start KM<input data-k="startKm" type="number" min="0" step="any" value="'+esc(start)+'"></label><label class="tmx-f">Finish KM<input data-k="finishKm" type="number" min="0" step="any" value="'+esc(finish)+'"></label></div>'+
   '<div class="tmx-trip" data-show="readings">Trip KM <b data-out="trip">—</b> <span data-out="total"></span></div>'+
   '<div class="tmx-grid" data-show="extra"><label class="tmx-f" data-show="fb">F&amp;B KM<input data-k="forthBack" type="number" min="0" step="any" value="'+esc(v('forthBack',t.forthBack??0))+'"></label><label class="tmx-f">Static hours<input data-k="staticHours" type="number" min="0" max="24" step="any" value="'+esc(v('staticHours',t.staticHours??0))+'"></label></div>'+
   '<div class="tmx-sec" data-show="people">Driver &amp; project</div><div class="tmx-grid" data-show="people"><label class="tmx-f">Driver<select data-k="driver">'+(fromEO?'<option value="">Choose driver</option>':'')+opts(c.drivers,v('driver',fromEO?'':t.driver))+'</select></label><label class="tmx-f" data-show="project">Project<select data-k="project">'+opts(c.projects,v('project',t.projectName))+'</select></label></div>'+
   '<label class="tmx-f" data-show="vehicle">Vehicle<select data-k="vehicle"></select></label>'+
   '<label class="tmx-f" data-show="gov">Driver Working Governorate<select data-k="driverWorkingGovernorate"><option value="">Choose governorate</option>'+GOVS.map(g=>'<option'+(g===v('driverWorkingGovernorate',t.manual_driver_governorate||'')?' selected':'')+'>'+g+'</option>').join('')+'</select></label>',false);
  const body=bg.querySelector('.tmx-edit-body'),f=k=>body.querySelector('[data-k="'+k+'"]');
  function sync(){
   const type=f('tripType').value,changed=type!==cur,eo=type==='engineer_only',special=type==='unlocated_car'||type==='item_transfer',driver=f('driver').value;
   const show={toEO:eo&&changed,readings:!eo,extra:!eo&&!fromEO,fb:!special,people:!eo,project:!fromEO,gov:type==='item_transfer'&&changed,
    vehicle:fromEO&&type==='normal'&&driver&&driver.toLowerCase()!=='rent'};
   body.querySelectorAll('[data-show]').forEach(el=>el.hidden=!show[el.dataset.show]);
   if(show.vehicle){const list=c.vehicles[driver.toLowerCase()]||[],sel=f('vehicle'),was=sel.value||s.vehicle||'';sel.innerHTML='<option value="">Choose vehicle</option>'+list.map(x=>'<option'+(x===was?' selected':'')+'>'+esc(x)+'</option>').join('')}
   const a=num(f('startKm').value),b=num(f('finishKm').value),fb=special?0:(num(f('forthBack').value)||0);
   const trip=a!==null&&b!==null&&b>=a?b-a:null;
   body.querySelector('[data-out="trip"]').textContent=trip===null?'—':+trip.toFixed(2);
   body.querySelector('[data-out="total"]').textContent=trip===null?'':'· Total '+(+(trip+(fromEO?0:fb)).toFixed(2))+' KM';
  }
  body.addEventListener('input',sync);body.addEventListener('change',sync);sync();
  onOk=()=>{
   const type=f('tripType').value,changed=type!==cur,special=type==='unlocated_car'||type==='item_transfer',driver=f('driver').value;
   const a=num(f('startKm').value),b=num(f('finishKm').value),change={};
   const readings=()=>{need(a!==null&&b!==null&&a>=0&&b>=a,'Enter valid readings; Finish KM must be at least Start KM.');change.startKm=a;change.finishKm=b};
   const gov=()=>{const g=f('driverWorkingGovernorate').value;need(GOVS.includes(g),'Choose the Driver Working Governorate.');change.driverWorkingGovernorate=g};
   if(fromEO){
    need(changed,'Choose a new trip type.');need(c.drivers.includes(driver),'Choose a valid driver.');
    if(type!=='normal')need(driver.toLowerCase()!=='rent','Choose the actual driver for this trip type (not Rent).');
    readings();change.tripType=type;change.driver=driver;
    if(type==='normal'&&driver.toLowerCase()!=='rent'){const veh=f('vehicle').value,list=c.vehicles[driver.toLowerCase()]||[];need(veh&&(!list.length||list.includes(veh)),"Choose one of this driver's vehicles.");change.vehicle=veh}
    if(type==='item_transfer')gov();
   }else{
    if(changed){change.tripType=type;if(type==='item_transfer')gov();if(special)need(driver&&driver.toLowerCase()!=='rent','Choose the actual driver for this trip type (not Rent).')}
    if(!(type==='engineer_only'&&changed)){
     readings();
     const fb=special?0:num(f('forthBack').value),h=num(f('staticHours').value);
     need(fb!==null&&fb>=0&&h!==null&&h>=0&&h<=24,'F&B must be zero or more; hours must be between 0 and 24.');
     need(c.drivers.includes(driver)||driver===t.driver,'Choose a valid driver.');
     const project=f('project').value;need(c.projects.includes(project)||project===t.projectName,'Choose a valid project.');
     Object.assign(change,{forthBack:fb,staticHours:h,driver,project});
    }
   }
   // Replace any earlier staged trip edit for this trip, keep review changes (deduction/reject).
   const keep={};for(const k of ['status','deduction','reason'])if(stagedAudit[id]?.[k]!==undefined)keep[k]=stagedAudit[id][k];
   delete stagedAudit[id];stageTrip(id,{...keep,...change});
   const card=auditCard(id);
   if(card){let note=card.querySelector('.tmx-edit-note');if(!note){note=document.createElement('div');note.className='tmx-edit-note';card.querySelector('.audit-actions')?.after(note)}
    note.textContent='Unsaved edit: '+[change.tripType&&('type → '+TYPES.find(x=>x[0]===change.tripType)[1]),change.startKm!==undefined&&('KM '+change.startKm+' → '+change.finishKm),change.forthBack!==undefined&&('F&B '+change.forthBack),change.staticHours!==undefined&&('hours '+change.staticHours),change.driver&&('driver '+change.driver),change.project&&('project '+change.project)].filter(Boolean).join(' · ')}
   toast('Trip edit staged — click Save Changes');
  };
 }

 function deleteTrips(ids){
  const list=ids.map(rowFor).filter(Boolean);
  open(ids.length===1?'Delete trip':'Delete '+ids.length+' trips','Delete',
   '<p>This removes '+(ids.length===1?'the trip':'these trips')+' as if '+(ids.length===1?'it was':'they were')+' never recorded: allowances are removed, the amount spent goes back to the engineer balance, and the next trip\'s KM is recalculated. The trip is archived.</p>'+
   (list.length?'<ul class="tmx-del-list">'+list.slice(0,8).map(t=>'<li>'+esc(t.date)+' · '+esc(t.engineer)+' · '+esc(t.projectName||'')+'</li>').join('')+(list.length>8?'<li>+ '+(list.length-8)+' more</li>':'')+'</ul>':'')+
   '<p class="tmx-note">This cannot be undone from the portal.</p>',true);
  onOk=async()=>{
   const okBtn=bg.querySelector('.tmx-edit-ok');okBtn.disabled=true;
   try{const r=await post('adminDeleteTrips',{tripIds:ids});
    ids.forEach(id=>{delete stagedAudit[id];auditCard(id)?.remove()});updatePendingLabel();
    toast((r.deleted??ids.length)+(ids.length===1?' trip deleted':' trips deleted'));
   }finally{okBtn.disabled=false}
  };
 }

 // Admin buttons on each card: "Edit trip" (instead of Edit KM) and "Delete".
 function decorate(){
  document.querySelectorAll('#auditList .edit-km:not([data-admin])').forEach(b=>{
   b.dataset.admin='1';b.textContent='Edit trip';
   const del=document.createElement('button');del.type='button';del.className='btn danger tmx-del';del.dataset.trip=b.dataset.trip;del.textContent='Delete';
   b.parentElement.append(del);
  });
 }
 new MutationObserver(decorate).observe($('auditList'),{childList:true,subtree:true});decorate();
 // Capture phase: runs before the page's own Edit KM handler.
 $('auditList').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.classList.contains('edit-km')){e.stopImmediatePropagation();editTrip(b.dataset.trip)}
  else if(b.classList.contains('tmx-del')){e.stopImmediatePropagation();deleteTrips([b.dataset.trip])}
 },true);
 // "Delete Selected" next to Approve Selected.
 const approve=$('approveAudit');
 if(approve){const d=document.createElement('button');d.type='button';d.className='btn danger';d.textContent='Delete Selected';
  d.onclick=()=>{const ids=[...document.querySelectorAll('.audit-check:checked')].map(x=>x.dataset.trip);if(!ids.length)return toast('Select trips first');deleteTrips(ids)};
  approve.before(d)}
})();
