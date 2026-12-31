'use strict';
/* « Préparer depuis un projet » analysis + composer (31 Dec 2026).
   Invented data only; no network (fetch is injected). */
const test=require('node:test'),assert=require('node:assert/strict'),
 fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const PC=require('../assets/project-context.js');
const QC=require('../assets/quote-composer.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('LIEU EXEMPLE golden case: exact AI-video line set, prix à fixer, billing question',()=>{
 const r=QC.compose({
  intent:'Deux vidéos IA : une histoire 30-45s et le lieu connecté 10-15s avec QR code, sans paroles, pas de tournage',
  services:['videoai'],
  facts:[{kind:'name',value:'LIEU EXEMPLE'},{kind:'feature',value:'Accès par QR code'}],
  billing:{person:'Robin Exemple',org:'SALLE EXEMPLE 75',warning:true}});
 assert.equal(r.title,'Vidéos IA — LIEU EXEMPLE');
 assert.deepEqual(r.lines.filter(l=>!l.h).map(l=>[l.l,l.q,l.p]),[
  ['Storyboard et direction créative',1,null],
  ['Vidéo 1 — histoire (30 à 45 secondes)',1,null],
  ['Vidéo 2 — lieu connecté (10 à 15 secondes)',1,null],
  ['Génération IA cohérente',2,null],
  ['Montage et finitions',2,null],
  ['Musique sous licence',2,null],
  ['Déclinaisons 9:16 et 16:9',2,null],
  ['Mention « images générées par IA »',1,0],
  ['Retouches',1,0]]);
 assert.ok(r.lines.every(l=>l.source),'every line keeps its provenance');
 assert.ok(r.exclusions.some(x=>/voix off/.test(x)),'sans paroles -> exclusion, no voice line');
 assert.ok(!r.lines.some(l=>/voix off/i.test(l.l)));
 assert.ok(r.exclusions.some(x=>/tournage/.test(x)));
 assert.ok(r.conditions.some(x=>/intelligence artificielle/.test(x)));
 assert.ok(r.questions.some(x=>/SALLE EXEMPLE 75/.test(x)&&/Robin/.test(x)),
  'billing entity must be chosen before sending');
 assert.equal(QC.totals(r.lines).toFix,7,'no invented AI price');
});

test('time mode, negations and legal flags',()=>{
 const t=QC.compose({intent:'Deux vidéos IA sans musique, bar à cocktails',
  services:['videoai'],facts:[],billing:{},pricingMode:'time'});
 assert.equal(t.lines[1].u,'jour');assert.equal(t.lines[1].p,null);
 assert.ok(!t.lines.some(l=>/^Musique/.test(l.l)),'sans musique removes the line');
 assert.ok(t.conditions.some(x=>/loi Évin/.test(x)));
 const c=QC.compose({intent:'',services:['flyer1'],facts:[],billing:{},
  priceFor:id=>id==='mkt.print.flyer-recto'?{price:150,description:'x'}:null});
 assert.equal(c.lines[0].p,150,'catalogue price only');
 assert.ok(c.exclusions.some(x=>/impression/.test(x)));
 const missing=QC.compose({intent:'',services:['plan'],facts:[],billing:{},priceFor:()=>null});
 assert.equal(missing.lines[0].p,null,'missing catalogue price stays à fixer');
});

test('project context: sources, provenance, unticked source excluded, rights',()=>{
 const ctx=PC.assemble({
  sources:{github:true,site:true,brand:true,history:false},
  githubScan:{repo:'exemple/lieu-exemple',candidates:[
   {type:'name',value:'LIEU EXEMPLE',path:'README.md'},
   {type:'colour',value:'#112233',path:'assets/style.css'},
   {type:'asset',kind:'logo',variant:'principal',path:'logo.png'}]},
  commitThemes:PC.commitThemes(['feat: QR entry','fix: menu','chore: deps']),
  siteFacts:PC.factsFromSiteHtml(
   '<title>LIEU EXEMPLE — lieu connecté</title><meta name="description" content="Scannez le QR code">'
   +'<h1>Bienvenue</h1><p>QR code et réservation</p>','https://example.com/'),
  kit:{identity:{displayName:'LIEU EXEMPLE',baseline:'Le lieu connecté',website:'https://example.com'},
   colours:{primary:'#445566'}},
  assets:[{kind:'photo',rightsDetail:{use:'marketing',consent:false}},
          {kind:'logo',variant:'blanc',rightsDetail:{use:'internal'}}],
  project:{numero:'D-TEST-1',accepted_data:{f:{cname:'Robin Exemple',corg:'SALLE EXEMPLE 75'}}},
  client:{nom:'Robin Exemple',entreprise:'SALLE EXEMPLE 75'}});
 assert.ok(ctx.facts.some(f=>f.source.startsWith('GitHub')));
 assert.ok(ctx.facts.some(f=>f.kind==='feature'&&/QR code/.test(f.value)));
 assert.ok(ctx.facts.some(f=>f.kind==='updates'));
 assert.ok(ctx.facts.some(f=>f.kind==='rights'),'photo consent + internal-only flagged');
 assert.ok(!ctx.facts.some(f=>f.source==='Historique DZOFT'),'unticked source never enters');
 assert.equal(ctx.billing.warning,true);
 assert.equal(PC.billingOf({nom:'Sam Exemple',entreprise:'Sam Exemple'},null).warning,false);
});

test('site reading is homepage-only, https and public-host only',async()=>{
 assert.equal(PC.safeSiteUrl('example.com'),'https://example.com/');
 assert.equal(PC.safeSiteUrl('http://127.0.0.1/admin'),null);
 assert.equal(PC.safeSiteUrl('https://192.168.1.2/'),null);
 assert.equal(PC.safeSiteUrl('https://user:pass@example.com/'),null);
 assert.equal(PC.safeSiteUrl('https://localhost/'),null);
 let seen='';
 const r=await PC.fetchSiteFacts('example.com',async url=>{
  seen=url;return {ok:true,text:async()=>'<title>Exemple</title><h1>Bonjour</h1>'};});
 assert.equal(seen,'https://example.com/');
 assert.ok(r.facts.some(f=>f.value==='Exemple'));
 await assert.rejects(()=>PC.fetchSiteFacts('https://10.0.0.1/',async()=>({ok:true})),
  /invalide/);
});

test('commit themes discard message text',()=>{
 const themes=PC.commitThemes(['feat: secret client name','fix: bug']);
 assert.deepEqual(themes.map(t=>t.theme).sort(),['corrections','fonctionnalités']);
 assert.ok(!JSON.stringify(themes).includes('secret'));
});

test('composed draft: conditions in notes, snapshot private, client data clean',()=>{
 const src=read('admin/marketing-prepare.js');
 const ctx={document:{documentElement:{lang:'fr'}},console};ctx.window=ctx;
 vm.createContext(ctx);vm.runInContext(src,ctx);
 const P=ctx.DzoftMarketingPrepare;
 const composed=QC.compose({intent:'Deux vidéos IA sans paroles',services:['videoai'],
  facts:[{kind:'name',value:'LIEU EXEMPLE'}],billing:{warning:false}});
 composed.lines.forEach(l=>{if(l.p==null)l.p=100;});
 const d=P.draft({project:{id:'p1',numero:'D-TEST-1',client_id:'c1',
   accepted_data:{f:{cname:'Robin Exemple',corg:'SALLE EXEMPLE 75'},lines:[]}},
  client:{nom:'Robin Exemple',entreprise:'SALLE EXEMPLE 75',email:'r@example.com'},
  services:['videoai'],blocks:[],summary:composed.summary,composed,
  snapshot:{version:1,questions:composed.questions},number:'D-TEST-2',
  now:new Date('2026-12-31T12:00:00Z')});
 assert.equal(d.source_quote_id,'p1');
 assert.ok(d.total>500);assert.equal(d.data.f.deppct,'50','payment rule automatic');
 assert.match(d.data.f.notes,/intelligence artificielle/,'conditions in quote notes');
 assert.match(d.data.f.excl,/voix off/);
 assert.ok(d.brief_snapshot,'private snapshot stored');
 assert.ok(!JSON.stringify(d.data).includes('brief_snapshot'));
 assert.ok(!JSON.stringify(d.data.lines).includes('source'),
  'provenance never reaches the client data');
 assert.equal(d.data.f.valid,'2027-01-30','30-day validity');
 composed.lines[1].q=0;
 const zero=P.draft({project:{id:'p1',numero:'D-TEST-1',client_id:'c1',data:{f:{},lines:[]}},
  client:{},services:['videoai'],blocks:[],summary:'s',composed,number:'D-TEST-9',
  now:new Date('2026-12-31T12:00:00Z')});
 assert.equal(zero.data.lines[1].q,0,'a valid zero quantity is preserved, not charged as one');
 /* Classic path unchanged: no snapshot key. */
 const classic=P.draft({project:{id:'p1',numero:'D-TEST-1',client_id:'c1',data:{f:{},lines:[]}},
  client:{},services:['plan'],blocks:[{label:'Plan marketing',price:300}],
  summary:'s',number:'D-TEST-3',now:new Date('2026-12-31T12:00:00Z')});
 assert.ok(!('brief_snapshot' in classic));
});

test('page wiring: modules load before marketing-prepare, analysis is owner-triggered',()=>{
 const html=read('admin/index.html');
 assert.ok(html.indexOf('project-context.js')<html.indexOf('marketing-prepare.js'));
 assert.ok(html.indexOf('quote-composer.js')<html.indexOf('marketing-prepare.js'));
 const src=read('admin/marketing-prepare.js');
 assert.match(src,/data-mkp="analyse"/);
 assert.match(src,/scanRepo\(repo,global\.fetch/,'public GitHub scan reused from BK2');
 assert.doesNotMatch(read('espace/index.html'),/brief_snapshot|project-context/);
});

test('BK4 rights shapes: consent yes/na, scalar marketing_use, legacy JSON',()=>{
 const facts=PC.factsFromBrandKit({identity:{},colours:{}},[
  {kind:'photo',variant:'equipe',rightsDetail:{use:'allowed',consent:'yes'}},
  {kind:'photo',variant:'lieu',rightsDetail:{use:'allowed',consent:'na'}},
  {kind:'logo',variant:'principal',marketing_use:false},
  {kind:'logo',variant:'blanc',rights:JSON.stringify({use:'internal',consent:'na'})},
  {kind:'logo',variant:'icone',rightsDetail:{use:'allowed',consent:'na',expiresAt:'2020-01-01'}}],
  new Date('2026-12-31T12:00:00Z'));
 const rights=facts.filter(f=>f.kind==='rights').map(f=>f.value).join(' | ');
 assert.doesNotMatch(rights,/equipe|lieu/,'approved / no-people photos are not flagged');
 assert.match(rights,/principal.*usage interne/,'scalar marketing_use:false honoured');
 assert.match(rights,/blanc.*usage interne/,'legacy rights JSON honoured');
 assert.match(rights,/icone.*droits expirés/);
 assert.ok(!facts.some(f=>f.kind==='logo'),'restricted logos are not offered as available');
});
