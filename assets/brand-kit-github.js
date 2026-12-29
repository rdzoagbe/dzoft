/* DZOFT Brand Kit BK2 (29 Dec 2026): GitHub import + asset versioning.
   Owner-triggered scan of a PUBLIC repository only (no token, decision
   29 Dec): the admin page calls the public GitHub API unauthenticated
   (60 requests/hour per IP; one scan = 3 API calls + <=20 raw file fetches,
   each <=2 MB). Nothing is imported silently: scanRepo only returns
   candidates for the review screen, the owner ticks what to copy into the
   kit, and every copied asset keeps provenance {repo,path,sha,date}.
   No code from the repo is ever executed; secret-looking paths are denied
   before any fetch. Pure logic + injectable fetch, so tests need no network. */
(function(root,factory){
 'use strict';
 var api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftBrandKitGithub=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 var MAX_FETCHES=20,MAX_BYTES=2*1024*1024;

 function parseRepo(input){
  var s=String(input||'').trim();
  s=s.replace(/^https?:\/\/(www\.)?github\.com\//i,'').replace(/^git@github\.com:/i,'');
  s=s.split(/[?#]/)[0].replace(/\.git$/i,'').replace(/\/+$/,'');
  var parts=s.split('/').filter(Boolean);
  if(parts.length<2)return null;
  var owner=parts[0],repo=parts[1];
  if(!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(owner))return null;
  if(!/^[A-Za-z0-9._-]{1,100}$/.test(repo)||repo==='.'||repo==='..')return null;
  return {owner:owner,repo:repo,full:owner+'/'+repo};
 }

 /* Never fetch secret-looking paths, even if a name matches a candidate
    pattern (e.g. a logo inside .ssh/). Checked on the tree, pre-fetch. */
 function isDeniedPath(path){
  var p=String(path||'').toLowerCase(),base=p.split('/').pop();
  if(/(^|\/)(\.git|\.ssh|\.aws|\.gnupg|secrets?|credentials?)(\/|$)/.test(p))return true;
  if(/^\.env(\..*)?$/.test(base))return true;
  if(/\.(pem|key|p12|pfx|keystore|jks)$/.test(base))return true;
  if(/^(id_rsa|id_ed25519|id_ecdsa|id_dsa)(\.pub)?$/.test(base))return true;
  if(/(^|[._-])(secret|secrets|credential|credentials|password|passwd|private[-_]?key|api[-_]?key|access[-_]?token)([._-]|$)/.test(base))return true;
  if(base==='.npmrc'||base==='.netrc'||base==='wp-config.php')return true;
  return false;
 }

 function variantOf(path){
  var b=String(path).toLowerCase();
  if(/mono|noir|black/.test(b))return 'mono';
  if(/blanc|white|inverse|light-on-dark/.test(b))return 'blanc';
  if(/favicon|apple-touch|icon|android-chrome|mstile/.test(b))return 'icone';
  return 'principal';
 }
 function depthScore(path){
  var d=path.split('/').length-1,score=d*10;
  if(/^(public|src\/assets|assets|static|app)\//.test(path))score-=5;
  if(/(^|\/)(node_modules|dist|build|vendor|\.next|coverage)\//.test(path))score+=100;
  return score;
 }

 /* Candidate files from a git tree listing. Roles: asset (logo/icon bytes),
    manifest/package/css/readme/index (parsed for name/colour/icon hints). */
 function detectCandidates(entries){
  var out=[],css=[];
  (entries||[]).forEach(function(e){
   if(!e||e.type!=='blob'||!e.path)return;
   var path=e.path;
   if(isDeniedPath(path))return;
   if(e.size!=null&&Number(e.size)>MAX_BYTES)return;
   var base=path.split('/').pop(),low=base.toLowerCase();
   var push=function(role){out.push({path:path,role:role,variant:variantOf(path),
    size:e.size==null?null:Number(e.size),score:depthScore(path)});};
   if(/(^|[-_.])logo([-_.]|$)/.test(low)&&/\.(svg|png|jpe?g|webp|ico)$/.test(low))push('asset');
   else if(/^(favicon|apple-touch-icon|android-chrome|mstile|icon)([-_.].*)?\.(svg|png|jpe?g|webp|ico)$/.test(low))push('asset');
   else if(/^(manifest\.json|site\.webmanifest|manifest\.webmanifest)$/.test(low))push('manifest');
   else if(path==='package.json')push('package');
   else if(/^readme\.md$/i.test(base)&&path.split('/').length<=2)push('readme');
   else if(low==='index.html'&&path.split('/').length<=3)push('index');
   else if(/\.css$/.test(low)&&/(^|[-_.])(index|main|global|globals|app|style|styles|theme|tailwind)([-_.]|$)/.test(low))
    css.push({path:path,role:'css',variant:'principal',size:e.size==null?null:Number(e.size),score:depthScore(path)});
  });
  css.sort(function(a,b){return a.score-b.score;});
  out=out.concat(css.slice(0,3));
  var roleRank={manifest:0,package:1,index:2,css:3,readme:4,asset:5};
  out.sort(function(a,b){
   return roleRank[a.role]-roleRank[b.role]||a.score-b.score||a.path.localeCompare(b.path);});
  /* Keep the review screen readable: at most 12 asset files. */
  var assets=0;
  return out.filter(function(c){
   if(c.role!=='asset')return true;
   assets++;return assets<=12;});
 }

 function normaliseColour(v){
  var s=String(v||'').trim().toLowerCase();
  var m=s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if(m){var h=m[1];if(h.length===3)h=h.split('').map(function(c){return c+c;}).join('');return '#'+h;}
  m=s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/);
  if(m)return '#'+m.slice(1,4).map(function(n){
   return Math.min(255,Number(n)).toString(16).padStart(2,'0');}).join('');
  return '';
 }
 function resolveRepoPath(fromPath,ref){
  var r=String(ref||'').trim().split(/[?#]/)[0];
  if(!r||/^(https?:)?\/\//i.test(r)||/^data:/i.test(r))return '';
  var dir=fromPath.indexOf('/')>=0?fromPath.slice(0,fromPath.lastIndexOf('/')):'';
  var parts=(r.charAt(0)==='/'?r.slice(1):(dir?dir+'/':'')+r).split('/'),out=[];
  for(var i=0;i<parts.length;i++){
   if(parts[i]==='.'||parts[i]==='')continue;
   if(parts[i]==='..'){if(!out.length)return '';out.pop();}
   else out.push(parts[i]);
  }
  var joined=out.join('/');
  return isDeniedPath(joined)?'':joined;
 }
 function valueCandidate(type,field,value,path){
  return {type:type,field:field,value:value,path:path};
 }
 function parseManifest(text,path){
  var out={values:[],icons:[]},d;
  try{d=JSON.parse(text);}catch(e){return out;}
  var name=String(d.name||d.short_name||'').trim();
  if(name)out.values.push(valueCandidate('name','displayName',name.slice(0,120),path));
  var theme=normaliseColour(d.theme_color);
  if(theme)out.values.push(valueCandidate('colour','primary',theme,path));
  var bg=normaliseColour(d.background_color);
  if(bg)out.values.push(valueCandidate('colour','background',bg,path));
  (Array.isArray(d.icons)?d.icons:[]).forEach(function(icon){
   var p=icon&&resolveRepoPath(path,icon.src);
   if(p&&/\.(svg|png|jpe?g|webp|ico)$/i.test(p))out.icons.push(p);});
  return out;
 }
 function parsePackage(text,path){
  var out=[],d;
  try{d=JSON.parse(text);}catch(e){return out;}
  var name=String(d.name||'').trim().replace(/^@[^/]+\//,'');
  if(name)out.push(valueCandidate('name','displayName',name.slice(0,120),path));
  var desc=String(d.description||'').trim();
  if(desc)out.push(valueCandidate('description','descriptionFr',desc.slice(0,500),path));
  return out;
 }
 var CSS_VARS={'--primary':'primary','--brand':'primary','--color-primary':'primary',
  '--brand-color':'primary','--secondary':'secondary','--accent':'accent',
  '--color-accent':'accent','--background':'background','--bg':'background'};
 function parseCssVars(text,path){
  var out=[],seen={},re=/(--[a-z0-9-]+)\s*:\s*([^;}{]+)[;}]/gi,m;
  while((m=re.exec(String(text||'')))!==null){
   var field=CSS_VARS[m[1].toLowerCase()];
   if(!field||seen[field])continue;
   var colour=normaliseColour(m[2]);
   if(colour){seen[field]=1;out.push(valueCandidate('colour',field,colour,path));}
  }
  return out;
 }
 function parseReadme(text,path){
  var out={values:[],images:[]},s=String(text||'');
  var h=s.match(/^#\s+(.+)$/m);
  if(h){var name=h[1].replace(/[*_`[\]]/g,'').trim();
   if(name)out.values.push(valueCandidate('name','displayName',name.slice(0,120),path));}
  var img=s.match(/!\[[^\]]*\]\(([^)\s]+)\)/);
  if(img){var p=resolveRepoPath(path,img[1]);
   if(p&&/\.(svg|png|jpe?g|webp|ico)$/i.test(p))out.images.push(p);}
  return out;
 }
 function parseIndexHtml(text,path){
  var out={values:[],images:[]},s=String(text||'');
  var meta=function(name){
   var re=new RegExp('<meta[^>]+(?:name|property)\\s*=\\s*["\']'+name+'["\'][^>]*>','i');
   var tag=s.match(re);
   if(!tag)return '';
   var c=tag[0].match(/content\s*=\s*["']([^"']*)["']/i);
   return c?c[1].trim():'';
  };
  var theme=normaliseColour(meta('theme-color'));
  if(theme)out.values.push(valueCandidate('colour','primary',theme,path));
  var title=meta('og:title');
  if(!title){var t=s.match(/<title[^>]*>([^<]+)<\/title>/i);title=t?t[1].trim():'';}
  if(title)out.values.push(valueCandidate('name','displayName',title.slice(0,120),path));
  var og=resolveRepoPath(path,meta('og:image'));
  if(og&&/\.(svg|png|jpe?g|webp|ico)$/i.test(og))out.images.push(og);
  var icon=s.match(/<link[^>]+rel\s*=\s*["'][^"']*icon[^"']*["'][^>]*>/i);
  if(icon){var href=icon[0].match(/href\s*=\s*["']([^"']*)["']/i);
   var p=href&&resolveRepoPath(path,href[1]);
   if(p&&/\.(svg|png|jpe?g|webp|ico)$/i.test(p))out.images.push(p);}
  return out;
 }

 /* SVG sanitising: strip active content, then verify nothing active is
    left; if verification fails the file is refused, never imported as-is. */
 function sanitiseSvg(text){
  var s=String(text||''),removed=[];
  if(!/<svg[\s>]/i.test(s))return {ok:false,error:'not-svg'};
  if(/<!ENTITY/i.test(s))return {ok:false,error:'entity'};
  var strip=function(re,label){
   s=s.replace(re,function(){removed.push(label);return '';});};
  strip(/<script[\s\S]*?(?:<\/script\s*>|\/>)/gi,'script');
  strip(/<foreignObject[\s\S]*?(?:<\/foreignObject\s*>|\/>)/gi,'foreignObject');
  strip(/<(iframe|object|embed|link|meta|base|form|input|button|audio|video)[^>]*>(?:[\s\S]*?<\/\1\s*>)?/gi,'active-element');
  strip(/<animate[^>]*\battributeName\s*=\s*["'](?:href|xlink:href)["'][^>]*>(?:[\s\S]*?<\/animate\s*>)?/gi,'animate-href');
  strip(/<set[^>]*\battributeName\s*=\s*["'](?:href|xlink:href)["'][^>]*>(?:[\s\S]*?<\/set\s*>)?/gi,'set-href');
  /* Event handlers and javascript:/external references in any attribute. */
  s=s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,function(){
   removed.push('event-handler');return '';});
  s=s.replace(/\s(?:href|xlink:href|src)\s*=\s*("([^"]*)"|'([^']*)')/gi,function(all,q,dq,sq){
   var v=String(dq!=null?dq:sq||'').trim();
   if(v.charAt(0)==='#')return all;
   if(/^data:image\/(png|jpeg|webp|gif);base64,/i.test(v))return all;
   removed.push('external-ref');return '';});
  s=s.replace(/\sstyle\s*=\s*("([^"]*)"|'([^']*)')/gi,function(all,q,dq,sq){
   var v=String(dq!=null?dq:sq||'');
   if(/url\s*\(|expression\s*\(|javascript:/i.test(v)){removed.push('style-url');return '';}
   return all;});
  s=s.replace(/<style[^>]*>([\s\S]*?)<\/style\s*>/gi,function(all,css){
   var clean=css.replace(/@import[^;]+;/gi,'')
    .replace(/url\(\s*['"]?(?!#)[^)]*\)/gi,'none');
   if(clean!==css)removed.push('style-external');
   return '<style>'+clean+'</style>';});
  if(/<script|foreignObject|\son[a-z]+\s*=|javascript:|\s(?:href|xlink:href|src)\s*=\s*["'](?!#|data:image\/(?:png|jpeg|webp|gif);base64,)/i.test(s))
   return {ok:false,error:'unsanitised',removed:removed};
  return {ok:true,text:s,removed:removed};
 }

 function sniffImage(bytes){
  if(!bytes||bytes.length<4)return '';
  var b=bytes;
  if(b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47)return 'png';
  if(b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return 'jpg';
  if(b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b.length>11&&
     b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50)return 'webp';
  if(b[0]===0x00&&b[1]===0x00&&b[2]===0x01&&b[3]===0x00)return 'ico';
  var head='';for(var i=0;i<Math.min(b.length,512);i++)head+=String.fromCharCode(b[i]);
  if(/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)?<svg[\s>]/i.test(head))return 'svg';
  return '';
 }
 var MIME={png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',ico:'image/x-icon'};
 /* Magic-byte validation for imported bytes. SVG must already be sanitised
    (scanRepo does it); a scripted SVG is refused here too, defence in depth. */
 function validateAssetBytes(bytes){
  if(!bytes||!bytes.length)return {ok:false,error:'empty'};
  if(bytes.length>MAX_BYTES)return {ok:false,error:'too-large'};
  var ext=sniffImage(bytes);
  if(!ext||!MIME[ext])return {ok:false,error:'format'};
  if(ext==='svg'){
   var text=new TextDecoder().decode(bytes),clean=sanitiseSvg(text);
   /* Bytes reaching storage must already be clean: anything the sanitiser
      would still strip is refused here (scanRepo sanitises first). */
   if(!clean.ok||clean.removed.length)return {ok:false,error:'svg-active'};
  }
  return {ok:true,ext:ext,mime:MIME[ext]};
 }

 /* Dominant colour from RGBA pixels (canvas ImageData in the page, plain
    arrays in tests). Transparent pixels ignored; saturated colours weigh
    more so a coloured mark on white wins over the background. */
 function dominantColour(data){
  if(!data||data.length<4)return '';
  var buckets={},best=null,fallback=null;
  for(var i=0;i+3<data.length;i+=4){
   var r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];
   if(a<128)continue;
   /* Near-white/near-black is usually background, not the brand colour:
      count it only as a fallback for monochrome logos. */
   var plain=(r>242&&g>242&&b>242)||(r<13&&g<13&&b<13);
   var max=Math.max(r,g,b),min=Math.min(r,g,b),sat=max?((max-min)/max):0;
   var key=[r>>5,g>>5,b>>5].join(',');
   var bucket=buckets[key]||(buckets[key]={r:0,g:0,b:0,w:0});
   var w=1+sat*3;
   bucket.r+=r*w;bucket.g+=g*w;bucket.b+=b*w;bucket.w+=w;
   if(plain){if(!fallback||bucket.w>fallback.w)fallback=bucket;}
   else if(!best||bucket.w>best.w)best=bucket;
  }
  best=best||fallback;
  if(!best)return '';
  return '#'+[best.r,best.g,best.b].map(function(v){
   return Math.round(v/best.w).toString(16).padStart(2,'0');}).join('');
 }

 function provenance(repo,path,sha,date){
  return {source:'github',repo:repo,path:path,sha:sha||null,
   date:date||new Date().toISOString()};
 }
 /* Versioning over the asset list the store keeps (local or db rows):
    replacing a kind+variant archives the previous current version and the
    new one records version + supersedes; nothing is deleted. */
 function withNewVersion(assets,newAsset,now){
  var stamp=now||new Date().toISOString(),prev=null,archivedList=[],maxVersion=0;
  var list=(assets||[]).map(function(a){
   if(!a)return a;
   if(a.kind===newAsset.kind&&(a.variant||'principal')===(newAsset.variant||'principal')){
    maxVersion=Math.max(maxVersion,Number(a.version)||1);
    if(!a.archived_at&&a.storage_path!==newAsset.storage_path){
     prev=a;var archivedCopy=Object.assign({},a,{archived_at:stamp});
     archivedList.push(archivedCopy);return archivedCopy;}
   }
   return a;
  });
  var asset=Object.assign({},newAsset,{version:maxVersion+1,
   supersedes_id:prev?(prev.id||null):(newAsset.supersedes_id||null),
   used_in:newAsset.used_in||[]});
  return {assets:[asset].concat(list),asset:asset,archived:prev,archivedList:archivedList};
 }
 function restoreVersion(assets,assetId,now){
  var stamp=now||new Date().toISOString(),target=null;
  (assets||[]).forEach(function(a){
   if(a&&(a.id===assetId||a.storage_path===assetId))target=a;});
  if(!target)return {assets:assets||[],restored:null};
  var list=(assets||[]).map(function(a){
   if(!a||a.kind!==target.kind||(a.variant||'principal')!==(target.variant||'principal'))return a;
   if(a===target)return Object.assign({},a,{archived_at:null});
   return a.archived_at?a:Object.assign({},a,{archived_at:stamp});
  });
  return {assets:list,restored:list.filter(function(a){
   return a&&(a.id===target.id&&a.storage_path===target.storage_path);})[0]||null};
 }
 function historyOf(assets){
  return (assets||[]).slice().sort(function(a,b){
   return String(b.created_at||'').localeCompare(String(a.created_at||''));});
 }

 function ghError(status,headers){
  var remaining=headers&&headers.get?headers.get('x-ratelimit-remaining'):null;
  if((status===403||status===429)&&String(remaining)==='0'){
   var reset=headers.get('x-ratelimit-reset');
   var when=reset?new Date(Number(reset)*1000).toLocaleTimeString():'';
   var e=new Error('Limite GitHub atteinte (60 requêtes/heure sans compte). Réessayez '+(when?'après '+when:'plus tard')+'.');
   e.en='GitHub rate limit reached (60 requests/hour unauthenticated). Try again '+(when?'after '+when:'later')+'.';
   e.code='rate-limit';return e;
  }
  if(status===404){
   var nf=new Error('Dépôt introuvable ou privé : BK2 ne lit que les dépôts publics (aucun jeton).');
   nf.en='Repository not found or private: BK2 only reads public repositories (no token).';
   nf.code='not-found';return nf;
  }
  var err=new Error('GitHub a répondu '+status+'.');
  err.en='GitHub answered '+status+'.';err.code='github-'+status;return err;
 }

 /* Owner-triggered scan. fetchFn is injected (window.fetch in the page).
    Returns candidates only — importing is a separate, ticked step. */
 function scanRepo(input,fetchFn){
  var parsed=parseRepo(input);
  if(!parsed){var e=new Error('Adresse de dépôt invalide : collez « proprietaire/depot » ou l’URL GitHub.');
   e.en='Invalid repository: paste “owner/repo” or the GitHub URL.';e.code='bad-repo';
   return Promise.reject(e);}
  var api='https://api.github.com/repos/'+parsed.owner+'/'+parsed.repo;
  var headers={Accept:'application/vnd.github+json'};
  var getJson=function(url){
   return fetchFn(url,{headers:headers}).then(function(r){
    if(!r.ok)throw ghError(r.status,r.headers);
    return r.json();});
  };
  return getJson(api).then(function(info){
   if(info.private){var e=new Error('Dépôt privé : BK2 ne lit que les dépôts publics (aucun jeton).');
    e.en='Private repository: BK2 only reads public repositories (no token).';
    e.code='private';throw e;}
   var branch=info.default_branch||'main';
   return getJson(api+'/branches/'+encodeURIComponent(branch)).then(function(b){
    var sha=(b.commit&&b.commit.sha)||null;
    return getJson(api+'/git/trees/'+encodeURIComponent(sha||branch)+'?recursive=1')
     .then(function(tree){return {branch:branch,sha:sha,tree:tree};});
   },function(){ /* branch lookup failed: tree by branch name, sha unknown */
    return getJson(api+'/git/trees/'+encodeURIComponent(branch)+'?recursive=1')
     .then(function(tree){return {branch:branch,sha:null,tree:tree};});
   });
  }).then(function(ctx){
   var entries=(ctx.tree&&ctx.tree.tree)||[];
   var inTree={};entries.forEach(function(en){if(en.type==='blob')inTree[en.path]=en;});
   var files=detectCandidates(entries);
   var candidates=[],notes=[],fetches=0,seenAsset={},seenValue={};
   if(ctx.tree&&ctx.tree.truncated)notes.push('tree-truncated');
   var addValue=function(v){
    var key=v.type+'|'+v.field+'|'+v.value;
    if(seenValue[key])return;seenValue[key]=1;
    candidates.push(Object.assign({id:'v'+candidates.length},v));};
   var rawUrl=function(path){
    return 'https://raw.githubusercontent.com/'+parsed.owner+'/'+parsed.repo+'/'+
     encodeURIComponent(ctx.sha||ctx.branch)+'/'+path.split('/').map(encodeURIComponent).join('/');};
   var fetchBytes=function(path){
    if(fetches>=MAX_FETCHES){notes.push('fetch-limit');return Promise.resolve(null);}
    fetches++;
    return fetchFn(rawUrl(path),{}).then(function(r){
     if(!r.ok)return null;
     return r.arrayBuffer().then(function(buf){
      var bytes=new Uint8Array(buf);
      return bytes.length>MAX_BYTES?null:bytes;});
    },function(){return null;});
   };
   var queue=files.slice();
   var enqueueAsset=function(path){
    if(!path||seenAsset[path]||isDeniedPath(path))return;
    if(!inTree[path])return; /* only files that exist in this repo */
    if(queue.some(function(q){return q.path===path;}))return;
    queue.push({path:path,role:'asset',variant:variantOf(path)});};
   var step=function(){
    if(!queue.length)return Promise.resolve();
    var file=queue.shift();
    return fetchBytes(file.path).then(function(bytes){
     if(bytes){
      if(file.role==='asset'){
       if(!seenAsset[file.path]){
        seenAsset[file.path]=1;
        var finalBytes=bytes;
        if(sniffImage(bytes)==='svg'){
         var clean=sanitiseSvg(new TextDecoder().decode(bytes));
         if(clean.ok)finalBytes=new TextEncoder().encode(clean.text);
        }
        var check=validateAssetBytes(finalBytes);
        candidates.push({id:'a'+candidates.length,type:'asset',kind:'logo',
         variant:file.variant||'principal',path:file.path,
         bytes:check.ok?finalBytes:null,ext:check.ok?check.ext:'',
         mime:check.ok?check.mime:'',error:check.ok?'':check.error});
       }
      }else{
       var text=new TextDecoder().decode(bytes),parsedFile=null;
       if(file.role==='manifest'){parsedFile=parseManifest(text,file.path);
        parsedFile.values.forEach(addValue);parsedFile.icons.forEach(enqueueAsset);}
       else if(file.role==='package')parsePackage(text,file.path).forEach(addValue);
       else if(file.role==='css')parseCssVars(text,file.path).forEach(addValue);
       else if(file.role==='readme'){parsedFile=parseReadme(text,file.path);
        parsedFile.values.forEach(addValue);parsedFile.images.forEach(enqueueAsset);}
       else if(file.role==='index'){parsedFile=parseIndexHtml(text,file.path);
        parsedFile.values.forEach(addValue);parsedFile.images.forEach(enqueueAsset);}
      }
     }
     return step();
    });
   };
   return step().then(function(){
    return {repo:parsed.full,branch:ctx.branch,sha:ctx.sha,
     candidates:candidates,notes:notes,fetches:fetches};
   });
  });
 }

 /* Apply ticked name/description/colour candidates to a kit copy. Asset
    candidates are copied by the store, never here. */
 function applyValues(kit,selected){
  var out=JSON.parse(JSON.stringify(kit||{}));
  out.identity=out.identity||{};out.colours=out.colours||{};
  (selected||[]).forEach(function(c){
   if(!c)return;
   if(c.type==='name'||c.type==='description')out.identity[c.field]=c.value;
   else if(c.type==='colour'&&normaliseColour(c.value))out.colours[c.field]=normaliseColour(c.value);
  });
  return out;
 }

 return {MAX_FETCHES:MAX_FETCHES,MAX_BYTES:MAX_BYTES,parseRepo:parseRepo,
  isDeniedPath:isDeniedPath,detectCandidates:detectCandidates,
  normaliseColour:normaliseColour,resolveRepoPath:resolveRepoPath,
  parseManifest:parseManifest,parsePackage:parsePackage,parseCssVars:parseCssVars,
  parseReadme:parseReadme,parseIndexHtml:parseIndexHtml,
  sanitiseSvg:sanitiseSvg,sniffImage:sniffImage,validateAssetBytes:validateAssetBytes,
  dominantColour:dominantColour,provenance:provenance,
  withNewVersion:withNewVersion,restoreVersion:restoreVersion,historyOf:historyOf,
  scanRepo:scanRepo,applyValues:applyValues,variantOf:variantOf};
});
