/* DZOFT dashboard · yourloyalty panel (18 Dec 2026, Roland's request: sign in once at DZOFT and see yourloyalty too).
   yourloyalty is Roland's other product (loyalty cards for local shops): its own site, its own database, its own sign-in.
   This card shows its totals under the figures of the dashboard: shops, subscriptions, trials, clients, visits over 30 days,
   then each shop and the last lines of its journal. Never a shop's client list (it belongs to the shop).
   Same day, Roland: « that is my admin console, I need all to be there » → everything the yourloyalty console has is here:
   the owner's address, clients who accept offers, last visit, offers sent this month, and « Suspendre » / « Rétablir »
   (a suspension needs its reason, kept in yourloyalty's journal; nothing is sent before the confirming button).
   19 Dec 2026, Roland: « Build admin console » → the card on the dashboard is now short (figures, how many things to look at,
   one way in) and the whole console is its own page, #/yourloyalty, opened from the card; 26 Dec 2026 (Phase 1) it also has its own « Fidélité » menu entry:
   six figures with the monthly revenue, what to look at (failed payment, trial ending, no visit), new shops per week,
   the shops table with its filter and search, suspend or restore, the journal, and the sign-up link to share.
   The data comes from the server function « yourloyalty-summary », which checks the owner and his second factor. */
(function(global){
'use strict';
/* Merchant dashboard, not /admin: that page 404s for any account that is not a platform admin (found live 26 Dec 2026). */
var CONSOLE='https://fidelite.dzoft.com/dashboard';
/* The page where a shop owner creates their own space (Roland shares this link; he never creates a shop himself). */
var SIGNUP='https://fidelite.dzoft.com/signup';
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var adminEn=function(){return document.documentElement.lang==='en';};
var tr=function(fr,en){return adminEn()?en:fr;};
var PLANS={trial:['Essai','Trial'],salon:['Salon','Salon'],enseigne:['Enseigne','Enseigne'],suspended:['Suspendu','Suspended']};
var ACTIONS={shop_created:['Nouveau commerce inscrit','New shop signed up'],clients_exported:['Export de la liste des clients','Client list exported'],
 shop_suspended:['Commerce suspendu','Shop suspended'],shop_restored:['Commerce rétabli','Shop restored'],
 subscription_started:['Abonnement démarré','Subscription started'],subscription_ended:['Abonnement terminé','Subscription ended'],
 trial_extended:['Essai prolongé','Trial extended']};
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
function action(e){var a=ACTIONS[e.action];return (a?tr(a[0],a[1]):String(e.action||''))+(e.reason?tr(' (motif : ',' (reason: ')+e.reason+')':'')
 +(e.action==='trial_extended'&&e.days?' ('+e.days+tr(e.days>1?' jours':' jour',e.days>1?' days':' day')+')':'');}
/* The suspend form of one shop, opened in place. « Fermer sans rien changer » sends nothing. */
function suspendForm(s){
 return '<form class="yl-form" data-yl-form="'+esc(s.id)+'"><label for="yl-reason">'+esc(tr('Motif de la suspension (gardé dans le journal)','Reason for the suspension (kept in the journal)'))+'</label>'
  +'<input id="yl-reason" name="reason" type="text" minlength="3" maxlength="200" required autocomplete="off">'
  +'<p class="yl-form-note">'+esc(tr('La page publique du commerce et la création de cartes seront fermées jusqu’au rétablissement.','The shop’s public page and card creation will be closed until it is restored.'))+'</p>'
  +(ui.error?'<p class="yl-form-error" role="alert">'+esc(ui.error)+'</p>':'')
  +'<div class="yl-form-actions"><button type="submit" class="btn main"'+(ui.sending?' disabled':'')+'>'+esc(tr('Suspendre le commerce','Suspend the shop'))+'</button>'
  +'<button type="button" class="btn line" data-yl="close"'+(ui.sending?' disabled':'')+'>'+esc(tr('Fermer sans rien changer','Close without changing anything'))+'</button></div></form>';
}
function shopActions(s){
 if(!s.id)return '';
 if(s.plan==='suspended')return '<button type="button" class="btn line yl-act" data-yl="restore" data-id="'+esc(s.id)+'"'+(ui.sending?' disabled':'')+'>'+esc(tr('Rétablir','Restore'))+'</button>';
 return '<button type="button" class="btn line yl-act" data-yl="suspend" data-id="'+esc(s.id)+'" aria-expanded="'+(ui.open===s.id)+'">'+esc(tr('Suspendre…','Suspend…'))+'</button>';
}
/* Every figure is a way in (29 Dec 2026, Roland: the cards looked clickable but were not):
   on the console a button that filters the shops list and goes to it; on the dashboard card a link
   to the console carrying the same filter. Native button/link = keyboard and touch for free. */
var TILE_GO={shops:['all','Voir tous les commerces','See all the shops'],subscribed:['subscribed','Voir les commerces abonnés','See the subscribed shops'],
 trial:['trial','Voir les commerces en essai','See the shops on trial'],revenue:['subscribed','Voir les abonnements en cours','See the current subscriptions'],
 clients:['all','Voir les commerces et leurs clients','See the shops and their clients'],visits:['all','Voir les passages par commerce','See the visits per shop']};
function tile(n,fr,en,note,key,link){
 var go=TILE_GO[key],inner='<strong>'+esc(n)+'</strong><span>'+esc(tr(fr,en))+'</span>'+(note?'<small>'+esc(note)+'</small>':'');
 if(!go)return '<div class="yl-tile">'+inner+'</div>';
 var label=esc(n+' '+tr(fr,en)+' — '+tr(go[1],go[2]));
 return link?'<a class="yl-tile yl-tile-go" href="#/yourloyalty" data-yl-goto="'+go[0]+'" aria-label="'+label+'">'+inner+'</a>'
  :'<button type="button" class="yl-tile yl-tile-go" data-yl="tile" data-id="'+go[0]+'" aria-label="'+label+'">'+inner+'</button>';
}
/* Money: yourloyalty sends cents, or nothing when it could not read the subscriptions. Never a guessed amount. */
function euros(cents){
 if(typeof cents!=='number'||!isFinite(cents)||cents<0)return '—';
 return (cents/100).toLocaleString(adminEn()?'en-GB':'fr-FR',{style:'currency',currency:'EUR',minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2});
}
function tiles(t,link){
 return '<div class="yl-tiles">'+tile(t.shops||0,'Commerces','Shops','', 'shops',link)+tile(t.subscribed||0,'Abonnés','Subscribed','', 'subscribed',link)+tile(t.trial||0,'En essai','On trial','', 'trial',link)
  +tile(euros(t.monthly_cents),'Revenu mensuel','Monthly revenue',tr('Prix des abonnements en cours, pas les encaissements','Price of current subscriptions, not money received'),'revenue',link)
  +tile(t.clients||0,'Clients des commerces','Shops’ clients','', 'clients',link)+tile(t.visits_30d||0,'Passages sur 30 jours','Visits over 30 days','', 'visits',link)+'</div>';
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
  return '<tr>'+cell(tr('Commerce','Shop'),(s.id?'<a class="yl-open" href="#/yourloyalty/'+esc(s.id)+'"><b>'+esc(s.name)+'</b></a>':'<b>'+esc(s.name)+'</b>')+'<small>'+esc([s.city,day(s.created_at)==='—'?'':tr('inscrit le ','signed up on ')+day(s.created_at)].filter(Boolean).join(' · '))+'</small>')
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
 return '<section class="yl-block" id="yl-shops" aria-labelledby="yl-shops-title"><div class="yl-block-head"><h3 id="yl-shops-title" tabindex="-1">'+esc(tr('Commerces','Shops'))+'</h3>'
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
 if(t.suspended)h+='<p class="yl-note"><button type="button" class="yl-note-go" data-yl="tile" data-id="suspended">'+esc(t.suspended+tr(t.suspended>1?' commerces suspendus.':' commerce suspendu.',t.suspended>1?' shops suspended.':' shop suspended.'))+'</button></p>';
 h+='<div class="yl-two">'+attentionList(data,now)+chart(data,now)+'</div>'+table(data);
 h+='<section class="yl-block" id="yl-journal" aria-labelledby="yl-journal-title"><h3 id="yl-journal-title" tabindex="-1">'+esc(tr('Journal','Journal'))+'</h3>';
 if(!events.length)h+='<p class="yl-empty">'+esc(tr('Aucune ligne pour le moment.','No line yet.'))+'</p>';
 else h+='<ul class="yl-journal">'+events.map(function(e){
  return '<li><span>'+esc(day(e.created_at))+'</span> '+esc(action(e))+(e.shop_name?' · '+esc(e.shop_name):'')+'</li>';
 }).join('')+'</ul>';
 return h+'</section>';
}
/* One shop's own page (19 Dec 2026): its details, its figures, its subscription, the payments Stripe holds and its journal lines.
   Never a client of the shop. Opened by the shop's name in the table: #/yourloyalty/<shop id>. */
var TRIAL_DAYS=[7,14,30,60,90];
function trialForm(s){
 return '<form class="yl-form yl-form-box" data-yl-trial="'+esc(s.id)+'"><label for="yl-days">'+esc(tr('Prolonger l’essai gratuit de','Extend the free trial by'))+'</label>'
  +'<select id="yl-days" name="days">'+TRIAL_DAYS.map(function(d){return '<option value="'+d+'"'+(d===30?' selected':'')+'>'+d+esc(tr(' jours',' days'))+'</option>';}).join('')+'</select>'
  +'<p class="yl-form-note">'+esc(tr('Les jours s’ajoutent à la fin de l’essai, ou à aujourd’hui s’il est déjà terminé. La ligne est gardée dans le journal.','The days are added to the end of the trial, or to today if it has already ended. The line is kept in the journal.'))+'</p>'
  +(ui.error?'<p class="yl-form-error" role="alert">'+esc(ui.error)+'</p>':'')
  +'<div class="yl-form-actions"><button type="submit" class="btn main"'+(ui.sending?' disabled':'')+'>'+esc(tr('Prolonger l’essai','Extend the trial'))+'</button>'
  +'<button type="button" class="btn line" data-yl="close"'+(ui.sending?' disabled':'')+'>'+esc(tr('Fermer sans rien changer','Close without changing anything'))+'</button></div></form>';
}
/* A payment keeps its cents: 29,00 €. Dash when the amount is not a number. */
function money(c){if(typeof c!=='number'||!isFinite(c))return '—';try{return new Intl.NumberFormat(tr('fr-FR','en-GB'),{style:'currency',currency:'EUR'}).format(c/100);}catch(e){return (c/100).toFixed(2)+' €';}}
var PAY={paid:['Payé','Paid'],failed:['Échoué','Failed'],refunded:['Remboursé','Refunded'],pending:['En attente','Pending']};
/* What the shop really paid: paid payments minus what was given back. Null when Stripe could not be read. */
function received(payments){
 if(!Array.isArray(payments))return null;
 return payments.reduce(function(sum,p){return p.state==='paid'||p.state==='refunded'?sum+Math.max(0,(p.amount_cents||0)-(p.refunded_cents||0)):sum;},0);
}
function payments(s){
 var h='<section class="yl-block" aria-labelledby="yl-pay-title"><h3 id="yl-pay-title">'+esc(tr('Paiements reçus','Payments received'))+'</h3>';
 if(!Array.isArray(s.payments))return h+'<p class="yl-empty">'+esc(tr('Les paiements n’ont pas pu être lus chez Stripe pour le moment.','The payments could not be read from Stripe right now.'))+'</p></section>';
 if(!s.payments.length)return h+'<p class="yl-empty">'+esc(tr('Aucun paiement pour le moment.','No payment yet.'))+'</p></section>';
 return h+'<p class="yl-total"><strong>'+esc(money(received(s.payments)))+'</strong> '+esc(tr('encaissés sur ces paiements, remboursements déduits','received on these payments, refunds deducted'))+'</p>'
  +'<div class="yl-table-wrap"><table class="yl-table yl-pay"><thead><tr><th scope="col">'+esc(tr('Date','Date'))+'</th><th scope="col">'+esc(tr('Montant','Amount'))+'</th><th scope="col">'+esc(tr('État','State'))+'</th></tr></thead><tbody>'
  +s.payments.map(function(p){
   var w=PAY[p.state]||PAY.pending,part=p.state==='paid'&&p.refunded_cents>0;
   return '<tr>'+cell(tr('Date','Date'),'<span>'+esc(day(p.created_at))+'</span>')+cell(tr('Montant','Amount'),'<span>'+esc(money(p.amount_cents))+'</span>')
    +cell(tr('État','State'),'<span class="yl-pill yl-pay-'+esc(p.state)+'">'+esc(tr(w[0],w[1]))+'</span>'+(part?'<small>'+esc(tr('dont ','of which ')+money(p.refunded_cents)+tr(' remboursés',' refunded'))+'</small>':''))+'</tr>';
  }).join('')+'</tbody></table></div><p class="yl-privacy">'+esc(tr('Montants payés par le commerce, tels que Stripe les a enregistrés, avant les frais de Stripe. Les 24 derniers au plus.','Amounts paid by the shop, as Stripe recorded them, before Stripe’s fees. The latest 24 at most.'))+'</p></section>';
}
function facts(title,id,list){
 return '<section class="yl-block" aria-labelledby="'+id+'"><h3 id="'+id+'">'+esc(title)+'</h3><dl class="yl-facts">'+list.map(function(r){
  return '<div><dt>'+esc(r[0])+'</dt><dd>'+(r[2]?r[1]:esc(r[1]==null||r[1]===''?'—':r[1]))+'</dd></div>';}).join('')+'</dl></section>';
}
/* What the merchant gave when signing up: the kind of shop in words, the SIRET in its usual groups. */
var KINDS={barber:['Barbier','Barber'],hairdresser:['Salon de coiffure','Hairdresser'],beauty:['Institut de beauté','Beauty salon'],bakery:['Boulangerie, pâtisserie','Bakery'],
 restaurant:['Restaurant','Restaurant'],cafe:['Café, bar','Café, bar'],shop:['Boutique','Shop'],other:['Autre','Other']};
function kind(s){var k=KINDS[s.business_type];if(!k)return '';var said=s.business_type==='other'&&s.business_type_other;return tr(k[0],k[1])+(said?tr(' : ',': ')+said:'');}
function siret(v){return /^\d{14}$/.test(v||'')?v.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/,'$1 $2 $3 $4'):'';}
function place(s){var town=[s.postal_code,s.city].filter(Boolean).join(' ');return town||s.city;}
function shopPage(s){
 var events=s.events||[];
 var card=s.stamp_target?s.stamp_target+tr(' passages',' visits')+(s.reward_text?' → '+s.reward_text:''):'';
 var h='<div class="yl-two">'
  +facts(tr('Fiche du commerce','Shop details'),'yl-facts-title',[[tr('Type de commerce','Kind of shop'),kind(s)],[tr('Adresse','Address'),s.address_line],[tr('Ville','Town'),place(s)],[tr('Horaires','Opening hours'),s.opening_hours],
   [tr('SIRET','SIRET'),siret(s.siret)],[tr('Inscrit le','Signed up on'),day(s.created_at)],[tr('Gérant','Owner'),s.owner_name],[tr('E-mail du gérant','Owner’s email'),s.owner_email],[tr('Carte de fidélité','Loyalty card'),card]])
  +facts(tr('Activité','Activity'),'yl-activity-title',[[tr('Clients','Clients'),s.clients],[tr('Acceptent les offres','Accept offers'),s.clients_offers],
   [tr('Passages sur 30 jours','Visits over 30 days'),s.visits_30d],[tr('Dernier passage','Last visit'),day(s.last_visit_at)],[tr('Offres envoyées ce mois-ci','Offers sent this month'),s.offers_month]])
  +'</div><div class="yl-two">'
  +facts(tr('Abonnement','Subscription'),'yl-sub-title',[[tr('Offre','Plan'),'<span class="yl-plan yl-'+esc(String(s.plan).replace(/[^a-z]/g,''))+'">'+esc(plan(s))+'</span>',true],
   [tr('Situation','Standing'),standing(s)],[tr('Prix par mois','Price a month'),typeof s.monthly_cents==='number'?euros(s.monthly_cents):'—']])
  +payments(s)+'</div>';
 h+='<section class="yl-block" id="yl-journal" aria-labelledby="yl-journal-title"><h3 id="yl-journal-title" tabindex="-1">'+esc(tr('Journal du commerce','The shop’s journal'))+'</h3>';
 if(!events.length)h+='<p class="yl-empty">'+esc(tr('Aucune ligne pour le moment.','No line yet.'))+'</p>';
 else h+='<ul class="yl-journal">'+events.map(function(e){return '<li><span>'+esc(day(e.created_at))+'</span> '+esc(action(e))+'</li>';}).join('')+'</ul>';
 return h+'</section><p class="yl-privacy">'+esc(tr('Les noms et les numéros des clients n’apparaissent jamais ici : ils restent chez chaque commerce.','Clients’ names and numbers never appear here: they stay with each shop.'))+'</p>';
}
/* The short card on the dashboard: the figures, how many things to look at, one way in. */
function summary(data,now){
 var n=attention(data.shops,now).length;
 return tiles(data.totals||{},true)+'<p class="yl-look'+(n?' yl-look-on':'')+'">'+esc(n?n+tr(n>1?' choses à regarder.':' chose à regarder.',n>1?' things to look at.':' thing to look at.'):tr('Rien à signaler pour le moment.','Nothing to report right now.'))+'</p>';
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
var ui={open:'',sending:false,error:'',notice:'',filter:'all',q:'',trial:false};
/* The shop whose page is open (its id is in the address), and what was read for it. */
var one={id:'',status:'idle',data:null,code:''};
function shopInAddress(){var m=/^#\/?yourloyalty\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(global.location?global.location.hash:'');return m?m[1].toLowerCase():'';}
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
 if(p&&shopInAddress())renderShop(p);
 else if(p){
  var at=state.status==='ready'?clock(state.data.generated_at):'',n=state.status==='ready'?attention(state.data.shops).length:0;
  var line=state.status!=='ready'?'':(n?n+tr(n>1?' choses à regarder.':' chose à regarder.',n>1?' things to look at.':' thing to look at.'):tr('Rien à signaler.','Nothing to report.'))
   +(at?tr(' Dernière mise à jour à ',' Last updated at ')+at+'.':'');
  p.innerHTML='<p class="yl-crumb"><a href="#/tableau-de-bord">'+esc(tr('Aujourd’hui','Today'))+'</a> <span aria-hidden="true">›</span> yourloyalty</p>'
   +'<div class="yl-head"><div><h2 id="yl-title">yourloyalty</h2><p>'+esc(tr('Tous les commerces inscrits, leurs abonnements et le journal.','Every shop signed up, their subscriptions and the journal.'))
   +(line?' '+esc(line):'')+'</p></div><div class="yl-actions">'
   +'<a class="btn main yl-dashboard-link" href="'+CONSOLE+'" rel="noopener noreferrer">'+esc(tr('Ouvrir le dashboard YourLoyalty ↗','Open the YourLoyalty dashboard ↗'))+'</a>'
   +'<button type="button" class="btn line" data-yl="refresh"'+(busy?' disabled':'')+'>'+esc(tr('Actualiser','Refresh'))+'</button>'
   +'<button type="button" class="btn line" data-yl="copy">'+esc(tr('Copier le lien d’inscription','Copy the sign-up link'))+'</button></div></div>'
   +(ui.notice?'<p class="yl-notice" role="status">'+esc(ui.notice)+'</p>':'')
   +(state.status==='ready'?body(state.data):status());
  if(pendingShops&&state.status==='ready'&&!shopInAddress()){pendingShops=false;goShops(ui.filter);}
 }
}
function renderShop(p){
 var s=one.status==='ready'?one.data:null;
 var h='<p class="yl-crumb"><a href="#/tableau-de-bord">'+esc(tr('Aujourd’hui','Today'))+'</a> <span aria-hidden="true">›</span> <a href="#/yourloyalty">yourloyalty</a> <span aria-hidden="true">›</span> '+esc(s?s.name:tr('Commerce','Shop'))+'</p>';
 if(!s){
  p.innerHTML=h+'<div class="yl-head"><div><h2 id="yl-title">'+esc(tr('Commerce','Shop'))+'</h2></div></div>'
   +'<p class="yl-empty" role="status">'+esc(one.status==='error'?(one.code==='shop_not_found'?tr('Ce commerce n’existe pas ou n’existe plus.','This shop does not exist, or no longer exists.'):problem(one.code)):tr('Chargement…','Loading…'))+'</p>';
  return;
 }
 var open=s.slug?'<a class="btn line" href="https://fidelite.dzoft.com/s/'+esc(s.slug)+'" rel="noopener noreferrer">'+esc(tr('Voir la page publique','See the public page'))+'</a>':'';
 var trial=s.plan==='trial'?'<button type="button" class="btn line" data-yl="trial" aria-expanded="'+(ui.trial===true)+'">'+esc(tr('Prolonger l’essai…','Extend the trial…'))+'</button>':'';
 p.innerHTML=h+'<div class="yl-head"><div><h2 id="yl-title">'+esc(s.name)+'</h2><p><span class="yl-plan yl-'+esc(String(s.plan).replace(/[^a-z]/g,''))+'">'+esc(plan(s))+'</span> '+esc(standing(s))+'</p></div>'
  +'<div class="yl-actions"><button type="button" class="btn line" data-yl="refresh"'+(one.reading?' disabled':'')+'>'+esc(tr('Actualiser','Refresh'))+'</button>'+mail(s)+open+trial+shopActions(s)+'</div></div>'
  +(ui.notice?'<p class="yl-notice" role="status">'+esc(ui.notice)+'</p>':'')
  +(ui.open===s.id&&s.plan!=='suspended'?'<div class="yl-form-box">'+suspendForm(s)+'</div>':'')
  +(ui.trial&&s.plan==='trial'?trialForm(s):'')
  +shopPage(s);
}
/* Reads the shop named in the address. A newer request wins: an answer for another shop is dropped. */
function loadShop(){
 var id=shopInAddress();
 if(!id||!global.RDsb||typeof global.RDsb.fn!=='function')return Promise.resolve();
 if(one.id!==id)one={id:id,status:'loading',data:null,code:''};
 one.reading=true;
 render();
 return Promise.resolve().then(function(){return global.RDsb.fn('yourloyalty-summary',{action:'shop',shop_id:id});}).then(function(d){
  if(one.id!==id)return;
  if(d&&d.shop&&d.shop.id)one={id:id,status:'ready',data:d.shop,code:''};
  else one={id:id,status:'error',data:null,code:(d&&d.error)||'unavailable'};
 }).catch(function(e){
  if(one.id!==id)return;
  var m=/not_configured|secret_refused|second_factor_required|forbidden|shop_not_found/.exec(String((e&&e.message)||''));
  one={id:id,status:'error',data:null,code:m?m[0]:(e&&e.status===404?'shop_not_found':'unavailable')};
 }).then(function(){render();});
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
 }).then(function(){busy=false;render();try{global.dispatchEvent(new Event('dzoft:loyalty-attention'));}catch(e){}});
}
/* The dashboard announces when its own data is there: the owner is signed in. Read once (again only if that read failed, at most once a minute),
   then on « Actualiser ». This script comes last: the dashboard may already be there, so a session also starts it. */
var started=false;
var lastTry=0;
function start(){var now=Date.now();if(state.status==='ready'||now-lastTry<60000)return;lastTry=now;started=true;load();loadShop();}
global.addEventListener('dzoft:data-refreshed',start);
/* Suspend or restore: one request, never two at once, then the figures are read again. */
function act(kind,id,reason){
 if(ui.sending||!global.RDsb)return Promise.resolve();
 ui.sending=true;ui.error='';ui.notice='';render();
 return Promise.resolve().then(function(){return global.RDsb.fn('yourloyalty-summary',kind==='suspend'?{action:'suspend',shop_id:id,reason:reason}:kind==='trial'?{action:'extend_trial',shop_id:id,days:reason}:{action:'restore',shop_id:id});}).then(function(d){
  if(!d||d.ok!==true)throw new Error((d&&d.error)||'unavailable');
  ui.sending=false;ui.open='';ui.trial=false;ui.notice=kind==='suspend'?tr('Commerce suspendu.','Shop suspended.'):kind==='trial'?tr('Essai prolongé de ','Trial extended by ')+reason+tr(' jours.',' days.'):tr('Commerce rétabli.','Shop restored.');
  return Promise.all([load(),loadShop()]);
 }).catch(function(e){
  var m=/not_configured|secret_refused|second_factor_required|forbidden/.exec(String((e&&e.message)||''));
  var why=/not_trial|too_far/.exec(String((e&&e.message)||''));
  ui.sending=false;ui.error=m?problem(m[0]):why&&why[0]==='not_trial'?tr('Ce commerce n’est plus en essai. Rien n’a changé.','This shop is no longer on trial. Nothing changed.')
   :why?tr('L’essai ne peut pas dépasser deux ans à partir d’aujourd’hui. Rien n’a changé.','The trial cannot go beyond two years from today. Nothing changed.')
   :tr('L’action n’a pas pu être enregistrée. Rien n’a changé.','The action could not be saved. Nothing changed.');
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
/* A figure takes you to the shops it counts: filter applied, list scrolled into view, heading focused for the keyboard. */
var pendingShops=false;
function goShops(filter){
 ui.filter=filter||'all';ui.open='';render();
 var t=document.getElementById('yl-shops-title');
 if(t){t.scrollIntoView({block:'start'});try{t.focus({preventScroll:true});}catch(e){t.focus();}}
}
document.addEventListener('click',function(ev){
 var g=ev.target.closest&&ev.target.closest('[data-yl-goto]');
 if(g&&g.closest('#sd-yourloyalty')){ui.filter=g.getAttribute('data-yl-goto')||'all';ui.open='';pendingShops=true;return;} // the link itself opens the console; render() lands on the list
 var b=ev.target.closest&&ev.target.closest('[data-yl]');if(!b||!b.closest('#yl-console'))return;
 var what=b.getAttribute('data-yl'),id=b.getAttribute('data-id')||'';
 if(what==='refresh'){ui.notice='';load();loadShop();}
 else if(ui.sending&&(what==='close'||what==='suspend'||what==='trial'||what==='filter'||what==='tile'))return; // an action is on its way: it must not look cancelled
 else if(what==='suspend'){ui.open=ui.open===id?'':id;ui.trial=false;ui.error='';ui.notice='';render();if(ui.open)focusReason();}
 else if(what==='trial'){ui.trial=!ui.trial;ui.open='';ui.error='';ui.notice='';render();if(ui.trial)try{page().querySelector('#yl-days').focus();}catch(e){}}
 else if(what==='close'){ui.open='';ui.trial=false;ui.error='';render();}
 else if(what==='copy')copyLink();
 else if(what==='tile')goShops(id);
 else if(what==='filter'){ui.filter=id||'all';ui.open='';render();try{page().querySelector('.yl-chip[aria-pressed="true"]').focus();}catch(e){}} // the keyboard stays on the chosen filter
 else if(what==='restore'){
  var name=((state.data&&state.data.shops)||[]).concat(one.data?[one.data]:[]).filter(function(s){return s.id===id;}).map(function(s){return s.name;})[0]||'';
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
document.addEventListener('submit',function(ev){
 var f=ev.target.closest&&ev.target.closest('[data-yl-trial]');if(!f)return;
 ev.preventDefault();
 var days=Number(f.elements.days.value);
 if(TRIAL_DAYS.indexOf(days)===-1)return;
 act('trial',f.getAttribute('data-yl-trial'),days);
});
/* Going from the list to a shop, from a shop to another, or back: forms close, and the shop in the address is read. */
global.addEventListener('hashchange',function(){ui.open='';ui.trial=false;ui.error='';ui.notice='';if(shopInAddress())loadShop();else{one={id:'',status:'idle',data:null,code:''};render();}});
document.addEventListener('input',function(ev){
 var t=ev.target;if(!t||t.id!=='yl-search'||ui.sending)return;
 ui.q=String(t.value||'');ui.open='';paintRows();
});
document.addEventListener('dzoft:locale-change',function(){if(started)render();});
try{if(global.RDsb&&global.RDsb.session&&global.RDsb.session())start();}catch(e){}
global.DzoftYourloyalty={load:load,attentionItems:function(){return state.status==='ready'?attention(state.data.shops):[];},
 shops:function(){return state.status==='ready'?(state.data.shops||[]).map(function(s){return {id:s.id,name:s.name,owner_email:s.owner_email,slug:s.slug||'',brand_ink:s.brand_ink||'',brand_accent:s.brand_accent||'',logo_url:s.logo_url||'',address_line:s.address_line||'',opening_hours:s.opening_hours||''};}):[];},body:body,shopPage:shopPage,received:received,summary:summary,attention:attention,weeks:weeks,matches:matches,euros:euros,standing:standing,problem:problem,day:day,act:act};
})(window);
