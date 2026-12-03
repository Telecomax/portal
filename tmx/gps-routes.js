import {op,session} from './client.js';

const field = () => document.getElementById('gpsRouteStatus');
const owner = () => session()?.user?.id;
const marker = id => 'tmx.gps.active.' + id;
let database, watch, active, sending = false, generation = 0;

function status(message) {
  const element = field();
  if (element) { element.textContent = message; element.hidden = !message; }
}
function storage() {
  return database ??= new Promise((resolve,reject) => {
    const req = indexedDB.open('tmx-gps-routes-v1',1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('routes',{keyPath:['owner','tripId']});
      req.result.createObjectStore('segments',{keyPath:['owner','tripId','segmentNumber']});
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { database = null; reject(req.error); };
  });
}
async function updateRoute(user, tripId, point, seal) {
  const db = await storage();
  await new Promise((resolve,reject) => {
    const tx = db.transaction(['routes','segments'],'readwrite');
    tx.oncomplete = resolve; tx.onabort = () => reject(tx.error);
    const routes = tx.objectStore('routes'), req = routes.get([user,tripId]);
    req.onsuccess = () => {
      const r = req.result || {owner:user,tripId,sequence:0,segmentNumber:0,points:[],last:0};
      if (point && point.time >= r.last + 10000) {
        r.points.push({...point.data,sequence:r.sequence++});
        r.last = point.time;
      }
      if (r.points.length && (seal || r.points.length >= 120 ||
          r.last-Date.parse(r.points[0].timestamp)>=1800000)) {
        tx.objectStore('segments').put({owner:user,tripId,segmentNumber:r.segmentNumber++,points:r.points});
        r.points=[];
      }
      routes.put(r);
    };
  });
}
async function pending(db,user) {
  return new Promise((resolve,reject)=>{
    const req=db.transaction('segments').objectStore('segments').getAll(IDBKeyRange.bound([user],[user,[]]),10);
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
async function flush() {
  if (sending || !owner() || !navigator.onLine) return;
  sending=true;
  try {
    const db=await storage(), user=owner();
    for (;;) {
      const batch=await pending(db,user);
      if (!batch.length) break;
      for (const {tripId,segmentNumber,points} of batch) {
        if(owner()!==user)return;
        await op('gps.segment',{tripId,segmentNumber,points});
        await new Promise((resolve,reject)=>{
          const tx=db.transaction('segments','readwrite');
          tx.objectStore('segments').delete([user,tripId,segmentNumber]);
          tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
        });
      }
    }
  } catch {status('GPS upload pending · بانتظار رفع المسار');} finally {sending=false;}
}
function stopWatching() {
  generation++;
  if(watch!=null) navigator.geolocation.clearWatch(watch);
  watch=null;active=null;
}
async function start(user,tripId) {
  if (!field() || owner()!==user || !tripId || active===tripId) return;
  stopWatching();const ticket=generation;active=tripId;
  localStorage.setItem(marker(user),tripId);
  try {
    await op('gps.start',{tripId,platform:'web'});
    if(ticket!==generation || owner()!==user || localStorage.getItem(marker(user))!==tripId)return;
    status('Recording trip GPS · جارٍ تسجيل مسار الرحلة');
    watch=navigator.geolocation.watchPosition(position=>{
      if(generation!==ticket)return;
      if(owner()!==user || localStorage.getItem(marker(user))!==tripId){stopWatching();return;}
      const c=position.coords, time=position.timestamp;
      const data={timestamp:new Date(time).toISOString(),latitude:c.latitude,longitude:c.longitude,
        accuracy:c.accuracy,altitude:c.altitude,speed:c.speed,bearing:c.heading};
      void updateRoute(user,tripId,{time,data},false).then(flush).catch(()=>status('GPS storage unavailable · تعذر حفظ المسار'));
    },()=>status('GPS signal or permission unavailable · تعذر الحصول على الموقع'),{enableHighAccuracy:true,maximumAge:0,timeout:60000});
  } catch {if(ticket===generation){stopWatching();status('GPS recording unavailable · تعذر تسجيل المسار');}}
}
export function tripConfirmed(user,tripId,action) {
  if (!field() || owner()!==user)return;
  if(action==='km.start'){void start(user,tripId);return;}
  if(action==='km.finish' && localStorage.getItem(marker(user))===tripId){
    localStorage.removeItem(marker(user));stopWatching();status('');
    void updateRoute(user,tripId,null,true).then(flush).catch(()=>status('GPS upload pending · بانتظار رفع المسار'));
  }
}
export function reconcileTrips(rows) {
  const user=owner(), id=user && localStorage.getItem(marker(user));
  if(!field() || !id)return;
  if(rows.some(t=>t.source_trip_id===id))void start(user,id);
  else tripConfirmed(user,id,'km.finish');
}
addEventListener('storage',event=>{
  if(active && event.key===marker(owner()) && active!==event.newValue){stopWatching();status('');}
});
addEventListener('signedout',()=>{stopWatching();status('');});
addEventListener('pagehide',stopWatching);
async function refreshRecording() {
  const user=owner(), tripId=user && localStorage.getItem(marker(user));
  if (!field() || !tripId || !navigator.onLine) return;
  try {
    const r=await op('km.open',{limit:31});
    if(owner()===user && localStorage.getItem(marker(user))===tripId)reconcileTrips(r.trips);
  } catch { /* The open trip can keep recording locally while offline. */ }
}
addEventListener('pageshow',refreshRecording);
addEventListener('online',()=>{void refreshRecording();void flush();});
setInterval(()=>{if(field()){void refreshRecording();void flush();}},60000);
