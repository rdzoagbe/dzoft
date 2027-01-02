/* DZOFT « Créer » — one creation entry (29 Dec 2026, safe navigation).
   The same menu in the admin header and in a client dossier header:
   Devis / Flyer / Post / Vidéo. Every item only opens an EXISTING flow —
   nothing is created, saved or sent from here:
   - Devis: the Devis page's « Nouveau devis » choice (brief / modèle / manuel).
   - Flyer / Post in a dossier: the dossier Marque tab's brand-kit templates,
     with the matching template pre-selected and the request box focused.
   - Flyer / Post / Vidéo elsewhere, and Vidéo in a dossier: the Marketing
     page's « Préparer depuis un projet existant » window.
   Routes are preserved; this file writes nothing. */
(function(){
'use strict';
var en=function(){return document.documentElement.lang==='en';};
var tr=function(fr,english){return en()?english:fr;};
var ITEMS=[
 {id:'devis',fr:'Devis',en:'Quote',hintFr:'Brief, modèle ou manuel',hintEn:'Brief, template or manual'},
 {id:'flyer',fr:'Flyer',en:'Flyer',hintFr:'Gabarit aux couleurs du client',hintEn:'Template in the client’s colours'},
 {id:'post',fr:'Post',en:'Post',hintFr:'Post réseaux sociaux',hintEn:'Social media post'},
 {id:'video',fr:'Vidéo',en:'Video',hintFr:'Préparer depuis un projet',hintEn:'Prepare from a project'}
];
function dossierId(){
 var m=location.hash.replace(/^#\/?/,'').match(/^dossier\/([^/]+)/);
 return m?decodeURIComponent(m[1]):'';
}
/* Wait (briefly) for an element a route renders asynchronously, then act once. */
function whenReady(selector,act){
 var tries=0;
 (function tick(){
  var el=document.querySelector(selector);
  if(el&&!el.closest('[hidden]')){act(el);return;}
  if(++tries<40)setTimeout(tick,75);
 })();
}
function open(kind){
 var id=dossierId();
 if(kind==='devis'){
  location.hash='#/devis';
  whenReady('#b-qnew',function(b){b.click();});
  return;
 }
 if((kind==='flyer'||kind==='post')&&id){
  location.hash='#/dossier/'+encodeURIComponent(id)+'/marque';
  whenReady('#dz-bk3-template',function(sel){
   sel.value=kind==='flyer'?'flyer-recto':'post';
   sel.dispatchEvent(new Event('change',{bubbles:true}));
   var host=document.getElementById('dz-bk3-host');
   if(host)host.scrollIntoView({block:'start'});
   var prompt=document.getElementById('dz-bk3-prompt');
   if(prompt)prompt.focus({preventScroll:true});
  });
  return;
 }
 /* Flyer/Post/Video without a dossier, and Video in one: the existing
    Marketing preparation window (draft quote from a signed project). */
 location.hash='#/marketing';
 whenReady('#marketing [data-a="prepare"]',function(b){b.click();});
}
function build(extraClass){
 var wrap=document.createElement('details');
 wrap.className='dz-create'+(extraClass?' '+extraClass:'');
 wrap.setAttribute('data-no-translate','');
 var summary=document.createElement('summary');
 summary.className='dz-create-btn';
 summary.setAttribute('aria-haspopup','menu');
 var menu=document.createElement('div');
 menu.className='dz-create-menu';menu.setAttribute('role','menu');
 ITEMS.forEach(function(item){
  var b=document.createElement('button');
  b.type='button';b.className='dz-create-item';b.dataset.create=item.id;
  b.setAttribute('role','menuitem');
  var label=document.createElement('b'),hint=document.createElement('small');
  b.append(label,hint);
  b.addEventListener('click',function(){wrap.open=false;open(item.id);});
  menu.appendChild(b);
 });
 wrap.append(summary,menu);
 function paint(){
  summary.textContent='＋ '+tr('Créer','Create');
  summary.setAttribute('aria-label',tr('Créer : devis, flyer, post ou vidéo','Create: quote, flyer, post or video'));
  menu.setAttribute('aria-label',tr('Que voulez-vous créer ?','What do you want to create?'));
  menu.querySelectorAll('.dz-create-item').forEach(function(b,i){
   b.querySelector('b').textContent=tr(ITEMS[i].fr,ITEMS[i].en);
   b.querySelector('small').textContent=tr(ITEMS[i].hintFr,ITEMS[i].hintEn);
  });
 }
 wrap._paint=paint;paint();
 /* Keep the menu inside the viewport wherever the button sits: right-aligned
    on desktop (button near the right edge), but the installed-mobile header
    puts « Créer » top-left and a dossier button can land anywhere on a phone,
    where right:0 pushed the items off-screen leaving a blank panel. */
 function place(){
  if(!wrap.open)return;
  var rect=wrap.getBoundingClientRect(),width=menu.offsetWidth;
  if(!width)return;
  var margin=12,maxLeft=Math.max(margin,window.innerWidth-width-margin);
  var desired=rect.right-width;
  if(desired<margin)desired=rect.left;
  var left=Math.min(Math.max(desired,margin),maxLeft);
  menu.style.left=(left-rect.left)+'px';menu.style.right='auto';
 }
 wrap._place=place;
 wrap.addEventListener('toggle',place);
 wrap.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&wrap.open){wrap.open=false;summary.focus();}
 });
 return wrap;
}
var menus=[];
function paintAll(){menus=menus.filter(function(m){return m.isConnected;});menus.forEach(function(m){m._paint();});}
/* One shared resize listener (dossier re-renders replace their menu often;
   per-menu listeners would accumulate on detached nodes). */
window.addEventListener('resize',function(){
 menus=menus.filter(function(m){return m.isConnected;});
 menus.forEach(function(m){if(m.open)m._place();});
});
/* Admin header: one entry, always visible once signed in. */
var header=document.querySelector('#app .top .in');
if(header&&!document.getElementById('dz-create-admin')){
 var adminMenu=build('dz-create-admin');adminMenu.id='dz-create-admin';
 var site=header.querySelector('a[href="../?workspace=admin"]');
 if(site)header.insertBefore(adminMenu,site);else header.appendChild(adminMenu);
 menus.push(adminMenu);
}
/* Dossier header: the same entry, in the dossier's own actions. The dossier
   re-renders often, so re-add after each render (idempotent). */
function dossierMenu(){
 var actions=document.querySelector('.dz-head-actions');
 if(!actions||actions.querySelector('.dz-create'))return;
 var m=build('dz-create-dossier');
 actions.insertBefore(m,actions.firstChild);
 menus=menus.filter(function(x){return x.isConnected;});
 menus.push(m);
}
window.addEventListener('dzoft:dossier-rendered',dossierMenu); // dossier-brandkit dispatches on window
dossierMenu();
document.addEventListener('pointerdown',function(e){
 menus.forEach(function(m){if(m.open&&!m.contains(e.target))m.open=false;});
});
document.addEventListener('dzoft:locale-change',paintAll);
window.DzoftCreateMenu={open:open,items:ITEMS.map(function(i){return i.id;})};
})();
