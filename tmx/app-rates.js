import {session,op,write} from './client.js';
import {progress,result} from './admin-feedback.js';
const $=id=>document.getElementById(id);
let kind='KM',rows=[],projects=[],today='',editing=null,busy=false;
const money=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:6});
async function load(){
 $('addRate').disabled=$('refreshRates').disabled=true;$('rateMessage').textContent='Loading rates…';
 try{const out=await op('rates.list');rows=out.items;projects=out.projects;today=out.today;render();$('rateMessage').textContent=''}
 catch(e){$('rateMessage').textContent=e.message;throw e}finally{$('addRate').disabled=!today;$('refreshRates').disabled=false}
}
function render(){
 const box=$('rateRows');box.replaceChildren();const relevant=rows.filter(r=>r.kind===kind);
 const visible=relevant.filter(r=>r.effective_from>today||r===relevant.filter(x=>x.subject===r.subject&&x.effective_from<=today).sort((a,b)=>b.effective_from.localeCompare(a.effective_from))[0]);
 for(const row of visible){
  const future=row.effective_from>today,card=document.createElement('article');card.className='card';
  const title=document.createElement('h2');title.textContent=row.subject+' · '+(future?'Scheduled':row.effective_from===today?'Current (from today)':'Current');
  const date=document.createElement('p');date.className='muted';date.textContent='Effective from '+row.effective_from;
  const value=document.createElement('div');value.className='rate-value';value.style.whiteSpace='pre-line';value.textContent=kind==='KM'?money(Number(row.rate_per_km)*10)+' EGP / 10 KM':`Normal: ${money(row.normal_amount)} EGP\nFriday: ${money(row.friday_amount)} EGP\nSaturday: ${money(row.saturday_amount)} EGP`;
  const actions=document.createElement('div');actions.className='rate-actions';const edit=document.createElement('button');edit.className='btn primary';edit.textContent='Change';edit.onclick=()=>form(row);
  const del=document.createElement('button');del.className='btn danger';del.textContent='Delete';del.disabled=!future;del.title=future?'Delete unused future schedule':'Current and historical rates are protected';del.onclick=()=>remove(row);
  actions.append(edit,del);card.append(title,date,value,actions);box.append(card);
 }
 if(!visible.length)box.textContent='No rates found for this category.';
}
function form(row){
 // Today's or a scheduled rate is edited in place; otherwise a new rate is added (today by default).
 editing=row?.effective_from>=today?row:null;$('rateTitle').textContent=editing?'Change rate':'New rate';
 $('kmFields').hidden=kind!=='KM';$('allowanceFields').hidden=kind==='KM';
 $('rateProject').replaceChildren(...projects.map(code=>{const o=document.createElement('option');o.value=o.textContent=code;return o}));$('rateProject').value=row?.subject||projects[0]||'';
 $('rateAmount').value=row?.rate_per_km!=null?Number(row.rate_per_km)*10:'';$('rateDistance').value=10;
 $('rateNormal').value=row?.normal_amount??'';$('rateFriday').value=row?.friday_amount??'';$('rateSaturday').value=row?.saturday_amount??'';
 for(const id of ['rateAmount','rateDistance','rateProject'])$(id).required=kind==='KM';for(const id of ['rateNormal','rateFriday','rateSaturday'])$(id).required=kind!=='KM';
 $('rateDate').min=today;$('rateDate').value=editing?.effective_from||today;$('rateDate').disabled=editing?.effective_from===today;$('rateProject').disabled=!!editing;dateHint();$('rateEditor').showModal();
}
// Explains the date choice: today re-prices today's trips/allowances at once; a later date schedules it.
function dateHint(){const d=$('rateDate').value,h=$('rateDateHint');if(!h)return;
 h.textContent=d===today?(kind==='KM'?"Starts now: today's trips for this project are re-priced (Finance-approved and rent-paid trips keep the old price).":"Starts now: today's allowances are recalculated (finalised ones keep their amount)."):'Scheduled: applies from the chosen date; nothing changes before then.'}
function savedMessage(data,out){
 if(data.effectiveFrom!==today)return 'Rate scheduled from '+data.effectiveFrom+'. Existing history is unchanged.';
 const n=Number(out?.repriced||0),kept=out?.kept||[],what=kind==='KM'?'trip':'allowance';
 let msg='New rate applies from today. Re-priced '+n+' '+what+(n===1?'':'s')+' from today.';
 if(kept.length)msg+=' '+kept.length+' kept the old price: '+kept.slice(0,5).map(k=>(k.engineer||k.person||'')+(k.reason==='finance_approved'?' (Finance approved)':k.reason==='rent_paid'?' (rent paid)':' (finalised)')).join(', ')+(kept.length>5?' …':'')+'.';
 return msg;
}
async function mutate(action,data){
 if(busy)return;busy=true;progress(action==='rates.delete'?'Deleting schedule…':'Saving rate…');$('rateSave').disabled=true;
 try{const out=await write(action,data);$('rateEditor').close();await load();result(action==='rates.delete'?'Future rate deleted.':savedMessage(data,out))}
 catch(e){result(e.message,false)}finally{busy=false;$('rateSave').disabled=false}
}
function remove(row){if(confirm('Delete this future rate schedule? The current rate remains in effect.'))mutate('rates.delete',{kind:row.kind,id:row.id,expected:row.expected})}
$('rateForm').onsubmit=e=>{
 e.preventDefault();const data={kind,subject:$('rateProject').value,effectiveFrom:$('rateDate').value,note:''};if(editing){data.id=editing.id;data.expected=editing.expected}
 if(kind==='KM'){data.ratePerKm=Number($('rateAmount').value)/Number($('rateDistance').value);if(!Number.isFinite(data.ratePerKm)||data.ratePerKm<=0)return result('Enter a valid amount and distance.',false)}
 else{data.normal=Number($('rateNormal').value);data.friday=Number($('rateFriday').value);data.saturday=Number($('rateSaturday').value)}mutate('rates.save',data);
};
$('rateDate').oninput=dateHint;
$('rateCancel').onclick=()=>{$('rateEditor').close()};$('addRate').onclick=()=>form(null);$('refreshRates').onclick=()=>load().catch(()=>{});
for(const tab of document.querySelectorAll('[data-kind]'))tab.onclick=()=>{kind=tab.dataset.kind;for(const t of document.querySelectorAll('[data-kind]')){t.classList.toggle('primary',t===tab);t.setAttribute('aria-selected',String(t===tab))}render()};
if(!session()?.user.roles.some(r=>['admin','super_admin'].includes(r)))document.querySelector('main').replaceChildren(document.createTextNode('Admin access required.'));
else load().catch(()=>{});
