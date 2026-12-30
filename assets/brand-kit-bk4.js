/* DZOFT Brand Kit BK4 (30 Dec 2026, approved design): rights/consent
   enforcement, kit export and expiry reminders.
   Pure logic only — no network, no writes. An asset explicitly marked
   internal-only, a photo without people-consent (or "no people"), and an
   asset whose rights have expired are never used in a marketing template;
   unknown rights stay usable but surface as a warning question, so legacy
   kits keep working while the owner records the position. */
(function(root,factory){
 'use strict';
 var api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftBrandKitBk4=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 function dayOf(v){
  if(!v)return '';
  var s=String(v).slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:'';
 }
 function today(now){
  var d=now?new Date(now):new Date();
  if(isNaN(d))d=new Date();
  return d.toISOString().slice(0,10);
 }
 /* Rights shape (asset.rightsDetail, or JSON in the legacy rights text):
    {use:'allowed'|'internal'|'unknown',
     consent:'yes'|'no'|'na'|'unknown',   photos: people consent / no people
     expiresAt:'YYYY-MM-DD', note:'licence / holder / scope'} */
 function normaliseRights(asset){
  asset=asset||{};
  var raw=asset.rightsDetail||asset.rights_detail||null;
  if(!raw&&typeof asset.rights==='string'&&asset.rights.trim().charAt(0)==='{'){
   try{raw=JSON.parse(asset.rights);}catch(e){raw=null;}
  }
  raw=raw&&typeof raw==='object'?raw:{};
  /* An empty rights_detail ({}, the BK4 migration default) must not shadow
     rights saved through the BK1 JSON fallback; a detail object WITH keys
     is authoritative, including explicitly cleared expiry / unknown use,
     so stale scalar columns never resurrect a removed restriction. */
  var hasDetail=['use','consent','expiresAt','expires_at','note']
   .some(function(k){return k in raw;});
  if(!hasDetail&&typeof asset.rights==='string'&&asset.rights.trim().charAt(0)==='{'){
   try{var parsed=JSON.parse(asset.rights);
    if(parsed&&typeof parsed==='object'){raw=parsed;hasDetail=true;}}catch(e){}
  }
  var use=['allowed','internal'].indexOf(raw.use)>=0?raw.use:
   hasDetail?'unknown':
   asset.marketing_use===true||asset.marketingUse===true?'allowed':
   asset.marketing_use===false||asset.marketingUse===false?'internal':'unknown';
  var consent=['yes','no','na'].indexOf(raw.consent)>=0?raw.consent:
   hasDetail?'unknown':
   asset.consent===true?'yes':asset.consent===false?'no':'unknown';
  return {use:use,consent:consent,
   expiresAt:dayOf(hasDetail?(raw.expiresAt||raw.expires_at||'')
    :(asset.rights_expires_at||asset.rightsExpiresAt)),
   note:String(raw.note||(typeof asset.rights==='string'&&asset.rights.trim().charAt(0)!=='{'
    ?asset.rights:'')||'').slice(0,500)};
 }
 function rightsStatus(asset,now){
  var r=normaliseRights(asset),t=today(now),reasons=[],warnings=[];
  var expired=!!(r.expiresAt&&r.expiresAt<t);
  if(expired)reasons.push('expired');
  if(r.use==='internal')reasons.push('internal-only');
  if(asset&&asset.kind==='photo'){
   if(r.consent==='no')reasons.push('consent-refused');
   else if(r.consent==='unknown')reasons.push('consent-unknown');
  }
  if(r.use==='unknown')warnings.push('use-unknown');
  if(r.expiresAt&&!expired){
   var days=Math.round((new Date(r.expiresAt+'T12:00:00Z')-
    new Date(t+'T12:00:00Z'))/86400000);
   if(days<=30)warnings.push('expires-soon');
  }
  return {rights:r,usable:reasons.length===0,expired:expired,
   reasons:reasons,warnings:warnings};
 }
 function usableAssets(assets,kind,now){
  return (assets||[]).filter(function(a){
   return a&&(!kind||a.kind===kind)&&!a.archived_at&&rightsStatus(a,now).usable;});
 }
 function blockedAssets(assets,now){
  return (assets||[]).filter(function(a){
   return a&&!a.archived_at&&!rightsStatus(a,now).usable;})
   .map(function(a){return {asset:a,status:rightsStatus(a,now)};});
 }
 var REASON_FR={'expired':'droits expirés','internal-only':'usage interne seulement',
  'consent-refused':'consentement des personnes refusé',
  'consent-unknown':'consentement des personnes non confirmé'};
 var REASON_EN={'expired':'rights expired','internal-only':'internal use only',
  'consent-refused':'people consent refused',
  'consent-unknown':'people consent not confirmed'};
 function reasonLabel(reason,en){return (en?REASON_EN:REASON_FR)[reason]||reason;}
 /* Expiry reminders for the Marque tab: expired first, then soonest expiry
    inside the window (30 days by default). Archived versions never nag. */
 function expiryReminders(assets,now,withinDays){
  var t=today(now),window=withinDays==null?30:withinDays;
  return (assets||[]).filter(function(a){return a&&!a.archived_at;})
   .map(function(a){
    var r=normaliseRights(a);
    if(!r.expiresAt)return null;
    var days=Math.round((new Date(r.expiresAt+'T12:00:00Z')-
     new Date(t+'T12:00:00Z'))/86400000);
    return days<=window?{asset:a,expiresAt:r.expiresAt,days:days,
     expired:days<0}:null;
   }).filter(Boolean)
   .sort(function(a,b){return a.days-b.days;});
 }
 /* Questions/warnings a template draft must carry because of rights. */
 function rightsQuestions(assets,now){
  var out=[];
  blockedAssets(assets,now).forEach(function(b){
   var a=b.asset;
   out.push('« '+(a.kind||'asset')+' '+(a.variant||'')+' » non utilisé : '+
    b.status.reasons.map(function(r){return reasonLabel(r,false);}).join(', ')+
    '. Fournir un fichier utilisable ou mettre à jour les droits ?');
  });
  (assets||[]).filter(function(a){
   return a&&!a.archived_at&&rightsStatus(a,now).usable&&
    rightsStatus(a,now).warnings.indexOf('use-unknown')>=0;})
   .forEach(function(a){
    out.push('Droits d’utilisation à confirmer pour « '+(a.kind||'asset')+' '+
     (a.variant||'')+' » (utilisable en marketing ?).');
   });
  return out.filter(function(q,i){return out.indexOf(q)===i;});
 }
 var QUESTION_EN_PREFIX='Rights: ';
 function rightsQuestionEn(q){
  /* The FR question is composed above; EN keeps the asset + reason readable
     without a fragile full-sentence dictionary. */
  return QUESTION_EN_PREFIX+String(q||'')
   .replace('non utilisé','not used')
   .replace('droits expirés','rights expired')
   .replace('usage interne seulement','internal use only')
   .replace('consentement des personnes refusé','people consent refused')
   .replace('consentement des personnes non confirmé','people consent not confirmed')
   .replace('Fournir un fichier utilisable ou mettre à jour les droits ?',
    'Supply a usable file or update the rights?')
   .replace('Droits d’utilisation à confirmer pour','Usage rights to confirm for')
   .replace('(utilisable en marketing ?)','(usable in marketing?)');
 }

 /* ---------- kit export (manifest + stored ZIP, no dependency) ---------- */
 function exportManifest(kit,client,assets,now){
  kit=kit||{};client=client||{};
  var list=(assets||[]).map(function(a){
   var st=rightsStatus(a,now);
   return {kind:a.kind||'',variant:a.variant||'principal',version:a.version||1,
    current:!a.archived_at,archivedAt:a.archived_at||null,
    mime:a.mime||'',bytes:a.bytes||null,source:a.source||'',
    storagePath:a.storage_path||a.path||'',createdAt:a.created_at||null,
    provenance:a.provenance||null,usedIn:a.used_in||[],
    rights:st.rights,usableInMarketing:st.usable,
    blockedReasons:st.reasons};
  });
  return {format:'dzoft-brand-kit',formatVersion:1,
   generatedAt:(now?new Date(now):new Date()).toISOString(),
   client:{name:client.nom||'',company:client.entreprise||'',
    email:client.email||client.contact||''},
   kit:{identity:kit.identity||{},colours:kit.colours||{},
    fonts:kit.fonts||[],socials:kit.socials||{},texts:kit.texts||{}},
   assets:list,
   expiryReminders:expiryReminders(assets,now).map(function(r){
    return {kind:r.asset.kind,variant:r.asset.variant||'principal',
     expiresAt:r.expiresAt,days:r.days,expired:r.expired};})};
 }
 function exportReadme(manifest,en){
  var id=(manifest.kit&&manifest.kit.identity)||{};
  var lines=en?[
   'Brand kit — '+(id.displayName||manifest.client.company||manifest.client.name||'client'),
   'Exported from DZOFT on '+manifest.generatedAt.slice(0,10)+'.',
   '',
   'Contents: kit.json (identity, colours, fonts by name, socials, texts,',
   'asset list with rights/provenance) and the current logo/photo files',
   'under assets/. Archived versions are listed in kit.json, not copied.',
   'Assets marked usableInMarketing:false must not be used in marketing',
   'until their rights/consent position changes.'
  ]:[
   'Kit de marque — '+(id.displayName||manifest.client.company||manifest.client.name||'client'),
   'Exporté depuis DZOFT le '+manifest.generatedAt.slice(0,10)+'.',
   '',
   'Contenu : kit.json (identité, couleurs, polices par nom, réseaux, textes,',
   'liste des fichiers avec droits/provenance) et les logos/photos actuels',
   'dans assets/. Les versions archivées sont listées dans kit.json, non copiées.',
   'Les fichiers usableInMarketing:false ne doivent pas servir en marketing',
   'tant que leur situation de droits/consentement n’a pas changé.'
  ];
  return lines.join('\n')+'\n';
 }
 function assetFileName(a,index){
  var ext=String(a.storage_path||a.path||'').split('.').pop().toLowerCase();
  if(!/^(png|jpg|webp|svg|ico)$/.test(ext))ext='bin';
  var base=((a.kind||'asset')+'-'+(a.variant||'principal')+'-v'+(a.version||1))
   .replace(/[^a-z0-9-]+/gi,'-');
  return 'assets/'+base+(index?'-'+index:'')+'.'+ext;
 }
 var CRC_TABLE=null;
 function crc32(bytes){
  if(!CRC_TABLE){
   CRC_TABLE=[];
   for(var n=0;n<256;n++){var c=n;
    for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;
    CRC_TABLE[n]=c>>>0;}
  }
  var crc=0xFFFFFFFF;
  for(var i=0;i<bytes.length;i++)
   crc=CRC_TABLE[(crc^bytes[i])&0xFF]^(crc>>>8);
  return (crc^0xFFFFFFFF)>>>0;
 }
 /* Stored (uncompressed) ZIP: logos/photos are already compressed formats,
    so store keeps this dependency-free and auditable. */
 function zipStore(files){
  var enc=new TextEncoder(),chunks=[],central=[],offset=0;
  function u16(v){return [v&255,(v>>>8)&255];}
  function u32(v){return [v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];}
  (files||[]).forEach(function(f){
   var name=enc.encode(String(f.name).replace(/\\/g,'/'));
   var data=f.data instanceof Uint8Array?f.data:enc.encode(String(f.data||''));
   var crc=crc32(data);
   var local=new Uint8Array([].concat(u32(0x04034b50),u16(20),u16(0x0800),
    u16(0),u16(0),u16(0x21),u32(crc),u32(data.length),u32(data.length),
    u16(name.length),u16(0)));
   chunks.push(local,name,data);
   central.push(new Uint8Array([].concat(u32(0x02014b50),u16(20),u16(20),
    u16(0x0800),u16(0),u16(0),u16(0x21),u32(crc),u32(data.length),
    u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),
    u32(0),u32(offset))),name);
   offset+=local.length+name.length+data.length;
  });
  var centralSize=central.reduce(function(s,c){return s+c.length;},0);
  var end=new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),
   u16((files||[]).length),u16((files||[]).length),u32(centralSize),
   u32(offset),u16(0)));
  var total=offset+centralSize+end.length,out=new Uint8Array(total),pos=0;
  chunks.concat(central,[end]).forEach(function(c){out.set(c,pos);pos+=c.length;});
  return out;
 }

 return {normaliseRights:normaliseRights,rightsStatus:rightsStatus,
  usableAssets:usableAssets,blockedAssets:blockedAssets,
  expiryReminders:expiryReminders,rightsQuestions:rightsQuestions,
  rightsQuestionEn:rightsQuestionEn,reasonLabel:reasonLabel,
  exportManifest:exportManifest,exportReadme:exportReadme,
  assetFileName:assetFileName,zipStore:zipStore,crc32:crc32};
});
