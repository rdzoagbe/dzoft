/* DZOFT dashboard · yourloyalty panel (18 Dec 2026, Roland's request: sign in once at DZOFT and see yourloyalty too).
   yourloyalty is Roland's other product (loyalty cards for local shops): its own site, its own database, its own sign-in.
   This card shows its totals under the figures of the dashboard: shops, subscriptions, trials, clients, visits over 30 days,
   then each shop and the last lines of its journal. Never a shop's client list (it belongs to the shop).
   Same day, Roland: « that is my admin console, I need all to be there » → everything the yourloyalty console has is here:
   the owner's address, clients who accept offers, last visit, offers sent this month, and « Suspendre » / « Rétablir »
   (a suspension needs its reason, kept in yourloyalty's journal; nothing is sent before the confirming button).
   19 Dec 2026, Roland: « Build admin console » → the card on the dashboard is now short (figures, how many things to look at,
   one way in) and the whole console is its own page, #/yourloyalty, opened from the card (the menu keeps its seven entries):
   six figures with the monthly revenue, what to look at (failed payment, trial ending, no visit), new shops per week,
   the shops table with its filter and search, suspend or restore, the journal, and the sign-up link to share.
   The data comes from the server function « yourloyalty-summary », which checks the owner and his second factor. */
(function(global){
'use strict';
var CONSOLE='https://fidelite.dzoft.com/admin';
/* The page where a shop owner creates their own space (Roland shares this link; he never creates a shop himself). */
var SIGNUP='https://fidelite.dzoft.com/signup';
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
 if(s.plan==='suspended')return tr('Page publique et création de cartes fermées','Public page and card creation closed');
 if(s.subscription_status==='past_due')return tr('Paiement en retard','Payment overdue');
 if(s.plan==='salon'||s.plan==='enseigne'){
  if(!s.subscription_period_end)return tr('Abonné','Subscribed');
  return s.subscription_cancel_at_period_end?tr('Abonnement résilié, actif jusqu’au ','Subscription cancelled, active until ')+day(s.subscription_period_end)
   :tr('Abonné, prochaine échéance le ','Subscribed, next payment on ')+day(s.subscription_period_end);
 }
 if(!s.trial_ends_at)return tr('Essai','Trial');
 return new Date(s.trial_ends_at).getTime()<now?tr('Essai terminé le ','Trial ended on ')+day(s.trial_ends_at):tr('Essai jusqu’au ','Trial until ')+day(s.trial_ends_at);
}
function action(e){var a=ACTIONS[e.action];return (a?tr(a[0],a[1]):String(e.action||''))+(e.reason?tr(' (motif : ',' (reason: ')+e.reason+')':'');}
/* The suspend form of one shop, opened in place. « Fermer sans rien changer » sends nothing. */
function suspendForm(s){
 return '<form class="yl-form" data-yl-form="'+esc(s.id)+'"><label for="yl-reason">'+esc(tr('Motif de la suspension (gardé dans le journal)','Reason for the suspension (kept in the journal)'))+'</label>'
  +'<input id="yl-reason" name="reason" type="text" minlength="3" maxlength="200" required autocomplete="off">'
  +'<p class="yl-form-note">'+esc(tr('La page publique du commerce et la création de cartes seront fermées jusqu’au rétablissement.','The shop’s public page and card creation will be closed until it is restored.'))+'</p>'
  +(ui.error?'<p class="yl-form-error" role="alert">'+esc(ui.error)+'</p>':'')
  +'<div class="yl-form-actions"><button type="submit" class="btn main"'+(ui.sending?' disabled':'')+'>'+esc(tr('Suspendre le commerce','Suspend the shop'))+'</button>'
  +'<button type="button" class="btn line" data-yl="close">'+esc(tr('Fermer sans rien changer','Close without changing anything'))+'</button></div></form>';
}
function shopActions(s){
 if(!s.id)return '';
 if(s.plan==='suspended')return '<button type="button" class="btn line yl-act" data-yl="restore" data-id="'+esc(s.id)+'"'+(ui.sending?' disabled':'')+'>'+esc(tr('Rétablir','Restore'))+'</button>';
 return '<button type="button" class="btn line yl-act" data-yl="suspend" data-id="'+esc(s.id)+'" aria-expanded="'+(ui.open===s.id)+'">'+esc(tr('Suspendre…','Suspend…'))+'</button>';
}
function tile(n,fr,en,note){return '<div class="yl-tile"><strong>'+esc(n)+'</strong><span>'+esc(tr(fr,en))+'</span>'+(note?'<small>'+esc(note)+'</small>':'')+'</div>';}
/* Money: yourloyalty sends cents, or nothing when it could not read the subscriptions. Never a guessed amount. */
function euros(cents){
 if(typeof cents!=='number'||!isFinite(cents)||cents<0)return '—';
 return (cents/100).toLocaleString(adminEn()?'en-GB':'fr-FR',{style:'currency',currency:'EUR',minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2});
}
function tiles(t){
 return '<div class="yl-tiles">'+tile(t.shops||0,'Commerces','Shops')+tile(t.subscribed||0,'Abonnés','Subscribed')+tile(t.trial||0,'En essai','On trial')
  +tile(euros(t.monthly_cents),'Revenu mensuel','Monthly revenue',tr('Prix des abonnements en cours, pas les encaissements','Price of current subscriptions, not money received'))
  +tile(t.clients||0,'Clients des commerces','Shops’ clients')+tile(t.visits_30d||0,'Passages sur 30 jours','Visits over 30 days')+'</div>';
}
/* What deserves a look, worst first: a failed payment, a trial that ends within three days or has ended, a shop with clients and no visit for two weeks. */
var DAY=86400000,QUIET_DAYS=14,TRIAL_SOON_DAYS=3;
function attention(shops,now){
 now=now||Date.now();var out=[];
 (shops||[]).forEach(function(s){
  if(s.plan==='suspended')return;
  if(s.subscription_status==='past_due')out.push({rank:0,shop:s,fr:'Paiement échoué',en:'Payment failed',dfr:'Le dernier prélèvement de l’abonnement n’est pas passé.',den:'The last subscription payment did not go through.'});
  var end=s.plan==='trial'&&s.trial_ends_at?new Date(s.trial_ends_at).getTime():NaN;
  if(!isNaN(end)&&end<now)out.push({rank:1,shop:s,fr:'Essai terminé',en:'Trial ended',dfr:'Terminé le '+day(s.trial_ends_at)+', sans abonnement.',den:'Ended on '+day(s.trial_ends_at)+', no subscription.'});
  else if(!isNaN(end)&&end-now<=TRIAL_SOON_DAYS*DAY)out.push({rank:1,shop:s,fr:'Essai se termine bientôt',en:'Trial ends soon',dfr:'Se termine le '+day(s.trial_ends_at)+'.',den:'Ends on '+day(s.trial_ends_at)+'.'});
  var last=s.last_visit_at?new Date(s.last_visit_at).getTime():NaN,quiet=isNaN(last)?0:Math.floor((now-last)/DAY);
  if(s.clients>0&&quiet>=QUIET_DAYS)out.push({rank:2,shop:s,fr:'Aucun passage depuis '+quiet+' jours',en:'No visit for '+quiet+' days',dfr:'Dernier passage le '+day(s.last_visit_at)+'.',den:'Last visit on '+day(s.last_visit_at)+'.'});
 });
 return out.sort(function(a,b){return a.rank-b.rank;});
}
function mail(s){return s.owner_email?'<a class="btn line yl-mail" href="mailto:'+esc(encodeURIComponent(s.owner_email).replace(/%40/g,'@'))+'">'+esc(tr('Écrire au gérant','Write to the owner'))+'</a>':'';}
function attentionList(data,now){
 var list=attention(data.shops,now);
 var h='<section class="yl-block" aria-labelledby="yl-watch-title"><h3 id="yl-watch-title">'+esc(tr('À regarder','To look at'))+'</h3>';
 if(!list.length)return h+'<p class="yl-empty">'+esc(tr('Rien à signaler pour le moment.','Nothing to report right now.'))+'</p></section>';
 return h+'<ul class="yl-watch">'+list.map(function(i){
  return '<li class="yl-rank'+i.rank+'"><div><b>'+esc(tr(i.fr,i.en))+' · '+esc(i.shop.name)+'</b><small>'+esc(tr(i.dfr,i.den))+'</small></div>'+mail(i.shop)+'</li>';
 }).join('')+'</ul></section>';
}
/* New shops over the last eight weeks (Monday to Sunday), counted here from each shop's sign-up date. */
function weeks(shops,now){
 var d=new Date(now||Date.now());d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));
 var out=[];for(var i=7;i>=0;i--){var start=new Date(d);start.setDate(d.getDate()-7*i);out.push({start:start.getTime(),n:0});}
 (shops||[]).forEach(function(s){
  var at=s.created_at?new Date(s.created_at).getTime():NaN;if(isNaN(at))return;
  for(var k=out.length-1;k>=0;k--){if(at>=out[k].start){out[k].n++;break;}}
 });
 return out;
}
function chart(data,now){
 var w=weeks(data.shops,now),max=Math.max.apply(null,w.map(function(x){return x.n;}))||1;
 var short=function(ms){return new Date(ms).toLocaleDateString(adminEn()?'en-GB':'fr-FR',{day:'numeric',month:'short'});};
 return '<section class="yl-block" aria-labelledby="yl-chart-title"><h3 id="yl-chart-title">'+esc(tr('Nouveaux commerces, 8 dernières semaines','New shops, last 8 weeks'))+'</h3>'
  +'<ol class="yl-chart">'+w.map(function(x,i){
   return '<li'+(i===w.length-1?' class="yl-now"':'')+'><span class="yl-n">'+x.n+'</span><span class="yl-bar" style="height:'+Math.round(x.n/max*100)+'%" aria-hidden="true"></span>'
    +'<span class="yl-week"><span class="sr-only">'+esc(tr('semaine du ','week of '))+'</span>'+esc(short(x.start))+'</span></li>';
  }).join('')+'</ol></section>';
}
/* The shops table: one filter and one search, applied in the page; nothing is asked of the server for them. */
var FILTERS=[['all','Tous','All'],['subscribed','Abonnés','Subscribed'],['trial','En essai','On trial'],['suspended','Suspendus','Suspended']];
function matches(s,filter,q){
 if(filter==='subscribed'&&s.plan!=='salon'&&s.plan!=='enseigne')return false;
 if((filter==='trial'||filter==='suspended')&&s.plan!==filter)return false;
 q=String(q||'').trim().toLowerCase();
 return !q||[s.name,s.city,s.owner_email].some(function(v){return String(v||'').toLowerCase().indexOf(q)!==-1;});
}
function cell(label,inner,cls){return '<td'+(cls?' class="'+cls+'"':'')+' data-label="'+esc(label)+'">'+inner+'</td>';}
function rows(shops){
 var list=(shops||[]).filter(function(s){return matches(s,ui.filter,ui.q);});
 if(!list.length)return '<tr class="yl-none"><td colspan="7">'+esc((shops||[]).length?tr('Aucun commerce ne correspond.','No shop matches.'):tr('Aucun commerce inscrit pour le moment.','No shop has signed up yet.'))+'</td></tr>';
 return list.map(function(s){
  return '<tr>'+cell(tr('Commerce','Shop'),'<b>'+esc(s.name)+'</b><small>'+esc([s.city,day(s.created_at)==='—'?'':tr('inscrit le ','signed up on ')+day(s.created_at)].filter(Boolean).join(' · '))+'</small>')
   +cell(tr('Gérant','Owner'),s.owner_email?'<span class="yl-owner">'+esc(s.owner_email)+'</span>':'—')
   +cell(tr('Offre','Plan'),'<span class="yl-plan yl-'+esc(String(s.plan).replace(/[^a-z]/g,''))+'">'+esc(plan(s))+'</span><small>'+esc(standing(s))+'</small>'
    +(typeof s.monthly_cents==='number'?'<small>'+esc(euros(s.monthly_cents)+tr(' par mois',' a month'))+'</small>':''))
   +cell(tr('Clients','Clients'),'<span>'+esc(s.clients)+'</span><small>'+esc(tr('Offres acceptées : ','Accept offers: ')+(s.clients_offers||0)+' · '+tr('offres ce mois-ci : ','offers this month: ')+(s.offers_month||0))+'</small>')
   +cell(tr('Passages 30 j','Visits 30 d'),'<span>'+esc(s.visits_30d)+'</span>','yl-num')
   +cell(tr('Dernier passage','Last visit'),'<span>'+esc(day(s.last_visit_at))+'</span>')
   +cell(tr('Action','Action'),shopActions(s)||'—','yl-row-actions')+'</tr>'
   +(ui.open===s.id&&s.plan!=='suspended'?'<tr class="yl-form-row"><td colspan="7">'+suspendForm(s)+'</td></tr>':'');
 }).join('');
}
function table(data){
 var th=function(fr,en){return '<th scope="col">'+esc(tr(fr,en))+'</th>';};
 return '<section class="yl-block" aria-labelledby="yl-shops-title"><div class="yl-block-head"><h3 id="yl-shops-title">'+esc(tr('Commerces','Shops'))+'</h3>'
  +'<div class="yl-filters" role="group" aria-label="'+esc(tr('Filtrer les commerces','Filter the shops'))+'">'+FILTERS.map(function(f){
   return '<button type="button" class="yl-chip" data-yl="filter" data-id="'+f[0]+'" aria-pressed="'+(ui.filter===f[0])+'">'+esc(tr(f[1],f[2]))+'</button>';}).join('')+'</div>'
  +'<label class="yl-search"><span class="sr-only">'+esc(tr('Chercher un commerce','Search for a shop'))+'</span><input type="search" id="yl-search" autocomplete="off" placeholder="'
  +esc(tr('Nom, ville ou adresse du gérant','Name, town or owner’s address'))+'" value="'+esc(ui.q)+'"></label></div>'
  +'<div class="yl-table-wrap"><table class="yl-table"><thead><tr>'+th('Commerce','Shop')+th('Gérant','Owner')+th('Offre','Plan')+th('Clients','Clients')+th('Passages 30 j','Visits 30 d')
  +th('Dernier passage','Last visit')+th('Action','Action')+'</tr></thead><tbody id="yl-rows">'+rows(data.shops)+'</tbody></table></div>'
  +'<p class="yl-privacy">'+esc(tr('Les noms et les numéros des clients n’apparaissent jamais ici : ils restent chez chaque commerce.','Clients’ names and numbers never appear here: they stay with each shop.'))+'</p></section>';
}
/* The full console page. */
function body(data,now){
 var t=data.totals||{},events=data.events||[];
 var h=tiles(t);
 if(t.suspended)h+='<p class="yl-note">'+esc(t.suspended+tr(t.suspended>1?' commerces suspendus.':' commerce suspendu.',t.suspended>1?' shops suspended.':' shop suspended.'))+'</p>';
 h+='<div class="yl-two">'+attentionList(data,now)+chart(data,now)+'</div>'+table(data);
 h+='<section class="yl-block" aria-labelledby="yl-journal-title"><h3 id="yl-journal-title">'+esc(tr('Journal','Journal'))+'</h3>';
 if(!events.length)h+='<p class="yl-empty">'+esc(tr('Aucune ligne pour le moment.','No line yet.'))+'</p>';
 else h+='<ul class="yl-journal">'+events.map(function(e){
  return '<li><span>'+esc(day(e.created_at))+'</span> '+esc(action(e))+(e.shop_name?' · '+esc(e.shop_name):'')+'</li>';
 }).join('')+'</ul>';
 return h+'</section>';
}
/* The short card on the dashboard: the figures, how many things to look at, one way in. */
function summary(data,now){
 var n=attention(data.shops,now).length;
 return tiles(data.totals||{})+'<p class="yl-look'+(n?' yl-look-on':'')+'">'+esc(n?n+tr(n>1?' choses à regarder.':' chose à regarder.',n>1?' things to look at.':' thing to look at.'):tr('Rien à signaler pour le moment.','Nothing to report right now.'))+'</p>';
}
/* Why nothing can be shown, in plain words. */
function problem(code){
 if(code==='not_configured')return tr('Le panneau n’est pas encore relié à yourloyalty (réglage à faire une fois).','The panel is not linked to yourloyalty yet (a one-time setting).');
 if(code==='secret_refused')return tr('yourloyalty a refusé la clé du panneau : elle doit être la même des deux côtés.','yourloyalty refused the panel key: it must be the same on both sides.');
 if(code==='second_factor_required'||code==='forbidden')return tr('Reconnectez-vous avec votre code de sécurité pour voir ces chiffres.','Sign in again with your security code to see these figures.');
 return tr('yourloyalty ne répond pas pour le moment. Réessayez dans un instant.','yourloyalty is not answering right now. Try again in a moment.');
}
var state={status:'idle',data:null,code:''},busy=false;
/* The one suspend form that is open (a shop id), whether an action is on its way, what went wrong, and the table's filter and search. */
var ui={open:'',sending:false,error:'',notice:'',filter:'all',q:''};
function box(){return document.getElementById('sd-yourloyalty');}
function page(){return document.getElementById('yl-console');}
function clock(v){var d=v?new Date(v):null;return !d||isNaN(d.getTime())?'':d.toLocaleTimeString(adminEn()?'en-GB':'fr-FR',{hour:'2-digit',minute:'2-digit'});}
function status(){
 if(state.status==='error')return '<p class="yl-empty" role="status">'+esc(problem(state.code))+'</p>';
 return '<p class="yl-empty" role="status">'+esc(tr('Chargement…','Loading…'))+'</p>';
}
function render(){
 var b=box(),p=page();
 if(b){
  b.innerHTML='<div class="yl-head"><div><h2>yourloyalty</h2><p>'+esc(tr('Vos cartes de fidélité pour les commerces. Les fiches des clients restent chez chaque commerce.',
   'Your loyalty cards for shops. Client records stay with each shop.'))+'</p></div><div class="yl-actions">'
   +'<a class="btn main" href="#/yourloyalty">'+esc(tr('Gérer les commerces','Manage the shops'))+'</a></div></div>'
   +(state.status==='ready'?summary(state.data):status());
  b.hidden=false;
 }
 if(p){
  var at=state.status==='ready'?clock(state.data.generated_at):'',n=state.status==='ready'?attention(state.data.shops).length:0;
  var line=state.status!=='ready'?'':(n?n+tr(n>1?' choses à regarder.':' chose à regarder.',n>1?' things to look at.':' thing to look at.'):tr('Rien à signaler.','Nothing to report.'))
   +(at?tr(' Dernière mise à jour à ',' Last updated at ')+at+'.':'');
  p.innerHTML='<p class="yl-crumb"><a href="#/tableau-de-bord">'+esc(tr('Tableau de bord','Dashboard'))+'</a> <span aria-hidden="true">›</span> yourloyalty</p>'
   +'<div class="yl-head"><div><h2 id="yl-title">yourloyalty</h2><p>'+esc(tr('Tous les commerces inscrits, leurs abonnements et le journal.','Every shop signed up, their subscriptions and the journal.'))
   +(line?' '+esc(line):'')+'</p></div><div class="yl-actions">'
   +'<button type="button" class="btn line" data-yl="refresh"'+(busy?' disabled':'')+'>'+esc(tr('Actualiser','Refresh'))+'</button>'
   +'<button type="button" class="btn line" data-yl="copy">'+esc(tr('Copier le lien d’inscription','Copy the sign-up link'))+'</button>'
   +'<a class="btn line" href="'+CONSOLE+'" rel="noopener noreferrer">'+esc(tr('Ouvrir yourloyalty','Open yourloyalty'))+'</a></div></div>'
   +(ui.notice?'<p class="yl-notice" role="status">'+esc(ui.notice)+'</p>':'')
   +(state.status==='ready'?body(state.data):status());
 }
}
function load(){
 if(busy||(!box()&&!page())||!global.RDsb||typeof global.RDsb.fn!=='function')return Promise.resolve();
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
/* Suspend or restore: one request, never two at once, then the figures are read again. */
function act(kind,id,reason){
 if(ui.sending||!global.RDsb)return Promise.resolve();
 ui.sending=true;ui.error='';ui.notice='';render();
 return Promise.resolve().then(function(){return global.RDsb.fn('yourloyalty-summary',kind==='suspend'?{action:'suspend',shop_id:id,reason:reason}:{action:'restore',shop_id:id});}).then(function(d){
  if(!d||d.ok!==true)throw new Error((d&&d.error)||'unavailable');
  ui.sending=false;ui.open='';ui.notice=kind==='suspend'?tr('Commerce suspendu.','Shop suspended.'):tr('Commerce rétabli.','Shop restored.');
  return load();
 }).catch(function(e){
  var m=/not_configured|secret_refused|second_factor_required|forbidden/.exec(String((e&&e.message)||''));
  ui.sending=false;ui.error=m?problem(m[0]):tr('L’action n’a pas pu être enregistrée. Rien n’a changé.','The action could not be saved. Nothing changed.');
  if(kind==='restore'){ui.notice=ui.error;ui.error='';}
  render();
 });
}
function focusReason(){try{page().querySelector('#yl-reason').focus();}catch(e){}}
/* Filter or search: only the rows change, so the search box keeps the cursor. */
function paintRows(){var r=document.getElementById('yl-rows');if(r&&state.status==='ready')r.innerHTML=rows(state.data.shops);}
function copyLink(){
 var done=function(ok){ui.notice=ok?tr('Lien d’inscription copié : ','Sign-up link copied: ')+SIGNUP:tr('Le lien d’inscription : ','The sign-up link: ')+SIGNUP;render();};
 try{global.navigator.clipboard.writeText(SIGNUP).then(function(){done(true);},function(){done(false);});}catch(e){done(false);}
}
document.addEventListener('click',function(ev){
 var b=ev.target.closest&&ev.target.closest('[data-yl]');if(!b||!b.closest('#yl-console'))return;
 var what=b.getAttribute('data-yl'),id=b.getAttribute('data-id')||'';
 if(what==='refresh'){ui.notice='';load();}
 else if(what==='suspend'){ui.open=ui.open===id?'':id;ui.error='';ui.notice='';render();if(ui.open)focusReason();}
 else if(what==='close'){ui.open='';ui.error='';render();}
 else if(what==='copy')copyLink();
 else if(what==='filter'){ui.filter=id||'all';ui.open='';render();try{page().querySelector('.yl-chip[aria-pressed="true"]').focus();}catch(e){}} // the keyboard stays on the chosen filter
 else if(what==='restore'){
  var name=((state.data&&state.data.shops)||[]).filter(function(s){return s.id===id;}).map(function(s){return s.name;})[0]||'';
  if(global.confirm(tr('Rétablir le commerce « '+name+' » ? Sa page publique et ses cartes seront de nouveau ouvertes.','Restore the shop "'+name+'"? Its public page and cards will be open again.')))act('restore',id);
 }
});
document.addEventListener('submit',function(ev){
 var f=ev.target.closest&&ev.target.closest('[data-yl-form]');if(!f)return;
 ev.preventDefault();
 var reason=String(f.elements.reason.value||'').trim();
 if(reason.length<3||reason.length>200){ui.error=tr('Indiquez le motif de la suspension (3 à 200 caractères).','Give the reason for the suspension (3 to 200 characters).');render();focusReason();return;}
 act('suspend',f.getAttribute('data-yl-form'),reason);
});
document.addEventListener('input',function(ev){
 var t=ev.target;if(!t||t.id!=='yl-search')return;
 ui.q=String(t.value||'');ui.open='';paintRows();
});
document.addEventListener('dzoft:locale-change',function(){if(started)render();});
try{if(global.RDsb&&global.RDsb.session&&global.RDsb.session())start();}catch(e){}
global.DzoftYourloyalty={load:load,body:body,summary:summary,attention:attention,weeks:weeks,matches:matches,euros:euros,standing:standing,problem:problem,day:day,act:act};
})(window);
