// Projects (Admin only): add, rename, activate/deactivate, and delete a project that was never used.
import {session,op,write} from './client.js';
import {progress,result} from './admin-feedback.js';
const $=id=>document.getElementById(id);
const T=s=>window.TMXLang?TMXLang.tr(s):s;
let rows=[],today='',editing=null,busy=false;
const money=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:4});
const ERR={project_exists:'A project with this code already exists.',invalid_project_code:'Use 2–20 letters, numbers, - or _ for the code (no spaces).',
 invalid_project_name:'Enter a display name (up to 60 characters).',invalid_rate:'Enter a valid KM rate.',rate_date_must_be_today_or_later:'The rate must start today or later.',
 project_in_use:'This project has trips, allowances or custody, so it cannot be deleted. Deactivate it instead.',project_not_found:'Project not found. Refresh the page.',
 forbidden:'Only Admin can manage projects.'};
const why=e=>T(ERR[String(e?.message||'').replace(/ /g,'_')]||e?.message||'Something went wrong.');

async function load(){
 $('addProject').disabled=$('refreshProjects').disabled=true;$('projectMessage').textContent=T('Loading projects…');
 try{const out=await op('projects.list');rows=out.projects||[];today=out.today;render();$('projectMessage').textContent=''}
 catch(e){$('projectMessage').textContent=why(e)}
 finally{$('addProject').disabled=!today;$('refreshProjects').disabled=false}
}
function fact(label,value){const d=document.createElement('div');const b=document.createElement('b');b.textContent=T(label);d.append(b,document.createTextNode(value));return d}
function button(text,cls,onclick,disabled,title){const b=document.createElement('button');b.type='button';b.className='btn'+(cls?' '+cls:'');b.textContent=T(text);b.onclick=onclick;b.disabled=!!disabled;if(title)b.title=T(title);return b}
function render(){
 const box=$('projectRows');box.replaceChildren();
 const list=rows.filter(p=>p.active||$('showInactive').checked).sort((a,b)=>(b.active-a.active)||a.code.localeCompare(b.code));
 for(const p of list){
  const card=document.createElement('article');card.className='card proj-card'+(p.active?'':' inactive');
  const head=document.createElement('div');head.className='proj-head';const h=document.createElement('h2');h.textContent=p.code;
  const pill=document.createElement('span');pill.className='pill '+(p.active?'on':'off');pill.textContent=T(p.active?'Active':'Inactive');head.append(h,pill);
  const name=document.createElement('p');name.className='proj-name';name.textContent=p.name&&p.name!==p.code?p.name:'';
  const facts=document.createElement('div');facts.className='proj-facts';
  facts.append(fact('KM rate',p.rate!=null?money(Number(p.rate)*10)+' EGP / 10 KM':T(p.nextRate?'Starts '+p.nextRate.from:'No rate')),
   fact('Trips',String(p.trips)+(p.openTrips?' ('+p.openTrips+' '+T('in progress')+')':'')),fact('Last trip',p.lastTrip||'—'),fact('Custody items',String(p.custody)));
  if(p.nextRate)facts.append(fact('Next rate',money(Number(p.nextRate.rate)*10)+' EGP / 10 KM · '+p.nextRate.from));
  const used=Number(p.trips)+Number(p.custody)>0;
  const actions=document.createElement('div');actions.className='rate-actions';actions.style.flexWrap='wrap';
  actions.append(button('Rename','',()=>form(p)),
   button(p.active?'Deactivate':'Activate',p.active?'':'primary',()=>toggle(p)),
   button('Delete','danger',()=>remove(p),used,used?'Used by trips or custody — deactivate instead':'Delete this unused project'));
  card.append(head,name,facts,actions);box.append(card);
 }
 if(!list.length)box.textContent=T('No projects found.');
}
function form(p){
 editing=p||null;$('projectError').textContent='';
 $('projectTitle').textContent=T(p?'Rename project':'New project');$('newFields').hidden=$('rateFields').hidden=!!p;
 $('projectCode').required=$('projectAmount').required=$('projectDistance').required=!p;
 $('projectCode').value='';$('projectName').value=p?.name||'';$('projectName').required=!!p;
 $('projectAmount').value='';$('projectDistance').value=10;$('projectFrom').min=today;$('projectFrom').value=today;
 $('projectEditor').showModal();(p?$('projectName'):$('projectCode')).focus();
}
async function mutate(action,data,done){
 if(busy)return false;busy=true;$('projectSave').disabled=true;progress(T('Saving…'));
 try{const out=await write(action,data);if($('projectEditor').open)$('projectEditor').close();await load();result(done(out));return true}
 catch(e){result(why(e),false);return false}finally{busy=false;$('projectSave').disabled=false}
}
function toggle(p){
 if(p.active&&!confirm(T('Deactivate')+' '+p.code+'?\n\n'+T('Engineers will no longer see it on Start Trip, custody or App Rates. Old trips, allowances and reports are kept.')+(p.openTrips?'\n\n'+p.openTrips+' '+T('trip(s) on this project are still in progress; they can still be finished.'):'')))return;
 mutate('projects.active',{code:p.code,active:!p.active},()=>p.code+' '+T(p.active?'deactivated. It no longer appears on Start Trip.':'activated. It appears on Start Trip again.'));
}
function remove(p){
 if(!confirm(T('Delete project')+' '+p.code+'?\n\n'+T('It was never used, so nothing else changes. This cannot be undone.')))return;
 mutate('projects.delete',{code:p.code},()=>p.code+' '+T('deleted.'));
}
$('projectForm').onsubmit=e=>{
 e.preventDefault();$('projectError').textContent='';
 if(editing){const name=$('projectName').value.trim();if(!name)return $('projectError').textContent=T(ERR.invalid_project_name);
  return mutate('projects.rename',{code:editing.code,name},()=>T('Project renamed.'))}
 const code=$('projectCode').value.trim();
 if(!/^[A-Za-z0-9][A-Za-z0-9_-]{1,19}$/.test(code))return $('projectError').textContent=T(ERR.invalid_project_code);
 if(rows.some(p=>p.code.toLowerCase()===code.toLowerCase()))return $('projectError').textContent=T(ERR.project_exists);
 const rate=Number($('projectAmount').value)/Number($('projectDistance').value);
 if(!Number.isFinite(rate)||rate<=0||rate>10000)return $('projectError').textContent=T(ERR.invalid_rate);
 const from=$('projectFrom').value||today;if(from<today)return $('projectError').textContent=T(ERR.rate_date_must_be_today_or_later);
 mutate('projects.add',{code,name:$('projectName').value.trim()||code,rate,from},out=>code+' '+T('added.')+' '+T(from===today?'Engineers can choose it on Start Trip now.':'Engineers can choose it on Start Trip from')+(from===today?'':' '+from+'.'));
};
$('projectCancel').onclick=()=>$('projectEditor').close();
$('addProject').onclick=()=>form(null);$('refreshProjects').onclick=()=>load();$('showInactive').onchange=render;
document.addEventListener('tmx-lang',render);
if(!session()?.user.roles.some(r=>['admin','super_admin'].includes(r)))document.querySelector('main').replaceChildren(document.createTextNode(T('Admin access required.')));
else load();
