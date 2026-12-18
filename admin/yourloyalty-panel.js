/* DZOFT dashboard · yourloyalty panel (18 Dec 2026, Roland's request: sign in once at DZOFT and see yourloyalty too).
   yourloyalty is Roland's other product (loyalty cards for local shops): its own site, its own database, its own sign-in.
   This card shows its totals under the figures of the dashboard: shops, subscriptions, trials, clients, visits over 30 days,
   then each shop and the last lines of its journal. Read-only, totals only: never a shop's client list (it belongs to
   the shop). Actions (suspending a shop…) stay in the yourloyalty console, one link away.
   The data comes from the server function « yourloyalty-summary », which checks the owner and his second factor. */
(function(global){
'use strict';
var CONSOLE='https://fidelite.dzoft.com/admin';
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var adminEn=function(){return document.documentElement.lang==='en';};
var tr=function(fr,en){return adminEn()?en:fr;};
var PLANS={trial:['Essai','Trial'],salon:['Salon','Salon'],enseigne:['Enseigne','Enseigne'],suspended:['Suspendu','Suspended']};
var ACTIONS={shop_created:['Nouveau commerce inscrit','New shop signed up'],clients_exported:['Export de la liste des clients','Client list exported'],
 shop_suspended:['Commerce suspendu','Shop suspended'],shop_restored:['Commerce rétabli','Shop restored'],
 subscription_started:['Abonnement démarré','Subscription started'],subscription_ended:['Abonnement terminé','Subscription ended']};
/* A missing or unreadable date is « — », never « Invalid Date ». */
function day(v){
 var d=v?new Date(v):null;if(!d||isNaN(d.getTime()))return '—';
 return d.toLocaleDateString(adminEn()?'en-GB':'fr-FR',{day:'numeric',month:'short',year:'numeric'});
}
function plan(s){var p=PLANS[s.plan];return p?tr(p[0],p[1]):String(s.plan||'—');}
/* One short sentence on where the shop stands with its trial or its subscription. */
function standing(s,now){
 now=now||Date.now();
 if(s.plan==='suspended')return tr('Suspendu dans la console yourloyalty','Suspended in the yourloyalty console');
 if(s.subscription_status==='past_due')return tr('Paiement en retard','Payment overdue');
 if(s.plan==='salon'||s.plan==='enseigne'){
  if(!s.subscription_period_end)return tr('Abonné','Subscribed');
  return s.subscription_cancel_at_period_end?tr('Abonnement résilié, actif jusqu’au ','Subscription cancelled, active until ')+day(s.subscription_period_end)
   :tr('Abonné, prochaine échéance le ','Subscribed, next payment on ')+day(s.subscription_period_end);
 }
 if(!s.trial_ends_at)return tr('Essai','Trial');
 return new Date(s.trial_ends_at).getTime()<now?tr('Essai terminé le ','Trial ended on ')+day(s.trial_ends_at):tr('Essai jusqu’au ','Trial until ')+day(s.trial_ends_at);
}
function action(e){var a=ACTIONS[e.action];return a?tr(a[0],a[1]):String(e.action||'');}
function tile(n,fr,en){return '<div class="yl-tile"><strong>'+esc(n)+'</strong><span>'+esc(tr(fr,en))+'</span></div>';}
function body(data){
 var t=data.totals||{},shops=data.shops||[],events=data.events||[];
 var h='<div class="yl-tiles">'+tile(t.shops||0,'Commerces','Shops')+tile(t.subscribed||0,'Abonnés','Subscribed')+tile(t.trial||0,'En essai','On trial')
  +tile(t.clients||0,'Clients des commerces','Shops’ clients')+tile(t.visits_30d||0,'Passages sur 30 jours','Visits over 30 days')+'</div>';
 if(t.suspended)h+='<p class="yl-note">'+esc(t.suspended+tr(t.suspended>1?' commerces suspendus.':' commerce suspendu.',t.suspended>1?' shops suspended.':' shop suspended.'))+'</p>';
 if(!shops.length)h+='<p class="yl-empty">'+esc(tr('Aucun commerce inscrit pour le moment.','No shop has signed up yet.'))+'</p>';
 else h+='<ul class="yl-shops">'+shops.map(function(s){
  return '<li><div class="yl-shop"><b>'+esc(s.name)+'</b><small>'+esc([s.city,day(s.created_at)==='—'?'':tr('inscrit le ','signed up on ')+day(s.created_at)].filter(Boolean).join(' · '))+'</small></div>'
   +'<div class="yl-state"><span class="yl-plan yl-'+esc(String(s.plan).replace(/[^a-z]/g,''))+'">'+esc(plan(s))+'</span><small>'+esc(standing(s))+'</small></div>'
   +'<div class="yl-counts"><span>'+esc(s.clients)+' '+esc(tr(s.clients>1?'clients':'client',s.clients===1?'client':'clients'))+'</span><small>'
   +esc(s.visits_30d)+' '+esc(tr(s.visits_30d>1?'passages sur 30 j':'passage sur 30 j',s.visits_30d===1?'visit in 30 d':'visits in 30 d'))+'</small></div></li>';
 }).join('')+'</ul>';
 if(events.length)h+='<details class="yl-journal"><summary>'+esc(tr('Dernières lignes du journal','Latest journal lines'))+'</summary><ul>'+events.map(function(e){
  return '<li><span>'+esc(day(e.created_at))+'</span> '+esc(action(e))+(e.shop_name?' · '+esc(e.shop_name):'')+'</li>';
 }).join('')+'</ul></details>';
 return h;
}
/* Why nothing can be shown, in plain words. */
function problem(code){
 if(code==='not_configured')return tr('Le panneau n’est pas encore relié à yourloyalty (réglage à faire une fois).','The panel is not linked to yourloyalty yet (a one-time setting).');
 if(code==='secret_refused')return tr('yourloyalty a refusé la clé du panneau : elle doit être la même des deux côtés.','yourloyalty refused the panel key: it must be the same on both sides.');
 if(code==='second_factor_required'||code==='forbidden')return tr('Reconnectez-vous avec votre code de sécurité pour voir ces chiffres.','Sign in again with your security code to see these figures.');
 return tr('yourloyalty ne répond pas pour le moment. Réessayez dans un instant.','yourloyalty is not answering right now. Try again in a moment.');
}
var state={status:'idle',data:null,code:''},busy=false;
function box(){return document.getElementById('sd-yourloyalty');}
function render(){
 var b=box();if(!b)return;
 var h='<div class="yl-head"><div><h2>yourloyalty</h2><p>'+esc(tr('Vos cartes de fidélité pour les commerces : chiffres seulement, jamais les fiches de leurs clients.',
  'Your loyalty cards for shops: figures only, never their clients’ records.'))+'</p></div><div class="yl-actions">'
  +'<button type="button" class="btn line" data-yl="refresh"'+(busy?' disabled':'')+'>'+esc(tr('Actualiser','Refresh'))+'</button>'
  +'<a class="btn line" href="'+CONSOLE+'" target="_blank" rel="noopener noreferrer">'+esc(tr('Ouvrir la console yourloyalty ↗','Open the yourloyalty console ↗'))+'</a></div></div>';
 if(state.status==='ready')h+=body(state.data);
 else if(state.status==='error')h+='<p class="yl-empty" role="status">'+esc(problem(state.code))+'</p>';
 else h+='<p class="yl-empty" role="status">'+esc(tr('Chargement…','Loading…'))+'</p>';
 b.innerHTML=h;b.hidden=false;
}
function load(){
 if(busy||!box()||!global.RDsb||typeof global.RDsb.fn!=='function')return Promise.resolve();
 busy=true;if(state.status!=='ready')state.status='loading';render();
 return Promise.resolve().then(function(){return global.RDsb.fn('yourloyalty-summary',{});}).then(function(d){
  if(d&&d.totals&&Array.isArray(d.shops))state={status:'ready',data:d,code:''};
  else state={status:'error',data:null,code:(d&&d.error)||'unavailable'};
 }).catch(function(e){
  var m=/not_configured|secret_refused|second_factor_required|forbidden/.exec(String((e&&e.message)||''));
  // 404 = the server function is not deployed yet: the same « not linked yet » as a missing key.
  state={status:'error',data:null,code:m?m[0]:(e&&e.status===404?'not_configured':'unavailable')};
 }).then(function(){busy=false;render();});
}
/* The dashboard announces when its own data is there: the owner is signed in. Read once (again only if that read failed, at most once a minute),
   then on « Actualiser ». This script comes last: the dashboard may already be there, so a session also starts it. */
var started=false;
var lastTry=0;
function start(){var now=Date.now();if(state.status==='ready'||now-lastTry<60000)return;lastTry=now;started=true;load();}
global.addEventListener('dzoft:data-refreshed',start);
document.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('[data-yl="refresh"]');if(b)load();});
document.addEventListener('dzoft:locale-change',function(){if(started)render();});
try{if(global.RDsb&&global.RDsb.session&&global.RDsb.session())start();}catch(e){}
global.DzoftYourloyalty={load:load,body:body,standing:standing,problem:problem,day:day};
})(window);
