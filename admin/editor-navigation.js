/* DZOFT unified navigation for authenticated quote and project editors.
   Adds shared presentation only. Never changes document or invoice records. */
(function(){
 'use strict';
 var body=document.body;
 if(!body.classList.contains('dzoft-editor')||document.getElementById('dzoft-editor-sidebar'))return;
 var quote=new URLSearchParams(location.search).get('q')||'';
 var valid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(quote);
 var quotePage=/\/devis\.html$/i.test(location.pathname);
 var aside=document.createElement('aside');
 aside.id='dzoft-editor-sidebar';
 aside.className='dzoft-editor-sidebar';
 aside.setAttribute('aria-label','Navigation DZOFT');
 /* Same entries, same order and same names as the dashboard (Fidélité added 26 Dec 2026, Phase 1) and the « Dossier client » page (17 Nov 2026).
    The quote editor shows « Devis » as current; the « Outils du projet » page shows « Projets ». */
 var q=encodeURIComponent(quote);
 /* Safe navigation (29 Dec 2026): same eight top-level entries + « Plus » (Catalogue/Paramètres/Corbeille) as the dashboard. */
 var paths=[
  {route:'./#/tableau-de-bord',fr:'Aujourd’hui',en:'Today',icon:'⌂'},
  {route:'./#/clients',fr:'Dossiers',en:'Clients',icon:'♧'},
  {route:'./#/devis',fr:'Devis',en:'Quotes',icon:'▤',active:quotePage},
  {route:'./#/projets',fr:'Projets',en:'Projects',icon:'▱',active:!quotePage},
  {route:'./#/messages',fr:'Messages',en:'Messages',icon:'☏'},
  {route:'./#/marketing',fr:'Marketing',en:'Marketing',icon:'✦'},
  {route:'./#/yourloyalty',fr:'Fidélité',en:'Loyalty',icon:'♡'},
  {route:'./#/comptabilite',fr:'Argent',en:'Accounts',icon:'▧'},
  {plus:true},
  {route:'./#/catalogue',fr:'Catalogue',en:'Catalogue',icon:'▦',inPlus:true},
  {route:'./#/parametres',fr:'Paramètres',en:'Settings',icon:'⚙',inPlus:true},
  {route:'./#/corbeille',fr:'Corbeille',en:'Trash',icon:'🗑',inPlus:true}
 ];
 var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]});};
 var linkHtml=function(p){
   return '<a href="'+esc(p.route)+'"'+(p.active?' aria-current="page" class="dzoft-editor-active"':'')+
    ' data-fr="'+esc(p.fr)+'" data-en="'+esc(p.en)+'"><span aria-hidden="true">'+esc(p.icon)+'</span><span class="dzoft-editor-item-label">'+esc(p.fr)+'</span>'+'</a>';
 };
 aside.innerHTML='<a class="dzoft-editor-logo" href="./#/tableau-de-bord"><img alt="" src="../assets/dzoft-favicon.svg"><strong>DZOFT</strong></a>'+
  '<nav aria-label="Navigation principale">'+paths.filter(function(p){return p.route&&!p.inPlus;}).map(linkHtml).join('')+
  '<details class="dzoft-editor-plus"><summary data-fr="Plus" data-en="More"><span aria-hidden="true">⋯</span><span class="dzoft-editor-item-label">Plus</span></summary>'+
  paths.filter(function(p){return p.inPlus;}).map(linkHtml).join('')+'</details></nav>';
 var toggle=document.createElement('button');
 toggle.type='button';toggle.className='dzoft-editor-menu-toggle';toggle.setAttribute('aria-label','Ouvrir la navigation');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','dzoft-editor-sidebar');toggle.textContent='☰';
 /* Phone (15 Dec 2026): the same dark top bar and the same bottom bar as the dashboard, so every admin page opens and
    moves the same way. The top bar carries the logo and the ☰ button; the bottom bar has the dashboard's four entries
    and « Plus », which opens the full menu (the same drawer as ☰). Both are hidden on a computer and in print. */
 var phonebar=document.createElement('div');
 phonebar.className='dzoft-editor-phonebar';
 phonebar.innerHTML='<a class="dzoft-editor-phonebrand" href="./#/tableau-de-bord"><img alt="" src="../assets/dzoft-mark.svg" width="34" height="34"><span><b>DZOFT</b><small data-fr="Gestion" data-en="Workspace">Gestion</small></span></a>';
 phonebar.appendChild(toggle);
 var bottom=document.createElement('nav');
 bottom.className='dzoft-editor-bottom';
 bottom.setAttribute('aria-label','Raccourcis');
 bottom.innerHTML=paths.filter(function(p){return /\/(tableau-de-bord|clients|devis|projets|messages)$/.test(p.route||'');}).map(function(p){
   return '<a href="'+esc(p.route)+'"'+(p.active?' aria-current="page"':'')+' data-fr="'+esc(p.fr)+'" data-en="'+esc(p.en)+'"><span aria-hidden="true">'+esc(p.icon)+'</span><span class="dzoft-editor-item-label">'+esc(p.fr)+'</span></a>';
 }).join('')+'<button type="button" class="dzoft-editor-more" aria-expanded="false" aria-controls="dzoft-editor-sidebar"><span aria-hidden="true">⋯</span><span class="dzoft-editor-item-label">Plus</span></button>';
 var more=bottom.querySelector('.dzoft-editor-more');
 body.prepend(phonebar);
 body.prepend(aside);
 body.appendChild(bottom);
 var overlay=document.createElement('button');
 overlay.type='button';overlay.className='dzoft-editor-overlay';overlay.setAttribute('aria-label','Fermer la navigation');overlay.hidden=true;body.appendChild(overlay);
 /* On a phone (≤ 950 px, same limit as editor-navigation.css) the closed menu slides off screen: it is made inert so
    neither the keyboard nor a screen reader can reach it. When open, focus moves into it, Tab stays inside, and
    Escape or the overlay closes it and gives focus back to the ☰ button (18 Nov 2026). */
 var mobile=window.matchMedia('(max-width:950px)');
 function isOpen(){return body.classList.contains('dzoft-editor-menu-open');}
 function sync(){
   var open=isOpen();
   aside.inert=mobile.matches&&!open;
   overlay.hidden=!mobile.matches||!open;
   toggle.setAttribute('aria-expanded',String(mobile.matches&&open));
   more.setAttribute('aria-expanded',String(mobile.matches&&open));
 }
 var opener=toggle; // focus goes back to the button that opened the menu (☰ or « Plus »)
 function close(giveFocusBack){
   var was=isOpen();
   body.classList.remove('dzoft-editor-menu-open');sync();
   if(giveFocusBack&&was)(opener.offsetParent?opener:toggle).focus();
 }
 function flip(from){
   var open=!isOpen();
   if(open)opener=from;
   body.classList.toggle('dzoft-editor-menu-open',open);sync();
   if(open){var first=aside.querySelector('a[href]');if(first)first.focus();}
 }
 toggle.addEventListener('click',function(){flip(toggle);});
 more.addEventListener('click',function(){flip(more);});
 overlay.addEventListener('click',function(){close(true);});
 document.addEventListener('keydown',function(e){
   if(!mobile.matches||!isOpen())return;
   if(e.key==='Escape'){e.preventDefault();close(true);return;}
   if(e.key!=='Tab')return;
   var links=Array.prototype.slice.call(aside.querySelectorAll('a[href]'));
   var first=links[0],last=links[links.length-1],inside=aside.contains(document.activeElement);
   if(!first)return;
   if(e.shiftKey&&(!inside||document.activeElement===first)){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&(!inside||document.activeElement===last)){e.preventDefault();first.focus();}
 });
 aside.addEventListener('click',function(e){if(e.target.closest('a'))close(false);});
 if(mobile.addEventListener)mobile.addEventListener('change',function(){close(false);});
 sync();
 function translate(){
   var english=document.documentElement.lang==='en';
   aside.querySelectorAll('a[data-fr][data-en],summary[data-fr][data-en]').forEach(function(a){
     a.querySelector('.dzoft-editor-item-label').textContent=a.dataset[english?'en':'fr'];
   });
   bottom.querySelectorAll('a[data-fr][data-en]').forEach(function(a){a.querySelector('.dzoft-editor-item-label').textContent=a.dataset[english?'en':'fr'];});
   more.querySelector('.dzoft-editor-item-label').textContent=english?'More':'Plus';
   bottom.setAttribute('aria-label',english?'Shortcuts':'Raccourcis');
   var small=phonebar.querySelector('small');small.textContent=small.dataset[english?'en':'fr'];
   toggle.setAttribute('aria-label',english?'Open navigation':'Ouvrir la navigation');
   overlay.setAttribute('aria-label',english?'Close navigation':'Fermer la navigation');
   aside.setAttribute('aria-label',english?'DZOFT navigation':'Navigation DZOFT');
   aside.querySelector('nav').setAttribute('aria-label',english?'Main navigation':'Navigation principale');
 }
 document.addEventListener('dzoft:locale-change',translate);translate();
})();
