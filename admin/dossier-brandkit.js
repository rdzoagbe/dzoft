/* DZOFT Phase 3 (29 Dec 2026): client dossier hub, « Aujourd'hui » inbox and
   Brand Kit BK1 tab. Read-only aggregation over the rows the dashboard already
   loaded (leads/quotes/messages); the only writes are brand-kit saves/uploads
   through DzoftBrandKitStore. Nothing here rewrites a client, quote or lead. */
(function(global){
'use strict';
var P=global.DzoftPhase3,Store=global.DzoftBrandKitStore,G=global.DzoftBrandKitGithub,R=global.DzoftBrandKitBk4;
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

/* BK2 GitHub import review state: scan results live here (not in the DOM)
   so dossier re-renders keep the candidates and the owner's ticks. Nothing
   is imported until « Importer la sélection » is clicked. */
var ghState={clientId:'',repo:'',scan:null,selected:{},msg:'',error:'',
 scanning:false,importing:false};
function ghReset(clientId){
 if(ghState.scan)ghState.scan.candidates.forEach(function(c){
  if(c.previewUrl)try{URL.revokeObjectURL(c.previewUrl);}catch(e){}});
 ghState={clientId:clientId||'',repo:'',scan:null,selected:{},msg:'',error:'',
  scanning:false,importing:false};
}
function sourceLabel(a){
 if(a.source==='github')return tr('importé de GitHub','imported from GitHub');
 if(a.source==='yourloyalty')return tr('repris de YourLoyalty','brought from YourLoyalty');
 if(a.source==='client')return tr('fourni par le client','provided by the client');
 return tr('ajouté par DZOFT','added by DZOFT');
}
function provenanceLine(a){
 var pr=a.provenance;
 if(!pr||pr.source!=='github')return '';
 return pr.repo+' · '+pr.path+(pr.sha?' · '+String(pr.sha).slice(0,7):'')+
  (pr.date?' · '+day(pr.date):'');
}
function candidateLabel(c){
 if(c.type==='asset')return tr('Logo / icône','Logo / icon')+' ('+(c.ext||'?').toUpperCase()+')';
 if(c.type==='name')return tr('Nom affiché','Display name');
 if(c.type==='description')return tr('Description','Description');
 if(c.type==='colour')return tr('Couleur ','Colour ')+c.field;
 return c.type;
}
function githubPanel(client,rec){
 if(!G)return '';
 if(ghState.clientId!==client.id){ghReset(client.id);}
 var fromQuote=(rec.quotes||[]).map(function(q){return q.github_repo;})
  .filter(function(r){return r&&G.parseRepo(r);})[0]||'';
 var repoValue=ghState.repo||fromQuote;
 var html='<h3>'+esc(tr('Importer depuis GitHub (dépôt public)','Import from GitHub (public repository)'))+'</h3>'+
  '<p class="dz-note">'+esc(tr(
   'Analyse en lecture seule, sans jeton : logo, favicon, nom, couleurs. Rien n’est importé sans votre sélection ci-dessous. Limite GitHub : 60 requêtes/heure sans compte.',
   'Read-only scan, no token: logo, favicon, name, colours. Nothing is imported without your selection below. GitHub limit: 60 requests/hour unauthenticated.'))+'</p>'+
  '<div class="dz-upload"><label class="dz-field dz-gh-repo"><span>'+esc(tr('Dépôt (proprietaire/depot ou URL)','Repository (owner/repo or URL)'))+'</span>'+
  '<input type="text" id="dz-gh-repo" value="'+esc(repoValue)+'" placeholder="proprietaire/depot" autocomplete="off"></label>'+
  '<button type="button" class="btn sm main" id="dz-gh-scan"'+(ghState.scanning?' disabled':'')+'>'+
  esc(ghState.scanning?tr('Analyse en cours…','Scanning…'):tr('Analyser le dépôt','Scan repository'))+'</button>'+
  (ghState.scan?'<button type="button" class="btn sm line" id="dz-gh-cancel">'+esc(tr('Annuler l’import','Cancel import'))+'</button>':'')+
  '<span id="dz-gh-msg" role="status" aria-live="polite">'+esc(ghState.msg)+'</span></div>'+
  (ghState.error?'<p class="dz-note dz-error" role="alert">'+esc(ghState.error)+'</p>':'');
 if(ghState.scan){
  var scan=ghState.scan;
  html+='<p class="dz-note">'+esc(tr('Candidats trouvés dans ','Candidates found in ')+scan.repo+
   (scan.sha?' · '+scan.sha.slice(0,7):'')+' — '+
   tr('cochez ce qui doit entrer dans le kit :','tick what should enter the kit:'))+'</p>';
  if(!scan.candidates.length)
   html+=empty('Aucun candidat logo/nom/couleur trouvé dans ce dépôt.','No logo/name/colour candidate found in this repository.');
  else html+='<ul class="dz-rows dz-gh-list">'+scan.candidates.map(function(c){
   var disabled=c.type==='asset'&&!c.bytes;
   var preview='';
   if(c.type==='asset'&&c.previewUrl)preview='<img class="dz-gh-thumb" alt="" src="'+esc(c.previewUrl)+'">';
   else if(c.type==='colour')preview='<span class="dz-swatch" style="background:'+esc(c.value)+'"></span>';
   var value=c.type==='asset'?'':esc(c.value);
   var variant=c.type==='asset'&&!disabled
    ?'<select data-gh-variant="'+esc(c.id)+'" aria-label="'+esc(tr('Variante','Variant'))+'">'+
     ['principal','mono','blanc','icone'].map(function(v){
      return '<option value="'+v+'"'+(c.variant===v?' selected':'')+'>'+
       esc({principal:tr('Principal','Main'),mono:'Monochrome',blanc:tr('Blanc','White'),
        icone:tr('Icône / favicon','Icon / favicon')}[v])+'</option>';}).join('')+'</select>':'';
   return '<li class="dz-row dz-gh-row"><label class="dz-gh-check">'+
    '<input type="checkbox" data-gh-pick="'+esc(c.id)+'"'+
    (ghState.selected[c.id]?' checked':'')+(disabled?' disabled':'')+'>'+preview+
    '<span><b>'+esc(candidateLabel(c))+(value?' : '+value:'')+'</b>'+
    '<small>'+esc(c.path)+'</small>'+
    (disabled?'<small class="dz-error">'+esc(tr('Refusé : fichier invalide ou SVG actif non nettoyable.','Refused: invalid file or active SVG that cannot be cleaned.'))+'</small>':'')+
    '</span></label>'+variant+'</li>';
  }).join('')+'</ul>'+
  '<div class="dz-actions"><button type="button" class="btn line" id="dz-gh-back">'+
   esc(tr('Retour (sans importer)','Back (import nothing)'))+'</button>'+
   '<button type="button" class="btn main" id="dz-gh-import"'+(ghState.importing?' disabled':'')+'>'+
   esc(ghState.importing?tr('Import en cours…','Importing…'):tr('Importer la sélection','Import selection'))+'</button></div>';
 }
 return html;
}
function historyPanel(){
 var assets=G?G.historyOf(kitState.assets):kitState.assets;
 if(!assets.length)return '';
 return '<h3>'+esc(tr('Historique des versions','Version history'))+'</h3>'+
  '<p class="dz-note">'+esc(tr(
   'Remplacer un logo archive l’ancienne version : elle reste restaurable, rien n’est supprimé.',
   'Replacing a logo archives the previous version: it stays restorable, nothing is deleted.'))+'</p>'+
  '<ul class="dz-rows">'+assets.map(function(a){
   var current=!a.archived_at;
   var used=(a.used_in&&a.used_in.length)?a.used_in.map(function(u){
     if(!u||typeof u==='string')return u||'';
     return (u.label||u.template||u.kind||'')+(u.date?' · '+day(u.date):'');
    }).filter(Boolean).join(', ')
    :tr('— (suivi des utilisations : BK3)','— (used-in tracking: BK3)');
   return '<li class="dz-row"><div><b>'+esc(a.kind)+' · '+esc(a.variant||'principal')+
    ' · v'+(a.version||1)+' · '+(current?esc(tr('version actuelle','current version'))
     :esc(tr('archivée le ','archived ')+day(a.archived_at)))+'</b>'+
    '<small>'+esc(day(a.created_at))+' · '+esc(sourceLabel(a))+
    (provenanceLine(a)?' · '+esc(provenanceLine(a)):'')+'</small>'+
    '<small>'+esc(tr('Utilisé dans : ','Used in: '))+esc(used)+'</small></div>'+
    (current?'':'<button type="button" class="btn sm line" data-asset-restore="'+
     esc(a.id||a.storage_path)+'">'+esc(tr('Restaurer','Restore'))+'</button>')+'</li>';
  }).join('')+'</ul>';
}

function row(title,sub,href,action){
 return '<li class="dz-row"><div><b>'+esc(title)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>'+
  (href?'<a class="btn sm line" href="'+esc(href)+'">'+esc(action||tr('Ouvrir','Open'))+'</a>':'')+'</li>';
}
function empty(fr,english){return '<p class="dz-empty">'+esc(tr(fr,english))+'</p>';}

/* BK4 rights/consent, expiry reminders, kit export. Owner-managed: the
   client espace never edits rights. Blocked assets are excluded from
   templates by assets/brand-kit-bk3.js via brand-kit-bk4.js. */
function rightsPanel(){
 if(!R)return '';
 var current=kitState.assets.filter(function(a){return !a.archived_at;});
 var reminders=R.expiryReminders(kitState.assets);
 var banner=reminders.length?'<p class="dz-note dz-error" role="alert">'+
  reminders.map(function(r){
   return esc(tr(r.expired?'Droits expirés : ':'Droits à renouveler : ',
    r.expired?'Rights expired: ':'Rights to renew: ')+
    r.asset.kind+' '+(r.asset.variant||'')+' · '+day(r.expiresAt)+
    (r.expired?'':' ('+r.days+' j)'));
  }).join('<br>')+'</p>':'';
 if(!current.length)return '<h3>'+esc(tr('Droits & export','Rights & export'))+'</h3>'+banner+
  empty('Aucun fichier : les droits se règlent fichier par fichier.','No file yet: rights are set per file.');
 var useOpts=[['unknown','À confirmer','To confirm'],['allowed','Utilisable en marketing','Usable in marketing'],
  ['internal','Interne seulement','Internal only']];
 var consentOpts=[['unknown','Consentement à confirmer','Consent to confirm'],
  ['yes','Consentement obtenu','Consent obtained'],['na','Pas de personnes','No people'],
  ['no','Consentement refusé','Consent refused']];
 var opts=function(list,value){return list.map(function(o){
  return '<option value="'+o[0]+'"'+(value===o[0]?' selected':'')+'>'+esc(tr(o[1],o[2]))+'</option>';}).join('');};
 return '<h3>'+esc(tr('Droits & export','Rights & export'))+'</h3>'+banner+
  '<p class="dz-note">'+esc(tr(
   'Un fichier « interne seulement », expiré, ou une photo sans consentement confirmé est automatiquement exclu des gabarits marketing.',
   'An internal-only or expired file, or a photo without confirmed consent, is automatically excluded from marketing templates.'))+'</p>'+
  '<ul class="dz-rows">'+current.map(function(a){
   var r=R.normaliseRights(a),st=R.rightsStatus(a);
   return '<li class="dz-row"><div><b>'+esc(a.kind)+' · '+esc(a.variant||'principal')+' · v'+(a.version||1)+
    ' · '+(st.usable?esc(tr('utilisable','usable')):esc(tr('exclu des gabarits','excluded from templates')))+'</b>'+
    (st.reasons.length?'<small class="dz-error">'+esc(st.reasons.map(function(x){
      return R.reasonLabel(x,en());}).join(', '))+'</small>':'')+
    '<div class="dz-grid">'+
    '<label class="dz-field"><span>'+esc(tr('Usage marketing','Marketing use'))+'</span>'+
     '<select data-rights-use="'+esc(a.storage_path)+'">'+opts(useOpts,r.use)+'</select></label>'+
    (a.kind==='photo'?'<label class="dz-field"><span>'+esc(tr('Personnes sur la photo','People in the photo'))+'</span>'+
     '<select data-rights-consent="'+esc(a.storage_path)+'">'+opts(consentOpts,r.consent)+'</select></label>':'')+
    '<label class="dz-field"><span>'+esc(tr('Expiration des droits','Rights expiry'))+'</span>'+
     '<input type="date" data-rights-expiry="'+esc(a.storage_path)+'" value="'+esc(r.expiresAt)+'"></label>'+
    '<label class="dz-field"><span>'+esc(tr('Licence / détenteur / portée','Licence / holder / scope'))+'</span>'+
     '<input type="text" data-rights-note="'+esc(a.storage_path)+'" value="'+esc(r.note)+'" maxlength="500"></label>'+
    '</div></div></li>';
  }).join('')+'</ul>'+
  '<div class="dz-actions"><button type="button" class="btn sm main" id="dz-rights-save">'+
   esc(tr('Enregistrer les droits','Save rights'))+'</button>'+
   '<button type="button" class="btn sm line" id="dz-kit-export">'+
   esc(tr('Exporter le kit (.zip)','Export the kit (.zip)'))+'</button>'+
   '<span id="dz-rights-msg" role="status" aria-live="polite"></span></div>';
}
function wireRights(client){
 if(!R)return;
 var save=document.getElementById('dz-rights-save');
 if(save)save.onclick=function(){
  var assets=kitState.assets.map(function(a){
   if(a.archived_at)return a;
   var use=document.querySelector('[data-rights-use="'+CSS.escape(a.storage_path)+'"]');
   if(!use)return a;
   var consent=document.querySelector('[data-rights-consent="'+CSS.escape(a.storage_path)+'"]');
   var expiry=document.querySelector('[data-rights-expiry="'+CSS.escape(a.storage_path)+'"]');
   var note=document.querySelector('[data-rights-note="'+CSS.escape(a.storage_path)+'"]');
   var detail={use:use.value,consent:consent?consent.value:R.normaliseRights(a).consent,
    expiresAt:expiry?expiry.value:'',note:note?note.value.trim():''};
   return Object.assign({},a,{rightsDetail:detail,rights:JSON.stringify(detail),
    consent:detail.consent==='yes'?true:detail.consent==='no'?false:null});
  });
  var msg=document.getElementById('dz-rights-msg');
  if(msg)msg.textContent=tr('Enregistrement…','Saving…');
  /* Keep unsaved kit edits, and never write this client's assets into
     another client's state if the owner navigates away mid-save. */
  if(document.getElementById('dz-brand-form')&&kitState.clientId===client.id)
   kitState.kit=readKitForm(client);
  var originKitId=kitState.kitId;
  Store.saveRightsOwner(client,assets,originKitId).then(function(r){
   if(kitState.clientId!==client.id)return;
   kitState.assets=r.assets;renderDossier();
   var m=document.getElementById('dz-rights-msg');
   if(m)m.textContent=r.mode==='db'?tr('Droits enregistrés ✓','Rights saved ✓')
    :tr('Droits enregistrés sur cet appareil ✓','Rights saved on this device ✓');
  },function(err){
   if(msg)msg.textContent=tr('Échec : ','Failed: ')+((err&&err.message)||err);});
 };
 var exp=document.getElementById('dz-kit-export');
 if(exp)exp.onclick=function(){
  var msg=document.getElementById('dz-rights-msg');
  var kit=readKitForm(client);
  var manifest=R.exportManifest(kit,client,kitState.assets);
  var current=kitState.assets.filter(function(a){return !a.archived_at;});
  var files=[{name:'kit.json',data:JSON.stringify(manifest,null,2)}];
  var failures=[];
  exp.disabled=true;
  if(msg)msg.textContent=tr('Préparation de l’export…','Preparing export…');
  var chain=Promise.resolve();
  current.forEach(function(a,i){
   chain=chain.then(function(){
    if(!global.RDsb||!global.RDsb.files)return Promise.reject(new Error('no-files'));
    return global.RDsb.files.link(a.storage_path,true).then(function(url){
     return global.fetch(url);
    }).then(function(res){
     if(!res.ok)throw new Error(String(res.status));
     return res.arrayBuffer();
    }).then(function(buf){
     files.push({name:R.assetFileName(a,i),data:new Uint8Array(buf)});
    });
   }).catch(function(){failures.push(a.kind+' '+(a.variant||''));});
  });
  chain.then(function(){
   var readme=R.exportReadme(manifest,en());
   if(failures.length)readme+='\n'+tr('Fichiers non récupérés : ','Files not retrieved: ')+
    failures.join(', ')+'\n';
   files.splice(1,0,{name:'README.txt',data:readme});
   var zip=R.zipStore(files);
   var name='kit-de-marque-'+String((kit.identity&&kit.identity.displayName)||client.nom||'client')
    .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.zip';
   var url=URL.createObjectURL(new Blob([zip],{type:'application/zip'}));
   var link=document.createElement('a');link.href=url;link.download=name;
   document.body.appendChild(link);link.click();link.remove();
   setTimeout(function(){URL.revokeObjectURL(url);},4000);
   exp.disabled=false;
   if(msg)msg.textContent=failures.length
    ?tr('Export téléchargé, sans : ','Export downloaded, without: ')+failures.join(', ')
    :tr('Export téléchargé ✓','Export downloaded ✓');
  });
 };
}

function brandPanel(client,rec){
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
   return '<li class="dz-row"><div><b>'+esc(a.variant||a.kind)+' · v'+(a.version||1)+'</b><small>'+esc(a.mime||'')+
    (a.bytes?' · '+Math.round(a.bytes/1024)+' Ko':'')+' · '+esc(day(a.created_at))+
    ' · '+esc(sourceLabel(a))+(provenanceLine(a)?' · '+esc(provenanceLine(a)):'')+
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
  rightsPanel()+'<div id="dz-bk3-host"></div>'+
  githubPanel(client,rec||{quotes:[]})+historyPanel()+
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
var bk3ShopId=null;
function matchedShop(client){
 var shops=(global.DzoftYourloyalty&&global.DzoftYourloyalty.shops&&global.DzoftYourloyalty.shops())||[];
 var emails=[P.emailOf(client.email),P.emailOf(client.contact)].filter(Boolean);
 var company=P.fold(client.entreprise);
 return shops.filter(function(s){
  return (s.owner_email&&emails.indexOf(P.emailOf(s.owner_email))>=0)||
   (company&&P.fold(s.name)===company);})[0]||null;
}
function wireBrand(client){
 var form=document.getElementById('dz-brand-form');
 if(!form)return;
 form.querySelectorAll('[data-colour-picker]').forEach(function(picker){
  picker.addEventListener('input',function(){
   var text=form.querySelector('[data-colour="'+picker.dataset.colourPicker+'"]');
   if(text)text.value=picker.value;});});
 var cancel=document.getElementById('dz-brand-cancel');
 var saveBtn=document.getElementById('dz-brand-save');
 var backLink=form.querySelector('.dz-actions a');
 var kitBusy=false;
 var setKitBusy=function(on){
  kitBusy=on;
  if(saveBtn){saveBtn.disabled=on;saveBtn.setAttribute('aria-busy',String(on));}
  if(cancel)cancel.disabled=on;
  if(backLink)backLink.setAttribute('aria-disabled',String(on));
 };
 if(backLink)backLink.addEventListener('click',function(e){if(kitBusy)e.preventDefault();});
 if(cancel)cancel.onclick=function(){if(kitBusy)return;renderDossier();};
 form.onsubmit=function(e){
  e.preventDefault();
  if(kitBusy)return;
  var kit=readKitForm(client),msg=document.getElementById('dz-brand-msg');
  setKitBusy(true);
  msg.textContent=tr('Enregistrement…','Saving…');
  Store.saveOwner(client,kit,kitState.kitId).then(function(r){
   kitState.kit=kit;kitState.mode=r.mode;if(r.kitId)kitState.kitId=r.kitId;
   renderDossier();
   var m=document.getElementById('dz-brand-msg');
   if(m)m.textContent=r.mode==='db'?tr('Kit enregistré ✓','Kit saved ✓')
    :tr('Kit enregistré sur cet appareil ✓','Kit saved on this device ✓');
  },function(err){setKitBusy(false);msg.textContent=tr('Échec : ','Failed: ')+((err&&err.message)||err);});
 };
 var upload=function(inputId,kind,variantOf){
  var input=document.getElementById(inputId);
  if(!input)return;
  input.onchange=function(){
   var file=input.files&&input.files[0];input.value='';
   if(!file||kitBusy)return;
   setKitBusy(true);
   var msg=document.getElementById('dz-upload-msg');
   if(msg)msg.textContent=tr('Envoi en cours…','Uploading…');
   var label=input.closest('label');
   if(label){label.setAttribute('aria-busy','true');label.style.pointerEvents='none';label.style.opacity='.6';}
   var done=function(){setKitBusy(false);if(label){label.removeAttribute('aria-busy');label.style.pointerEvents='';label.style.opacity='';}};
   /* Save the kit first so the asset can attach to it when the table exists. */
   var submitted=readKitForm(client);
   Store.saveOwner(client,submitted,kitState.kitId).then(function(r){
    kitState.kit=submitted; /* implicit save: keep state in sync with the form */
    if(r.kitId)kitState.kitId=r.kitId;kitState.mode=r.mode;
    return Store.uploadOwner(client,file,kind,variantOf(),kitState.kitId,{assets:kitState.assets});
   }).then(function(r){
    done();
    kitState.assets=r.assets||[r.asset].concat(kitState.assets);kitState.mode=r.mode;
    renderDossier();
    var m=document.getElementById('dz-upload-msg');
    if(m)m.textContent=tr('Fichier envoyé ✓','File uploaded ✓');
   },function(err){
    done();
    if(msg)msg.textContent=(en()&&err.en)?err.en:((err&&err.fr)||(err&&err.message)||String(err));
   });
  };
 };
 upload('dz-logo-file','logo',function(){
  var s=document.getElementById('dz-logo-variant');return s?s.value:'principal';});
 upload('dz-photo-file','photo',function(){return 'photo';});
  document.querySelectorAll('[data-asset-restore]').forEach(function(btn){
   btn.onclick=function(){
    Store.restoreOwner(client,kitState.assets,btn.dataset.assetRestore,kitState.kitId)
     .then(function(r){
      if(r.restored){kitState.assets=r.assets;renderDossier();}
     },function(err){
      var m=document.getElementById('dz-upload-msg');
      if(m)m.textContent=tr('Échec : ','Failed: ')+((err&&err.message)||err);});
   };
  });
  wireGithub(client);wireRights(client);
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

 /* BK3 templates / prompt-to-draft / YourLoyalty bridge. The matched shop
    uses the same e-mail/company matching as the Fidélité tab; the bridge
    only proposes, confirmation applies to the kit, never to the shop. */
 var bk3Host=document.getElementById('dz-bk3-host');
 if(bk3Host&&global.DzoftBrandKitBk3Ui){
  var shop=matchedShop(client);
  bk3ShopId=shop?shop.id:'';
  /* Origin captured while this client is on screen: an async save/import
     finishing after another client's Marque tab opened must still write to
     this client/kit/assets, and must not touch the new client's state. */
  var origin={kitId:kitState.kitId,assets:kitState.assets.slice()};
  var stillHere=function(){return kitState.clientId===client.id;};
  global.DzoftBrandKitBk3Ui.render(bk3Host,{
   client:client,kit:function(){return readKitForm(client);},assets:origin.assets,shop:shop,
   en:en,tr:tr,eur:eur,
   onSaveKit:function(kit,provenance){
    return Store.saveOwner(client,kit,origin.kitId).then(function(r){
     if(r.kitId)origin.kitId=r.kitId;
     if(stillHere()){
      kitState.kit=kit;kitState.mode=r.mode;if(r.kitId)kitState.kitId=r.kitId;}
     return r;});
   },
   onImportLogo:function(url,shopInfo,kitId){
    var targetKitId=kitId||origin.kitId,targetAssets=origin.assets;
    return global.fetch(url).then(function(r){
     if(!r.ok)throw new Error(tr('Logo YourLoyalty inaccessible.','YourLoyalty logo unreachable.'));
     return r.blob();
    }).then(function(blob){
     var ext=/svg/.test(blob.type)?'svg':/jpe?g/.test(blob.type)?'jpg':/webp/.test(blob.type)?'webp':'png';
     var file=new File([blob],'yourloyalty-logo.'+ext,{type:blob.type||'image/png'});
     return Store.uploadOwner(client,file,'logo','principal',targetKitId,{
      assets:targetAssets,source:'yourloyalty',
      provenance:{source:'yourloyalty',shopId:shopInfo&&shopInfo.id||'',
       shopName:shopInfo&&shopInfo.name||'',date:new Date().toISOString()}
     }).then(function(up){
      origin.assets=up.assets||origin.assets;
      if(stillHere()){kitState.assets=up.assets||kitState.assets;kitState.mode=up.mode;}});
    });
   },
   onRecordUse:function(use){
    if(Store.recordUse)Store.recordUse(client,stillHere()?kitState.assets:origin.assets,use)
     .then(function(r){origin.assets=r.assets;if(stillHere())kitState.assets=r.assets;});
   },
   onBridgeConfirmed:function(provenance){
    if(Store.recordBridgeProposal)
     Store.recordBridgeProposal(client,provenance,origin.kitId)
      .catch(function(){return null;});
   },
   onApplied:function(){if(stillHere())renderDossier();}
  });
 }
}

function dominantFromCandidate(c){
 /* Canvas dominant colour of the first raster logo, offered as a tickable
    colour candidate. Best effort: any failure just skips the candidate. */
 return new Promise(function(resolve){
  if(!c||!c.bytes||['png','jpg','webp'].indexOf(c.ext)<0)return resolve(null);
  var url=URL.createObjectURL(new Blob([c.bytes],{type:c.mime}));
  var img=new Image();
  img.onload=function(){
   try{
    var canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
    var ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,64,64);
    var data=ctx.getImageData(0,0,64,64).data;
    URL.revokeObjectURL(url);
    resolve(G.dominantColour(data)||null);
   }catch(e){URL.revokeObjectURL(url);resolve(null);}
  };
  img.onerror=function(){URL.revokeObjectURL(url);resolve(null);};
  img.src=url;
 });
}
function wireGithub(client){
 if(!G)return;
 /* Re-renders replace the form: keep unsaved brand edits in state first,
    and never let an async scan/import for one client write into another
    client's kit if the owner navigates away mid-flight. */
 var preserveDraft=function(){
  if(document.getElementById('dz-brand-form')&&kitState.clientId===client.id)
   kitState.kit=readKitForm(client);};
 var stillHere=function(){return kitState.clientId===client.id&&ghState.clientId===client.id;};
 var repoInput=document.getElementById('dz-gh-repo');
 var scanBtn=document.getElementById('dz-gh-scan');
 if(repoInput)repoInput.addEventListener('keydown',function(e){
  if(e.key==='Enter'){e.preventDefault();if(scanBtn)scanBtn.click();}});
 if(scanBtn)scanBtn.onclick=function(){
  var repo=repoInput?repoInput.value.trim():'';
  preserveDraft();
  ghReset(client.id);ghState.repo=repo;ghState.scanning=true;renderDossier();
  G.scanRepo(repo,function(url,opts){return global.fetch(url,opts);})
   .then(function(scan){
    scan.candidates.forEach(function(c){
     if(c.type==='asset'&&c.bytes)
      c.previewUrl=URL.createObjectURL(new Blob([c.bytes],{type:c.mime}));});
    var logo=scan.candidates.filter(function(c){
     return c.type==='asset'&&c.bytes&&c.variant==='principal';})[0]||
     scan.candidates.filter(function(c){return c.type==='asset'&&c.bytes;})[0];
    return dominantFromCandidate(logo).then(function(colour){
     if(colour&&!scan.candidates.some(function(c){
        return c.type==='colour'&&c.field==='primary'&&c.value===colour;}))
      scan.candidates.push({id:'colour-logo',type:'colour',field:'primary',
       value:colour,path:logo.path});
     if(!stillHere())return;
     ghState.scan=scan;ghState.scanning=false;
     ghState.msg=scan.candidates.length+' '+tr('candidat(s) — rien n’est encore importé.',
      'candidate(s) — nothing imported yet.');
     renderDossier();
    });
   },function(err){
    if(!stillHere())return;
    ghState.scanning=false;
    ghState.error=(en()&&err.en)?err.en:((err&&err.message)||String(err));
    renderDossier();
   });
 };
 var cancel=function(){ghReset(client.id);renderDossier();};
 var cancelBtn=document.getElementById('dz-gh-cancel');
 if(cancelBtn)cancelBtn.onclick=cancel;
 var backBtn=document.getElementById('dz-gh-back');
 if(backBtn)backBtn.onclick=cancel;
 document.querySelectorAll('[data-gh-pick]').forEach(function(box){
  box.onchange=function(){
   if(box.checked)ghState.selected[box.dataset.ghPick]=1;
   else delete ghState.selected[box.dataset.ghPick];};
 });
 document.querySelectorAll('[data-gh-variant]').forEach(function(sel){
  sel.onchange=function(){
   var c=ghState.scan&&ghState.scan.candidates.filter(function(x){
    return x.id===sel.dataset.ghVariant;})[0];
   if(c)c.variant=sel.value;};
 });
 var importBtn=document.getElementById('dz-gh-import');
 if(importBtn)importBtn.onclick=function(){
  if(!ghState.scan)return;
  var selected=ghState.scan.candidates.filter(function(c){
   return ghState.selected[c.id]&&(c.type!=='asset'||c.bytes);});
  if(!selected.length){
   preserveDraft();
   ghState.error=tr('Cochez au moins un candidat à importer.','Tick at least one candidate to import.');
   renderDossier();return;
  }
  /* Read the edited form BEFORE any re-render, and bind the whole import
     to this client's kit id + asset list captured now. */
  var scan=ghState.scan;
  var kit=G.applyValues(readKitForm(client),
   selected.filter(function(c){return c.type!=='asset';}));
  kit=P.normaliseKit(kit,client);
  var originKitId=kitState.kitId,originAssets=kitState.assets.slice();
  ghState.importing=true;ghState.error='';kitState.kit=kit;renderDossier();
  Store.saveOwner(client,kit,originKitId).then(function(r){
   if(r.kitId)originKitId=r.kitId;
   if(stillHere()){kitState.kit=kit;kitState.mode=r.mode;kitState.kitId=originKitId;}
   var assets=selected.filter(function(c){return c.type==='asset';});
   var chain=Promise.resolve();
   assets.forEach(function(c){
    chain=chain.then(function(){
     var name=c.path.split('/').pop()||('logo.'+c.ext);
     var file=new File([c.bytes],name,{type:c.mime});
     return Store.uploadOwner(client,file,'logo',c.variant||'principal',originKitId,{
      assets:originAssets,source:'github',preValidated:true,
      provenance:G.provenance(scan.repo,c.path,scan.sha)
     }).then(function(up){
      originAssets=up.assets||[up.asset].concat(originAssets);
      if(stillHere()){kitState.assets=originAssets;kitState.mode=up.mode;}
     });
    });
   });
   return chain;
  }).then(function(){
   if(!stillHere())return;
   var count=selected.length;
   ghReset(client.id);
   ghState.msg=count+' '+tr('élément(s) importé(s) dans le kit ✓','item(s) imported into the kit ✓');
   renderDossier();
  },function(err){
   if(!stillHere())return;
   ghState.importing=false;
   ghState.error=(en()&&err.en)?err.en:((err&&err.fr)||(err&&err.message)||String(err));
   renderDossier();
  });
 };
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
  panel=brandPanel(client,rec);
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
global.addEventListener('dzoft:loyalty-attention',function(){
 renderToday();
 /* The Marque bridge may have rendered before the summary loaded: refresh
    it when the matched shop changes, keeping unsaved brand-form edits. */
 var r=route();
 if(!r||r.tab!=='marque'||!document.getElementById('dz-bk3-host'))return;
 var d=data(),client=d&&(d.clients||[]).filter(function(c){return c.id===r.id;})[0];
 if(!client||kitState.clientId!==client.id)return;
 var shop=matchedShop(client),id=shop?shop.id:'';
 if(id===bk3ShopId)return;
 if(document.getElementById('dz-brand-form'))kitState.kit=readKitForm(client);
 renderDossier();
});
document.addEventListener('dzoft:locale-change',refresh);
global.DzoftDossier={render:renderDossier,renderToday:renderToday,route:route};
refresh();
})(window);
