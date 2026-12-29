/* DZOFT Brand Kit BK1 storage (29 Dec 2026).
   Preferred home: brand_kits / brand_assets (migration 20261229190000, applied by
   Roland after the restore drill) + the private client-files bucket under
   u/<uid>/brand/<client>/<asset>.<ext>, so the existing own-or-owner storage
   rules apply unchanged. Before that migration every page still works: the kit
   is kept on this device (localStorage, clearly labelled in the UI) and uploads
   still land in the bucket; nothing crashes and nothing pretends to be saved
   server-side. Fonts are name-only in BK1 (licence risk, approved decision). */
(function(global){
'use strict';
var P=global.DzoftPhase3;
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
 if(ext!=='svg')return err;
 var e=new Error('SVG pas encore accepté par le stockage : envoyez le logo en PNG, ou réessayez après la migration « brand kit ».');
 e.fr=e.message;e.en='SVG is not accepted by storage yet: send the logo as PNG, or retry after the brand-kit migration.';
 return e;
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
   return sb().select('brand_assets','select=id,kind,variant,storage_path,mime,bytes,source,archived_at,created_at&kit_id=eq.'+encodeURIComponent(row.id)+'&order=created_at.desc')
    .then(function(assets){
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
      return sb().insert('brand_assets',{kit_id:id,kind:a.kind||'logo',
       variant:a.variant||'principal',storage_path:a.storage_path,
       mime:a.mime||null,bytes:a.bytes||null,source:a.source||'owner'})
       .catch(function(){return null;});
     })).then(function(){return {mode:'db',kitId:id};});
    },function(){return {mode:'db',kitId:id};});
  },
  function(err){
   if(P.isMissingSchema(err))return {mode:'local'};
   throw err;
  });
}
function uploadOwner(client,file,kind,variant,kitId){
 return bytesOf(file).then(function(bytes){
  var check=P.validateUpload(file,bytes,kind);
  if(!check.ok){var e=new Error(check.fr);e.fr=check.fr;e.en=check.en;throw e;}
  var uidReady=client.user_id?Promise.resolve(client.user_id)
   :sb().me().then(function(u){return u&&u.id;});
  return uidReady.then(function(uid){
   if(!uid)throw new Error('Session introuvable : reconnectez-vous.');
   var id=assetId(),path=P.brandPath(uid,client.id,id,check.ext);
   return sb().files.upload(path,file).catch(function(err){throw svgBucketError(err,check.ext);}).then(function(){
    var asset={id:id,kind:kind,variant:variant||'principal',storage_path:path,
     mime:check.mime,bytes:file.size,source:'owner',created_at:new Date().toISOString()};
    var local=readLocal(client.id)||{kit:null,assets:[]};
    local.assets=[asset].concat(local.assets||[]);
    writeLocal(client.id,local);
    if(!kitId)return {asset:asset,mode:'local'};
    return sb().insert('brand_assets',{kit_id:kitId,kind:kind,variant:asset.variant,
     storage_path:path,mime:check.mime,bytes:file.size,source:'owner'})
     .then(function(saved){return {asset:Object.assign({},asset,saved||{}),mode:'db'};},
      function(err){
       if(P.isMissingSchema(err))return {asset:asset,mode:'local'};
       throw err;
      });
   });
  });
 });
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
    local.assets=[asset].concat(local.assets||[]);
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

global.DzoftBrandKitStore={loadOwner:loadOwner,saveOwner:saveOwner,uploadOwner:uploadOwner,
 loadClient:loadClient,saveClient:saveClient,uploadClient:uploadClient,readLocal:readLocal};
})(window);
