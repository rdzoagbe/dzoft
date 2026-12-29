'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const B=require('../assets/brand-kit-bk3.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

const client={id:'c1',nom:'Julie Martin',entreprise:'Boulangerie Julie',email:'julie@example.fr'};
const kit={identity:{displayName:'Boulangerie Julie',legalName:'Boulangerie Julie EI',
  baseline:'Le pain au levain, chaque matin',phone:'0601020304',
  website:'https://boulangerie-julie.example',bookingUrl:'https://boulangerie-julie.example/commander',
  address:'1 rue des Lilas, Valence',openingHours:'Mar–Sam 7h–19h',
  email:'julie@example.fr',legalLine:'Ne pas jeter sur la voie publique'},
 colours:{primary:'#7a3b12',secondary:'#2b1a10',accent:'#d97706',background:'#fff7ed'},
 fonts:[{name:'Poppins',note:'Google Fonts'}],
 socials:{instagram:'https://instagram.com/boulangerie.julie'}};
const assets=[
 {id:'a1',kind:'logo',variant:'principal',storage_path:'u/x/brand/c1/logo.png',version:2},
 {id:'a2',kind:'logo',variant:'blanc',storage_path:'u/x/brand/c1/logo-blanc.png',version:1},
 {id:'a3',kind:'photo',variant:'photo',storage_path:'u/x/brand/c1/devanture.jpg',version:1},
 {id:'a4',kind:'logo',variant:'principal',storage_path:'u/x/brand/c1/old.png',archived_at:'2026-12-01'}
];

test('BK3 templates cover flyer/post/story/card with catalogue ids',()=>{
 assert.deepEqual(B.TEMPLATES.map(t=>t.id),
  ['flyer-recto','flyer-recto-verso','post','story','carte-visite']);
 for(const t of B.TEMPLATES)assert.match(t.catalogueId,/^mkt\./);
});

test('template draft is prefilled from the kit, dark logo variant on dark primary',()=>{
 const d=B.templateDraft('flyer-recto-verso',kit,client,assets,'flyer -20% rentrée recto verso');
 assert.equal(d.businessName,'Boulangerie Julie');
 assert.equal(d.headline,'-20% rentrée');
 assert.equal(d.phone,'0601020304');
 assert.equal(d.qrTarget,'https://boulangerie-julie.example/commander');
 assert.equal(d.logo.variant,'blanc');
 assert.equal(d.logo.version,1);
 assert.equal(d.colours.primary,'#7a3b12');
 assert.equal(d.contrast.primaryOk,true);
 assert.deepEqual(d.fonts,['Poppins']);
 assert.equal(d.socials[0].label,'Instagram');
 /* Only the print question remains: kit answered logo/colours/contact/legal. */
 assert.equal(d.questions.length,1);
 assert.match(d.questions[0],/format imprimé/);
});

test('empty kit asks the missing questions instead of inventing fields',()=>{
 const d=B.templateDraft('post',{identity:{}},{nom:'X'},[],'post promo');
 assert.equal(d.logo,null);
 assert.ok(d.questions.some(q=>/logo/i.test(q)));
 assert.ok(d.questions.some(q=>/couleurs/i.test(q)));
 assert.ok(d.questions.some(q=>/compte/i.test(q)));
 assert.equal(d.ready,false);
});

test('prompt-to-draft: flyer promo priced from catalogue, kit questions dropped',()=>{
 const r=B.composePrompt('flyer -20% rentrée recto verso',kit,client,assets);
 assert.equal(r.template.template,'flyer-recto-verso');
 assert.ok(r.lines.some(l=>l.include&&l.id.startsWith('mkt.print.flyer-recto-verso')));
 assert.equal(r.totals.once,250);
 assert.equal(r.totals.monthly,0);
 assert.ok(r.exclusions.some(x=>/impression/i.test(x)));
 assert.ok(!r.questions.some(q=>/logo.*prêt/i.test(q)));
 assert.match(r.brief,/Kit de marque : Marque : Boulangerie Julie/);
 assert.match(r.brief,/Message principal : -20% rentrée/);
 assert.equal(r.needsConfirmation,true);
});

test('prompt-to-draft: story without analyser pricing falls back to template line',()=>{
 const r=B.composePrompt('story -10% ce week-end',kit,client,assets);
 assert.equal(r.template.template,'story');
 assert.ok(r.lines.some(l=>l.include&&l.price>0));
 assert.ok(r.totals.once>0);
});

test('detectTemplate routes FR/EN prompts',()=>{
 assert.equal(B.detectTemplate('story promo'),'story');
 assert.equal(B.detectTemplate('post instagram rentrée'),'post');
 assert.equal(B.detectTemplate('carte de visite'),'carte-visite');
 assert.equal(B.detectTemplate('flyers recto verso'),'flyer-recto-verso');
 assert.equal(B.detectTemplate('site vitrine'),null);
});

test('YourLoyalty bridge proposal never auto-applies and flags conflicts',()=>{
 const shop={id:'s1',name:'Boulangerie Julie',owner_email:'julie@example.fr',
  brand_ink:'#1f130c',brand_accent:'#7a3b12',
  logo_url:'https://example.supabase.co/storage/v1/object/public/shop-logos/x/logo.png'};
 const p=B.bridgeProposal(kit,client,assets,shop);
 assert.equal(p.autoApply,false);
 assert.equal(p.needsConfirmation,true);
 assert.equal(p.fields.find(f=>f.key==='displayName').state,'same');
 assert.equal(p.fields.find(f=>f.key==='primary').state,'same');
 assert.equal(p.fields.find(f=>f.key==='ink').state,'different');
 assert.ok(p.conflicts.includes('ink'));
 assert.ok(p.conflicts.includes('logo'));
});

test('bridge fills only ticked fields into the kit, shop payload is review-only',()=>{
 const sparse={identity:{displayName:'Boulangerie Julie'},colours:{},fonts:[],socials:{}};
 const shop={id:'s1',name:'Boulangerie Julie',brand_ink:'#1f130c',
  brand_accent:'#7a3b12',address_line:'1 rue des Lilas, Valence',
  opening_hours:'Mar–Sam 7h–19h'};
 const p=B.bridgeProposal(sparse,client,[],shop);
 assert.ok(p.toKit.includes('primary'));
 const applied=B.applyBridgeToKit(sparse,client,p,['primary','address']);
 assert.equal(applied.kit.colours.primary,'#7a3b12');
 assert.equal(applied.kit.identity.address,'1 rue des Lilas, Valence');
 assert.equal(applied.kit.colours.secondary,undefined);
 assert.equal(applied.provenance.source,'yourloyalty');
 const payload=B.shopPayload(kit,client,assets,p,['primary','ink']);
 assert.equal(payload.brand_accent,'#7a3b12');
 assert.equal(payload.brand_ink,'#2b1a10');
});

test('unsafe shop logo URLs are refused by the bridge',()=>{
 const p=B.bridgeProposal(kit,client,[],{id:'s1',name:'X',logo_url:'javascript:alert(1)'});
 assert.equal(p.shop.logoUrl,'');
 assert.ok(!p.fields.some(f=>f.key==='logo'));
});

test('contrast helpers enforce readable ink',()=>{
 assert.ok(B.contrast('#ffffff','#111111')>10);
 assert.equal(B.readableOn('#7a3b12').ink,'#ffffff');
 assert.equal(B.readableOn('#fff7ed').ink,'#111111');
});

test('BK3 wiring: Marque tab, scripts, migration held, no auto-send',()=>{
 const dossier=read('admin/dossier-brandkit.js');
 const admin=read('admin/index.html');
 const ui=read('admin/brand-kit-bk3-ui.js');
 const migration=read('supabase/migrations/20261229220000_brand_kit_bk3.sql');
 assert.match(dossier,/dz-bk3-host/);
 assert.match(dossier,/DzoftBrandKitBk3Ui/);
 assert.match(admin,/brand-kit-bk3\.js/);
 assert.match(admin,/brand-kit-bk3-ui\.js/);
 assert.match(ui,/Confirmer et appliquer au kit/);
 assert.match(ui,/rien n’est créé ni envoyé/);
 assert.match(migration,/create table if not exists public\.brand_asset_uses/);
 assert.match(migration,/create table if not exists public\.brand_bridge_proposals/);
 assert.match(migration,/enable row level security/);
});

test('negated template service is never reintroduced by the fallback',()=>{
 const r=B.composePrompt('pas de flyer pour le moment',kit,client,assets);
 assert.ok(!r.lines.some(l=>l.include&&l.id.startsWith('mkt.print.flyer')));
 assert.equal(r.totals.once,0);
});

test('compound questions keep their unanswered parts',()=>{
 const qs=B.filterQuestions([
  'Quelles plateformes, qui fournit photos/vidéos, et qui valide les publications ?',
  'Textes, logo et photos : déjà prêts ?'],kit,assets);
 assert.ok(qs.some(q=>/Qui fournit photos/.test(q)));
 assert.ok(!qs.some(q=>/Quelles plateformes/.test(q)));
});
