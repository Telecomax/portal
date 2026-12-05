import {all,write} from './client.js';
import {progress,result} from './admin-feedback.js';
// Base city is picked from the governorate list; an old typed value is matched ignoring case.
const GOVERNORATES=[...document.querySelectorAll('#governorateList option')].map(o=>o.value);
// Matches typed text to an official governorate name ignoring case; '' if it is not on the list.
const cityName=value=>GOVERNORATES.find(g=>g.toLowerCase()===String(value||'').trim().toLowerCase())||'';
function setCity(id,value){$(id).value=cityName(value)||String(value||'').trim();}
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let drivers=[],editing=null,busy=false,loaded=false;
const vehiclesOf=d=>d.vehicles?.length?d.vehicles:(d.vehicle_id?[d.vehicle_id]:[]);
function error(text){$('driverError').textContent=text||''}

export async function loadDrivers(){drivers=await all('drivers.list');loaded=true;render()}
export async function openDrivers(){
 if(!loaded){$('driverRows').innerHTML='<tr><td colspan="6" class="empty">Loading drivers…</td></tr>';await loadDrivers()}else render();
}
export function newDriver(){form(null)}

function render(){
 const q=$('driverSearch').value.trim().toLowerCase(),st=$('driverStatus').value;
 const list=drivers.filter(d=>(!q||[d.name,d.base_city,...vehiclesOf(d)].some(v=>String(v||'').toLowerCase().includes(q)))&&(!st||(st==='active')===!!d.active));
 $('driverCount').textContent=drivers.length?String(drivers.length):'';
 if(!list.length){$('driverRows').innerHTML=`<tr><td colspan="6" class="empty">${drivers.length?'No drivers match these filters.':'No drivers registered yet.'}</td></tr>`;return}
 $('driverRows').innerHTML=list.map(d=>`<tr>
  <td><div class="person"><span class="av">${esc(String(d.name||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())}</span><span><b>${esc(d.name)}</b></span></div></td>
  <td>${esc(d.base_city||'—')}</td>
  <td>${vehiclesOf(d).map(v=>`<span class="pill veh${v===d.vehicle_id&&vehiclesOf(d).length>1?' brand':''}" dir="ltr" title="${v===d.vehicle_id?'Default vehicle':''}">${esc(v)}</span>`).join('')||'—'}</td>
  <td>${d.default_fb_km==null?'<span class="muted">40 KM (default)</span>':esc(d.default_fb_km)+' KM'}</td>
  <td><span class="pill ${d.active?'ok':'bad'}">${d.active?'Active':'Inactive'}</span></td>
  <td><button class="btn sm" type="button" data-id="${esc(d.id)}">Edit</button></td></tr>`).join('');
 for(const b of $('driverRows').querySelectorAll('button[data-id]'))b.onclick=()=>form(drivers.find(d=>String(d.id)===b.dataset.id));
}
$('driverSearch').addEventListener('input',render);$('driverSearch').addEventListener('change',render);$('driverStatus').addEventListener('change',render);

function form(d){
 editing=d||null;error('');
 $('driverDelete').hidden=!d;$('driverTitle').textContent=d?'Edit driver':'Add driver';
 $('driverSave').textContent=d?'Save changes':'Add driver';
 $('driverName').value=d?.name||'';$('driverName').disabled=!!d;
 $('driverVehicles').value=vehiclesOf(d||{}).join('\n');
 $('driverDefault').value=d?.vehicle_id||'';setCity('driverCity',d?.base_city);
 $('driverFb').value=d?.default_fb_km??'';$('driverActive').checked=d?.active??true;
 $('oldVehicle').value='';$('newVehicle').value='';$('driverCorrection').hidden=!d;
 if(!$('driverDialog').open)$('driverDialog').showModal();
 setTimeout(()=>(d?$('driverCity'):$('driverName')).focus(),30);
}
function close(){if($('driverDialog').open)$('driverDialog').close();editing=null}
$('driverCancel').onclick=close;$('driverClose').onclick=close;

$('driverForm').onsubmit=async event=>{
 event.preventDefault();if(busy)return;error('');
 let vehicles=$('driverVehicles').value.split('\n').map(x=>x.trim()).filter(Boolean),vehicleId=$('driverDefault').value.trim();
 const oldVehicleId=$('oldVehicle').value.trim(),newVehicleId=$('newVehicle').value.trim();
 if(!$('driverName').value.trim())return error('Enter the driver name.');
 if(!vehicles.length)return error('Enter at least one vehicle ID.');
 if($('driverCity').value.trim()&&!cityName($('driverCity').value))return error('Choose the base city from the list.');
 if(Boolean(oldVehicleId)!==Boolean(newVehicleId))return error('Enter both the old and correct vehicle IDs.');
 if(oldVehicleId&&newVehicleId){vehicles=vehicles.map(x=>x===oldVehicleId?newVehicleId:x);if(vehicleId===oldVehicleId)vehicleId=newVehicleId;}
 const data={name:$('driverName').value.trim(),vehicles,vehicleId:vehicleId||vehicles[0],baseCity:cityName($('driverCity').value),defaultFbKm:$('driverFb').value.trim()===''?null:Number($('driverFb').value),active:$('driverActive').checked,oldVehicleId,newVehicleId};
 if(editing){data.id=editing.id;data.expected=editing;}
 busy=true;$('driverSave').disabled=true;progress('Saving driver…');
 try{const out=await write('drivers.save',data);close();await loadDrivers();const text='Driver saved. '+(out.correctedTrips||0)+' historical trips corrected.';$('message').textContent=text;result(text)}
 catch(e){error(e.message);result(e.message,false)}finally{busy=false;$('driverSave').disabled=false}
};
$('driverDelete').onclick=async()=>{
 if(busy||!editing||!confirm('Delete '+editing.name+' from driver registration? Historical trips, photos and payments will remain available.'))return;
 busy=true;$('driverDelete').disabled=$('driverSave').disabled=true;progress('Deleting driver…');
 try{await write('drivers.delete',{id:editing.id,expected:editing});close();await loadDrivers();const text='Driver deleted. Historical records preserved.';$('message').textContent=text;result(text)}
 catch(e){error(e.message);result(e.message,false)}finally{busy=false;$('driverDelete').disabled=$('driverSave').disabled=false}
};
