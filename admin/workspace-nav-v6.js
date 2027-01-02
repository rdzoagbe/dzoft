/* DZOFT v6 unified navigation, same information architecture on all admin pages.
   Anchors are real routes; no placeholder (#) links and no invented data writes. */
(function(){
'use strict';
// Dashboard only (admin/index.html). The project page and the quote editor draw the same entries with editor-navigation.js.
var english=function(){return document.documentElement.lang==='en';};
/* Seven entries (17 Nov 2026, chosen by Roland), plus Marketing (21 Dec 2026) and Fidélité (26 Dec 2026, Phase 1: the yourloyalty console gets its own entry instead of hiding behind the dashboard card): one place per job. A project's own invoices, payments,
   journal and documents live in the project page, not in this menu. Old addresses still work:
   factures and paiements open Comptabilité, catalogue opens under Devis, rapports opens the dashboard,
   journal and documents open Projets. */
/* Safe navigation (29 Dec 2026): eight top-level entries + « Plus ».
   Marketing, Fidélité and Argent (EN: Accounts) were flattened out of Plus;
   Plus keeps only Catalogue, Paramètres and Corbeille. The phone bar still
   shows five entries + Plus, which opens every entry.
   Every old address keeps working (ALIAS below + the dashboard OLD_ROUTES). */
var PRIMARY=(window.DzoftPhase3&&window.DzoftPhase3.ADMIN_PRIMARY)||[
 {slug:'tableau-de-bord',fr:'Aujourd’hui',en:'Today',glyph:'⌂'},
 {slug:'clients',fr:'Dossiers',en:'Clients',glyph:'♧'},
 {slug:'devis',fr:'Devis',en:'Quotes',glyph:'▤'},
 {slug:'projets',fr:'Projets',en:'Projects',glyph:'▱'},
 {slug:'messages',fr:'Messages',en:'Messages',glyph:'☏'},
 {slug:'marketing',fr:'Marketing',en:'Marketing',glyph:'✦'},
 {slug:'yourloyalty',fr:'Fidélité',en:'Loyalty',glyph:'♡'},
 {slug:'comptabilite',fr:'Argent',en:'Accounts',glyph:'▧'}
];
var PLUS=(window.DzoftPhase3&&window.DzoftPhase3.ADMIN_PLUS)||[
 {slug:'catalogue',fr:'Catalogue',en:'Catalogue',glyph:'▦'},
 {slug:'parametres',fr:'Paramètres',en:'Settings',glyph:'⚙'},
 {slug:'corbeille',fr:'Corbeille',en:'Trash',glyph:'🗑'}
];
var routes=PRIMARY.concat(PLUS);
var ALIAS={'vue-globale':'tableau-de-bord','vue-classique':'tableau-de-bord',rapports:'tableau-de-bord',dossiers:'clients',demandes:'clients',dossier:'clients',
 factures:'comptabilite',paiements:'comptabilite',journal:'projets',documents:'projets',assistant:'parametres'};
var home=function(slug){return '#/'+slug;};
var url=function(item){return home(item.slug);};
var nav=document.querySelector('#app .side');
if(!nav)return;
nav.replaceChildren();
nav.removeAttribute('role');
nav.classList.add('dzoft-v6-nav');
var entries={};
/* Counters on the menu: new requests (Clients), unread client messages (Messages), items in the
   trash (Paramètres, where the trash lives). The dashboard reports them with setCount(); it may do so
   before this script runs, so the last values wait in window.DzoftMenuCounts. */
var COUNT_TEXT={clients:['nouvelle(s) demande(s)','new request(s)'],messages:['message(s) non lu(s)','unread message(s)'],parametres:['élément(s) dans la corbeille','item(s) in the trash'],corbeille:['élément(s) dans la corbeille','item(s) in the trash']};
function countBadge(slug){
 var b=document.createElement('span');b.className='dzoft-v6-count';b.dataset.countFor=slug;b.hidden=true;
 var n=document.createElement('span');n.setAttribute('aria-hidden','true');
 var sr=document.createElement('span');sr.className='sr-only';
 b.append(n,sr);return b;
}
function paintCount(b,count){
 var text=COUNT_TEXT[b.dataset.countFor],n=Math.max(0,Math.floor(Number(count)||0));
 b.hidden=!n||!text;if(b.hidden)return;
 b.firstChild.textContent=n>99?'99+':String(n);
 b.lastChild.textContent=' · '+n+' '+text[english()?1:0];
}
function setCount(slug,count){
 window.DzoftMenuCounts=window.DzoftMenuCounts||{};window.DzoftMenuCounts[slug]=count;
 document.querySelectorAll('[data-count-for="'+slug+'"]').forEach(function(b){paintCount(b,count);});
}
function paintAllCounts(){var all=window.DzoftMenuCounts||{};Object.keys(all).forEach(function(slug){setCount(slug,all[slug]);});}
function buildLink(item,parent){
 var a=document.createElement('a');
 a.href=url(item);a.className='dzoft-v6-link';a.dataset.route=item.slug;
 var icon=document.createElement('span');icon.className='dzoft-v6-icon';icon.setAttribute('aria-hidden','true');icon.textContent=item.glyph;
 var label=document.createElement('span');label.className='dzoft-v6-label';label.textContent=english()?item.en:item.fr;label.dataset.fr=item.fr;label.dataset.en=item.en;
 a.append(icon,label,countBadge(item.slug));
 parent.appendChild(a);
 entries[item.slug]=a;
 return a;
}
PRIMARY.forEach(function(item){buildLink(item,nav);});
var plusBox=document.createElement('details');plusBox.className='dzoft-v6-plus';
var plusSummary=document.createElement('summary');plusSummary.className='dzoft-v6-link dzoft-v6-plus-summary';
var plusIcon=document.createElement('span');plusIcon.className='dzoft-v6-icon';plusIcon.setAttribute('aria-hidden','true');plusIcon.textContent='⋯';
var plusLabel=document.createElement('span');plusLabel.className='dzoft-v6-label';
plusSummary.append(plusIcon,plusLabel);plusBox.appendChild(plusSummary);
PLUS.forEach(function(item){buildLink(item,plusBox);});
nav.appendChild(plusBox);
/* Phone: the bottom-bar « Plus » button owns opening, so the group stays open
   and CSS hides its links until the bar is expanded. */
try{if(window.matchMedia&&window.matchMedia('(max-width:650px)').matches)plusBox.open=true;}catch(e){}
/* Phone bar (17 Nov 2026): four main entries plus « Plus », which opens every entry. Desktop ignores it. */
var more=null;
if(typeof nav.addEventListener==='function'){
 more=document.createElement('button');more.type='button';more.className='dzoft-v6-more';more.setAttribute('aria-expanded','false');
 var moreIcon=document.createElement('span');moreIcon.className='dzoft-v6-icon';moreIcon.setAttribute('aria-hidden','true');moreIcon.textContent='⋯';
 var moreLabel=document.createElement('span');moreLabel.className='dzoft-v6-label';more.append(moreIcon,moreLabel);
 nav.appendChild(more);
 var setMore=function(open){nav.classList.toggle('dzoft-v6-open',open);more.setAttribute('aria-expanded',String(open));translate();};
 more.addEventListener('click',function(e){e.stopPropagation();setMore(!nav.classList.contains('dzoft-v6-open'));});
 nav.addEventListener('click',function(e){if(e.target.closest('a'))setMore(false);});
 document.addEventListener('click',function(e){if(!nav.contains(e.target))setMore(false);});
 document.addEventListener('keydown',function(e){if(e.key==='Escape')setMore(false);});
}
function active(){
 var current=location.hash.replace(/^#\/?/,'').split('/')[0]||'tableau-de-bord'; // #/messages/<client> is still Messages
 var selected=ALIAS[current]||current;
 Object.keys(entries).forEach(function(key){
   var a=entries[key];if(key===selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 });
 if(PLUS.some(function(item){return item.slug===selected;}))plusBox.open=true;
 var main=document.getElementById('dzoft-v6-page-title');
 var currentLabel=entries[selected]&&entries[selected].querySelector('.dzoft-v6-label');
 if(main)main.textContent=currentLabel?currentLabel.textContent:(english()?'Workspace':'Espace de gestion');
 // Keep installed mobile navigation consistent without changing its logout logic.
 document.querySelectorAll('#dzoft-installed-menu-panel [data-app-route]').forEach(function(a){
   if(a.dataset.appRoute===selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 });
}
function translate(){
 if(more){var open=nav.classList.contains('dzoft-v6-open');moreLabel.textContent=open?(english()?'Close':'Fermer'):(english()?'More':'Plus');}
 routes.forEach(function(item){var a=entries[item.slug],label=a&&a.querySelector('.dzoft-v6-label');if(label)label.textContent=english()?item.en:item.fr;});
 plusLabel.textContent=english()?'More':'Plus';
 active();
}
function mobile(){
 var panel=document.getElementById('dzoft-installed-menu-panel');
 if(!panel)return;
 // Existing installed-app-menu.js owns the toggle and delegated route handler.
 // Rebuild only its navigation destinations, retaining its "view website" link and safe logout control.
 var site=panel.querySelector('a[href="../?workspace=admin"]');
 var old=Array.from(panel.querySelectorAll('[data-app-action="logout"]'))[0];
 panel.replaceChildren();
 var title=document.createElement('p');title.className='installed-menu-heading';title.textContent=english()?'Navigation':'Navigation';panel.appendChild(title);
 routes.forEach(function(item){
   var b=document.createElement('button');b.type='button';b.className='installed-menu-item';b.dataset.appRoute=item.slug;
   var icon=document.createElement('span');icon.className='installed-menu-icon';icon.setAttribute('aria-hidden','true');icon.textContent=item.glyph;
   var txt=document.createElement('span');txt.className='installed-menu-label';txt.dataset.fr=item.fr;txt.dataset.en=item.en;txt.textContent=english()?item.en:item.fr;
   b.append(icon,txt,countBadge(item.slug));panel.appendChild(b);
 });
 if(site)panel.appendChild(site);
 if(old)panel.appendChild(old);
}
mobile();
document.addEventListener('dzoft:locale-change',function(){translate();paintAllCounts();var panel=document.getElementById('dzoft-installed-menu-panel');if(panel)panel.querySelectorAll('[data-fr][data-en]').forEach(function(x){x.textContent=x.dataset[english()?'en':'fr'];});});
window.addEventListener('hashchange',active);
window.addEventListener('pageshow',active);
translate();
paintAllCounts();
window.DzoftNavigationV6={routes:routes.map(function(r){return r.slug;}),primary:PRIMARY.map(function(r){return r.slug;}),plus:PLUS.map(function(r){return r.slug;}),refresh:active,setCount:setCount};
})();
