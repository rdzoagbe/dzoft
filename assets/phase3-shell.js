/* DZOFT Phase 3 — one dossier + shell + Brand Kit BK1 (29 Dec 2026, approved plan).
   Pure logic only: navigation shape, client-dossier aggregation over EXISTING rows
   (leads / quotes / messages — nothing is rewritten), the « Aujourd'hui » ranking,
   brand-kit completeness / upload validation / prefill, and the client payments
   summary. The pages own authentication, rendering and every write. */
(function(root,factory){
 'use strict';
 var api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftPhase3=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';

 /* ---------- navigation: admin 10 flat, client 4 + Paiements ----------
    Safe-navigation simplification (29 Dec 2026): Marketing, Fidélité and
    Argent are top-level. Assistant + nav merge (2 Jan 2027): Assistant is a
    daily tool, so it sits in the navigation like the others, not in
    Paramètres; Catalogue merges into Devis (its tab + Paramètres › Prix)
    and Corbeille into Paramètres, so « Plus » disappears and Paramètres is
    flat. Routes are unchanged (#/catalogue and #/corbeille still work and
    highlight their parent). One money concept: FR « Argent », EN « Accounts ». */
 var ADMIN_PRIMARY=[
  {slug:'tableau-de-bord',fr:'Aujourd’hui',en:'Today',glyph:'⌂'},
  {slug:'clients',fr:'Dossiers',en:'Clients',glyph:'♧'},
  {slug:'devis',fr:'Devis',en:'Quotes',glyph:'▤'},
  {slug:'projets',fr:'Projets',en:'Projects',glyph:'▱'},
  {slug:'messages',fr:'Messages',en:'Messages',glyph:'☏'},
  {slug:'marketing',fr:'Marketing',en:'Marketing',glyph:'✦'},
  {slug:'yourloyalty',fr:'Fidélité',en:'Loyalty',glyph:'♡'},
  {slug:'comptabilite',fr:'Argent',en:'Accounts',glyph:'▧'},
  {slug:'assistant',fr:'Assistant',en:'Assistant',glyph:'◈'},
  {slug:'parametres',fr:'Paramètres',en:'Settings',glyph:'⚙'}
 ];
 var ADMIN_PLUS=[];
 /* Phone bar: five entries + Plus (the Plus panel opens every entry, incl. Marketing/Fidélité/Argent). */
 var ADMIN_PHONE=['tableau-de-bord','clients','devis','projets','messages'];
 var CLIENT_PRIMARY=['accueil','projets','messages','compte'];
 var CLIENT_PAYMENTS='paiements';

 function fold(s){return String(s==null?'':s).toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9@.]+/g,' ').trim();}
 function emailOf(v){var m=String(v==null?'':v).toLowerCase().match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/);return m?m[0]:'';}
 function clientEmails(c){return [emailOf(c&&c.email),emailOf(c&&c.contact)].filter(Boolean);}
 function dayMs(v){var t=v?new Date(v).getTime():NaN;return isNaN(t)?null:t;}
 function validOf(q){return (q&&q.valid)||(q&&q.data&&q.data.f&&q.data.f.valid)||'';}
 function quoteTitle(q){
  var lines=(q&&q.data&&q.data.lines)||[];
  var h=lines.filter(function(l){return l&&l.h&&l.l;}).map(function(l){return l.l;});
  return h.length?h.join(' + '):'';
 }

 /* ---------- dossier aggregation (read-only, existing matching only) ----------
    A record belongs to the dossier when it carries the client id, or — for
    demandes never converted — when its e-mail matches the client's e-mail, or
    its company/activity matches the client's company exactly (folded). No row
    is ever re-pointed: the match is shown, not written. */
 function matchClientRecords(client,data){
  data=data||{};
  var emails=clientEmails(client),company=fold(client&&client.entreprise);
  var leads=(data.leads||[]).filter(function(l){
   if(!l||l.deleted_at)return false;
   if(l.client_id)return !!client&&l.client_id===client.id;
   var le=emailOf(l.email)||emailOf(l.contact);
   if(le&&emails.indexOf(le)>=0)return true;
   return !!company&&fold(l.activite)===company;
  });
  var quotes=(data.quotes||[]).filter(function(q){return q&&!q.deleted_at&&client&&q.client_id===client.id;});
  var messages=(data.messages||[]).filter(function(m){return m&&client&&m.client_id===client.id;});
  return {leads:leads,quotes:quotes,credited:data.credited||{},
   projects:quotes.filter(function(q){return !!q.accepted_at;}),
   messages:messages,
   unread:messages.filter(function(m){return m.author==='client'&&!m.read_at;})};
 }
 function documentsOf(quotes){
  var out=[];
  (quotes||[]).forEach(function(q){
   (q.docs||[]).forEach(function(d){if(d&&(d.u||d.url||d.name||d.n))out.push({quote:q,doc:d,kind:'doc'});});
   (q.invoices||[]).filter(function(x){return x&&(x.n||x.num);}).forEach(function(x){out.push({quote:q,doc:x,kind:'invoice'});});
   (q.deliverables||[]).forEach(function(d){out.push({quote:q,doc:d,kind:'deliverable'});});
  });
  return out;
 }
 /* Credit notes (avoirs): admin map is invoice_id -> credited cents. */
 function outstanding(x,credited){
  var credit=x&&x.id&&credited?(Number(credited[x.id])||0)/100:0;
  return Math.round(((Number(x&&x.amt)||0)-credit)*100)/100;
 }
 /* The single next action for a dossier, most urgent first. */
 function dossierNextAction(client,rec,now){
  now=now?new Date(now):new Date();
  rec=rec||matchClientRecords(client,{});
  if(rec.unread.length)return {kind:'message',target:'#/messages/'+client.id,
   fr:'Répondre à '+rec.unread.length+' message'+(rec.unread.length>1?'s':'')+' non lu'+(rec.unread.length>1?'s':''),
   en:'Reply to '+rec.unread.length+' unread message'+(rec.unread.length>1?'s':'')};
  var openLead=rec.leads.filter(function(l){return ['archivée','gagnée','perdue'].indexOf(l.status)<0;})[0];
  var waiting=rec.quotes.filter(function(q){return !q.accepted_at&&q.status!=='refusé'&&(q.shared||q.sent_at);})
   .sort(function(a,b){return String(validOf(a)).localeCompare(String(validOf(b)));})[0];
  if(waiting){
   var days=Math.floor((now-new Date(waiting.sent_at||waiting.updated_at||waiting.created_at))/864e5);
   return {kind:'quote-chase',target:'suivi.html?q='+encodeURIComponent(waiting.id),due:validOf(waiting)||null,
    amount:Number(waiting.total)||0,
    fr:days>=5?'Relancer le devis '+waiting.numero+' (sans réponse depuis '+days+' jours)':'Devis '+waiting.numero+' en attente d’accord',
    en:days>=5?'Chase quote '+waiting.numero+' (no reply for '+days+' days)':'Quote '+waiting.numero+' awaiting approval'};
  }
  var unpaid=null;
  rec.projects.forEach(function(q){(q.invoices||[]).forEach(function(x){
   if(x&&(x.n||x.num)&&!x.paid&&!unpaid&&outstanding(x,rec.credited)>0.005)unpaid={q:q,x:x};});});
  if(unpaid)return {kind:'payment',target:'suivi.html?q='+encodeURIComponent(unpaid.q.id)+'#billing',
   amount:outstanding(unpaid.x,rec.credited),
   fr:'Paiement à suivre : '+(unpaid.x.num||unpaid.x.n)+' · '+unpaid.q.numero,
   en:'Payment to follow up: '+(unpaid.x.num||unpaid.x.n)+' · '+unpaid.q.numero};
  var running=rec.projects.filter(function(q){
   var s=q.steps||[];return s.length&&s.some(function(x){return !x.done;});})[0];
  if(running){
   var next=(running.steps||[]).filter(function(x){return !x.done;})[0];
   return {kind:'project',target:'suivi.html?q='+encodeURIComponent(running.id),
    fr:'Projet '+running.numero+' : '+(next?next.t:'en cours'),
    en:'Project '+running.numero+': '+(next?next.t:'in progress')};
  }
  if(openLead)return {kind:'lead',target:'#/demandes',due:openLead.next_at||null,
   fr:'Traiter la demande'+(openLead.projet?' · '+openLead.projet:''),
   en:'Handle the request'+(openLead.projet?' · '+openLead.projet:'')};
  var draft=rec.quotes.filter(function(q){return !q.accepted_at&&!q.shared&&!q.sent_at;})[0];
  if(draft)return {kind:'quote-draft',target:'devis.html?q='+encodeURIComponent(draft.id),
   amount:Number(draft.total)||0,
   fr:'Finir et envoyer le devis '+draft.numero,en:'Finish and send quote '+draft.numero};
  return {kind:'none',target:'#/clients',fr:'Rien en attente pour ce client',en:'Nothing pending for this client'};
 }

 /* ---------- Aujourd'hui inbox: ranked by due date, then amount ----------
    Score: overdue days weigh most, then money at stake, then age. Every item
    carries the exact place it opens. Fidélité alerts come from the existing
    yourloyalty summary attention list when the page has it. */
 function rankToday(input,now){
  input=input||{};now=now?new Date(now):new Date();
  var clients={};(input.clients||[]).forEach(function(c){clients[c.id]=c;});
  var name=function(id){return (clients[id]&&clients[id].nom)||'Client';};
  var items=[];
  function push(kind,due,amount,fr,en,target,at){
   var dueMs=dayMs(due),overdue=dueMs==null?0:Math.max(0,Math.floor((now-dueMs)/864e5));
   var age=at?Math.max(0,Math.floor((now-new Date(at))/864e5)):0;
   items.push({kind:kind,due:due||null,amount:amount==null?null:Number(amount)||0,fr:fr,en:en,
    target:target,overdueDays:overdue,ageDays:age,
    score:overdue*100000+Math.min(Number(amount)||0,100000)+age*10});
  }
  (input.leads||[]).filter(function(l){return l&&!l.deleted_at&&['archivée','gagnée','perdue'].indexOf(l.status)<0;})
   .forEach(function(l){
    if(l.status==='nouvelle')push('lead',l.created_at,null,
     'Nouvelle demande de '+(l.prenom||'')+(l.projet?' · '+l.projet:''),
     'New request from '+(l.prenom||'')+(l.projet?' · '+l.projet:''),'#/demandes',l.created_at);
    else if(l.next_at&&new Date(l.next_at+'T23:59:59')<=now)push('lead-chase',l.next_at,null,
     'Relancer '+(l.prenom||'')+(l.projet?' · '+l.projet:''),'Follow up '+(l.prenom||'')+(l.projet?' · '+l.projet:''),
     '#/demandes',l.next_at);
   });
  var unreadBy={};
  (input.messages||[]).filter(function(m){return m&&m.author==='client'&&!m.read_at;}).forEach(function(m){
   (unreadBy[m.client_id]=unreadBy[m.client_id]||[]).push(m);});
  Object.keys(unreadBy).forEach(function(id){
   var list=unreadBy[id],oldest=list[list.length-1];
   push('message',oldest.created_at,null,
    list.length+' message'+(list.length>1?'s':'')+' de '+name(id),
    list.length+' message'+(list.length>1?'s':'')+' from '+name(id),
    '#/messages/'+id,oldest.created_at);
  });
  (input.quotes||[]).filter(function(q){return q&&!q.deleted_at;}).forEach(function(q){
   var who=name(q.client_id);
   if(!q.accepted_at&&q.status!=='refusé'&&(q.shared||q.sent_at)){
    var valid=validOf(q),expired=valid&&new Date(valid+'T23:59:59')<now;
    var days=Math.floor((now-new Date(q.sent_at||q.updated_at||q.created_at))/864e5);
    if(expired)push('quote-expired',valid,q.total,
     'Devis '+q.numero+' expiré · '+who,'Quote '+q.numero+' expired · '+who,
     'suivi.html?q='+encodeURIComponent(q.id),q.sent_at||q.created_at);
    else if(days>=5)push('quote-chase',valid||q.sent_at,q.total,
     'Relancer le devis '+q.numero+' · '+who+' (sans réponse depuis '+days+' jours)',
     'Chase quote '+q.numero+' · '+who+' (no reply for '+days+' days)',
     'suivi.html?q='+encodeURIComponent(q.id),q.sent_at||q.created_at);
    else push('quote-waiting',valid||null,q.total,
     'Devis '+q.numero+' en attente d’accord · '+who,
     'Quote '+q.numero+' awaiting approval · '+who,
     'suivi.html?q='+encodeURIComponent(q.id),q.sent_at||q.created_at);
   }
   if(q.accepted_at){
    (q.invoices||[]).filter(function(x){return x&&(x.n||x.num)&&!x.paid&&outstanding(x,input.credited)>0.005;}).forEach(function(x){
     push(x.payment_reported_at?'payment-reported':'payment-due',x.due||x.date||null,outstanding(x,input.credited),
      (x.payment_reported_at?'Paiement déclaré, à confirmer : ':'Paiement à suivre : ')+(x.num||x.n)+' · '+who,
      (x.payment_reported_at?'Payment reported, to confirm: ':'Payment to follow up: ')+(x.num||x.n)+' · '+who,
      'suivi.html?q='+encodeURIComponent(q.id)+'#billing',x.date||q.accepted_at);
    });
    var steps=q.steps||[],next=steps.filter(function(s){return !s.done;})[0];
    if(next&&(next.due||next.date))push('project-deadline',next.due||next.date,null,
     'Échéance projet '+q.numero+' · '+who+' : '+next.t,
     'Project deadline '+q.numero+' · '+who+': '+next.t,
     'suivi.html?q='+encodeURIComponent(q.id),q.accepted_at);
    if(q.care&&q.care.on&&q.care.next&&new Date(q.care.next+'T00:00:00')<=new Date(now.getTime()+5*864e5))
     push('care-due',q.care.next,q.care.price,
      'Facturer la maintenance · '+who,'Bill the maintenance · '+who,
      'suivi.html?q='+encodeURIComponent(q.id)+'#billing',q.care.next);
   }
  });
  (input.loyaltyAttention||[]).forEach(function(a){
   if(!a)return;
   var shop=a.shop||{};
   push('loyalty',shop.trial_ends_at||null,null,
    'Fidélité · '+(shop.name||'')+' : '+(a.fr||''),'Loyalty · '+(shop.name||'')+': '+(a.en||a.fr||''),
    '#/yourloyalty'+(shop.id?'/'+shop.id:''),shop.trial_ends_at);
  });
  return items.sort(function(a,b){return b.score-a.score||String(a.due||'9999').localeCompare(String(b.due||'9999'));});
 }

 /* ---------- Brand Kit BK1 ---------- */
 var KIT_FIELDS=['displayName','legalName','siret','address','phone','whatsapp','email','website',
  'bookingUrl','openingHours','baseline','descriptionFr','descriptionEn','tone','services','legalLine'];
 var KIT_COLOURS=['primary','secondary','accent','background'];
 var KIT_SOCIALS=['instagram','tiktok','facebook','google','linkedin'];
 function emptyKit(client){
  client=client||{};
  var kit={identity:{},colours:{},fonts:[],socials:{},texts:{}};
  kit.identity.displayName=client.entreprise||client.nom||'';
  kit.identity.legalName=client.entreprise||'';
  kit.identity.address=client.adresse||'';
  kit.identity.phone=client.phone||'';
  kit.identity.email=emailOf(client.email)||emailOf(client.contact)||'';
  return kit;
 }
 function normaliseKit(raw,client){
  var kit=emptyKit(client);raw=raw||{};
  var id=raw.identity||raw;
  KIT_FIELDS.forEach(function(k){
   /* An explicitly present empty field is a deletion, not a missing value:
      it must not fall back to the old texts copy. */
   var v=raw.identity&&k in raw.identity?raw.identity[k]
    :raw.texts&&k in raw.texts?raw.texts[k]:id[k];
   if(v!==undefined&&v!==null)kit.identity[k]=String(v).slice(0,2000);
  });
  KIT_COLOURS.forEach(function(k){
   var v=raw.colours&&raw.colours[k];
   if(/^#[0-9a-f]{6}$/i.test(String(v||'')))kit.colours[k]=String(v).toLowerCase();
  });
  KIT_SOCIALS.forEach(function(k){
   var v=raw.socials&&raw.socials[k];
   if(v)kit.socials[k]=String(v).slice(0,300);
  });
  kit.fonts=(Array.isArray(raw.fonts)?raw.fonts:[]).slice(0,6).map(function(f){
   return {name:String((f&&f.name)||'').slice(0,120),note:String((f&&f.note)||'').slice(0,300)};
  }).filter(function(f){return f.name;});
  kit.texts={baseline:kit.identity.baseline||'',descriptionFr:kit.identity.descriptionFr||'',
   descriptionEn:kit.identity.descriptionEn||'',tone:kit.identity.tone||'',
   services:kit.identity.services||'',legalLine:kit.identity.legalLine||''};
  return kit;
 }
 /* Completeness over 10 checks, so « complet 8/10 » means the same everywhere. */
 function completeness(kit,assets){
  kit=normaliseKit(kit);assets=assets||[];
  var hasLogo=assets.some(function(a){return a&&a.kind==='logo'&&!a.archived_at;});
  var checks=[
   ['logo',hasLogo],['displayName',!!kit.identity.displayName],['legalName',!!kit.identity.legalName],
   ['phone',!!(kit.identity.phone||kit.identity.whatsapp)],['email',!!kit.identity.email],
   ['website',!!kit.identity.website],['colours',Object.keys(kit.colours).length>=2],
   ['fonts',kit.fonts.length>0],['baseline',!!kit.identity.baseline],
   ['socials',Object.keys(kit.socials).length>0]
  ];
  var done=checks.filter(function(c){return c[1];}).length;
  return {done:done,total:checks.length,percent:Math.round(done*100/checks.length),
   missing:checks.filter(function(c){return !c[1];}).map(function(c){return c[0];})};
 }
 var LOGO_MAX=2*1024*1024,PHOTO_MAX=10*1024*1024;
 function sniff(bytes){
  if(!bytes||bytes.length<4)return '';
  var b=bytes;
  if(b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47)return 'png';
  if(b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return 'jpg';
  if(b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b.length>11&&b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50)return 'webp';
  if(b[0]===0x25&&b[1]===0x50&&b[2]===0x44&&b[3]===0x46)return 'pdf';
  var head='';for(var i=0;i<Math.min(b.length,512);i++)head+=String.fromCharCode(b[i]);
  if(/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)?<svg[\s>]/i.test(head))return 'svg';
  return '';
 }
 /* Upload validation, YourLoyalty pattern: magic bytes, never the declared type
    alone; SVG is accepted only when it carries no script, event handler or
    external reference. Returns {ok, ext, mime} or {ok:false, error fr/en}. */
 function validateUpload(file,bytes,kind){
  file=file||{};kind=kind||'logo';
  var max=kind==='photo'?PHOTO_MAX:LOGO_MAX;
  var ext=sniff(bytes);
  var allowed=kind==='photo'?['png','jpg','webp']:['png','jpg','webp','svg'];
  if(!ext||allowed.indexOf(ext)<0)return {ok:false,
   fr:'Format non accepté : envoyez un logo PNG, JPG, WebP ou SVG.',
   en:'Format not accepted: send a PNG, JPG, WebP or SVG logo.'};
  if((Number(file.size)||0)>max)return {ok:false,
   fr:'Fichier trop lourd : '+(max/1048576)+' Mo maximum.',
   en:'File too large: '+(max/1048576)+' MB maximum.'};
  if(ext==='svg'){
   var text='';for(var i=0;i<bytes.length;i++)text+=String.fromCharCode(bytes[i]);
   if(/<script|on\w+\s*=|href\s*=\s*["'](?!#)|url\(\s*["']?https?:/i.test(text))return {ok:false,
    fr:'Ce SVG contient un script ou un lien externe : exportez une version simple.',
    en:'This SVG contains a script or an external link: export a plain version.'};
  }
  return {ok:true,ext:ext,mime:{png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml'}[ext]};
 }
 function brandPath(uid,clientId,assetId,ext){
  var clean=function(v){return String(v||'').replace(/[^A-Za-z0-9-]+/g,'-');};
  return 'u/'+clean(uid)+'/brand/'+clean(clientId)+'/'+clean(assetId)+'.'+clean(ext);
 }
 /* Prefill for the quote editor rail and the brief context. */
 function prefillFromKit(kit,client,assets){
  kit=normaliseKit(kit,client);assets=assets||[];
  var logo=assets.filter(function(a){return a&&a.kind==='logo'&&!a.archived_at;})[0]||null;
  var c=completeness(kit,assets);
  var context=[];
  if(kit.identity.displayName)context.push('Marque : '+kit.identity.displayName);
  if(logo)context.push('Logo déjà fourni ('+(logo.variant||'principal')+')');
  if(Object.keys(kit.colours).length)context.push('Couleurs : '+Object.keys(kit.colours).map(function(k){return k+' '+kit.colours[k];}).join(', '));
  if(kit.fonts.length)context.push('Police : '+kit.fonts.map(function(f){return f.name;}).join(', '));
  if(kit.identity.baseline)context.push('Baseline : '+kit.identity.baseline);
  if(kit.identity.tone)context.push('Ton : '+kit.identity.tone);
  return {name:(client&&client.nom)||'',company:kit.identity.displayName||(client&&client.entreprise)||'',
   logoPath:logo?logo.storage_path||logo.path||'':'',logoVariant:logo?logo.variant||'principal':'',
   colours:kit.colours,completeness:c,briefContext:context.join(' · ')};
 }
 /* Pre-migration feature detection: a missing table/function is a fallback,
    never a crash. Anything else is a real error and must surface. */
 function isMissingSchema(err){
  if(!err)return false;
  var s=String(err.code||'')+' '+String(err.message||err||'');
  return /42P01|42883|PGRST(202|204|205)|brand_kits|brand_assets|my_brand_kit|save_brand_kit|register_brand_asset|does not exist|schema cache/i.test(s);
 }

 /* ---------- client espace: payments across every project ---------- */
 function paymentsSummary(quotes,creditedByQuote){
  var open=[],paid=[];
  (quotes||[]).forEach(function(q){
   (q.invoices||[]).filter(function(x){return x&&(x.n||x.num);}).forEach(function(x){
    var credit=x.id&&creditedByQuote&&creditedByQuote[q.id]
     ?Number(creditedByQuote[q.id][x.id])||0:0;
    var due=Math.round(((Number(x.amt)||0)-credit)*100)/100;
    var row={quoteId:q.id,numero:q.numero||'',invoice:x,
     amount:x.paid?Number(x.amt)||0:due,
     target:'#/projets/'+q.id+'/paiements'};
    if(x.paid)paid.push(row);
    else if(due>0.005)open.push(row); /* fully credited: cancelled, not due */
   });
  });
  return {open:open,paid:paid,
   openTotal:open.reduce(function(n,r){return n+r.amount;},0),
   paidTotal:paid.reduce(function(n,r){return n+r.amount;},0)};
 }

 return {ADMIN_PRIMARY:ADMIN_PRIMARY,ADMIN_PLUS:ADMIN_PLUS,ADMIN_PHONE:ADMIN_PHONE,
  CLIENT_PRIMARY:CLIENT_PRIMARY,CLIENT_PAYMENTS:CLIENT_PAYMENTS,
  fold:fold,emailOf:emailOf,quoteTitle:quoteTitle,validOf:validOf,
  matchClientRecords:matchClientRecords,documentsOf:documentsOf,dossierNextAction:dossierNextAction,
  rankToday:rankToday,emptyKit:emptyKit,normaliseKit:normaliseKit,completeness:completeness,
  sniff:sniff,validateUpload:validateUpload,brandPath:brandPath,prefillFromKit:prefillFromKit,
  isMissingSchema:isMissingSchema,paymentsSummary:paymentsSummary,outstanding:outstanding,
  KIT_FIELDS:KIT_FIELDS,KIT_COLOURS:KIT_COLOURS,KIT_SOCIALS:KIT_SOCIALS};
});
