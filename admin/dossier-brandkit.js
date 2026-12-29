/* DZOFT Phase 3 (29 Dec 2026): client dossier hub, « Aujourd'hui » inbox and
   Brand Kit BK1 tab. Read-only aggregation over the rows the dashboard already
   loaded (leads/quotes/messages); the only writes are brand-kit saves/uploads
   through DzoftBrandKitStore. Nothing here rewrites a client, quote or lead. */
(function(global){
'use strict';
var P=global.DzoftPhase3,Store=global.DzoftBrandKitStore;
if(!P)return;
var en=function(){return document.documentElement.lang==='en';};
var tr=function(fr,english){return en()?english:fr;};
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){
 return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var eur=function(v){return new Intl.NumberFormat(en()?'en-GB':'fr-FR',
 {style:'currency',currency:'EUR'}).format(Number(v)||0);};
var day=function(v){var d=new Date(v);return isNaN(d)?'':d.toLocaleDateString(en()?'en-GB':'fr-FR');};
function bridge(){return global.DzoftAdminData||null;}
function data(){var b=bridge();return b&&b.data?b.data():null;}

var TABS=[
 ['apercu','Aperçu','Overview'],['demandes','Demandes','Requests'],['devis','Devis','Quotes'],
 ['projets','Projets','Projects'],['documents','Documents','Documents'],
 ['messages','Messages','Messages'],['fidelite','Fidélité','Loyalty'],
 ['marque','Marque & assets','Brand & assets']
];
function route(){
 var m=location.hash.match(/^#\/dossier\/([0-9a-zA-Z-]{6,})(?:\/([a-z]+))?/);
 return m?{id:m[1],tab:m[2]||'apercu'}:null;
}
function ensureSection(){
 var sec=document.getElementById('v-dossier');
 if(sec)return sec;
 var main=document.querySelector('#app .shell main')||document.querySelector('#app main');
 if(!main)return null;
 sec=document.createElement('section');sec.id='v-dossier';sec.hidden=true;
 sec.setAttribute('aria-labelledby','dossier-title');
 main.appendChild(sec);
 return sec;
}

var kitState={clientId:'',kit:null,assets:[],mode:'local',kitId:null,loaded:false,error:''};
function loadKit(client){
 if(kitState.clientId===client.id&&kitState.loaded)return Promise.resolve(kitState);
 kitState={clientId:client.id,kit:P.normaliseKit(null,client),assets:[],mode:'local',kitId:null,loaded:false,error:''};
 if(!Store)return Promise.resolve(kitState);
 return Store.loadOwner(client).then(function(r){
  if(kitState.clientId!==client.id)return kitState;
  kitState.kit=r.kit;kitState.assets=r.assets||[];kitState.mode=r.mode;kitState.kitId=r.kitId||null;
  kitState.loaded=true;renderDossier();return kitState;
 },function(err){
  kitState.error=String((err&&err.message)||err);kitState.loaded=true;renderDossier();return kitState;
 });
}

function row(title,sub,href,action){
 return '<li class="dz-row"><div><b>'+esc(title)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>'+
  (href?'<a class="btn sm line" href="'+esc(href)+'">'+esc(action||tr('Ouvrir','Open'))+'</a>':'')+'</li>';
}
function empty(fr,english){return '<p class="dz-empty">'+esc(tr(fr,english))+'</p>';}

function brandPanel(client){
 var kit=kitState.kit||P.normaliseKit(null,client);
 var comp=P.completeness(kit,kitState.assets);
 var id=kit.identity||{};
 var field=function(key,labelFr,labelEn,type){
  return '<label class="dz-field"><span>'+esc(tr(labelFr,labelEn))+'</span>'+
   '<input type="'+(type||'text')+'" data-kit="'+key+'" value="'+esc(id[key]||'')+'"></label>';
 };
 var area=function(key,labelFr,labelEn){
  return '<label class="dz-field dz-wide"><span>'+esc(tr(labelFr,labelEn))+'</span>'+
   '<textarea data-kit="'+key+'" rows="2">'+esc(id[key]||'')+'</textarea></label>';
 };
 var colour=function(key,labelFr,labelEn){
  var v=(kit.colours||{})[key]||'';
  return '<label class="dz-field"><span>'+esc(tr(labelFr,labelEn))+'</span><span class="dz-colour">'+
   '<input type="color" data-colour-picker="'+key+'" value="'+esc(/^#[0-9a-f]{6}$/i.test(v)?v:'#4361ee')+'" aria-label="'+esc(tr(labelFr,labelEn))+'">'+
   '<input type="text" data-colour="'+key+'" value="'+esc(v)+'" placeholder="#4361ee" pattern="#[0-9a-fA-F]{6}"></span></label>';
 };
 var social=function(key,label){
  return '<label class="dz-field"><span>'+esc(label)+'</span>'+
   '<input type="text" data-social="'+key+'" value="'+esc((kit.socials||{})[key]||'')+'" placeholder="https://…"></label>';
 };
 var logos=kitState.assets.filter(function(a){return a.kind==='logo'&&!a.archived_at;});
 var photos=kitState.assets.filter(function(a){return a.kind==='photo'&&!a.archived_at;});
 var assetList=function(list){
  if(!list.length)return empty('Aucun fichier pour le moment.','No file yet.');
  return '<ul class="dz-rows">'+list.map(function(a){
   return '<li class="dz-row"><div><b>'+esc(a.variant||a.kind)+'</b><small>'+esc(a.mime||'')+
    (a.bytes?' · '+Math.round(a.bytes/1024)+' Ko':'')+' · '+esc(day(a.created_at))+
    ' · '+esc(a.source==='client'?tr('fourni par le client','provided by the client'):tr('ajouté par DZOFT','added by DZOFT'))+
    '</small></div><button type="button" class="btn sm line" data-asset-preview="'+esc(a.storage_path)+'">'+
    esc(tr('Aperçu','Preview'))+'</button></li>';
  }).join('')+'</ul><div class="dz-preview" id="dz-brand-preview" aria-live="polite"></div>';
 };
 return '<div class="dz-brand" data-no-translate>'+
  '<div class="dz-meter" role="img" aria-label="'+esc(tr('Kit de marque complet à ','Brand kit ')+comp.percent+'%')+'">'+
   '<div class="dz-meter-head"><b>'+esc(tr('Kit de marque : complet ','Brand kit: complete '))+comp.done+'/'+comp.total+'</b>'+
   '<span>'+comp.percent+'%</span></div>'+
   '<div class="dz-meter-bar"><span style="width:'+comp.percent+'%"></span></div>'+
   (comp.missing.length?'<small>'+esc(tr('Manque : ','Missing: '))+esc(comp.missing.join(', '))+'</small>':'')+'</div>'+
  (kitState.mode==='local'
   ?'<p class="dz-note" role="status">'+esc(tr(
     'Enregistré sur cet appareil pour le moment : le kit rejoindra la base dès que la migration « brand kit » sera appliquée. Les logos envoyés sont déjà dans l’espace privé du client.',
     'Saved on this device for now: the kit will move to the database once the brand-kit migration is applied. Uploaded logos are already in the client’s private space.'))+'</p>'
   :'<p class="dz-note" role="status">'+esc(tr('Kit enregistré dans la base, réutilisable dans les devis et le marketing.',
     'Kit saved in the database, reusable in quotes and marketing.'))+'</p>')+
  (kitState.error?'<p class="dz-note dz-error" role="alert">'+esc(kitState.error)+'</p>':'')+
  '<form id="dz-brand-form"><h3>'+esc(tr('Identité','Identity'))+'</h3><div class="dz-grid">'+
   field('displayName','Nom affiché','Display name')+field('legalName','Raison sociale','Legal name')+
   field('siret','SIRET / TVA (note)','SIRET / VAT (note)')+field('address','Adresse','Address')+
   field('phone','Téléphone','Phone','tel')+field('whatsapp','WhatsApp','WhatsApp','tel')+
   field('email','E-mail','Email','email')+field('website','Site web','Website','url')+
   field('bookingUrl','Lien de réservation','Booking link','url')+field('openingHours','Horaires','Opening hours')+
  '</div><h3>'+esc(tr('Logo','Logo'))+'</h3>'+assetList(logos)+
  '<div class="dz-upload"><label>'+esc(tr('Variante','Variant'))+
   ' <select id="dz-logo-variant"><option value="principal">'+esc(tr('Principal','Main'))+'</option>'+
   '<option value="mono">Monochrome</option><option value="blanc">'+esc(tr('Blanc','White'))+'</option>'+
   '<option value="icone">'+esc(tr('Icône / favicon','Icon / favicon'))+'</option></select></label>'+
   '<label class="btn sm line dz-file">'+esc(tr('Envoyer un logo (PNG, JPG, WebP, SVG · 2 Mo max)','Upload a logo (PNG, JPG, WebP, SVG · 2 MB max)'))+
   '<input type="file" id="dz-logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label>'+
   '<span id="dz-upload-msg" role="status" aria-live="polite"></span></div>'+
  '<h3>'+esc(tr('Photos','Photos'))+'</h3>'+assetList(photos)+
  '<div class="dz-upload"><label class="btn sm line dz-file">'+esc(tr('Envoyer une photo (10 Mo max)','Upload a photo (10 MB max)'))+
   '<input type="file" id="dz-photo-file" accept="image/png,image/jpeg,image/webp" hidden></label></div>'+
  '<h3>'+esc(tr('Couleurs','Colours'))+'</h3><div class="dz-grid">'+
   colour('primary','Principale','Primary')+colour('secondary','Secondaire','Secondary')+
   colour('accent','Accent','Accent')+colour('background','Fond','Background')+'</div>'+
  '<h3>'+esc(tr('Polices (nom seulement)','Fonts (name only)'))+'</h3><div class="dz-grid">'+
   '<label class="dz-field"><span>'+esc(tr('Police principale','Main font'))+'</span>'+
   '<input type="text" data-font="0" value="'+esc((kit.fonts[0]||{}).name||'')+'" placeholder="Poppins"></label>'+
   '<label class="dz-field"><span>'+esc(tr('Licence / note','Licence / note'))+'</span>'+
   '<input type="text" data-font-note="0" value="'+esc((kit.fonts[0]||{}).note||'')+'"></label>'+
   '<label class="dz-field"><span>'+esc(tr('Police secondaire','Secondary font'))+'</span>'+
   '<input type="text" data-font="1" value="'+esc((kit.fonts[1]||{}).name||'')+'"></label>'+
   '<label class="dz-field"><span>'+esc(tr('Licence / note','Licence / note'))+'</span>'+
   '<input type="text" data-font-note="1" value="'+esc((kit.fonts[1]||{}).note||'')+'"></label></div>'+
  '<h3>'+esc(tr('Textes','Texts'))+'</h3><div class="dz-grid">'+
   field('baseline','Baseline / slogan','Baseline / slogan')+field('tone','Ton de voix','Tone of voice')+
   area('descriptionFr','Description courte (FR)','Short description (FR)')+
   area('descriptionEn','Description courte (EN)','Short description (EN)')+
   area('services','Prestations à montrer','Services to show')+
   area('legalLine','Mention légale (flyer)','Legal line (flyer)')+'</div>'+
  '<h3>'+esc(tr('Réseaux','Socials'))+'</h3><div class="dz-grid">'+
   social('instagram','Instagram')+social('tiktok','TikTok')+social('facebook','Facebook')+
   social('google','Google Business')+social('linkedin','LinkedIn')+'</div>'+
  '<div class="dz-actions"><a class="btn line" href="#/dossier/'+esc(client.id)+'">'+esc(tr('Retour au dossier','Back to the dossier'))+'</a>'+
   '<button type="button" class="btn line" id="dz-brand-cancel">'+esc(tr('Annuler','Cancel'))+'</button>'+
   '<button type="submit" class="btn main" id="dz-brand-save">'+esc(tr('Enregistrer le kit','Save the kit'))+'</button>'+
   '<span id="dz-brand-msg" role="status" aria-live="polite"></span></div></form></div>';
}
function readKitForm(client){
 var kit=P.normaliseKit(kitState.kit,client);
 document.querySelectorAll('#dz-brand-form [data-kit]').forEach(function(el){
  kit.identity[el.dataset.kit]=el.value.trim();});
 document.querySelectorAll('#dz-brand-form [data-colour]').forEach(function(el){
  if(/^#[0-9a-f]{6}$/i.test(el.value.trim()))kit.colours[el.dataset.colour]=el.value.trim().toLowerCase();
  else delete kit.colours[el.dataset.colour];});
 document.querySelectorAll('#dz-brand-form [data-social]').forEach(function(el){
  if(el.value.trim())kit.socials[el.dataset.social]=el.value.trim();
  else delete kit.socials[el.dataset.social];});
 kit.fonts=[0,1].map(function(i){
  var n=document.querySelector('[data-font="'+i+'"]'),note=document.querySelector('[data-font-note="'+i+'"]');
  return {name:n?n.value.trim():'',note:note?note.value.trim():''};
 }).filter(function(f){return f.name;});
 return P.normaliseKit(kit,client);
}
function wireBrand(client){
 var form=document.getElementById('dz-brand-form');
 if(!form)return;
 form.querySelectorAll('[data-colour-picker]').forEach(function(picker){
  picker.addEventListener('input',function(){
   var text=form.querySelector('[data-colour="'+picker.dataset.colourPicker+'"]');
   if(text)text.value=picker.value;});});
 var cancel=document.getElementById('dz-brand-cancel');
 if(cancel)cancel.onclick=function(){renderDossier();};
 form.onsubmit=function(e){
  e.preventDefault();
  var kit=readKitForm(client),msg=document.getElementById('dz-brand-msg');
  msg.textContent=tr('Enregistrement…','Saving…');
  Store.saveOwner(client,kit,kitState.kitId).then(function(r){
   kitState.kit=kit;kitState.mode=r.mode;if(r.kitId)kitState.kitId=r.kitId;
   renderDossier();
   var m=document.getElementById('dz-brand-msg');
   if(m)m.textContent=r.mode==='db'?tr('Kit enregistré ✓','Kit saved ✓')
    :tr('Kit enregistré sur cet appareil ✓','Kit saved on this device ✓');
  },function(err){msg.textContent=tr('Échec : ','Failed: ')+((err&&err.message)||err);});
 };
 var upload=function(inputId,kind,variantOf){
  var input=document.getElementById(inputId);
  if(!input)return;
  input.onchange=function(){
   var file=input.files&&input.files[0];input.value='';
   if(!file)return;
   var msg=document.getElementById('dz-upload-msg');
   if(msg)msg.textContent=tr('Envoi en cours…','Uploading…');
   /* Save the kit first so the asset can attach to it when the table exists. */
   var submitted=readKitForm(client);
   Store.saveOwner(client,submitted,kitState.kitId).then(function(r){
    kitState.kit=submitted; /* implicit save: keep state in sync with the form */
    if(r.kitId)kitState.kitId=r.kitId;kitState.mode=r.mode;
    return Store.uploadOwner(client,file,kind,variantOf(),kitState.kitId);
   }).then(function(r){
    kitState.assets=[r.asset].concat(kitState.assets);kitState.mode=r.mode;
    renderDossier();
    var m=document.getElementById('dz-upload-msg');
    if(m)m.textContent=tr('Fichier envoyé ✓','File uploaded ✓');
   },function(err){
    if(msg)msg.textContent=(en()&&err.en)?err.en:((err&&err.fr)||(err&&err.message)||String(err));
   });
  };
 };
 upload('dz-logo-file','logo',function(){
  var s=document.getElementById('dz-logo-variant');return s?s.value:'principal';});
 upload('dz-photo-file','photo',function(){return 'photo';});
 document.querySelectorAll('[data-asset-preview]').forEach(function(btn){
  btn.onclick=function(){
   var box=document.getElementById('dz-brand-preview');
   if(!box||!global.RDsb||!global.RDsb.files)return;
   box.textContent=tr('Chargement de l’aperçu…','Loading preview…');
   global.RDsb.files.link(btn.dataset.assetPreview).then(function(url){
    box.innerHTML='<img alt="" src="'+esc(url)+'">';
   },function(){box.textContent=tr('Aperçu indisponible.','Preview unavailable.');});
  };
 });
}

var docsState={clientId:'',loaded:false,loading:false};
function loadDocs(client,quotes){
 /* loadAll() projections omit docs/deliverables; fetch that metadata for
    this client's quotes so the Documents tab lists project files too. */
 if(docsState.clientId===client.id&&(docsState.loaded||docsState.loading))return;
 var b=bridge();if(!b||!b.loadQuoteDocs)return;
 docsState={clientId:client.id,loaded:false,loading:true};
 b.loadQuoteDocs(quotes.map(function(q){return q.id;})).then(function(rows){
  var byId={};(rows||[]).forEach(function(r){byId[r.id]=r;});
  quotes.forEach(function(q){var r=byId[q.id];
   if(r){q.docs=r.docs||[];q.deliverables=r.deliverables||[];}});
  docsState.loaded=true;docsState.loading=false;renderDossier();
 },function(){docsState.loaded=true;docsState.loading=false;});
}
function loyaltyPanel(client){
 var shops=(global.DzoftYourloyalty&&global.DzoftYourloyalty.shops&&global.DzoftYourloyalty.shops())||[];
 var emails=[P.emailOf(client.email),P.emailOf(client.contact)].filter(Boolean);
 var company=P.fold(client.entreprise);
 var match=shops.filter(function(s){
  return (s.owner_email&&emails.indexOf(P.emailOf(s.owner_email))>=0)||
   (company&&P.fold(s.name)===company);})[0];
 if(match)return '<ul class="dz-rows">'+row(match.name,
   tr('Commerce YourLoyalty relié par e-mail/entreprise','YourLoyalty shop matched by email/company'),
   '#/yourloyalty/'+match.id,tr('Ouvrir la fidélité','Open loyalty'))+'</ul>';
 return empty('Aucun commerce YourLoyalty relié à ce client pour le moment.',
   'No YourLoyalty shop linked to this client yet.')+
  '<p><a class="btn sm line" href="#/yourloyalty">'+esc(tr('Ouvrir la console Fidélité','Open the Loyalty console'))+'</a></p>';
}

function renderDossier(){
 var r=route(),sec=ensureSection();
 if(!sec)return;
 if(!r){sec.hidden=true;return;}
 var d=data(),b=bridge();
 var client=d&&(d.clients||[]).filter(function(c){return c.id===r.id;})[0];
 sec.hidden=false;
 if(!d){sec.innerHTML='<p class="dz-empty" role="status">'+esc(tr('Chargement du dossier…','Loading the dossier…'))+'</p>';return;}
 if(!client){sec.innerHTML='<p class="dz-empty" role="alert">'+esc(tr('Client introuvable.','Client not found.'))+
   '</p><p><a class="btn line" href="#/clients">'+esc(tr('Retour aux dossiers','Back to clients'))+'</a></p>';return;}
 var rec=P.matchClientRecords(client,d);
 var next=P.dossierNextAction(client,rec);
 var tab=TABS.some(function(t){return t[0]===r.tab;})?r.tab:'apercu';
 if(tab==='marque')loadKit(client);
 if(tab==='documents'||tab==='apercu')loadDocs(client,rec.quotes);
 var docs=P.documentsOf(rec.quotes);
 var panel='';
 if(tab==='apercu'){
  panel='<div class="dz-next"><span>'+esc(tr('Prochaine action','Next action'))+'</span><b>'+
   esc(en()?next.en:next.fr)+'</b>'+(next.amount?' · '+eur(next.amount):'')+
   '<a class="btn sm main" href="'+esc(next.target)+'">'+esc(tr('Ouvrir','Open'))+'</a></div>'+
   '<div class="dz-cards">'+
   TABS.slice(1).map(function(t){
    var n={demandes:rec.leads.length,devis:rec.quotes.length,projets:rec.projects.length,
     documents:docs.length,messages:rec.messages.length,fidelite:0,marque:0}[t[0]];
    return '<a class="dz-card" href="#/dossier/'+esc(client.id)+'/'+t[0]+'"><b>'+esc(tr(t[1],t[2]))+'</b>'+
     (t[0]==='marque'||t[0]==='fidelite'?'<small>'+esc(tr('Ouvrir','Open'))+'</small>':'<small>'+n+'</small>')+'</a>';
   }).join('')+'</div>'+
   '<p class="dz-note">'+esc([client.entreprise,client.email||client.contact,client.phone,client.adresse]
     .filter(Boolean).join(' · '))+'</p>';
 }else if(tab==='demandes'){
  panel=rec.leads.length?'<ul class="dz-rows">'+rec.leads.map(function(l){
   return row((l.prenom||'')+(l.projet?' · '+l.projet:''),(l.status||'')+' · '+day(l.created_at)+
    (l.client_id?'':' · '+tr('reliée par e-mail/entreprise','matched by email/company')),
    '#/demandes',tr('Voir les demandes','View requests'));}).join('')+'</ul>'
   :empty('Aucune demande pour ce client.','No request for this client.');
 }else if(tab==='devis'){
  panel=rec.quotes.length?'<ul class="dz-rows">'+rec.quotes.map(function(q){
   return row(q.numero+(P.quoteTitle(q)?' · '+P.quoteTitle(q):''),
    (q.status||'')+' · '+eur(q.total)+(P.validOf(q)?' · '+tr('valable jusqu’au ','valid until ')+day(P.validOf(q)):''),
    q.accepted_at?'suivi.html?q='+encodeURIComponent(q.id):'devis.html?q='+encodeURIComponent(q.id));
  }).join('')+'</ul>':empty('Aucun devis pour ce client.','No quote for this client.');
 }else if(tab==='projets'){
  panel=rec.projects.length?'<ul class="dz-rows">'+rec.projects.map(function(q){
   var s=q.steps||[],done=s.filter(function(x){return x.done;}).length;
   return row(q.numero+(P.quoteTitle(q)?' · '+P.quoteTitle(q):''),
    tr('Signé le ','Signed ')+day(q.accepted_at)+' · '+done+'/'+s.length+' '+tr('étapes','stages')+
    ' · '+eur(q.accepted_total||q.total),'suivi.html?q='+encodeURIComponent(q.id),
    tr('Ouvrir le projet','Open the project'));}).join('')+'</ul>'
   :empty('Aucun projet signé pour ce client.','No signed project for this client.');
 }else if(tab==='documents'){
  panel=docs.length?'<ul class="dz-rows">'+docs.map(function(x){
   var label=x.kind==='invoice'?(x.doc.num||x.doc.n||tr('Facture','Invoice'))
    :(x.doc.name||x.doc.n||x.doc.t||x.doc.title||tr('Document','Document'));
   return row(label,x.quote.numero+' · '+(x.kind==='invoice'
     ?(x.doc.paid?tr('payée','paid'):tr('à payer','to pay'))+' · '+eur(x.doc.amt)
     :tr('dans le projet','in the project')),
    'suivi.html?q='+encodeURIComponent(x.quote.id)+'#documents');}).join('')+'</ul>'
   :empty('Aucun document ni facture pour ce client.','No document or invoice for this client.');
 }else if(tab==='messages'){
  panel=(rec.unread.length?'<p class="dz-note" role="status">'+rec.unread.length+' '+
    esc(tr('message(s) non lu(s)','unread message(s)'))+'</p>':'')+
   '<p><a class="btn main" href="#/messages/'+esc(client.id)+'">'+
   esc(tr('Ouvrir la conversation','Open the conversation'))+'</a></p>'+
   (rec.messages.length?'<ul class="dz-rows">'+rec.messages.slice(0,8).map(function(m){
     return row(m.author==='client'?client.nom:'DZOFT',
      String(m.body||'').slice(0,120)+' · '+day(m.created_at),'#/messages/'+client.id,
      tr('Répondre','Reply'));}).join('')+'</ul>'
    :empty('Aucun message pour le moment.','No message yet.'));
 }else if(tab==='fidelite'){
  panel=loyaltyPanel(client);
 }else if(tab==='marque'){
  panel=brandPanel(client);
 }
 sec.innerHTML='<div class="dz-dossier" data-no-translate>'+
  '<p class="dz-crumb"><a href="#/clients">← '+esc(tr('Dossiers','Clients'))+'</a></p>'+
  '<div class="dz-head"><div><h2 id="dossier-title">'+esc(client.nom||'Client')+'</h2>'+
  '<p>'+esc([client.entreprise,client.email||client.contact,client.phone].filter(Boolean).join(' · '))+'</p></div>'+
  '<div class="dz-head-actions"><button type="button" class="btn sm line" id="dz-edit">'+
  esc(tr('Modifier la fiche','Edit details'))+'</button>'+
  '<a class="btn sm line" href="#/messages/'+esc(client.id)+'">Messages'+
  (rec.unread.length?' ('+rec.unread.length+')':'')+'</a></div></div>'+
  '<nav class="dz-tabs" aria-label="'+esc(tr('Sections du dossier','Dossier sections'))+'">'+
  TABS.map(function(t){
   return '<a href="#/dossier/'+esc(client.id)+'/'+t[0]+'"'+(t[0]===tab?' aria-current="page"':'')+'>'+
    esc(tr(t[1],t[2]))+(t[0]==='messages'&&rec.unread.length?' ('+rec.unread.length+')':'')+'</a>';
  }).join('')+'</nav><div class="dz-panel">'+panel+'</div></div>';
 var edit=document.getElementById('dz-edit');
 if(edit)edit.onclick=function(){if(b&&b.editClient)b.editClient(client);};
 if(tab==='marque')wireBrand(client);
 /* Every render replaces the dossier DOM (incl. async loadDocs/brand
    saves): let add-on modules restore their controls afterwards. */
 try{global.dispatchEvent(new Event('dzoft:dossier-rendered'));}catch(e){}
}

/* ---------- Aujourd'hui inbox on the dashboard ---------- */
function renderToday(){
 var host=document.getElementById('dz-today');
 if(!host){
  var dash=document.getElementById('v-dash');
  if(!dash)return;
  host=document.createElement('section');host.id='dz-today';host.className='dz-today';
  host.setAttribute('aria-labelledby','dz-today-title');host.setAttribute('data-no-translate','');
  var content=dash.querySelector('.sd-content');
  if(content&&content.parentNode)content.parentNode.insertBefore(host,content);
  else dash.appendChild(host);
 }
 var d=data();
 if(!d){host.innerHTML='';return;}
 var attention=(global.DzoftYourloyalty&&global.DzoftYourloyalty.attentionItems
  &&global.DzoftYourloyalty.attentionItems())||[];
 var items=P.rankToday({clients:d.clients,leads:d.leads,quotes:d.quotes,
  messages:d.messages,credited:d.credited,loyaltyAttention:attention});
 /* Phase 4 preview hook: when the collaboration flag is on, its queue
    filter (mine/unassigned/all) narrows the displayed rows and count. */
 if(typeof global.DzoftCollabQueueFilter==='function')
  items=global.DzoftCollabQueueFilter(items);
 host.innerHTML='<div class="dz-today-head"><div><h2 id="dz-today-title">'+
  esc(tr('Aujourd’hui','Today'))+'</h2><p>'+
  esc(tr('Classé par échéance, puis par montant. Chaque ligne ouvre le bon endroit.',
         'Ranked by due date, then by amount. Every line opens the right place.'))+'</p></div>'+
  '<span class="dz-today-count">'+items.length+' '+esc(tr('à traiter','to handle'))+'</span></div>'+
  (items.length?'<ul class="dz-rows">'+items.slice(0,10).map(function(i){
    return '<li class="dz-row'+(i.overdueDays?' dz-overdue':'')+'"><div><b>'+
     esc(en()?i.en:i.fr)+'</b><small>'+
     (i.due?esc(tr('Échéance ','Due ')+day(i.due))+(i.overdueDays?' · '+i.overdueDays+' j':'')+' · ':'')+
     (i.amount?eur(i.amount):'')+'</small></div>'+
     '<a class="btn sm line" href="'+esc(i.target)+'">'+esc(tr('Ouvrir','Open'))+'</a></li>';
   }).join('')+'</ul>'+
   (items.length>10?'<p class="dz-note">+'+(items.length-10)+' '+
     esc(tr('autres éléments dans les dossiers.','more items in the dossiers.'))+'</p>':'')
  :'<p class="dz-empty">'+esc(tr('Rien en attente : tout est à jour.','Nothing pending: all up to date.'))+'</p>');
}

function refresh(){renderToday();if(route())renderDossier();}
global.addEventListener('hashchange',function(){if(route())renderDossier();});
global.addEventListener('dzoft:data-refreshed',refresh);
global.addEventListener('dzoft:loyalty-attention',renderToday);
document.addEventListener('dzoft:locale-change',refresh);
global.DzoftDossier={render:renderDossier,renderToday:renderToday,route:route};
refresh();
})(window);
