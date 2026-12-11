/* Telecomax UI shell: shared app bar, navigation drawer, light/dark theme and filter clear buttons.
   It only adds UI around each page; page logic, IDs and API calls stay untouched. */
(function(){
 if(window.__tmxShell)return;window.__tmxShell=true;
 const root=document.documentElement;if(!root.id)root.id='tmx';root.classList.add('tmx-ui');
 const page=(location.pathname.split('/').pop()||'index.html').toLowerCase();
 const isHome=page===''||page==='index.html';

 /* ---------- Session ---------- */
 function user(){
  try{const u=JSON.parse(sessionStorage.getItem('tmx_portal_user')||localStorage.getItem('tmx_portal_user_persist')||'null');if(u)return u}catch(e){}
  try{
   const s=JSON.parse(sessionStorage.getItem('telecomax.web.session.v1')||'null');
   if(s&&s.user){const r=s.user.roles||[];const role=r.includes('admin')||r.includes('super_admin')?'Admin':r.includes('pm')?'PM':r.includes('finance')?'Finance':'Engineer';
    return {name:s.user.name,role,kind:role==='Engineer'?'engineer':'management',km:true,custody:true,portalToken:'unified:'+s.user.id}}
  }catch(e){}
  return null;
 }
 function counts(){try{return JSON.parse(sessionStorage.getItem('tmx.ui.counts')||'{}')}catch(e){return {}}}

 /* ---------- Navigation model (mirrors the portal home role rules) ---------- */
 const I={
  home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  gauge:'<circle cx="12" cy="12" r="9"/><path d="M12 12l4-3"/>',
  wallet:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M16 12h2"/><path d="M3 10h18"/>',
  car:'<path d="M5 16l1.5-5h11L19 16"/><rect x="3" y="16" width="18" height="3" rx="1"/><path d="M7 19v1M17 19v1"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  receipt:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  send:'<path d="M4 12h12"/><path d="M12 6l6 6-6 6"/><path d="M20 5v14"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14.8c2 .7 3.2 2.5 3.6 5.2"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  rate:'<path d="M5 19L19 5"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  trip:'<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 000-6H9a3 3 0 010-6h6.5"/>',
  hist:'<path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>'
 };
 function items(u){
  const L=[];const add=(group,label,href,icon,badge)=>L.push({group,label,href,icon,badge});
  add('','Overview','index.html','home');
  if(!u)return L;
  if(u.kind==='engineer'){
   if(u.km){add('KM & Benzine','Trips app','/km/index.html?view=start&portalLabel=Trips%20App&silentSso=1','trip');add('KM & Benzine','Trips history','/km/index.html?view=history&portalLabel=Trips%20History&silentSso=1','hist')}
   if(u.custody){add('Custody','Custody app','/custody/index.html?view=home&portalLabel=Custody%20App&silentSso=1','receipt');add('Custody','Custody history','/custody/index.html?view=history&portalLabel=Custody%20History&silentSso=1','hist')}
   return L;
  }
  const c=counts();
  if(u.role==='Finance'){
   if(u.km)add('KM & Benzine','KM Odometer Audit','km-finance-audit.html','gauge',c.financeAudit);
   if(u.custody){add('Custody','Custody Review','custody-finance-review.html','receipt',c.financeReview);add('Custody','Custody Transfer','custody-finance-transfers.html','send',c.needsTransfer)}
   return L;
  }
  if(u.km){
   add('KM & Benzine','KM Odometer Audit','photo-audit.html','gauge',c.pmAudit);
   add('KM & Benzine','Engineer Balances','km-balances.html','wallet');
   add('KM & Benzine','Add Solfa','km-solfa.html','wallet');
   add('KM & Benzine','Pay Cars Rent','km-rent.html','car');
   add('KM & Benzine','Allowance Acceptance','allowance-audit.html','cal',c.allowance);
  }
  if(u.custody){
   add('Custody','Custody Review','custody-pm-review.html','receipt',c.pmReview);
   add('Custody','Custody Transfer',u.role==='Admin'?'custody-finance-transfers.html':'custody-pm-transfers.html','send',c.needsTransfer);
  }
  if(u.role==='Admin'){add('Admin','Users Management','users-management.html','users');add('Admin','App Rates','app-rates.html','rate');add('Admin','Projects','projects.html','folder')}
  return L;
 }
 const TITLES={'photo-audit.html':['KM & Benzine','KM Odometer Audit'],'km-finance-audit.html':['KM & Benzine','KM Odometer Audit'],'km-balances.html':['KM & Benzine','Engineer Balances'],
  'km-solfa.html':['KM & Benzine','Add Solfa'],'km-rent.html':['KM & Benzine','Pay Cars Rent'],'allowance-audit.html':['KM & Benzine','Allowance Acceptance'],
  'custody-pm-review.html':['Custody','Custody Review'],'custody-finance-review.html':['Custody','Custody Review'],'custody-pm-transfers.html':['Custody','Custody Transfer'],
  'custody-finance-transfers.html':['Custody','Custody Transfer'],'custody-engineer-management.html':['Custody','Engineer Management'],'custody-management-users.html':['Custody','Management Users'],
  'users-management.html':['Admin','Users Management'],'app-rates.html':['Admin','App Rates'],'projects.html':['Admin','Projects'],'index.html':['','Overview']};
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const svg=(p,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
 function lang(){try{return localStorage.getItem('tmx.lang')==='ar'?'ar':'en'}catch(e){return 'en'}}
 // Arabic / English switcher (translates the page in place).
 if(!document.querySelector('script[src="/tmx/ui/i18n.js"]')){const s=document.createElement('script');s.src='/tmx/ui/i18n.js';document.head.append(s)}
 function withSSO(href,u){
  if(/^https?:/i.test(href))return href;
  const t=u&&(u.portalToken||u.custodyToken);return t?href+'#sso='+encodeURIComponent(t):href;
 }
 function current(href){const p=href.split('?')[0].split('/').pop().toLowerCase();return p===page||(page==='km-finance-audit.html'&&p==='photo-audit.html')}

 /* ---------- Theme ---------- */
 function setTheme(t){
  root.dataset.theme=t;root.dataset.auditTheme=t;root.style.colorScheme=t;
  try{localStorage.setItem('tmx.theme',t);localStorage.setItem('tmx.audit.theme',t)}catch(e){}
  document.querySelectorAll('[data-tmx-theme-label]').forEach(n=>n.textContent=t==='dark'?'Light mode':'Dark mode');
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.content=t==='dark'?'#090C13':'#F4F5F9');
  dispatchEvent(new CustomEvent('tmx-theme',{detail:t}));
 }
 window.TMXUI={setTheme,toggleTheme:()=>setTheme(root.dataset.theme==='dark'?'light':'dark'),openNav,closeNav,refreshNav:()=>renderNav()};
 // Keep every open tab in sync.
 addEventListener('storage',e=>{if(e.key==='tmx.theme'&&(e.newValue==='light'||e.newValue==='dark')&&e.newValue!==root.dataset.theme)setTheme(e.newValue)});

 /* ---------- DOM ---------- */
 let drawer,scrim,lastFocus;
 function renderNav(){
  const u=user(),list=items(u);root.classList.toggle('tmx-signed-out',!u);let html='',group=null;
  for(const it of list){
   if(it.group!==group){group=it.group;if(group)html+=`<div class="tmx-nav-group">${esc(group)}</div>`}
   const on=current(it.href);
   html+=`<a class="tmx-nav-item${on?' is-active':''}" href="${esc(withSSO(it.href,u))}"${on?' aria-current="page"':''}>${svg(I[it.icon])}<span>${esc(it.label)}</span>${Number(it.badge)>0?`<b class="tmx-badge">${esc(it.badge)}</b>`:''}</a>`;
  }
  const nav=document.querySelector('.tmx-nav');if(nav)nav.innerHTML=html;
  const who=document.querySelector('.tmx-drawer-user');
  if(who)who.innerHTML=u?`<span class="tmx-avatar">${esc((u.name||'?').split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())}</span><span><b>${esc(u.name)}</b><small>${esc(u.role||'')}</small></span>`:'<span><small>Not signed in</small></span>';
  const chip=document.querySelector('.tmx-userchip');if(chip){chip.hidden=!u;if(u)chip.innerHTML=`<span class="tmx-avatar sm">${esc((u.name||'?').split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())}</span><span>${esc(u.name)}</span>`}
  const out=document.querySelector('.tmx-logout');if(out)out.hidden=!u;
 }
 function openNav(){
  if(root.classList.contains('tmx-nav-pinned')&&matchMedia('(min-width: 1100px)').matches)return;
  lastFocus=document.activeElement;root.classList.add('tmx-nav-open');drawer.setAttribute('aria-hidden','false');
  drawer.querySelector('.tmx-drawer-close')?.focus();
 }
 function closeNav(){root.classList.remove('tmx-nav-open');drawer?.setAttribute('aria-hidden',String(!root.classList.contains('tmx-nav-pinned')));lastFocus?.focus?.()}
 function build(){
  const [group,title]=TITLES[page]||['',document.title.replace(/\s*[—|-]\s*Telecomax.*$/i,'')];
  const theme=root.dataset.theme;
  const bar=document.createElement('header');bar.className='tmx-appbar';
  bar.innerHTML=`<button type="button" class="tmx-icon-btn tmx-menu" aria-label="Open navigation">${svg('<path d="M4 7h16M4 12h16M4 17h16"/>',20)}</button>
   <a class="tmx-brand" href="${esc(withSSO('index.html',user()))}" aria-label="Telecomax Operations home"><span class="tmx-brand-bar"></span><span>TELECOMAX</span></a>
   <nav class="tmx-crumbs" aria-label="Breadcrumb">${group?`<span>${esc(group)}</span><span class="tmx-sep">/</span>`:''}<b>${esc(title)}</b></nav>
   <span class="tmx-spacer"></span>
   <button type="button" class="tmx-btn tmx-lang-btn" aria-label="Language"><span data-tmx-lang-label>${lang()==="ar"?"English":"العربية"}</span></button>
   <button type="button" class="tmx-btn tmx-theme-btn" aria-label="Switch light or dark theme">${svg('<path class="moon" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/><g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g>',17)}<span data-tmx-theme-label>${theme==='dark'?'Light mode':'Dark mode'}</span></button>
   ${isHome?'':`<a class="tmx-btn tmx-home-btn" href="${esc(withSSO('index.html',user()))}">${svg(I.home,17)}<span>Home</span></a>`}
   <span class="tmx-userchip" hidden></span>
   <button type="button" class="tmx-btn tmx-logout" hidden>Log out</button>`;
  drawer=document.createElement('aside');drawer.className='tmx-drawer';drawer.setAttribute('aria-label','Portal navigation');drawer.setAttribute('aria-hidden','true');
  drawer.innerHTML=`<div class="tmx-drawer-head"><span class="tmx-brand"><span class="tmx-brand-bar"></span><span>TELECOMAX<small>Operations portal</small></span></span><button type="button" class="tmx-icon-btn tmx-drawer-close" aria-label="Close navigation">${svg('<path d="M6 6l12 12M18 6L6 18"/>',18)}</button></div>
   <nav class="tmx-nav"></nav><div class="tmx-drawer-user"></div>`;
  scrim=document.createElement('div');scrim.className='tmx-scrim';
  document.body.prepend(scrim);document.body.prepend(drawer);document.body.prepend(bar);
  bar.querySelector('.tmx-menu').onclick=openNav;scrim.onclick=closeNav;drawer.querySelector('.tmx-drawer-close').onclick=closeNav;
  bar.querySelector('.tmx-theme-btn').onclick=()=>TMXUI.toggleTheme();
  bar.querySelector('.tmx-lang-btn').onclick=()=>window.TMXLang?.toggle();
  // Labelled "Log out" so compat.js signs out of every module, exactly as before.
  bar.querySelector('.tmx-logout').addEventListener('click',()=>{if(window.TMX&&!isHome)TMX.logout();else document.getElementById('logout')?.click()});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&root.classList.contains('tmx-nav-open'))closeNav()});
  drawer.addEventListener('click',e=>{if(e.target.closest('a'))closeNav()});
  if(isHome){root.classList.add('tmx-nav-pinned');drawer.setAttribute('aria-hidden','false')}
  renderNav();
  addEventListener('tmx-login',()=>setTimeout(renderNav,50));
  addEventListener('pageshow',renderNav);
  document.body.classList.add('tmx-shell');
  retire();
 }

 /* ---------- Retire the old per-page headers, back buttons and theme toggles ---------- */
 function retire(){
  const hide=el=>{if(el&&!el.closest('.tmx-appbar,.tmx-drawer'))el.classList.add('tmx-retired')};
  document.querySelectorAll('body > header:not(.tmx-appbar), #app > header.topbar, .shell > header.topbar, #appView > header.topbar, .audit-theme-toggle').forEach(hide);
  document.querySelectorAll('body > button, body > a').forEach(el=>{if(/operations|portal/i.test(el.textContent)&&getComputedStyle(el).position==='fixed')hide(el)});
 }
 new MutationObserver(()=>{document.querySelectorAll('.audit-theme-toggle:not(.tmx-retired)').forEach(e=>e.classList.add('tmx-retired'))}).observe(document.documentElement,{childList:true,subtree:true});

 const syncers=[];setInterval(()=>syncers.forEach(f=>f()),700); // Script-set values (e.g. option picks) also show the ×.
 /* ---------- Clear (×) for every filter/search field that lacks one ---------- */
 function clearable(){
  const sel='input[type="text"],input[type="search"],input:not([type])';
  for(const input of document.querySelectorAll(sel)){
   if(input.dataset.tmxClear||input.closest('.tmx-appbar,.tmx-drawer,dialog,.tmx-modal,form#userForm,form#driverForm,.audit-filter-row,.login,#loginView,.login-card'))continue;
   const hint=(input.placeholder||'')+' '+(input.getAttribute('role')||'')+' '+(input.id||'');
   if(!/search|select|choose|filter|combobox|non selected|all engineers/i.test(hint))continue;
   const box=input.parentElement;if(!box)continue;
   if([...box.children].some(c=>c!==input&&c.tagName==='BUTTON'&&/×|✕|x/i.test(c.textContent.trim())&&c.textContent.trim().length<=2))continue;
   input.dataset.tmxClear='1';
   const wrap=document.createElement('span');wrap.className='tmx-clear-wrap';input.before(wrap);wrap.append(input);
   const b=document.createElement('button');b.type='button';b.className='tmx-clear';b.textContent='×';
   const label=(input.closest('div,label')?.querySelector('label')?.textContent||input.placeholder||'field').trim();
   b.setAttribute('aria-label','Clear '+label);b.title='Clear';
   const sync=()=>wrap.classList.toggle('has-value',!!input.value);
   b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));sync();input.focus()});
   input.addEventListener('input',sync);input.addEventListener('change',sync);syncers.push(sync);sync();
   wrap.append(b);
  }
 }

 function start(){build();clearable();setTimeout(clearable,1500)}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
