'use strict';
/* Brand Kit BK2 (29 Dec 2026): GitHub import candidates + review-only scan,
   denylist, SVG sanitising, magic bytes, provenance, version replace/restore,
   colour extraction, and the no-silent-import wiring. Invented data, no network. */
const test=require('node:test'),assert=require('node:assert/strict'),
 fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const G=require('../assets/brand-kit-github.js');
const enc=s=>new TextEncoder().encode(s);
const PNG=new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0,0,0]);

test('parseRepo accepts owner/name and GitHub URLs, rejects junk',()=>{
 assert.deepEqual(G.parseRepo('acme/boulangerie'),
  {owner:'acme',repo:'boulangerie',full:'acme/boulangerie'});
 assert.equal(G.parseRepo('https://github.com/acme/boulangerie.git').full,'acme/boulangerie');
 assert.equal(G.parseRepo('https://github.com/acme/boulangerie/tree/main').full,'acme/boulangerie');
 assert.equal(G.parseRepo('git@github.com:acme/boulangerie.git').full,'acme/boulangerie');
 assert.equal(G.parseRepo('not a repo'),null);
 assert.equal(G.parseRepo('../etc'),null);
 assert.equal(G.parseRepo(''),null);
});

test('denylist blocks secrets before any fetch',()=>{
 for(const p of ['.env','.env.local','config/.env.production','certs/server.pem',
  'keys/private.key','id_rsa','.ssh/logo.png','secrets/logo.svg','app/credentials.json',
  'src/api-key.png','.npmrc','wp-config.php'])
  assert.equal(G.isDeniedPath(p),true,p);
 for(const p of ['public/logo.svg','src/assets/logo.png','favicon.ico','package.json'])
  assert.equal(G.isDeniedPath(p),false,p);
 const found=G.detectCandidates([
  {path:'.env',type:'blob',size:10},{path:'secrets/logo.png',type:'blob',size:10},
  {path:'public/logo.png',type:'blob',size:10}]);
 assert.deepEqual(found.map(c=>c.path),['public/logo.png']);
});

test('candidate detection: logo/favicon/manifest/package/css/readme/index',()=>{
 const tree=[
  'public/logo.svg','src/assets/logo-blanc.png','public/favicon.ico',
  'public/apple-touch-icon.png','public/manifest.json','package.json',
  'src/index.css','README.md','index.html','src/App.jsx',
  'node_modules/pkg/logo.png','public/huge-logo.png'
 ].map(p=>({path:p,type:'blob',size:p.includes('huge')?3*1024*1024:1000}));
 const found=G.detectCandidates(tree);
 const byPath=Object.fromEntries(found.map(c=>[c.path,c]));
 assert.equal(byPath['public/logo.svg'].role,'asset');
 assert.equal(byPath['public/logo.svg'].variant,'principal');
 assert.equal(byPath['src/assets/logo-blanc.png'].variant,'blanc');
 assert.equal(byPath['public/favicon.ico'].variant,'icone');
 assert.equal(byPath['public/apple-touch-icon.png'].variant,'icone');
 assert.equal(byPath['public/manifest.json'].role,'manifest');
 assert.equal(byPath['package.json'].role,'package');
 assert.equal(byPath['src/index.css'].role,'css');
 assert.equal(byPath['README.md'].role,'readme');
 assert.equal(byPath['index.html'].role,'index');
 assert.equal(byPath['src/App.jsx'],undefined);
 assert.equal(byPath['public/huge-logo.png'],undefined); // >2 MB never fetched
});

test('parsers: manifest, package, CSS vars, README, og:image',()=>{
 const man=G.parseManifest(JSON.stringify({name:'Boulangerie Léa',theme_color:'#AA5500',
  background_color:'#fff',icons:[{src:'icon-192.png'},{src:'https://evil.example/x.png'}]}),
  'public/manifest.json');
 assert.ok(man.values.some(v=>v.type==='name'&&v.value==='Boulangerie Léa'));
 assert.ok(man.values.some(v=>v.field==='primary'&&v.value==='#aa5500'));
 assert.ok(man.values.some(v=>v.field==='background'&&v.value==='#ffffff'));
 assert.deepEqual(man.icons,['public/icon-192.png']); // external icon refused
 const pkg=G.parsePackage('{"name":"@acme/boulangerie","description":"Le pain du matin"}','package.json');
 assert.ok(pkg.some(v=>v.value==='boulangerie'));
 assert.ok(pkg.some(v=>v.type==='description'));
 const css=G.parseCssVars(':root{--primary:#123456;--brand:rgb(170,85,0);--accent:#f60;--other:#000}',
  'src/index.css');
 assert.ok(css.some(v=>v.field==='primary'&&v.value==='#123456'));
 assert.ok(css.some(v=>v.field==='accent'&&v.value==='#ff6600'));
 const readme=G.parseReadme('# Boulangerie Léa\n![logo](public/logo.png)','README.md');
 assert.equal(readme.values[0].value,'Boulangerie Léa');
 assert.deepEqual(readme.images,['public/logo.png']);
 const idx=G.parseIndexHtml('<title>Léa</title><meta property="og:image" content="/og.png">'+
  '<meta name="theme-color" content="#123456"><link rel="icon" href="favicon.ico">','index.html');
 assert.deepEqual(idx.images.sort(),['favicon.ico','og.png']);
 assert.ok(idx.values.some(v=>v.field==='primary'&&v.value==='#123456'));
});

test('SVG sanitise strips active content, refuses what it cannot clean',()=>{
 const dirty='<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">'+
  '<script>alert(2)</script><foreignObject><body>x</body></foreignObject>'+
  '<a href="https://evil.example"><rect width="10"/></a>'+
  '<image href="data:image/png;base64,iVBORw0KGgo="/>'+
  '<use href="#mark"/><path id="mark" d="M0 0h10v10z"/></svg>';
 const clean=G.sanitiseSvg(dirty);
 assert.equal(clean.ok,true);
 assert.doesNotMatch(clean.text,/<script|foreignObject|onload|evil\.example/);
 assert.match(clean.text,/data:image\/png;base64/); // embedded raster kept
 assert.match(clean.text,/href="#mark"/);
 assert.equal(G.sanitiseSvg('<!DOCTYPE svg [<!ENTITY x "y">]><svg/>').ok,false);
 assert.equal(G.sanitiseSvg('<p>not svg</p>').ok,false);
 const styled=G.sanitiseSvg('<svg><style>@import "https://evil.example/x.css";.a{fill:red}</style><rect class="a"/></svg>');
 assert.equal(styled.ok,true);assert.doesNotMatch(styled.text,/evil\.example/);
});

test('magic bytes: PNG/JPG/WebP/ICO accepted, fakes and scripted SVG refused',()=>{
 assert.equal(G.validateAssetBytes(PNG).ext,'png');
 assert.equal(G.validateAssetBytes(new Uint8Array([0xff,0xd8,0xff,0xe0])).ext,'jpg');
 assert.equal(G.validateAssetBytes(enc('RIFFxxxxWEBP')).ext,'webp');
 assert.equal(G.validateAssetBytes(new Uint8Array([0,0,1,0,1,0])).ext,'ico');
 assert.equal(G.validateAssetBytes(enc('not an image')).ok,false);
 assert.equal(G.validateAssetBytes(enc('<svg><script>alert(1)</script></svg>')).ok,false);
 assert.equal(G.validateAssetBytes(enc('<svg><rect/></svg>')).ok,true);
 assert.equal(G.validateAssetBytes(new Uint8Array(2*1024*1024+1)).ok,false);
});

test('dominant colour picks the saturated mark over white background',()=>{
 const px=[];
 for(let i=0;i<90;i++)px.push(255,255,255,255);
 for(let i=0;i<10;i++)px.push(170,85,0,255);
 assert.equal(G.dominantColour(new Uint8ClampedArray(px)),'#aa5500');
 assert.equal(G.dominantColour(new Uint8ClampedArray([0,0,0,0])), ''); // transparent
});

test('provenance records repo, path, sha, date, source github',()=>{
 const p=G.provenance('acme/boulangerie','public/logo.svg','abc123','2026-12-29T00:00:00Z');
 assert.deepEqual(p,{source:'github',repo:'acme/boulangerie',path:'public/logo.svg',
  sha:'abc123',date:'2026-12-29T00:00:00Z'});
});

test('versioning: replace archives previous, restore swaps back, nothing deleted',()=>{
 const v1={id:'a1',kind:'logo',variant:'principal',storage_path:'u/x/brand/c/a1.png',
  source:'owner',version:1,created_at:'2026-12-01'};
 const other={id:'a9',kind:'logo',variant:'mono',storage_path:'u/x/brand/c/a9.png',created_at:'2026-12-01'};
 const v2={id:'a2',kind:'logo',variant:'principal',storage_path:'u/x/brand/c/a2.svg',
  source:'github',provenance:G.provenance('acme/b','public/logo.svg','sha1'),created_at:'2026-12-29'};
 const replaced=G.withNewVersion([v1,other],v2,'2026-12-29T10:00:00Z');
 assert.equal(replaced.asset.version,2);
 assert.equal(replaced.asset.supersedes_id,'a1');
 assert.equal(replaced.archived.id,'a1');
 const old=replaced.assets.find(a=>a.id==='a1');
 assert.equal(old.archived_at,'2026-12-29T10:00:00Z');
 assert.equal(replaced.assets.find(a=>a.id==='a9').archived_at,undefined); // other variant untouched
 assert.equal(replaced.assets.length,3); // archived, not deleted
 const restored=G.restoreVersion(replaced.assets,'a1','2026-12-30T10:00:00Z');
 assert.equal(restored.restored.id,'a1');
 assert.equal(restored.restored.archived_at,null);
 assert.equal(restored.assets.find(a=>a.id==='a2').archived_at,'2026-12-30T10:00:00Z');
 assert.equal(G.restoreVersion(replaced.assets,'missing').restored,null);
 // BK1 kits can hold several unarchived same-variant logos: all are archived.
 const dup=G.withNewVersion([v1,{...v1,id:'a1b',storage_path:'u/x/brand/c/a1b.png'}],v2);
 assert.deepEqual(dup.archivedList.map(a=>a.id).sort(),['a1','a1b']);
});

function fakeFetch(files){
 const calls=[];
 const fetchFn=(url)=>{
  calls.push(url);
  const json=obj=>Promise.resolve({ok:true,status:200,headers:{get:()=>null},
   json:()=>Promise.resolve(obj)});
  if(url==='https://api.github.com/repos/acme/boulangerie')
   return json({private:false,default_branch:'main'});
  if(url.endsWith('/branches/main'))return json({commit:{sha:'deadbeefcafe'}});
  if(url.includes('/git/trees/'))
   return json({tree:Object.keys(files).map(p=>({path:p,type:'blob',size:100}))});
  const m=url.match(/raw\.githubusercontent\.com\/acme\/boulangerie\/[^/]+\/(.+)$/);
  if(m&&files[decodeURIComponent(m[1])]!=null){
   const body=files[decodeURIComponent(m[1])];
   const bytes=typeof body==='string'?enc(body):body;
   return Promise.resolve({ok:true,status:200,headers:{get:()=>null},
    arrayBuffer:()=>Promise.resolve(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))});
  }
  return Promise.resolve({ok:false,status:404,headers:{get:()=>null}});
 };
 return {fetchFn,calls};
}

test('scan returns candidates only, with sha and bounded fetches',async()=>{
 const {fetchFn,calls}=fakeFetch({
  'public/logo.png':PNG,
  'public/manifest.json':JSON.stringify({name:'Boulangerie Léa',theme_color:'#aa5500',
   icons:[{src:'icon-192.png'}]}),
  'public/icon-192.png':PNG,
  'package.json':'{"name":"boulangerie","description":"Le pain"}',
  '.env':'SECRET=1','secrets/logo.png':PNG
 });
 const scan=await G.scanRepo('acme/boulangerie',fetchFn);
 assert.equal(scan.repo,'acme/boulangerie');
 assert.equal(scan.sha,'deadbeefcafe');
 assert.ok(scan.fetches<=G.MAX_FETCHES);
 assert.ok(!calls.some(u=>u.includes('.env')||u.includes('secrets')));
 const asset=scan.candidates.find(c=>c.type==='asset'&&c.path==='public/logo.png');
 assert.ok(asset&&asset.bytes&&asset.ext==='png');
 assert.ok(scan.candidates.some(c=>c.type==='asset'&&c.path==='public/icon-192.png'));
 assert.ok(scan.candidates.some(c=>c.type==='name'&&c.value==='Boulangerie Léa'));
 assert.ok(scan.candidates.some(c=>c.type==='colour'&&c.value==='#aa5500'));
});

test('scan sanitises SVG bytes and refuses private/missing repos',async()=>{
 const {fetchFn}=fakeFetch({'public/logo.svg':'<svg onload="x()"><script>y()</script><rect/></svg>'});
 const scan=await G.scanRepo('https://github.com/acme/boulangerie',fetchFn);
 const asset=scan.candidates.find(c=>c.type==='asset');
 assert.ok(asset.bytes);
 assert.doesNotMatch(new TextDecoder().decode(asset.bytes),/script|onload/);
 const priv=(url)=>Promise.resolve({ok:true,status:200,headers:{get:()=>null},
  json:()=>Promise.resolve({private:true,default_branch:'main'})});
 await assert.rejects(G.scanRepo('acme/secret',priv),/privé|private/i);
 const missing=()=>Promise.resolve({ok:false,status:404,headers:{get:()=>null}});
 await assert.rejects(G.scanRepo('acme/nope',missing),/introuvable|not found/i);
 const limited=()=>Promise.resolve({ok:false,status:403,
  headers:{get:h=>h==='x-ratelimit-remaining'?'0':null}});
 await assert.rejects(G.scanRepo('acme/boulangerie',limited),/60/);
 await assert.rejects(G.scanRepo('junk',missing),/invalide|Invalid/);
});

test('applyValues only applies ticked name/description/colour candidates',()=>{
 const kit={identity:{displayName:'Old'},colours:{primary:'#000000'}};
 const out=G.applyValues(kit,[
  {type:'name',field:'displayName',value:'Boulangerie Léa'},
  {type:'colour',field:'accent',value:'#AA5500'},
  {type:'asset',path:'public/logo.png'}]);
 assert.equal(out.identity.displayName,'Boulangerie Léa');
 assert.equal(out.colours.accent,'#aa5500');
 assert.equal(kit.identity.displayName,'Old'); // input untouched
});

test('no-silent-import wiring: review screen, ticks, cancel/back, provenance',()=>{
 const ui=read('admin/dossier-brandkit.js');
 assert.match(ui,/Importer depuis GitHub/);
 assert.match(ui,/data-gh-pick/); // tick to import
 assert.match(ui,/dz-gh-import/);
 assert.match(ui,/dz-gh-cancel/);
 assert.match(ui,/Retour \(sans importer\)/);
 assert.match(ui,/ghState\.selected/);
 assert.match(ui,/source:'github'/);
 assert.match(ui,/G\.provenance\(scan\.repo/);
 assert.match(ui,/data-asset-restore/);
 assert.match(ui,/Historique des versions/);
 assert.match(ui,/github_repo/); // prefill from the quote
 // Scan alone must not write: uploadOwner only inside the import handler.
 const scanBlock=ui.slice(ui.indexOf('scanBtn.onclick'),ui.indexOf('var cancel=function'));
 assert.doesNotMatch(scanBlock,/uploadOwner|saveOwner/);
 const store=read('admin/brand-kit-store.js');
 assert.match(store,/restoreOwner/);
 assert.match(store,/provenance/);
 assert.match(store,/isMissingBk2Column/); // BK1-only db keeps working
 const admin=read('admin/index.html');
 assert.match(admin,/brand-kit-github\.js/);
 assert.match(admin,/github_repo,valid/);
 const migration=read('supabase/migrations/20261229210000_brand_kit_bk2.sql');
 assert.match(migration,/add column if not exists provenance/);
 assert.match(migration,/add column if not exists version/);
 assert.match(migration,/add column if not exists used_in/);
 assert.doesNotMatch(migration,/drop table|delete from/);
 assert.match(migration,/'existing', true/); // idempotent re-registration
 assert.match(ui,/originKitId/); // import bound to the originating client
 assert.match(ui,/preserveDraft/); // unsaved edits survive re-renders
});
