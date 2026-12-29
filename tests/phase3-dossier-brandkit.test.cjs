'use strict';
/* Phase 3 (29 Dec 2026, approved): one dossier + shell + Brand Kit BK1.
   Admin 5+Plus, client 4+Paiements, dossier aggregation over existing rows,
   Aujourd'hui ranked by due date then amount, brand-kit completeness /
   upload validation / prefill, and the pre-migration fallback. Invented data. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const P=require('../assets/phase3-shell.js');
const NOW=new Date('2026-12-29T12:00:00');

test('admin nav is eight top-level entries plus Plus (Catalogue/Paramètres/Corbeille), every route reachable',()=>{
 assert.deepEqual(P.ADMIN_PRIMARY.map(r=>r.slug),
  ['tableau-de-bord','clients','devis','projets','messages','marketing','yourloyalty','comptabilite']);
 assert.deepEqual(P.ADMIN_PLUS.map(r=>r.slug),
  ['catalogue','parametres','corbeille']);
 const argent=P.ADMIN_PRIMARY.find(r=>r.slug==='comptabilite');
 assert.equal(argent.fr,'Argent');assert.equal(argent.en,'Accounts');
 assert.equal(P.ADMIN_PRIMARY[0].fr,'Aujourd’hui');
 assert.equal(P.ADMIN_PRIMARY[1].fr,'Dossiers');
 for(const r of [...P.ADMIN_PRIMARY,...P.ADMIN_PLUS])assert.ok(r.fr&&r.en,r.slug);
 const nav=read('admin/workspace-nav-v6.js');
 assert.match(nav,/dzoft-v6-plus/);
 assert.match(nav,/dossier:'clients'/);
 const editor=read('admin/editor-navigation.js');
 assert.match(editor,/dzoft-editor-plus/);
 for(const slug of ['marketing','yourloyalty','comptabilite','catalogue','parametres','corbeille'])
  assert.ok(editor.includes("./#/"+slug),slug);
 assert.match(editor,/tableau-de-bord\|clients\|devis\|projets\|messages/);
});

test('client espace is Accueil, Mon projet, Messages, Mon compte + Paiements',()=>{
 assert.deepEqual(P.CLIENT_PRIMARY,['accueil','projets','messages','compte']);
 assert.equal(P.CLIENT_PAYMENTS,'paiements');
 const espace=read('espace/index.html');
 assert.match(espace,/var primaryNav = \['accueil','projets','paiements','messages','compte'\]/);
 assert.match(espace,/var PHONE_NAV = \['accueil','projets','paiements','messages','compte'\]/);
 assert.match(espace,/\['projets', 'Mon projet'/);
 assert.match(espace,/VIEWS\.paiements = function/);
 assert.match(espace,/VIEWS\.marque = function/);
 assert.match(espace,/'Ma fidélité'/);
});

const client={id:'c1',nom:'Léa Martin',entreprise:'Boulangerie Léa',email:'lea@example.fr',phone:'0600000000'};
const data={
 leads:[
  {id:'l1',prenom:'Léa',projet:'Site vitrine',status:'nouvelle',email:'lea@example.fr',created_at:'2026-12-28'},
  {id:'l2',prenom:'Autre',projet:'App',status:'nouvelle',email:'autre@example.fr',activite:'Garage',created_at:'2026-12-28'},
  {id:'l3',prenom:'Léa',projet:'Flyer',status:'en cours',client_id:'c1',created_at:'2026-12-20'}
 ],
 quotes:[
  {id:'q1',numero:'D-1',client_id:'c1',status:'envoyé',shared:true,sent_at:'2026-12-20',total:1500,valid:'2027-01-19',invoices:[],steps:[]},
  {id:'q2',numero:'D-2',client_id:'c1',status:'accepté',accepted_at:'2026-12-10',accepted_total:2000,total:2000,
   steps:[{t:'Maquettes',done:true},{t:'Réalisation',done:false}],
   invoices:[{id:'i1',n:'Facture d’acompte',num:'F-1',amt:1000,paid:false}]},
  {id:'q3',numero:'D-3',client_id:'c9',status:'envoyé',shared:true,total:99,invoices:[],steps:[]}
 ],
 messages:[
  {id:'m1',client_id:'c1',author:'client',body:'Bonjour',created_at:'2026-12-29',read_at:null},
  {id:'m2',client_id:'c9',author:'client',body:'Autre',created_at:'2026-12-29',read_at:null}
 ]
};

test('dossier aggregates by client id, e-mail and company without rewriting rows',()=>{
 const rec=P.matchClientRecords(client,data);
 assert.deepEqual(rec.leads.map(l=>l.id).sort(),['l1','l3']);
 assert.deepEqual(rec.quotes.map(q=>q.id),['q1','q2']);
 assert.deepEqual(rec.projects.map(q=>q.id),['q2']);
 assert.equal(rec.unread.length,1);
 const byCompany=P.matchClientRecords({...client,email:'',contact:''},
  {leads:[{id:'l9',activite:'boulangerie lea',status:'nouvelle'}],quotes:[],messages:[]});
 assert.equal(byCompany.leads.length,1);
});

test('dossier next action: unread message first, then chase, then payment',()=>{
 assert.equal(P.dossierNextAction(client,P.matchClientRecords(client,data),NOW).kind,'message');
 const noMsg={...data,messages:[]};
 const chase=P.dossierNextAction(client,P.matchClientRecords(client,noMsg),NOW);
 assert.equal(chase.kind,'quote-chase');
 assert.match(chase.fr,/Relancer le devis D-1/);
 const paid={...noMsg,quotes:data.quotes.filter(q=>q.id!=='q1')};
 assert.equal(P.dossierNextAction(client,P.matchClientRecords(client,paid),NOW).kind,'payment');
});

test('Aujourd’hui ranks overdue and money first, each item linked',()=>{
 const items=P.rankToday({clients:[client],leads:data.leads,quotes:data.quotes,messages:data.messages,
  loyaltyAttention:[{rank:0,fr:'Paiement échoué',en:'Payment failed',
   shop:{id:'s1',name:'Boulangerie Léa',trial_ends_at:'2026-12-20'}}]},NOW);
 assert.ok(items.length>=5);
 for(const i of items){assert.ok(i.target,i.kind);assert.ok(i.fr&&i.en,i.kind);}
 const kinds=items.map(i=>i.kind);
 assert.ok(kinds.includes('quote-chase')&&kinds.includes('payment-due')&&kinds.includes('message')&&kinds.includes('loyalty'));
 assert.equal(items[0].kind,'loyalty'); // trial ended 9 days ago: most overdue
 const chase=items.find(i=>i.kind==='quote-chase');
 assert.equal(chase.amount,1500);
 assert.equal(chase.target,'suivi.html?q=q1');
 const scores=items.map(i=>i.score);
 assert.deepEqual(scores,[...scores].sort((a,b)=>b-a));
});

test('brand kit completeness counts ten checks and names what is missing',()=>{
 const empty=P.completeness(P.emptyKit(client),[]);
 assert.equal(empty.total,10);
 assert.ok(empty.missing.includes('logo'));
 const kit=P.normaliseKit({identity:{displayName:'Boulangerie Léa',legalName:'Léa Martin EI',
  phone:'0600000000',email:'lea@example.fr',website:'https://example.fr',baseline:'Le pain du matin'},
  colours:{primary:'#AA5500',accent:'#123456'},fonts:[{name:'Poppins',note:'OFL'}],
  socials:{instagram:'https://instagram.com/x'}},client);
 const full=P.completeness(kit,[{kind:'logo',variant:'principal',storage_path:'u/x/brand/c1/a.png'}]);
 assert.equal(full.done,10);
 assert.equal(full.percent,100);
 assert.equal(kit.colours.primary,'#aa5500');
});

test('upload validation sniffs magic bytes, enforces size, rejects scripted SVG',()=>{
 const png=new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
 assert.deepEqual(P.validateUpload({size:1000},png,'logo'),{ok:true,ext:'png',mime:'image/png'});
 const fake=P.validateUpload({size:1000},new TextEncoder().encode('not an image'),'logo');
 assert.equal(fake.ok,false);
 const big=P.validateUpload({size:3*1024*1024},png,'logo');
 assert.equal(big.ok,false);assert.match(big.fr,/2 Mo/);
 const svgOk=P.validateUpload({size:100},new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>'),'logo');
 assert.equal(svgOk.ok,true);
 const svgBad=P.validateUpload({size:100},new TextEncoder().encode('<svg><script>alert(1)</script></svg>'),'logo');
 assert.equal(svgBad.ok,false);
 assert.equal(P.brandPath('uid-1','c1','asset1','png'),'u/uid-1/brand/c1/asset1.png');
});

test('prefill gives the quote rail name, company, logo, colours and brief context',()=>{
 const kit=P.normaliseKit({identity:{displayName:'Boulangerie Léa',baseline:'Le pain du matin',tone:'Chaleureux'},
  colours:{primary:'#aa5500'},fonts:[{name:'Poppins'}]},client);
 const pre=P.prefillFromKit(kit,client,[{kind:'logo',variant:'principal',storage_path:'u/x/brand/c1/a.png'}]);
 assert.equal(pre.name,'Léa Martin');
 assert.equal(pre.company,'Boulangerie Léa');
 assert.equal(pre.logoPath,'u/x/brand/c1/a.png');
 assert.equal(pre.colours.primary,'#aa5500');
 assert.match(pre.briefContext,/Logo déjà fourni/);
 assert.match(pre.briefContext,/Poppins/);
 const devis=read('admin/devis.html');
 assert.match(devis,/brandRailHtml/);
 assert.match(devis,/Kit de marque/);
});

test('pre-migration fallback: missing schema is detected, real errors are not',()=>{
 assert.equal(P.isMissingSchema({code:'42P01',message:'relation "brand_kits" does not exist'}),true);
 assert.equal(P.isMissingSchema({code:'PGRST202',message:'Could not find the function public.my_brand_kit'}),true);
 assert.equal(P.isMissingSchema({code:'42501',message:'permission denied'}),false);
 const store=read('admin/brand-kit-store.js');
 assert.match(store,/isMissingSchema/);
 assert.match(store,/log_client_upload/);
 assert.match(store,/dzoft-brandkit-v1/);
 const migration=read('supabase/migrations/20261229190000_brand_kit.sql');
 assert.match(migration,/create table if not exists public\.brand_kits/);
 assert.match(migration,/create table if not exists public\.brand_assets/);
 assert.match(migration,/enable row level security/);
 assert.match(migration,/my_client\(\)/);
 assert.doesNotMatch(migration,/drop table|alter table public\.clients|alter table public\.quotes/);
});

test('client payments summary separates open from paid across projects',()=>{
 const sum=P.paymentsSummary(data.quotes);
 assert.equal(sum.open.length,1);
 assert.equal(sum.openTotal,1000);
 assert.equal(sum.paidTotal,0);
});

test('dossier hub is wired from Clients with every tab and a back path',()=>{
 const admin=read('admin/index.html'),dossier=read('admin/dossier-brandkit.js');
 assert.match(admin,/#\/dossier\//);
 assert.match(admin,/dossier-brandkit\.js/);
 for(const tab of ['demandes','devis','projets','documents','messages','fidelite','marque'])
  assert.ok(dossier.includes("'"+tab+"'"),tab);
 assert.match(dossier,/Marque & assets/);
 assert.match(dossier,/Retour au dossier/);
 assert.match(dossier,/dz-brand-cancel/);
 assert.match(dossier,/rankToday/);
});

test('review fixes: assigned leads, credited invoices, explicit empty texts',()=>{
 const client={id:'c1',nom:'A',entreprise:'Acme',email:'a@acme.fr'};
 const rec=P.matchClientRecords(client,{leads:[
  {id:'l1',client_id:'c2',email:'a@acme.fr',activite:'Acme'},
  {id:'l2',email:'a@acme.fr'}],quotes:[],messages:[]});
 assert.deepEqual(rec.leads.map(l=>l.id),['l2']);
 const q={id:'q1',client_id:'c1',numero:'D-1',accepted_at:'2026-12-01',invoices:[
  {id:'i1',num:'F-1',amt:500,paid:false,date:'2026-12-10'},
  {id:'i2',num:'F-2',amt:300,paid:false,date:'2026-12-10'}]};
 const today=P.rankToday({clients:[client],quotes:[q],credited:{i1:50000,i2:10000}},NOW);
 const pays=today.filter(i=>i.kind.startsWith('payment'));
 assert.equal(pays.length,1);assert.equal(pays[0].amount,200);
 const sum=P.paymentsSummary([q],{q1:{i1:500,i2:100}});
 assert.equal(sum.open.length,1);assert.equal(sum.openTotal,200);
 const kit=P.normaliseKit({identity:{baseline:''},texts:{baseline:'Old slogan'}});
 assert.equal(kit.identity.baseline,'');assert.equal(kit.texts.baseline,'');
 const store=read('admin/brand-kit-store.js');
 assert.match(store,/me:'\+uid/);assert.doesNotMatch(store,/readLocal\('me'\)/);
 assert.match(read('supabase/migrations/20261229190000_brand_kit.sql'),/image\/svg\+xml/);
 assert.match(read('espace/index.html'),/kit\.fonts\.slice\(1\)/);
 assert.match(read('admin/dossier-brandkit.js'),/kitState\.kit=submitted/);
 assert.match(read('admin/index.html'),/loadQuoteDocs/);
});
