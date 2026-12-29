/* DZOFT quote workspace — pure logic for the Devis redo (29 Dec 2026, approved mockup).
   One quote row stays one quote (and, once accepted, the project, as today): nothing here
   migrates or rewrites existing quotes. Status is DERIVED from what already exists
   (status / shared / sent_at / accepted_at / validity) plus, when present, the additive
   viewed_at column or data.qw metadata written by the new send flow. Legacy quotes with
   none of the new fields keep working exactly as before.
   Money rules (approved 29 Dec 2026): monthly is always separate, never in the deposit;
   packs absorb their components; sur-devis work is never auto-priced. */
(function(root,factory){
 'use strict';
 var api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftQuoteWorkspace=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 var STATUSES=['brouillon','envoyé','vu','accepté','refusé','expiré'];
 var LABELS={brouillon:['Brouillon','Draft'],'envoyé':['Envoyé','Sent'],vu:['Vu','Seen'],
  'accepté':['Accepté','Accepted'],'refusé':['Refusé','Declined'],'expiré':['Expiré','Expired']};
 function qw(q){return (q&&(q.qw||(q.data&&q.data.qw)))||{};}
 function validOf(q){
  if(q&&q.valid)return q.valid;
  var f=q&&q.data&&q.data.f;return f&&f.valid||'';
 }
 function dayStart(d){var x=new Date(d);x.setHours(0,0,0,0);return x;}
 function deriveStatus(q,now){
  if(!q)return 'brouillon';
  if(q.accepted_at||q.status==='accepté')return 'accepté';
  if(q.status==='refusé')return 'refusé';
  var sent=!!(q.sent_at||q.shared||q.status==='envoyé'||qw(q).lockedAt);
  var valid=validOf(q);
  if(sent&&valid&&dayStart(valid+'T12:00:00')<dayStart(now||new Date()))return 'expiré';
  if(sent&&(q.viewed_at||qw(q).viewedAt))return 'vu';
  if(sent)return 'envoyé';
  return 'brouillon';
 }
 function statusLabel(status,en){var l=LABELS[status]||LABELS.brouillon;return en?l[1]:l[0];}
 function versionOf(q){
  var v=Number(q&&(q.version||qw(q).version));return v>0?Math.floor(v):1;
 }
 /* A sent version is locked: the client must never see a quote change under them.
    Legacy sent/shared quotes count as locked v1; revising means duplicating to v+1. */
 function isLocked(q){
  if(!q)return false;
  /* Accepted: the signed snapshot is already frozen and the editor banner says edits
     do not alter it (existing behaviour); the lock protects a sent, unsigned version. */
  if(q.accepted_at||q.status==='accepté')return false;
  return !!(qw(q).lockedAt||q.sent_at||q.shared||q.status==='envoyé');
 }
 function amountOf(q){return Number(q&&(q.accepted_total!=null?q.accepted_total:q.total))||0;}
 function daysSince(iso,now){
  if(!iso)return null;
  return Math.floor((dayStart(now||new Date())-dayStart(iso))/864e5);
 }
 /* The one next action per quote, in plain words (mockup screen 1). */
 function nextAction(q,now){
  var st=deriveStatus(q,now),age=daysSince(q&&(q.sent_at||qw(q).lockedAt),now);
  if(st==='brouillon')return {kind:'finish',fr:'À finaliser puis envoyer',en:'Finish, then send'};
  if(st==='envoyé')return age!=null&&age>=3
   ?{kind:'relance',fr:'À relancer (envoyé il y a '+age+' j, pas encore vu)',en:'Chase it (sent '+age+' days ago, not seen yet)'}
   :{kind:'wait',fr:'En attente de lecture',en:'Waiting to be read'};
  if(st==='vu')return {kind:'relance',fr:'Vu sans réponse : à relancer',en:'Seen, no reply: chase it'};
  if(st==='expiré')return {kind:'reissue',fr:'Expiré : dupliquer en nouvelle version',en:'Expired: duplicate as a new version'};
  if(st==='refusé')return {kind:'duplicate',fr:'Refusé : dupliquer ou classer',en:'Declined: duplicate or file away'};
  var inv=(q.invoices||[]).filter(function(x){return x&&(x.n||x.num);});
  var steps=q.steps||[];
  var started=steps.some(function(s){return s&&s.k&&String(s.k).indexOf('qw-')===0;})||qw(q).projectStartedAt;
  if(!started)return {kind:'start-project',fr:'Accepté : créer projet + suivi + acompte',en:'Accepted: create project + follow-up + deposit'};
  if(!inv.length)return {kind:'deposit',fr:'Projet créé : demander l’acompte',en:'Project created: ask for the deposit'};
  return {kind:'project',fr:'Projet en cours : ouvrir le suivi',en:'Project under way: open the follow-up'};
 }
 function stats(quotes,now){
  var out={waitingAmount:0,waiting:0,toChase:0,seenNoReply:0,expired:0,drafts:0,acceptedThisMonth:0,acceptedThisMonthCount:0};
  var ref=now||new Date();
  (quotes||[]).forEach(function(q){
   var st=deriveStatus(q,ref);
   if(st==='envoyé'||st==='vu'){out.waiting++;out.waitingAmount+=amountOf(q);}
   if(st==='vu')out.seenNoReply++;
   if(st==='expiré')out.expired++;
   if(st==='brouillon')out.drafts++;
   if(nextAction(q,ref).kind==='relance')out.toChase++;
   if(q.accepted_at){var d=new Date(q.accepted_at);
    if(d.getFullYear()===ref.getFullYear()&&d.getMonth()===ref.getMonth()){
     out.acceptedThisMonth+=amountOf(q);out.acceptedThisMonthCount++;}}
  });
  out.waitingAmount=Math.round(out.waitingAmount*100)/100;
  out.acceptedThisMonth=Math.round(out.acceptedThisMonth*100)/100;
  return out;
 }
 /* rows: [{q, client}] — filter by derived status and free text (number, client, company). */
 function filterRows(rows,opts){
  opts=opts||{};
  var term=String(opts.term||'').trim().toLowerCase(),status=opts.status||'tous';
  return (rows||[]).filter(function(r){
   /* Composite stat-tile filters: attente = sent + seen, relance = chase now,
      accepté-mois = accepted in the current month. */
   if(status==='attente'){var st0=deriveStatus(r.q,opts.now);if(st0!=='envoyé'&&st0!=='vu')return false;}
   else if(status==='relance'){if(nextAction(r.q,opts.now).kind!=='relance')return false;}
   else if(status==='accepté-mois'){
    if(!r.q.accepted_at)return false;
    var acc=new Date(r.q.accepted_at),ref=opts.now||new Date();
    if(acc.getFullYear()!==ref.getFullYear()||acc.getMonth()!==ref.getMonth())return false;
   }
   else if(status!=='tous'&&deriveStatus(r.q,opts.now)!==status)return false;
   if(!term)return true;
   var c=r.client||{};
   return (String(r.q.numero||'')+' '+String(c.nom||'')+' '+String(c.entreprise||''))
    .toLowerCase().indexOf(term)>=0;
  });
 }
 function totals(lines,deppct,novat){
  var once=0,month=0,opt=0;
  (lines||[]).forEach(function(l){
   if(!l||l.h)return;
   var t=(Number(l.q)||0)*(Number(l.p)||0);
   if(l.o)opt+=t;else if(l.u==='mois')month+=t;else once+=t;
  });
  var vat=novat===false?once*0.2:0,pct=Math.min(100,Math.max(0,Number(deppct)||0));
  var r=function(n){return Math.round(n*100)/100;};
  return {once:r(once),vat:r(vat),ttc:r(once+vat),monthly:r(month*(novat===false?1.2:1)),
   options:r(opt),depositPct:pct,deposit:r((once+vat)*pct/100),balance:r((once+vat)*(1-pct/100))};
 }
 /* ---- templates (« Depuis un modèle »): catalogue lines only, deduped, packs absorb ---- */
 var TEMPLATES=[
  {key:'site',fr:'Site vitrine',en:'Showcase website',ids:['base.site','care.site']},
  {key:'app',fr:'App Android + iOS',en:'Android + iOS app',ids:['base.mobile','opt.accounts','app.booking','opt.admin','care.app']},
  {key:'lancement',fr:'Lancement commerce',en:'Business launch',ids:['mkt.pack.lancement','video.anim','mkt.fidelite.setup','mkt.social.gestion']},
  {key:'video3d',fr:'Vidéo 3D',en:'3D video',ids:['video.3d','video.voice','video.subs']},
  {key:'social',fr:'Réseaux sociaux',en:'Social media',ids:['mkt.social.profils','mkt.social.gestion']},
  {key:'fidelite',fr:'Fidélité commerçant',en:'Shop loyalty',ids:['mkt.fidelite.setup']}
 ];
 function linesForItem(C,item,overrides){
  var price=C.priceOf?C.priceOf(item.id,overrides):item.price;
  if(item.parts&&item.parts.length){
   var parts=item.parts.map(function(p,i){
    return {l:p[0],s:p[1]||'',q:1,u:'forfait',p:p[2],qpId:item.id+'.part'+(i+1)};});
   var sum=parts.reduce(function(s,l){return s+l.p;},0);
   /* Owner override on the whole item reconciles onto the last part (never double-counted). */
   if(price!=null&&Math.round(price*100)!==Math.round(sum*100)&&parts.length)
    parts[parts.length-1].p=Math.round((parts[parts.length-1].p+(price-sum))*100)/100;
   return [{h:1,l:item.fr,s:item.desc||'',qpBase:item.id,pf:item.id==='base.mobile'?'both':undefined}].concat(parts);
  }
  if(item.steps&&item.steps.length&&item.steps.every(function(s){return Array.isArray(s)&&s[2]!=null;})){
   var stepLines=item.steps.map(function(s,i){
    return {l:s[0],s:s[1]||'',q:1,u:'forfait',p:s[2],qpId:item.id+'.part'+(i+1)};});
   var ssum=stepLines.reduce(function(s,l){return s+l.p;},0);
   if(price!=null&&Math.round(price*100)!==Math.round(ssum*100))
    stepLines[stepLines.length-1].p=Math.round((stepLines[stepLines.length-1].p+(price-ssum))*100)/100;
   return [{h:1,l:item.fr,s:item.desc||'',qpBase:item.id}].concat(stepLines);
  }
  return [{l:item.fr,s:item.desc||'',q:1,u:item.unit||'forfait',p:price,qpId:item.id}];
 }
 function templateLines(C,key,overrides){
  var tpl=TEMPLATES.filter(function(t){return t.key===key;})[0];
  if(!tpl||!C)return null;
  var lines=[],excl=[],seen={};
  tpl.ids.forEach(function(id){
   var item=C.byId(id);if(!item||item.surDevis||seen[id])return;seen[id]=1;
   lines=lines.concat(linesForItem(C,item,overrides));
   (item.excl||[]).forEach(function(e){if(excl.indexOf(e)<0)excl.push(e);});
  });
  /* Pack absorption: a component of a chosen pack is never billed with the pack. */
  tpl.ids.forEach(function(id){
   var item=C.byId(id);
   if(item&&item.absorbs)lines.forEach(function(l){
    if(l.h||!l.qpId)return;
    var base=String(l.qpId).replace(/\.part\d+$/,'');
    if(item.absorbs.indexOf(l.qpId)>=0||item.absorbs.indexOf(base)>=0)l.o=true;
   });
  });
  var t=totals(lines,50,true);
  return {key:tpl.key,fr:tpl.fr,en:tpl.en,lines:lines,exclusions:excl,once:t.once,monthly:t.monthly};
 }
 function templates(C,overrides){
  return TEMPLATES.map(function(t){return templateLines(C,t.key,overrides);}).filter(Boolean);
 }
 /* ---- versioning ---- */
 function clone(x){return JSON.parse(JSON.stringify(x==null?{}:x));}
 /* Lock the version being sent. Returns a NEW data object; the quote row itself is only
    written by the caller's existing reviewed send path. */
 /* Phase 1 safety (29 Dec 2026): ONE definition of « sent » for every path that
    shares or sends a quote (editor review, editor e-mail/WhatsApp, suivi espace
    toggle). Returns the row patch to write BEFORE the client can see anything:
    status envoyé + sent_at (first send wins, never rewritten) + shared for the
    client space + the locked data. Accepted/declined quotes keep their status. */
 function isSent(q){
  return !!(q&&(q.sent_at||q.shared||q.status==='envoyé'||qw(q).lockedAt));
 }
 function sendPatch(q,channel,at){
  q=q||{};
  var when=at||new Date().toISOString();
  var patch={sent_at:q.sent_at||when,data:lockData(q.data||{},when,channel)};
  if(q.status!=='accepté'&&q.status!=='refusé'&&!q.accepted_at)patch.status='envoyé';
  if(channel==='espace')patch.shared=true;
  return patch;
 }
 function lockData(data,at,channel){
  var d=clone(data);d.qw=d.qw||{};
  d.qw.version=Number(d.qw.version)>0?Math.floor(d.qw.version):1;
  if(!d.qw.lockedAt)d.qw.lockedAt=at||new Date().toISOString();
  if(channel&&!d.qw.sentChannel)d.qw.sentChannel=channel;
  return d;
 }
 /* Duplicate a locked/accepted/expired quote into an editable next version.
    Same number, version+1, fresh validity; acceptance and sending state never carry over. */
 function duplicateData(data,opts){
  opts=opts||{};
  var d=clone(data),from=Number(d.qw&&d.qw.version)>0?Math.floor(d.qw.version):1;
  var now=opts.now||new Date(),valid=new Date(now);valid.setDate(valid.getDate()+30);
  var iso=function(x){return new Date(x.getTime()-x.getTimezoneOffset()*60000).toISOString().slice(0,10);};
  d.f=d.f||{};d.f.date=iso(now);d.f.valid=iso(valid);
  d.qw={version:from+1,supersedes:opts.supersedesId||null,supersedesVersion:from,
   source:(d.qw&&d.qw.source)||'manuel',
   questions:(d.qw&&d.qw.questions)||[],surDevis:(d.qw&&d.qw.surDevis)||[]};
  delete d.lead;
  return d;
 }
 /* ---- after acceptance: project + follow-up + deposit, from the accepted lines ---- */
 function acceptancePlan(q,now){
  var data=(q&&q.accepted_data)||(q&&q.data)||{},f=data.f||{},lines=data.lines||[];
  var t=totals(lines,f.deppct==null?50:f.deppct,f.novat!==false);
  var steps=[],seen={};
  lines.forEach(function(l){
   if(!l||l.o||l.u==='mois')return;
   var title=String(l.l||'').trim();if(!title)return;
   if(!l.h&&!(Number(l.p)>0))return;
   var key=title.toLowerCase();if(seen[key])return;seen[key]=1;
   steps.push({k:'qw-'+(steps.length+1),t:title,s:String(l.s||'').slice(0,300),done:false,d:'',note:''});
  });
  if(!steps.length)steps.push({k:'qw-1',t:'Démarrage du projet',s:'',done:false,d:'',note:''});
  var monthlyLines=lines.filter(function(l){return l&&!l.h&&!l.o&&l.u==='mois'&&(Number(l.p)>0);});
  return {steps:steps,once:t.once,monthly:t.monthly,deposit:t.deposit,depositPct:t.depositPct,
   balance:t.balance,monthlyLines:monthlyLines,
   questions:(data.qw&&data.qw.questions)||[],
   /* The deposit invoice itself is issued when the deposit is received (existing rule,
      CGI art. 289 — see docs/accepted-invoices.md); this is the amount to ask for now. */
   depositRequest:{label:'Facture d’acompte',amount:t.deposit}};
 }
 /* Idempotent patch for the existing quote/project row: adds the quote's steps to the
    follow-up (never removes or unchecks anything), starts the monthly follow-up when the
    quote has a monthly line and none is running, and leaves a welcome note only when empty.
    It creates no invoice and sends nothing. */
 function acceptancePatch(q,now){
  var plan=acceptancePlan(q,now),patch={},added=[];
  var existing=(q.steps||[]).slice();
  var have={};existing.forEach(function(s){if(s&&s.t)have[String(s.t).trim().toLowerCase()]=1;});
  plan.steps.forEach(function(s){
   if(!have[s.t.trim().toLowerCase()]){existing.push(s);added.push(s.t);}
  });
  if(added.length)patch.steps=existing;
  /* Only a care line starts the « suivi mensuel »: a social-media monthly is a service
     engagement (3-month minimum), not hosting care, and must not be mislabelled as such. */
  var careLine=plan.monthlyLines.filter(function(l){
   return l.qpId==='care.site'||l.qpId==='care.app'||/suivi mensuel/i.test(l.l||'');})[0];
  if(careLine&&!(q.care&&q.care.on)){
   var start=(now||new Date()).toISOString().slice(0,10);
   patch.care={on:true,price:Number(careLine.p)||plan.monthly,since:start,next:start,end:null};
  }
  if(!String(q.client_note||'').trim())
   patch.client_note='Merci ! Votre projet démarre dès réception de l’acompte. Vous suivez chaque étape ici.';
  return {patch:patch,plan:plan,addedSteps:added};
 }
 return {STATUSES:STATUSES,deriveStatus:deriveStatus,statusLabel:statusLabel,versionOf:versionOf,
  isLocked:isLocked,nextAction:nextAction,stats:stats,filterRows:filterRows,totals:totals,
  TEMPLATES:TEMPLATES,templates:templates,templateLines:templateLines,
  lockData:lockData,duplicateData:duplicateData,isSent:isSent,sendPatch:sendPatch,
  acceptancePlan:acceptancePlan,acceptancePatch:acceptancePatch};
});
