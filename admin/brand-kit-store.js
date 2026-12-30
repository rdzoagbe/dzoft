/* DZOFT Brand Kit BK1 storage (29 Dec 2026).
   Preferred home: brand_kits / brand_assets (migration 20261229190000, applied by
   Roland after the restore drill) + the private client-files bucket under
   u/<uid>/brand/<client>/<asset>.<ext>, so the existing own-or-owner storage
   rules apply unchanged. Before that migration every page still works: the kit
   is kept on this device (localStorage, clearly labelled in the UI) and uploads
   still land in the bucket; nothing crashes and nothing pretends to be saved
   server-side. Fonts are name-only in BK1 (licence risk, approved decision).
   BK2: GitHub-imported assets carry provenance, and replacing a logo/photo
   archives the previous version (restore, never hard-delete). Provenance /
   version / used_in columns arrive with migration 20261229210000 (also not
   applied yet); until then they live in the device cache and every db write
   retries without them, so BK1-only and pre-migration pages keep working. */
(function(global){
'use strict';
var P=global.DzoftPhase3,G=global.DzoftBrandKitGithub,R=global.DzoftBrandKitBk4;
function sb(){return global.RDsb;}
function localKey(id){return 'dzoft-brandkit-v1:'+(id||'me');}
function readLocal(id){
 try{var raw=global.localStorage.getItem(localKey(id));return raw?JSON.parse(raw):null;}catch(e){return null;}
}
function writeLocal(id,value){
 try{global.localStorage.setItem(localKey(id),JSON.stringify(value));}catch(e){}
}
/* Client cache is scoped to the signed-in account: two clients sharing one
   browser must never see each other's kit. The legacy unscoped key is purged. */
function clientKey(){
 var s=sb()&&sb().session?sb().session():null;
 var uid=s&&s.user&&s.user.id;
 try{global.localStorage.removeItem(localKey('me'));}catch(e){}
 return uid?'me:'+uid:null;
}
function mergeAssets(dbAssets,localAssets){
 var seen={},out=[];
 (dbAssets||[]).concat(localAssets||[]).forEach(function(a){
  if(!a||!a.storage_path||seen[a.storage_path])return;
  seen[a.storage_path]=1;out.push(a);});
 return out;
}
function svgBucketError(err,ext){
 if(ext!=='svg'&&ext!=='ico')return err;
 var e=new Error(ext==='ico'
  ?'Favicon ICO pas encore accepté par le stockage : importez le logo en PNG, ou réessayez après la migration BK2.'
  :'SVG pas encore accepté par le stockage : envoyez le logo en PNG, ou réessayez après la migration « brand kit ».');
 e.fr=e.message;e.en=ext==='ico'
  ?'ICO favicon is not accepted by storage yet: import the logo as PNG, or retry after the BK2 migration.'
  :'SVG is not accepted by storage yet: send the logo as PNG, or retry after the brand-kit migration.';
 return e;
}
/* BK2 columns may not exist yet (BK1 applied alone): a missing-column error
   retries the write without provenance/version/used_in instead of failing. */
function isMissingBk2Column(err){
 var t=String((err&&err.code)||'')+' '+String((err&&err.message)||err||'');
 return /provenance|used_in|version|marketing_use|rights_expires_at|rights_detail|42703|PGRST204/i.test(t)&&!/brand_kits|brand_assets.*does not exist/i.test(t);
}
function rightsOf(a){
 if(R&&R.normaliseRights)return R.normaliseRights(a);
 return (a&&a.rightsDetail)||{use:'unknown',consent:'unknown',expiresAt:'',note:''};
}
function assetRow(kitId,a,level){
 var row={kit_id:kitId,kind:a.kind||'logo',variant:a.variant||'principal',
  storage_path:a.storage_path,mime:a.mime||null,bytes:a.bytes||null,
  source:a.source||'owner'};
 if(a.supersedes_id&&/^[0-9a-f-]{36}$/i.test(a.supersedes_id))row.supersedes_id=a.supersedes_id;
 if(a.archived_at)row.archived_at=a.archived_at;
 if(level>=1){
  /* BK4 rights persist even before the BK4 migration: JSON in the BK1
     rights text column + consent mirrored to its boolean column. */
  var r=rightsOf(a);
  row.rights=JSON.stringify(r);
  row.consent=r.consent==='yes'?true:r.consent==='no'?false:null;
 }
 if(level>=2){row.provenance=a.provenance||null;row.version=a.version||1;
  row.used_in=a.used_in||[];}
 if(level>=3){
  var rr=rightsOf(a);
  row.marketing_use=rr.use==='allowed'?true:rr.use==='internal'?false:null;
  row.rights_expires_at=rr.expiresAt||null;
  row.rights_detail=rr;
 }
 return row;
}
function insertAsset(kitId,a){
 return sb().insert('brand_assets',assetRow(kitId,a,3)).catch(function(err){
  if(!isMissingBk2Column(err))throw err;
  return sb().insert('brand_assets',assetRow(kitId,a,2)).catch(function(err2){
   if(!isMissingBk2Column(err2))throw err2;
   return sb().insert('brand_assets',assetRow(kitId,a,1)).catch(function(err3){
    if(isMissingBk2Column(err3))return sb().insert('brand_assets',assetRow(kitId,a,0));
    throw err3;});
  });
 });
}
/* Archive the previous current version in the database too (best effort:
   the local list already shows it archived, bytes are never deleted). */
function archiveInDb(prev){
 var list=Array.isArray(prev)?prev:(prev?[prev]:[]);
 if(!sb()||!sb().update)return Promise.resolve();
 return Promise.all(list.filter(function(a){
   return a&&a.id&&/^[0-9a-f-]{36}$/i.test(a.id);}).map(function(a){
   return sb().update('brand_assets',a.id,
    {archived_at:a.archived_at||new Date().toISOString()})
    .catch(function(){return null;});}));
}
function versioned(existing,asset){
 if(G&&G.withNewVersion)return G.withNewVersion(existing||[],asset);
 return {assets:[asset].concat(existing||[]),asset:asset,archived:null};
}
function assetId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8);}
function bytesOf(file){
 return file.arrayBuffer().then(function(buf){return new Uint8Array(buf);});
}

/* Owner side (admin dossier + quote editor rail). */
function loadOwner(client){
 var local=readLocal(client.id);
 if(!sb()||!sb().select)return Promise.resolve({kit:P.normaliseKit(local&&local.kit,client),
  assets:(local&&local.assets)||[],mode:'local'});
 return sb().select('brand_kits','select=id,client_id,identity,colours,fonts,socials,texts,updated_at&client_id=eq.'+encodeURIComponent(client.id))
  .then(function(rows){
   var row=rows&&rows[0];
   if(!row)return {kit:P.normaliseKit(local&&local.kit,client),assets:(local&&local.assets)||[],mode:'db',kitId:null};
   var cols='id,kind,variant,storage_path,mime,bytes,source,archived_at,created_at,supersedes_id,provenance,version,used_in,rights,consent,marketing_use,rights_expires_at,rights_detail';
   var loadAssets=function(c){
    return sb().select('brand_assets','select='+c+'&kit_id=eq.'+encodeURIComponent(row.id)+'&order=created_at.desc');};
   return loadAssets(cols).catch(function(err){
     if(!isMissingBk2Column(err))throw err;
     return loadAssets('id,kind,variant,storage_path,mime,bytes,source,archived_at,created_at,supersedes_id,provenance,version,used_in,rights,consent')
      .catch(function(err2){
       if(isMissingBk2Column(err2))
        return loadAssets('id,kind,variant,storage_path,mime,bytes,source,archived_at,created_at,supersedes_id,rights,consent');
       throw err2;});
    })
    .then(function(assets){
     /* Local copies carry provenance/version before BK2 columns exist. */
     var localByPath={};((local&&local.assets)||[]).forEach(function(a){
      if(a&&a.storage_path)localByPath[a.storage_path]=a;});
     assets=(assets||[]).map(function(a){
      var l=localByPath[a.storage_path];
      return l?Object.assign({},l,a,{provenance:a.provenance||l.provenance||null,
       version:a.version||l.version||1,used_in:a.used_in||l.used_in||[],
       /* Persisted rights (BK4 columns or BK1 JSON) beat a stale device
          cache: a restriction saved on another device must apply here. */
       rightsDetail:((a.rights_detail&&Object.keys(a.rights_detail).length)||
        a.rights||a.consent!=null||a.marketing_use!=null||a.rights_expires_at)
        ?rightsOf(a):(l.rightsDetail||null)}):a;});
     return {kit:P.normaliseKit(row,client),assets:mergeAssets(assets,local&&local.assets),mode:'db',kitId:row.id};
    });
  },function(err){
   if(P.isMissingSchema(err))return {kit:P.normaliseKit(local&&local.kit,client),
    assets:(local&&local.assets)||[],mode:'local'};
   throw err;
  });
}
function saveOwner(client,kit,kitId){
 kit=P.normaliseKit(kit,client);
 var local=readLocal(client.id)||{};
 writeLocal(client.id,{kit:kit,assets:local.assets||[]});
 if(!sb()||!sb().select)return Promise.resolve({mode:'local'});
 var row={client_id:client.id,identity:kit.identity,colours:kit.colours,fonts:kit.fonts,
  socials:kit.socials,texts:kit.texts,updated_at:new Date().toISOString()};
 var write=kitId?sb().update('brand_kits',kitId,row)
  :sb().select('brand_kits','select=id&client_id=eq.'+encodeURIComponent(client.id)).then(function(rows){
     return rows&&rows[0]?sb().update('brand_kits',rows[0].id,row):sb().insert('brand_kits',row);});
 return write.then(function(saved){
   var id=(saved&&saved.id)||kitId||null;
   var pending=(local.assets||[]).filter(function(a){return a&&a.storage_path;});
   if(!id||!pending.length)return {mode:'db',kitId:id};
   /* Pre-migration uploads: register their metadata once the kit exists,
      so they survive the move from device cache to database. */
   return sb().select('brand_assets','select=storage_path&kit_id=eq.'+encodeURIComponent(id))
    .then(function(rows){
     var have={};(rows||[]).forEach(function(r){have[r.storage_path]=1;});
     var missing=pending.filter(function(a){return !have[a.storage_path];});
     return Promise.all(missing.map(function(a){
      return insertAsset(id,a).catch(function(){return null;});
     })).then(function(){return {mode:'db',kitId:id};});
    },function(){return {mode:'db',kitId:id};});
  },
  function(err){
   if(P.isMissingSchema(err))return {mode:'local'};
   throw err;
  });
}
function uploadOwner(client,file,kind,variant,kitId,opts){
 opts=opts||{};
 return bytesOf(file).then(function(bytes){
  var check=P.validateUpload(file,bytes,kind);
  /* GitHub imports arrive pre-validated/sanitised by the BK2 module (ICO
     favicons and sanitised SVG with embedded raster data included). */
  if(!check.ok&&opts.preValidated&&G){
   var g=G.validateAssetBytes(bytes);
   if(g.ok)check=g;
  }
  if(!check.ok){var e=new Error(check.fr);e.fr=check.fr;e.en=check.en;throw e;}
  var uidReady=client.user_id?Promise.resolve(client.user_id)
   :sb().me().then(function(u){return u&&u.id;});
  return uidReady.then(function(uid){
   if(!uid)throw new Error('Session introuvable : reconnectez-vous.');
   var id=assetId(),path=P.brandPath(uid,client.id,id,check.ext);
   return sb().files.upload(path,file).catch(function(err){throw svgBucketError(err,check.ext);}).then(function(){
    var asset={id:id,kind:kind,variant:variant||'principal',storage_path:path,
     mime:check.mime,bytes:file.size,source:opts.source||'owner',
     provenance:opts.provenance||null,created_at:new Date().toISOString()};
    var local=readLocal(client.id)||{kit:null,assets:[]};
    var existing=opts.assets&&opts.assets.length?opts.assets:(local.assets||[]);
    var v=versioned(existing,asset);asset=v.asset;
    local.assets=v.assets;
    writeLocal(client.id,local);
    if(!kitId)return {asset:asset,assets:v.assets,archived:v.archived,mode:'local'};
    return archiveInDb(v.archivedList||v.archived).then(function(){
     return insertAsset(kitId,asset);
    }).then(function(saved){
      var savedAsset=Object.assign({},asset,saved||{});
      return {asset:savedAsset,assets:v.assets.map(function(a){
       return a.storage_path===path?savedAsset:a;}),archived:v.archived,mode:'db'};},
      function(err){
       if(P.isMissingSchema(err))return {asset:asset,assets:v.assets,archived:v.archived,mode:'local'};
       throw err;
      });
   });
  });
 });
}

/* Restore a previous version: it becomes current again, the version it
   replaces is archived (kept, with its provenance). Nothing is deleted. */
function restoreOwner(client,assets,assetId,kitId){
 var result=G&&G.restoreVersion?G.restoreVersion(assets||[],assetId)
  :{assets:assets||[],restored:null};
 if(!result.restored)return Promise.resolve({assets:result.assets,restored:null,mode:kitId?'db':'local'});
 var local=readLocal(client.id)||{kit:null,assets:[]};
 local.assets=result.assets;writeLocal(client.id,local);
 if(!kitId||!sb()||!sb().update)
  return Promise.resolve({assets:result.assets,restored:result.restored,mode:'local'});
 var updates=result.assets.filter(function(a){
  return a&&a.id&&/^[0-9a-f-]{36}$/i.test(a.id)&&
   a.kind===result.restored.kind&&(a.variant||'principal')===(result.restored.variant||'principal');});
 return Promise.all(updates.map(function(a){
   return sb().update('brand_assets',a.id,{archived_at:a.archived_at||null})
    .catch(function(){return null;});
  })).then(function(){
   return {assets:result.assets,restored:result.restored,mode:'db'};});
}

/* Client side (espace « Ma marque »): own kit only, via RPCs that resolve the
   client from the session. A secret-link guest has no account uid, so uploads
   ask for an account instead of failing silently. */
function loadClient(client){
 var key=clientKey(),local=key?readLocal(key):null;
 if(!sb()||!sb().rpc||!sb().session||!sb().session())
  return Promise.resolve({kit:P.normaliseKit(local&&local.kit,client),assets:(local&&local.assets)||[],mode:'local'});
 return sb().rpc('my_brand_kit',{},true).then(function(d){
  if(!d)return {kit:P.normaliseKit(local&&local.kit,client),assets:(local&&local.assets)||[],mode:'db'};
  return {kit:P.normaliseKit(d.kit||d,client),assets:mergeAssets(d.assets,local&&local.assets),mode:'db'};
 },function(err){
  if(P.isMissingSchema(err))return {kit:P.normaliseKit(local&&local.kit,client),
   assets:(local&&local.assets)||[],mode:'local'};
  throw err;
 });
}
function saveClient(kit,client){
 kit=P.normaliseKit(kit,client);
 var key=clientKey(),local=(key&&readLocal(key))||{};
 if(key)writeLocal(key,{kit:kit,assets:local.assets||[]});
 if(!sb()||!sb().rpc||!sb().session||!sb().session())return Promise.resolve({mode:'local'});
 return sb().rpc('save_brand_kit',{p_kit:kit},true).then(function(){
   /* Register pre-migration uploads so they survive into the database kit;
      already-registered paths are skipped by checking the kit first. */
   var pending=(local.assets||[]).filter(function(a){return a&&a.storage_path;});
   if(!pending.length)return {mode:'db'};
   return sb().rpc('my_brand_kit',{},true).then(function(d){
    var have={};((d&&d.assets)||[]).forEach(function(a){have[a.storage_path]=1;});
    return Promise.all(pending.filter(function(a){return !have[a.storage_path];})
     .map(function(a){return sb().rpc('register_brand_asset',{p_kind:a.kind||'logo',
      p_variant:a.variant||'principal',p_path:a.storage_path,p_mime:a.mime||null,
      p_bytes:a.bytes||null},true).catch(function(){return null;});}))
     .then(function(){return {mode:'db'};});
   },function(){return {mode:'db'};});
  },
  function(err){
   if(P.isMissingSchema(err))return {mode:'local'};
   throw err;
  });
}
function uploadClient(file,kind,variant){
 return bytesOf(file).then(function(bytes){
  var check=P.validateUpload(file,bytes,kind);
  if(!check.ok){var e=new Error(check.fr);e.fr=check.fr;e.en=check.en;throw e;}
  return sb().me().then(function(u){
   if(!u||!u.id){var e=new Error('account-required');e.code='account-required';throw e;}
   var id=assetId(),path=P.brandPath(u.id,'me',id,check.ext);
   return sb().files.upload(path,file).catch(function(err){throw svgBucketError(err,check.ext);}).then(function(){
    var asset={id:id,kind:kind,variant:variant||'principal',storage_path:path,
     mime:check.mime,bytes:file.size,source:'client',created_at:new Date().toISOString()};
    var key='me:'+u.id,local=readLocal(key)||{kit:null,assets:[]};
    var v=versioned(local.assets||[],asset);asset=v.asset;
    local.assets=v.assets;
    writeLocal(key,local);
    return sb().rpc('register_brand_asset',{p_kind:kind,p_variant:asset.variant,
     p_path:path,p_mime:check.mime,p_bytes:file.size},true)
     .then(function(){return {asset:asset,mode:'db'};},function(err){
      if(P.isMissingSchema(err)){
       /* Pre-migration: the existing upload log still tells Roland a file arrived. */
       return sb().rpc('log_client_upload',{p_path:path},true)
        .then(function(){return {asset:asset,mode:'local'};},
         function(){return {asset:asset,mode:'local'};});
      }
      throw err;
     });
   });
  });
 });
}

/* BK4 rights save (owner only): device cache always; database when the
   asset row exists, degrading BK4 columns -> BK1 rights JSON -> local. */
function saveRightsOwner(client,assets,kitId){
 var local=readLocal(client.id)||{kit:null,assets:[]};
 local.assets=assets;writeLocal(client.id,local);
 if(!kitId||!sb()||!sb().update)return Promise.resolve({mode:'local',assets:assets});
 var rows=(assets||[]).filter(function(a){
  return a&&a.id&&/^[0-9a-f-]{36}$/i.test(a.id);});
 return Promise.all(rows.map(function(a){
  var r=rightsOf(a);
  var full={marketing_use:r.use==='allowed'?true:r.use==='internal'?false:null,
   rights_expires_at:r.expiresAt||null,rights_detail:r,
   rights:JSON.stringify(r),
   consent:r.consent==='yes'?true:r.consent==='no'?false:null};
  return sb().update('brand_assets',a.id,full).catch(function(err){
   if(isMissingBk2Column(err))
    return sb().update('brand_assets',a.id,
     {rights:full.rights,consent:full.consent}).catch(function(){return null;});
   if(P.isMissingSchema(err))return null;
   throw err;});
 })).then(function(){return {mode:'db',assets:assets};});
}

/* BK3 used-in tracking: append the use to the asset (device cache now,
   brand_assets.used_in / brand_asset_uses after the held migrations).
   Best effort: a failed tracking write never blocks the template draft. */
function recordUse(client,assets,use){
 var target=(assets||[]).filter(function(a){
  return a&&a.kind==='logo'&&!a.archived_at&&
   (!use.assetId||a.id===use.assetId||a.storage_path===use.assetId);})[0];
 var list=(assets||[]).map(function(a){
  if(!target||a!==target)return a;
  var used=(a.used_in||[]).slice();
  if(!used.some(function(u){return u&&u.label===use.label&&u.date===use.date;}))
   used.push({kind:use.kind||'template',template:use.template||'',
    label:use.label||'',date:use.date||new Date().toISOString()});
  return Object.assign({},a,{used_in:used.slice(-100)});
 });
 var local=readLocal(client.id)||{kit:null,assets:[]};
 local.assets=list;writeLocal(client.id,local);
 var logo=target?list.filter(function(a){
  return a.storage_path===target.storage_path;})[0]:null;
 if(logo&&logo.id&&/^[0-9a-f-]{36}$/i.test(logo.id)&&sb()&&sb().update)
  sb().update('brand_assets',logo.id,{used_in:logo.used_in}).catch(function(){return null;});
 return Promise.resolve({assets:list});
}

/* BK3 bridge provenance: what the owner confirmed from which shop. Kept in
   the device cache now and in brand_bridge_proposals once the held BK3
   migration is applied; a missing table is a fallback, never a failure of
   the kit save itself. */
function recordBridgeProposal(client,provenance,kitId){
 if(!client||!provenance||!(provenance.fields||[]).length)
  return Promise.resolve({mode:'local'});
 var entry={source:provenance.source||'yourloyalty',shopId:provenance.shopId||'',
  shopName:provenance.shopName||'',fields:(provenance.fields||[]).slice(0,50),
  date:provenance.date||new Date().toISOString(),status:'confirmed'};
 var local=readLocal(client.id)||{kit:null,assets:[]};
 local.bridgeProposals=(local.bridgeProposals||[]).concat([entry]).slice(-50);
 writeLocal(client.id,local);
 if(!sb()||!sb().insert)return Promise.resolve({mode:'local'});
 var row={client_id:client.id,
  kit_id:kitId&&/^[0-9a-f-]{36}$/i.test(kitId)?kitId:null,
  shop_id:/^[0-9a-f-]{36}$/i.test(entry.shopId)?entry.shopId:null,
  shop_name:String(entry.shopName).slice(0,200),
  fields:entry.fields,applied_fields:entry.fields,
  status:'confirmed',confirmed_at:entry.date};
 return sb().insert('brand_bridge_proposals',row).then(function(){
  return {mode:'db'};
 },function(err){
  if(P.isMissingSchema(err)||/brand_bridge_proposals/i.test(String((err&&err.message)||err)))
   return {mode:'local'};
  throw err;
 });
}

global.DzoftBrandKitStore={loadOwner:loadOwner,saveOwner:saveOwner,uploadOwner:uploadOwner,restoreOwner:restoreOwner,
 loadClient:loadClient,saveClient:saveClient,uploadClient:uploadClient,readLocal:readLocal,recordUse:recordUse,saveRightsOwner:saveRightsOwner,
 recordBridgeProposal:recordBridgeProposal};
})(window);
