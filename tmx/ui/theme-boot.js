/* Telecomax UI — runs first in <head> so the page never flashes the wrong theme. */
(function(){
 var root=document.documentElement,t='';
 try{t=localStorage.getItem('tmx.theme')||''}catch(e){}
 if(t!=='light'&&t!=='dark')t=(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches)?'light':'dark';
 root.dataset.theme=t;root.dataset.auditTheme=t;root.classList.add('tmx-ui');if(!root.id)root.id='tmx';
 root.style.colorScheme=t;try{localStorage.setItem('tmx.audit.theme',t)}catch(e){}
 var l='';try{l=localStorage.getItem('tmx.lang')||''}catch(e){}
 if(l==='ar'){root.lang='ar';root.dir='rtl';root.classList.add('tmx-ar')}
})();
