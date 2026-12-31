/* DZOFT project context (31 Dec 2026, « Préparer depuis un projet »).
   Assembles reviewable FACTS about a client's existing project from four
   owner-triggered sources, each fact keeping its provenance:
   1. GitHub public repo (BK2 scan candidates + recent commit THEMES only:
      messages are classified in the browser and discarded, never stored),
   2. the live site homepage only (https, public host, size/time caps),
   3. the brand kit (identity, colours, logo variants, rights status),
   4. DZOFT history (signed quote lines, client / billing details).
   Pure logic + injectable fetch, so tests need no network. Nothing here
   writes anything, executes repo code, or invents a fact: a source that
   fails becomes a note, and the owner unticks any fact before it can
   reach a quote (assets/quote-composer.js only sees ticked facts). */
(function(root,factory){
 'use strict';
 var api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftProjectContext=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 var MAX_SITE_CHARS=400000;

 function plain(s){return String(s==null?'':s).toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
 /* Client-facing facts never carry contact details or URLs typed in a brief. */
 function clean(s,max){
  var t=String(s==null?'':s).replace(/\S+@\S+/g,'').replace(/https?:\S+/g,'')
   .replace(/\+?\d[\d\s().-]{7,}\d/g,'').replace(/\s+/g,' ').trim();
  max=max||220;
  return t.length>max?t.slice(0,max-3).replace(/\s+\S*$/,'')+'…':t;
 }
 function fact(list,kind,label,value,source,detail){
  value=clean(value,300);if(!value)return;
  var key=kind+'|'+plain(value);
  if(list.some(function(f){return f.key===key;}))return;
  list.push({id:'f'+list.length,key:key,kind:kind,label:label,value:value,
   source:source,detail:detail||''});
 }

 /* ---- GitHub: BK2 scan candidates -> facts (values only, no asset bytes) ---- */
 function factsFromGithubScan(scan){
  var out=[];if(!scan)return out;
  var src='GitHub · '+(scan.repo||'');
  (scan.candidates||[]).forEach(function(c){
   if(!c)return;
   if(c.type==='name')fact(out,'name','Nom du produit',c.value,src,c.path);
   else if(c.type==='description')fact(out,'promise','Promesse',c.value,src,c.path);
   else if(c.type==='colour')fact(out,'colour','Couleur',c.value,src,c.path);
   else if(c.type==='asset'&&c.kind==='logo'&&!c.error)
    fact(out,'logo','Logo disponible','Logo '+(c.variant||'principal'),src,c.path);
  });
  return out;
 }
 /* Recent updates as themes: classify, count, discard the message text. */
 var THEMES=[
  ['fonctionnalités',/\b(feat|feature|add|ajout|nouveau|new)\b/],
  ['corrections',/\b(fix|bug|corrige|repare|hotfix)\b/],
  ['design',/\b(style|design|css|ui|ux|theme|couleur)\b/],
  ['contenu',/\b(content|texte|text|copy|page|article)\b/],
  ['performance',/\b(perf|speed|cache|optim)\b/],
  ['sécurité',/\b(security|securite|auth|login|password)\b/]];
 function commitThemes(messages){
  var counts={};
  (messages||[]).forEach(function(m){
   var t=plain(String(m||'').split('\n')[0]),hit=false;
   THEMES.forEach(function(th){if(th[1].test(t)){counts[th[0]]=(counts[th[0]]||0)+1;hit=true;}});
   if(!hit)counts['mises à jour']=(counts['mises à jour']||0)+1;
  });
  return Object.keys(counts).sort(function(a,b){return counts[b]-counts[a];})
   .map(function(k){return {theme:k,count:counts[k]};});
 }
 function fetchCommitThemes(repo,fetchFn){
  var m=/^([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100})$/
   .exec(String(repo||'').trim());
  if(!m)return Promise.resolve([]);
  var url='https://api.github.com/repos/'+m[1]+'/'+m[2]+'/commits?per_page=30';
  return fetchFn(url,{headers:{Accept:'application/vnd.github+json'}})
   .then(function(r){if(!r.ok)throw new Error('GitHub '+r.status);return r.json();})
   .then(function(rows){
    return commitThemes((rows||[]).map(function(r){
     return r&&r.commit&&r.commit.message||'';}));});
 }

 /* ---- Live site: homepage only, https + public host, capped ---- */
 function safeSiteUrl(input){
  var s=String(input||'').trim();if(!s)return null;
  if(!/^https:\/\//i.test(s))s='https://'+s.replace(/^http:\/\//i,'');
  var u;try{u=new URL(s);}catch(e){return null;}
  if(u.protocol!=='https:'||u.username||u.password)return null;
  var host=u.hostname.toLowerCase();
  if(host==='localhost'||/\.local$/.test(host)||host.indexOf('.')<0)return null;
  if(/^\d+\.\d+\.\d+\.\d+$/.test(host)){
   var p=host.split('.').map(Number);
   if(p[0]===10||p[0]===127||p[0]===0||(p[0]===172&&p[1]>=16&&p[1]<=31)||
      (p[0]===192&&p[1]===168)||(p[0]===169&&p[1]===254))return null;
  }
  if(host==='::1'||/^\[?f[cd]/i.test(host))return null;
  u.hash='';u.search='';
  return u.toString();
 }
 function decodeEntities(s){
  return String(s||'').replace(/&amp;/g,'&').replace(/&lt;/g,'<')
   .replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#0?39;|&apos;/g,"'")
   .replace(/&nbsp;/g,' ').replace(/&#(\d+);/g,function(_,n){
    return String.fromCharCode(+n);});
 }
 function stripTags(s){return decodeEntities(String(s||'')
  .replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ')
  .replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();}
 function factsFromSiteHtml(html,url){
  var out=[],src='Site · '+String(url||'').replace(/^https:\/\//,'').replace(/\/$/,'');
  var h=String(html||'').slice(0,MAX_SITE_CHARS);
  var title=/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h);
  if(title)fact(out,'name','Nom du produit',stripTags(title[1]),src,'<title>');
  var meta=/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i.exec(h)||
   /<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["'](?:description|og:description)["']/i.exec(h);
  if(meta)fact(out,'promise','Promesse',decodeEntities(meta[1]),src,'meta description');
  var heads=[],re=/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi,m;
  while((m=re.exec(h))&&heads.length<6){
   var t=stripTags(m[1]);if(t&&t.length>2)heads.push(t);}
  heads.slice(0,4).forEach(function(t){
   fact(out,'feature','Point clé du site',t,src,'titre de page');});
  var body=plain(stripTags(h));
  if(/\bqr code\b/.test(body))
   fact(out,'feature','Parcours clé','Accès par QR code',src,'page d’accueil');
  if(/\breservation|reserver|rendez vous\b/.test(body))
   fact(out,'feature','Parcours clé','Réservation en ligne',src,'page d’accueil');
  if(/\bfidelite|recompense\b/.test(body))
   fact(out,'feature','Parcours clé','Fidélité / récompenses',src,'page d’accueil');
  return out;
 }
 function fetchSiteFacts(input,fetchFn){
  var url=safeSiteUrl(input);
  if(!url){var e=new Error('Adresse de site invalide ou non publique (https requis).');
   e.code='bad-site';return Promise.reject(e);}
  var opts={headers:{Accept:'text/html'}};
  var timer=null;
  if(typeof AbortController!=='undefined'){
   var ctl=new AbortController();opts.signal=ctl.signal;
   timer=setTimeout(function(){ctl.abort();},8000);}
  return fetchFn(url,opts).then(function(r){
   if(!r.ok)throw new Error('Le site a répondu '+r.status+'.');
   return r.text(); /* timer stays armed until the body is consumed */
  }).then(function(text){
   if(timer)clearTimeout(timer);
   return {url:url,facts:factsFromSiteHtml(String(text||'').slice(0,MAX_SITE_CHARS),url)};
  },function(err){if(timer)clearTimeout(timer);throw err;});
 }

 /* ---- Brand kit + rights (same persisted shapes as BK4:
    rightsDetail {use,consent:'yes'|'no'|'na',expiresAt}, legacy JSON in
    rights, scalar marketing_use/consent fallbacks) ---- */
 var REASON_FR={'expired':'droits expirés','internal-only':'usage interne seulement',
  'consent-refused':'consentement des personnes refusé',
  'consent-unknown':'consentement des personnes non confirmé'};
 function normaliseRights(asset){
  asset=asset||{};
  var raw=asset.rightsDetail||asset.rights_detail||null;
  if(!raw&&typeof asset.rights==='string'&&asset.rights.trim().charAt(0)==='{'){
   try{raw=JSON.parse(asset.rights);}catch(e){raw=null;}}
  raw=raw&&typeof raw==='object'?raw:{};
  var hasDetail=['use','consent','expiresAt','expires_at','note']
   .some(function(k){return k in raw;});
  if(!hasDetail&&typeof asset.rights==='string'&&asset.rights.trim().charAt(0)==='{'){
   try{var parsed=JSON.parse(asset.rights);
    if(parsed&&typeof parsed==='object'){raw=parsed;hasDetail=true;}}catch(e){}}
  var use=['allowed','internal'].indexOf(raw.use)>=0?raw.use:
   hasDetail?'unknown':
   asset.marketing_use===true?'allowed':
   asset.marketing_use===false?'internal':'unknown';
  var consent=['yes','no','na'].indexOf(raw.consent)>=0?raw.consent:
   hasDetail?'unknown':
   asset.consent===true?'yes':asset.consent===false?'no':'unknown';
  var exp=String(hasDetail?(raw.expiresAt||raw.expires_at||'')
   :(asset.rights_expires_at||'')).slice(0,10);
  return {use:use,consent:consent,
   expiresAt:/^\d{4}-\d{2}-\d{2}$/.test(exp)?exp:''};
 }
 function rightsStatus(asset,now){
  var r=normaliseRights(asset),reasons=[];
  var t=(now?new Date(now):new Date()).toISOString().slice(0,10);
  if(r.expiresAt&&r.expiresAt<t)reasons.push('expired');
  if(r.use==='internal')reasons.push('internal-only');
  if(asset&&asset.kind==='photo'){
   if(r.consent==='no')reasons.push('consent-refused');
   else if(r.consent==='unknown')reasons.push('consent-unknown');}
  return {rights:r,usable:reasons.length===0,reasons:reasons};
 }
 function factsFromBrandKit(kit,assets,now){
  var out=[],id=(kit&&kit.identity)||{},src='Marque & assets';
  fact(out,'name','Nom du produit',id.displayName,src,'kit de marque');
  fact(out,'promise','Baseline',id.baseline,src,'kit de marque');
  fact(out,'promise','Description',id.descriptionFr,src,'kit de marque');
  var colours=(kit&&kit.colours)||{};
  Object.keys(colours).forEach(function(k){
   if(/^#[0-9a-f]{6}$/i.test(String(colours[k]||'')))
    fact(out,'colour','Couleur '+k,String(colours[k]).toLowerCase(),src,'kit de marque');});
  var today=now||new Date();
  (assets||[]).filter(function(a){return a&&!a.archived_at;}).forEach(function(a){
   var st=rightsStatus(a,today);
   if(a.kind==='logo'&&st.usable)fact(out,'logo','Logo disponible',
    'Logo '+(a.variant||'principal'),src,'kit de marque');
   st.reasons.forEach(function(reason){
    fact(out,'rights','Droit à régler',
     '« '+(a.kind||'asset')+' '+(a.variant||'')+' » : '+REASON_FR[reason],
     src,'droits BK4');});
  });
  return out;
 }

 /* ---- DZOFT history + billing entity ---- */
 function billingOf(client,project){
  var c=client||{},f=((project&&(project.accepted_data||project.data))||{}).f||{};
  var person=clean(c.nom||f.cname||'',120),org=clean(c.entreprise||f.corg||'',120);
  /* A person AND a differently-named organisation: the quote must say who
     is billed (LIEU EXEMPLE case: the venue company vs the person). Draft is
     allowed; the choice is required before sending. */
  var warning=!!(person&&org&&plain(person)!==plain(org));
  return {person:person,org:org,warning:warning};
 }
 function factsFromHistory(project,client,title,lines){
  var out=[],src='Historique DZOFT';
  fact(out,'name','Projet',title,src,project&&project.numero||'');
  (lines||[]).slice(0,6).forEach(function(l){
   fact(out,'delivered','Déjà réalisé ou prévu',l,src,project&&project.numero||'');});
  var b=billingOf(client,project);
  if(b.org)fact(out,'billing','Organisation',b.org,src,'fiche client');
  if(b.person)fact(out,'billing','Contact',b.person,src,'fiche client');
  return out;
 }

 /* Assemble ticked sources only. input: {sources:{github,site,brand,history},
    githubScan, commitThemes, siteFacts, kit, assets, project, client,
    title, historyLines, notes:{github,site,brand,history}} */
 function assemble(input){
  input=input||{};var on=input.sources||{},facts=[],sources=[];
  function add(id,label,rows,note){
   if(!on[id]){sources.push({id:id,label:label,state:'off',note:'Source décochée.'});return;}
   (rows||[]).forEach(function(f){
    if(!facts.some(function(x){return x.key===f.key;}))
     facts.push(Object.assign({},f,{id:'f'+facts.length}));});
   sources.push({id:id,label:label,state:note?'note':'ok',
    note:note||((rows||[]).length+' fait(s) trouvé(s).')});
  }
  var gh=factsFromGithubScan(input.githubScan);
  (input.commitThemes||[]).slice(0,3).forEach(function(t){
   fact(gh,'updates','Mises à jour récentes',t.theme+' ('+t.count+')',
    'GitHub · '+(input.githubScan&&input.githubScan.repo||''),'thèmes de commits, sans texte');});
  add('github','Dépôt GitHub',gh,input.notes&&input.notes.github);
  add('site','Site en ligne',input.siteFacts,input.notes&&input.notes.site);
  add('brand','Marque & assets',
   factsFromBrandKit(input.kit,input.assets,input.now),input.notes&&input.notes.brand);
  add('history','Historique DZOFT',
   factsFromHistory(input.project,input.client,input.title,input.historyLines),
   input.notes&&input.notes.history);
  return {facts:facts,sources:sources,billing:billingOf(input.client,input.project)};
 }

 return {plain:plain,clean:clean,factsFromGithubScan:factsFromGithubScan,
  commitThemes:commitThemes,fetchCommitThemes:fetchCommitThemes,
  safeSiteUrl:safeSiteUrl,factsFromSiteHtml:factsFromSiteHtml,
  fetchSiteFacts:fetchSiteFacts,factsFromBrandKit:factsFromBrandKit,
  factsFromHistory:factsFromHistory,billingOf:billingOf,assemble:assemble,
  normaliseRights:normaliseRights,rightsStatus:rightsStatus};
});
