import {openDrivers,newDriver} from './drivers.js';
import {progress,result} from './admin-feedback.js';
import {session,write} from './client.js';
import {allUsers,invalidate} from './records.js';
// Base city is picked from the governorate list; an old typed value is matched ignoring case.
const GOVERNORATES=[...document.querySelectorAll('#governorateList option')].map(o=>o.value);
// Matches typed text to an official governorate name ignoring case; '' if it is not on the list.
const cityName=value=>GOVERNORATES.find(g=>g.toLowerCase()===String(value||'').trim().toLowerCase())||'';
function setCity(id,value){$(id).value=cityName(value)||String(value||'').trim();}
const $=id=>document.getElementById(id);
let users=[],editing=null,tab='users',loaded=false;
const roles=['engineer','rigger','pm','finance','admin'];
const roleLabel={engineer:'Engineer',rigger:'Rigger',pm:'PM',finance:'Finance',admin:'Admin',super_admin:'Super admin'};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials=name=>String(name||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()||'?';
function message(text){$('message').textContent=text}
function userError(text){$('userError').textContent=text||''}

/* ---------- Popup editor ---------- */
function form(user){
 editing=user||null;userError('');
 $('editorTitle').textContent=user?'Edit user':'Add user';
 $('editorSub').textContent=user?user.login_name:'Create a new account';
 $('userAvatar').textContent=user?initials(user.display_name):'+';
 $('save').textContent=user?'Save changes':'Create user';
 $('displayName').value=user?.display_name||'';
 $('fullName').value=user?.full_name||'';
 $('loginName').value=user?.login_name||'';
 $('pin').value='';$('pin').type='password';$('pin').required=!user;
 $('pinLabel').textContent=user?'New 4-digit PIN (blank keeps current)':'4-digit PIN';
 $('pin').placeholder=user?'Leave blank to keep':'Required';
 $('status').value=user?.status||'active';
 setCity('baseCity',user?.base_city);
 $('custodyLimit').value=user?.custody_limit??0;
 $('kmAccess').checked=user?!!user.km_access:true;
 $('custodyAccess').checked=user?!!user.custody_access:true;
 for(const role of roles)$('role-'+role).checked=user?.roles.includes(role)||false;
 if(!$('userDialog').open)$('userDialog').showModal();
 setTimeout(()=>$('displayName').focus(),30);
}
function closeForm(){if($('userDialog').open)$('userDialog').close();editing=null}

/* ---------- List ---------- */
function filtered(){
 const query=$('userSearch').value.trim().toLowerCase(),role=$('roleFilter').value,status=$('statusFilter').value;
 return users.filter(u=>(!query||[u.display_name,u.login_name,u.full_name].some(v=>String(v||'').toLowerCase().includes(query)))
  &&(!role||u.roles.includes(role))&&(!status||u.status===status));
}
function statusPill(s){return `<span class="pill ${s==='active'?'ok':s==='disabled'?'bad':'warn'}">${esc(s.charAt(0).toUpperCase()+s.slice(1))}</span>`}
function render(){
 const list=filtered();
 $('userCount').textContent=users.length?String(users.length):'';
 if(!list.length){$('rows').innerHTML=`<tr><td colspan="6" class="empty">${users.length?'No users match these filters.':'No users yet.'}</td></tr>`;return}
 $('rows').innerHTML=list.map(u=>`<tr>
  <td><div class="person"><span class="av">${esc(initials(u.display_name))}</span><span><b>${esc(u.display_name)}</b><small class="muted">${esc(u.login_name)}</small></span></div></td>
  <td>${u.roles.map(r=>`<span class="pill${r==='admin'||r==='super_admin'?' brand':''}">${esc(roleLabel[r]||r)}</span>`).join('')}</td>
  <td>${[u.km_access?'KM':'',u.custody_access?'Custody':''].filter(Boolean).map(a=>`<span class="pill">${a}</span>`).join('')||'<span class="muted">None</span>'}</td>
  <td>${esc(u.base_city||'—')}</td>
  <td>${statusPill(u.status)}</td>
  <td><button class="btn sm" type="button" data-id="${esc(u.id)}">Edit</button></td></tr>`).join('');
 for(const button of $('rows').querySelectorAll('button[data-id]'))button.onclick=()=>form(users.find(u=>u.id===button.dataset.id));
}
async function load(){users=await allUsers();loaded=true;render()}

/* ---------- Tabs ---------- */
function show(name){
 tab=name;message('');
 $('usersTab').setAttribute('aria-selected',String(name==='users'));$('driversTab').setAttribute('aria-selected',String(name==='drivers'));
 for(const id of ['list','userTools','roleFilter','statusFilter'])$(id).hidden=name!=='users';
 for(const id of ['drivers','driverTools','driverStatus'])$(id).hidden=name!=='drivers';
 $('addLabel').textContent=name==='users'?'Add user':'Add driver';
 if(name==='drivers')openDrivers().catch(e=>message(e.message));
 else if(!loaded)load().catch(e=>message(e.message));
}
$('usersTab').onclick=()=>show('users');
$('driversTab').onclick=()=>show('drivers');
$('addBtn').onclick=()=>tab==='users'?form(null):newDriver();
for(const id of ['userSearch','roleFilter','statusFilter'])$(id).addEventListener(id==='userSearch'?'input':'change',render);
$('userSearch').addEventListener('change',render);

/* ---------- Save ---------- */
$('cancel').onclick=closeForm;$('userClose').onclick=closeForm;
$('generate').onclick=()=>{const value=crypto.getRandomValues(new Uint32Array(1))[0];$('pin').value=String(value%10000).padStart(4,'0');$('pin').type='text'};
$('userForm').onsubmit=async event=>{
 event.preventDefault();userError('');
 const selected=roles.filter(r=>$('role-'+r).checked);
 if(!$('displayName').value.trim()||!$('loginName').value.trim()||!$('fullName').value.trim())return userError('Enter the name, login name and full name.');
 if(!editing&&!/^\d{4}$/.test($('pin').value))return userError('Enter or generate a 4-digit PIN.');
 if($('pin').value&&!/^\d{4}$/.test($('pin').value))return userError('The PIN must be exactly 4 digits.');
 if(!selected.length)return userError('Select at least one role.');
 if($('baseCity').value.trim()&&!cityName($('baseCity').value))return userError('Choose the base city from the list.');
 const data={fullName:$('fullName').value.trim(),displayName:$('displayName').value.trim(),loginName:$('loginName').value.trim(),status:$('status').value,
  roles:[...selected,...(editing?.roles.filter(r=>!roles.includes(r))||[])],baseCity:cityName($('baseCity').value),custodyLimit:Number($('custodyLimit').value),kmAccess:$('kmAccess').checked,custodyAccess:$('custodyAccess').checked};
 if(editing){data.id=editing.id;data.version=editing.credential_version}
 if($('pin').value)data.pin=$('pin').value;
 const pinShown=$('pin').type==='text'&&$('pin').value?$('pin').value:'';
 $('save').disabled=true;progress('Saving user…');
 try{
  await write('users.save',data);invalidate();closeForm();await load();
  const text='User saved successfully.'+(pinShown?' New PIN: '+pinShown+'. Share it with the user now.':'');
  message(text);result(text);$('pin').value='';$('pin').type='password';
 }
 catch(error){userError(error.message);result(error.message,false)}finally{$('save').disabled=false}
};

if(!session()?.user.roles.some(r=>['admin','super_admin'].includes(r))){$('umMain').replaceChildren(Object.assign(document.createElement('div'),{className:'card empty',textContent:'Admin access required.'}));}
else show('users');
