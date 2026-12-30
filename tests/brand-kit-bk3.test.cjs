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
 {id:'a1',kind:'logo',variant:'principal',storage_path:'u/x/brand/c1/logo.png',version:2,rightsDetail:{use:'allowed'}},
 {id:'a2',kind:'logo',variant:'blanc',storage_path:'u/x/brand/c1/logo-blanc.png',version:1,rightsDetail:{use:'allowed'}},
 {id:'a3',kind:'photo',variant:'photo',storage_path:'u/x/brand/c1/devanture.jpg',version:1,rightsDetail:{use:'allowed',consent:'na'}},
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

const Analyser=require('../assets/brief-analyser.js');

test('explicit template choice reconciles analyser lines, unrelated services stay',()=>{
 const r=B.composePrompt('flyer promo et affiche',kit,client,assets,
  {templateId:'flyer-recto-verso'});
 assert.ok(r.lines.some(l=>l.id==='mkt.print.flyer-recto-verso'&&l.price===250));
 assert.ok(!r.lines.some(l=>l.id.startsWith('mkt.print.flyer-recto.')||
  l.id==='mkt.print.flyer-recto'));
 assert.ok(r.lines.some(l=>l.id==='mkt.print.affiche'));
 assert.equal(r.totals.once,450);
});

test('selected template is priced alongside other services unless excluded/absorbed',()=>{
 const r=B.composePrompt('story et affiche',kit,client,assets);
 assert.ok(r.lines.some(l=>l.id==='mkt.social.pack-posts'));
 assert.ok(r.lines.some(l=>l.id==='mkt.print.affiche'));
 assert.equal(r.totals.once,350);
 const pack=B.composePrompt('flyer et logo et fiche google business',kit,client,assets);
 assert.ok(pack.lines.some(l=>l.id==='mkt.pack.lancement'));
 assert.ok(!pack.lines.some(l=>l.id.startsWith('mkt.print.flyer')));
 const def=B.composePrompt('affiche',kit,client,assets,
  {templateId:'flyer-recto',ensureTemplate:false});
 assert.ok(!def.lines.some(l=>l.id.startsWith('mkt.print.flyer')));
});

test('plural template names are recognised',()=>{
 assert.equal(B.detectTemplate('3 posts pour la rentrée'),'post');
 assert.equal(B.detectTemplate('cartes de visite'),'carte-visite');
 assert.equal(B.detectTemplate('stories promo'),'story');
 assert.equal(B.detectTemplate('flyers promo'),'flyer-recto');
 const r=B.composePrompt('cartes de visite',kit,client,assets);
 assert.ok(r.lines.some(l=>l.id==='mkt.print.carte-visite'&&l.price===100));
});

test('owner price overrides reach the template fallback line',()=>{
 const r=B.composePrompt('story promo',kit,client,assets,
  {overrides:{'mkt.social.pack-posts':{price:99,label:'Pack maison',unit:'forfait'}}});
 const line=r.lines.find(l=>l.id==='mkt.social.pack-posts');
 assert.equal(line.price,99);assert.equal(line.label,'Pack maison');
 assert.equal(r.totals.once,99);
});

test('composed brief pasted into the calculator never re-bills the kit logo',()=>{
 const r=B.composePrompt('flyer promo',kit,client,assets);
 const pasted=Analyser.analyse(r.brief);
 assert.ok(pasted.lines.some(l=>l.id.startsWith('mkt.print.flyer-recto')));
 assert.ok(!pasted.lines.some(l=>l.include&&l.id==='mkt.identite.logo'));
 assert.ok(pasted.excluded.some(x=>x.id==='mkt.identite.logo'&&x.state==='provided'));
 /* …but an actual logo request in the prompt is still priced. */
 const wanted=Analyser.analyse('flyer et nouveau logo\n'+
  'Kit de marque : Logo déjà fourni (principal)');
 assert.ok(wanted.lines.some(l=>l.include&&l.id==='mkt.identite.logo'));
});

test('contrast fallback, full percentage, primary colour requirement',()=>{
 assert.deepEqual(B.readableOn('#777777'),{ink:'#000000',ratio:4.69,ok:true});
 assert.equal(B.readableOn('#7a3b12').ink,'#ffffff');
 const d=B.templateDraft('flyer-recto',kit,client,assets,'flyer 100% bio');
 assert.equal(d.offer,'100%');assert.match(d.headline,/^100%/);
 assert.equal(B.kitAnswers({colours:{accent:'#111111',background:'#ffffff'}},[]).colours,false);
 assert.equal(B.kitAnswers({colours:{primary:'#111111'}},[]).colours,true);
 const qs=B.filterQuestions(['Quelles couleurs de marque utiliser ?'],
  {identity:{},colours:{accent:'#111111',background:'#ffffff'}},[]);
 assert.equal(qs.length,1);
});

test('compound questions keep exactly their unanswered parts',()=>{
 const logoOnly=B.filterQuestions(['Textes, logo et photos : déjà prêts ?'],
  {identity:{}},[{kind:'logo',storage_path:'x/logo.png'}]);
 assert.deepEqual(logoOnly,['Textes, photos : déjà prêts ? (logo du kit ✓)']);
 const textPhoto=B.filterQuestions(['Textes, logo et photos : déjà prêts ?'],
  {identity:{services:'Pain'}},[{kind:'photo',storage_path:'x/p.jpg',rightsDetail:{use:'allowed',consent:'na'}}]);
 assert.deepEqual(textPhoto,['logo : déjà prêts ?']);
 const socials=B.filterQuestions(
  ['Quelles plateformes, qui fournit photos/vidéos, et qui valide les publications ?'],
  {identity:{},socials:{instagram:'https://instagram.com/x'}},[]);
 assert.deepEqual(socials,['Qui fournit photos/vidéos, et qui valide les publications ?']);
});

test('remaining questions have English wording',()=>{
 const r=B.composePrompt('flyer promo',{identity:{}},{nom:'X'},[]);
 assert.equal(r.questionsEn.length,r.questions.length);
 assert.ok(r.questionsEn.every(q=>!/[éèêàç]|Quel|Quelle|Aucun/.test(q)),r.questionsEn.join(' | '));
});

test('BK3 review wiring: prices, explicit picker, bridge guards, provenance, summary',()=>{
 const ui=read('admin/brand-kit-bk3-ui.js');
 const dossier=read('admin/dossier-brandkit.js');
 const store=read('admin/brand-kit-store.js');
 const devis=read('admin/devis.html');
 const summary=read('supabase/functions/yourloyalty-summary/index.ts');
 assert.match(ui,/price_blocks/);assert.match(ui,/mergeOverrides/);
 assert.match(ui,/templateExplicit/);assert.match(ui,/ensureTemplate/);
 assert.match(ui,/!f\.shopValue\?' disabled'/);
 assert.match(ui,/FIELD_EN/);assert.match(ui,/questionsEn/);
 assert.match(ui,/devis\.html\?brief=1&new=1&client=/);
 assert.match(ui,/Champs appliqués au kit/);
 assert.match(ui,/onBridgeConfirmed/);
 assert.match(dossier,/u\.label\|\|u\.template/);
 assert.match(dossier,/origin=\{kitId:kitState\.kitId/);
 assert.match(dossier,/matchedShop/);
 assert.match(dossier,/dzoft:loyalty-attention/);
 assert.match(store,/recordBridgeProposal/);
 assert.match(store,/brand_bridge_proposals/);
 assert.match(store,/!use\.assetId\|\|a\.id===use\.assetId/);
 assert.match(devis,/BRIEF_NEW/);
 assert.match(summary,/address_line: text\(s\?\.\address_line, 120\)/);
 assert.match(summary,/opening_hours: text\(s\?\.\opening_hours, 300\)/);
});
