// "View route" on the Photo Audit and KM Odometer Audit pages (Admin / PM): the trip's recorded GPS route on a map,
// the same as the Android app's Trip route screen. Finance has no route access (the server checks too).
(function(){
 let state=null;try{state=JSON.parse(sessionStorage.getItem('telecomax.web.session.v1')||'null')}catch{}
 const roles=state?.user?.roles||[];
 // Photo Audit lists trips in #auditList (rows in v830AuditRows); KM Odometer Audit in #tableWrap (rows in trips).
 const list=document.getElementById('auditList')||document.getElementById('tableWrap');
 if(!roles.some(r=>r==='admin'||r==='super_admin'||r==='pm')||!list)return;
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const T=s=>window.TMXLang?TMXLang.tr(s):s;
 const rowFor=id=>(typeof v830AuditRows!=='undefined'?v830AuditRows:typeof trips!=='undefined'?trips:[]).find(t=>String(t.tripId)===String(id));
 const COLORS={first:'#34d399',last:'#ec4899',route:'#8b5cf6',halo:'rgba(124,58,237,.33)',off:'#f59e0b',on:'#22d3ee'};

 // ---- Route data (kept for this page visit) ----
 const cache=new Map();
 async function load(trip,refresh){
  if(!refresh&&cache.has(trip))return cache.get(trip);
  const r=await post('gpsRoute',{tripId:trip});
  const points=(r.points||[]).map(p=>fix(p[0],p[1],Date.parse(p[2]),Number(p[3]))).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.time));
  const notes=noteText(r.notes||[]),breaks=breakTimes(r.notes||[]);
  let message='';
  if(r.state==='expired')message='This route has expired.';
  else if(r.state==='absent')message=notes.length?'':'No GPS recording is available for this trip.';
  else if(!notes.length&&!points.length)message='Waiting for GPS uploads from the trip device.';
  const out={points,notes,breaks,message,gps:r.gps||null};cache.set(trip,out);return out;
 }
 function fix(lat,lon,time,seq){
  const l=Math.max(-85.0511,Math.min(85.0511,lat))*Math.PI/180;
  return {lat,lon,time,seq,x:(lon+180)/360,y:(1-Math.asinh(Math.tan(l))/Math.PI)/2};
 }
 const follows=(a,b)=>b.seq===a.seq+1&&b.time-a.time>=0&&b.time-a.time<=600000;

 const cairo=new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Cairo',hour:'numeric',minute:'2-digit'});
 const clock=iso=>{const t=Date.parse(iso);return Number.isFinite(t)?cairo.format(t):'?'};
 const minutes=(a,b)=>{const m=Math.floor((Date.parse(b)-Date.parse(a))/60000);return Number.isFinite(m)?(m>=60?Math.floor(m/60)+' h '+m%60+' min':m+' min'):''};
 function gapWhy(n,generic){
  switch(n.cause){
   case 'app_stopped':return ' The phone stopped the TMX app (battery management)'+(n.saver?' while battery saver was on':'')+
    ({watchdog:'; it restarted by itself.',boot:'; it restarted when the phone was switched on.',system:'; Android restarted it later.','':''}[n.restartedBy||'']??'; it restarted later.');
   case 'no_signal':return ' The app was running but the phone gave no GPS position (indoors, phone in a bag, or weak signal).';
   // TMX kept running but Android blocked its GPS (usually restarted in the background without "Allow all the time").
   case 'no_gps':return ' TMX was running but Android gave it no GPS readings'+(n.phoneOff?' after the phone restarted':n.restartedBy?' after TMX was restarted in the background':'')+
    (n.always===false?' (Location was not set to "Allow all the time").':n.always===true?'.':' (usually Location not set to "Allow all the time"; opening TMX brings GPS back).');
   case 'battery_saver':return ' Battery saver was on and the phone gave no GPS positions.';
   case 'phone_off':return ' The phone was switched off or restarted.';
   case 'location_off':return ' Location (GPS) was switched off.';
   default:return generic?' The phone may have had location off, battery saver on, or been switched off.':'';
  }
 }
 // Server reason codes in plain words (same wording as the Android app).
 function noteText(notes){
  return notes.map(n=>{
   const from=n.from||null,to=n.to||null,at=n.at||null;
   switch(n.code){
    case 'no_route':return 'The phone never sent a route for this trip. Recording did not start (location permission, battery saver, or the app was closed), or the phone has not been online since.';
    case 'no_points':return 'The phone registered the route but sent no GPS points'+(at?' (last contact '+clock(at)+')':'')+'. Recording likely stopped on the phone (battery saver, location turned off) or its points are still waiting to upload.';
    case 'parts_missing':return 'Some parts of the route are still on the phone and have not been uploaded yet. They arrive when the phone is online.';
    case 'late_start':return 'No GPS points for the first '+minutes(from,to)+' of the trip ('+clock(from)+' – '+clock(to)+').'+gapWhy(n,false);
    case 'gap':return 'No GPS points for '+minutes(from,to)+' ('+clock(from)+' – '+clock(to)+').'+gapWhy(n,true);
    case 'early_end':return 'No GPS points for the last '+minutes(from,to)+' before the trip was finished ('+clock(from)+' – '+clock(to)+').'+gapWhy(n,false);
    case 'device':return 'Phone: '+(n.detail||'')+'. Battery use for TMX: '+(n.unrestricted?'unrestricted':'restricted (the phone may stop the app)')+'.';
    case 'restart_blocked':return 'Android refused to restart the recording '+(n.count||0)+' time(s), last at '+clock(at)+'. Allowing unrestricted battery for TMX fixes this.';
    case 'location_off':return (to?"The phone's Location (GPS) setting was off for "+minutes(from,to)+' ('+clock(from)+' – '+clock(to)+'), so no points were recorded then.'
     :"The phone's Location (GPS) setting was off from "+clock(from)+' until the trip ended.')+
     // 1.65+: who most likely did it (ordinary apps cannot switch Location off).
     (n.by==='user'?' Turned off by the user (the screen was on'+(n.locked?', from the lock screen':' and the phone unlocked')+
       (Number.isFinite(n.screenFor)?', screen on for '+(n.screenFor>=60?Math.floor(n.screenFor/60)+' min':n.screenFor+' s'):'')+').'
      :n.by==='phone'?' Turned off by the phone itself (the screen was off and nobody was using the phone).'
      :n.by==='saver'?" Possibly turned off by the phone's power-saving mode (it was on at that moment).":'');
    case 'other_phone':return 'Started on '+(n.detail||'?')+' · finished on a different phone: '+(n.other||'?')+
     (n.sameModel?' (same model: it can also be the same phone after TMX was reinstalled)':'')+'. Points recorded by the first phone after the finish time may be missing.';
    case 'clock_corrected':return "The phone's clock was wrong by "+Math.abs(n.count||0)+' min; the server corrected the GPS point times.';
    case 'permission_off':return to?'The app had no location permission from '+clock(from)+' to '+clock(to)+'.'
     :'The app had no location permission on the phone'+(from?' (from '+clock(from)+')':'')+', so the route could not be recorded.';
    case 'points_dropped':return (n.count||0)+" GPS points were outside the trip's time and were ignored (for example the trip was finished on another phone, or the phone's clock is wrong).";
    case 'upload_error':{
     const why={outside_trip:"the points' times are outside the trip (check the phone's clock is automatic)",points_outside_trip_time:"the points' times are outside the trip (check the phone's clock is automatic)",
      trip_closed:'the trip was already closed when the phone first contacted the server',route_unavailable:'the route was not registered',
      segment_conflict:'the phone sent different data for an already-saved part',invalid_point:'the phone sent damaged GPS data',invalid_point_time:'the phone sent damaged GPS data',
      invalid_segment:'the phone sent damaged GPS data',server_error:'a temporary server problem'}[n.detail]||String(n.detail||'').replace(/_/g,' ');
     const times=n.count>1?' ('+n.count+' times)':'';
     return n.resolved?'Earlier, the server refused some GPS uploads because '+why+times+'. Later uploads succeeded.':'The server refused GPS uploads because '+why+times+', last at '+clock(at)+'.';
    }
    default:return null;
   }
  }).filter(Boolean);
 }
 // GPS-off, no-permission and no-points periods: the line is not drawn across them.
 function breakTimes(notes){
  return notes.filter(n=>['location_off','permission_off','gap'].includes(n.code)).map(n=>[Date.parse(n.from),n.to?Date.parse(n.to):null]).filter(b=>Number.isFinite(b[0]));
 }

 // ---- Dialog ----
 const bg=document.createElement('div');bg.className='tmx-route-bg';
 bg.innerHTML='<div class="tmx-route" role="dialog" aria-modal="true" aria-labelledby="tmxRouteTitle">'+
  '<div class="tmx-route-head"><h3 id="tmxRouteTitle">Trip route</h3><button type="button" class="btn tmx-route-close">× Close</button></div>'+
  '<div class="tmx-route-sub"></div>'+
  '<div class="tmx-route-stats"><div><b>Trip KM</b><span data-out="km">—</span></div><div><b>GPS points</b><span data-out="points">—</span></div></div>'+
  '<div class="tmx-route-gps" hidden></div><div class="tmx-route-msg" role="status"></div><div class="tmx-route-notes" hidden><b>Route recording notes</b><ul></ul></div>'+
  '<div class="tmx-route-map"><canvas aria-label="Trip route map"></canvas>'+
  '<button type="button" class="tmx-route-fit">Fit route</button><button type="button" class="tmx-route-pick" hidden></button>'+
  '<a class="tmx-route-osm" dir="ltr" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" data-no-i18n>© OpenStreetMap contributors</a></div>'+
  '<div class="tmx-route-legend"></div>'+
  '<button type="button" class="btn tmx-route-refresh">↻ Refresh route</button></div>';
 document.body.append(bg);
 const q=s=>bg.querySelector(s),canvas=q('canvas'),ctx=canvas.getContext('2d');
 let current=null,trip=null,camera=null,loading=false;
 const close=()=>{bg.classList.remove('open');document.documentElement.classList.remove('tmx-route-lock');current=null;trip=null};
 bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('.tmx-route-close'))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&bg.classList.contains('open'))close()});
 q('.tmx-route-refresh').onclick=()=>trip&&show(trip,true);
 q('.tmx-route-fit').onclick=()=>{if(current?.points.length){camera=fit(current.points);draw()}};

 function legend(gaps){
  const items=[['First point',COLORS.first],['Last point',COLORS.last],['Route',COLORS.route,1]].concat(gaps?[['GPS stopped',COLORS.off],['GPS back',COLORS.on]]:[]);
  q('.tmx-route-legend').innerHTML=items.map(([l,c,line])=>'<span><i class="'+(line?'line':'dot')+'" style="--c:'+c+'"></i>'+esc(T(l))+'</span>').join('');
 }
 const errorText=e=>({'trip in progress':'The route is available after the trip is finished.','trip unavailable':'Trip not found. Refresh the list.',
  'gps disabled':'GPS routes are not available right now.',forbidden:'Only Admin and PM can view routes.'}[e?.message]||'Could not load the route. Check your connection and try again.');

 async function show(id,refresh){
  const t=rowFor(id);trip=id;
  q('.tmx-route-sub').textContent=[t?.engineer,t?.date].filter(Boolean).join('  ·  ');
  q('[data-out="km"]').textContent=t?.tripKm??'—';
  bg.classList.add('open');document.documentElement.classList.add('tmx-route-lock');
  const msg=q('.tmx-route-msg'),notes=q('.tmx-route-notes'),refreshBtn=q('.tmx-route-refresh');
  if(!refresh&&cache.has(id)){render(cache.get(id));return}
  current=null;loading=true;refreshBtn.disabled=true;msg.textContent=T('Loading route…');notes.hidden=true;q('.tmx-route-gps').hidden=true;
  q('[data-out="points"]').textContent='—';q('.tmx-route-map').hidden=true;q('.tmx-route-legend').innerHTML='';
  try{const r=await load(id,refresh);if(trip===id)render(r)}
  catch(e){if(trip===id){msg.textContent=T(errorText(e))}}
  finally{loading=false;refreshBtn.disabled=false}
 }
 function render(r){
  current=r;
  q('[data-out="points"]').textContent=r.points.length;
  q('.tmx-route-msg').textContent=r.message?T(r.message):'';
  const notes=q('.tmx-route-notes');notes.hidden=!r.notes.length;
  notes.querySelector('ul').innerHTML=r.notes.map(n=>'<li>'+esc(n)+'</li>').join('');
  q('.tmx-route-map').hidden=!r.points.length;
  showGps(r.gps);picked=null;q('.tmx-route-pick').hidden=true;
  if(r.points.length){legend(r.breaks.length);requestAnimationFrame(()=>{size();camera=fit(r.points);draw()})}
  else q('.tmx-route-legend').innerHTML='';
 }

 // Stage 1: GPS KM next to the odometer Trip KM (Admin/PM only, for comparison - never paid).
 const kmText=v=>Number.isInteger(v)?String(v):Number(v).toFixed(1);
 function showGps(g){
  const box=q('.tmx-route-gps');
  if(!g||(g.km==null&&g.userOffMin==null)){box.hidden=true;return}
  const parts=g.km==null?[]:['GPS '+kmText(Number(g.km))+' KM'];
  if(g.odometerKm!=null)parts.push(T('Odometer')+' '+kmText(Number(g.odometerKm))+' KM');
  if(g.differencePct!=null)parts.push((g.differencePct>0?'+':'')+kmText(Number(g.differencePct))+'%');
  if(g.coverage!=null)parts.push(kmText(Number(g.coverage))+'% '+T('covered'));
  // 1.65+: total time the engineer switched Location off during the trip.
  if(g.userOffMin!=null)parts.push(g.userOffMin>0?T('GPS off by user')+' '+(g.userOffMin>=60?Math.floor(g.userOffMin/60)+' h '+g.userOffMin%60+' min':g.userOffMin+' min'):T('GPS off by user: none'));
  const low=g.coverage!=null&&g.coverage<90;
  box.innerHTML='<b>'+esc(parts.join('  ·  '))+'</b><span>'+esc(T(g.km==null?'GPS KM not calculated yet.':low?'GPS KM is incomplete: part of the trip has no GPS points. For comparison only — not used for payment.':'GPS KM is for comparison only — not used for payment.'))+'</span>';
  box.classList.toggle('low',low);box.hidden=false;
 }
 // Tap/click the route: the nearest recorded point shows the time it was recorded.
 let picked=null;
 const timeFmt=new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Cairo',hour:'numeric',minute:'2-digit',second:'2-digit',day:'numeric',month:'short'});
 function pick(x,y){
  if(!current?.points.length||!camera)return;
  const c=camera,left=c.x*c.scale-W/2,top=c.y*c.scale-H/2;let best=null,bestD=28;
  for(const p of current.points){const d=Math.hypot(p.x*c.scale-left-x,p.y*c.scale-top-y);if(d<bestD){bestD=d;best=p}}
  picked=best;const tag=q('.tmx-route-pick');
  if(best){tag.textContent='⏱ '+timeFmt.format(best.time)+'   ×';tag.hidden=false}else tag.hidden=true;
  draw();
 }
 q('.tmx-route-pick').onclick=()=>{picked=null;q('.tmx-route-pick').hidden=true;draw()};

 // ---- Map (OpenStreetMap tiles, drag to move, wheel / pinch to zoom) ----
 const TILE=256,MIN=TILE,MAX=TILE*262144;
 let W=0,H=0,dpr=1;
 function size(){
  const box=canvas.parentElement.getBoundingClientRect();dpr=window.devicePixelRatio||1;
  W=box.width;H=box.height;canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
  canvas.style.width=W+'px';canvas.style.height=H+'px';
 }
 function fit(points){
  let w=1,e=0,n=1,s=0;for(const p of points){w=Math.min(w,p.x);e=Math.max(e,p.x);n=Math.min(n,p.y);s=Math.max(s,p.y)}
  const scale=Math.min(W*.8/Math.max(1e-8,e-w),H*.8/Math.max(1e-8,s-n));
  return {x:(w+e)/2,y:(n+s)/2,scale:Math.max(MIN,Math.min(TILE*65536,scale))};
 }
 const tiles=new Map();
 function tile(z,x,y){
  const k=z+'/'+x+'/'+y;let t=tiles.get(k);
  if(!t){t=new Image();t.decoding='async';t.referrerPolicy='origin'; // OpenStreetMap refuses tiles asked for without the site address (the portal hides it by default).
  t.onload=()=>schedule();t.src='https://tile.openstreetmap.org/'+k+'.png';tiles.set(k,t);
   if(tiles.size>400)tiles.delete(tiles.keys().next().value)}
  return t.complete&&t.naturalWidth?t:null;
 }
 let pending=false;function schedule(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;draw()})}}
 function draw(){
  if(!current?.points.length||!camera||!W)return;
  const c=camera,pts=current.points,breaks=current.breaks;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#263342';ctx.fillRect(0,0,W,H);
  const z=Math.max(0,Math.min(19,Math.floor(Math.log2(c.scale*Math.min(dpr,2)/TILE)))),count=2**z,ts=c.scale/count;
  const left=c.x*c.scale-W/2,top=c.y*c.scale-H/2;
  for(let ty=Math.max(0,Math.floor(top/ts));ty<=Math.min(count-1,Math.floor((top+H)/ts));ty++)
   for(let tx=Math.max(0,Math.floor(left/ts));tx<=Math.min(count-1,Math.floor((left+W)/ts));tx++){
    const img=tile(z,tx,ty);if(img)ctx.drawImage(img,Math.round(tx*ts-left),Math.round(ty*ts-top),Math.ceil(ts)+1,Math.ceil(ts)+1);
   }
  const pos=p=>[p.x*c.scale-left,p.y*c.scale-top];
  const broken=(a,b)=>breaks.some(([from,to])=>from<b.time&&(to===null||to>a.time));
  // Each unbroken run of points is one continuous line with round corners and ends (no seams).
  const path=new Path2D();let open=false;
  for(let i=1;i<pts.length;i++){
   if(follows(pts[i-1],pts[i])&&!broken(pts[i-1],pts[i])){
    if(!open){path.moveTo(...pos(pts[i-1]));open=true}
    path.lineTo(...pos(pts[i]));
   }else open=false;
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle=COLORS.halo;ctx.lineWidth=10;ctx.stroke(path);
  ctx.strokeStyle=COLORS.route;ctx.lineWidth=4;ctx.stroke(path);
  const dot=(p,color,r,ring)=>{const [x,y]=pos(p);ctx.beginPath();ctx.arc(x,y,ring,0,7);ctx.fillStyle='#fff';ctx.fill();ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle=color;ctx.fill()};
  for(let i=1;i<pts.length;i++)if(broken(pts[i-1],pts[i])){dot(pts[i-1],COLORS.off,5,7);dot(pts[i],COLORS.on,5,7)}
  dot(pts[0],COLORS.first,6.5,9);dot(pts[pts.length-1],COLORS.last,6.5,9);
  if(picked){const [x,y]=pos(picked);ctx.beginPath();ctx.arc(x,y,14,0,7);ctx.fillStyle='rgba(255,255,255,.35)';ctx.fill();dot(picked,'#0ea5e9',5,7)}
 }
 function zoomAt(px,py,factor){
  const c=camera,scale=Math.max(MIN,Math.min(MAX,c.scale*factor)),dx=px-W/2,dy=py-H/2;
  camera={x:Math.max(0,Math.min(1,c.x+dx/c.scale-dx/scale)),y:Math.max(0,Math.min(1,c.y+dy/c.scale-dy/scale)),scale};draw();
 }
 const pointers=new Map();let pinch=0;
 let downAt=null,moved=0;
 canvas.addEventListener('pointerdown',e=>{if(!camera)return;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.offsetX,e.offsetY]);pinch=0;if(pointers.size===1){downAt=[e.offsetX,e.offsetY];moved=0}else downAt=null});
 canvas.addEventListener('pointermove',e=>{
  const was=pointers.get(e.pointerId);if(!was||!camera)return;
  const now=[e.offsetX,e.offsetY];pointers.set(e.pointerId,now);if(downAt)moved=Math.max(moved,Math.hypot(now[0]-downAt[0],now[1]-downAt[1]));
  if(pointers.size===1){camera={...camera,x:Math.max(0,Math.min(1,camera.x-(now[0]-was[0])/camera.scale)),y:Math.max(0,Math.min(1,camera.y-(now[1]-was[1])/camera.scale))};draw()}
  else if(pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoomAt((a[0]+b[0])/2,(a[1]+b[1])/2,d/pinch);pinch=d}
 });
 const up=e=>{const tap=downAt&&moved<6&&pointers.size===1&&e.type==='pointerup';pointers.delete(e.pointerId);pinch=0;if(tap)pick(e.offsetX,e.offsetY);downAt=null};
 canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
 canvas.addEventListener('wheel',e=>{if(!camera)return;e.preventDefault();zoomAt(e.offsetX,e.offsetY,Math.exp(-e.deltaY*.0015))},{passive:false});
 canvas.addEventListener('dblclick',e=>camera&&zoomAt(e.offsetX,e.offsetY,2));
 addEventListener('resize',()=>{if(bg.classList.contains('open')&&current?.points.length){size();draw()}});
 document.addEventListener('tmx-lang',()=>{if(current?.points.length)legend(current.breaks.length)});

 // ---- "View route" button on every trip card ----
 function decorate(){
  list.querySelectorAll('.audit-actions').forEach(bar=>{
   if(bar.querySelector('.tmx-route-btn'))return;
   const id=bar.closest('[data-audit-trip]')?.dataset.auditTrip;if(!id)return;
   const b=document.createElement('button');b.type='button';b.className='btn tmx-route-btn';b.dataset.trip=id;b.textContent=T('View route');
   bar.append(b);
  });
 }
 new MutationObserver(decorate).observe(list,{childList:true,subtree:true});decorate();
 list.addEventListener('click',e=>{const b=e.target.closest('.tmx-route-btn');if(b){e.stopImmediatePropagation();show(b.dataset.trip)}},true);
})();
