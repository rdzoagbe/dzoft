'use strict';
/* Brief-to-quote calculator Phase A+B (29 Dec 2026, approved decisions + approved mockup).
   Single price source, deterministic FR/EN analysis, negation guard, dedupe, pack absorption,
   monthly always separate from the deposit. Invented briefs only (the mockup examples). */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const C=require('../assets/pricing-catalogue.js');
const A=require('../assets/brief-analyser.js');
const E=require('../assets/dzoft-estimate.js');
const Q=require('../assets/quote-pricing.js');

const BRIEF_A="Bonjour, je veux une application mobile pour mon salon de coiffure, sur Android et iPhone. Les clients doivent pouvoir créer un compte, réserver un créneau en ligne, recevoir un rappel avant le rendez-vous et payer un acompte par carte. J'aimerais aussi un espace pour gérer mes horaires et mes services. Le logo existe déjà, mais pas les écrans. Idéalement, lancement avant la rentrée. Ah, et peut-être un jour un programme de fidélité, mais pas pour le lancement.";
const BRIEF_B="Bonjour, pour le lancement de mon produit, je voudrais une vidéo 3D de présentation d'environ 45 secondes. On voit le produit tourner, s'ouvrir, puis les trois fonctions principales apparaître avec du texte à l'écran. Il faut une voix off en français et une version verticale pour Instagram et TikTok. Nous avons le logo et les couleurs, mais pas le modèle 3D du produit. La vidéo doit donner envie de découvrir le projet sur notre site.";
const BRIEF_C="Bonjour, j'ouvre ma boulangerie le mois prochain et il me faut tout le lancement : un logo et des couleurs, des flyers recto verso à distribuer dans le quartier, une page Instagram avec des publications régulières, ma fiche Google pour qu'on me trouve, une courte vidéo de présentation pour les réseaux, et une carte de fidélité pour les habitués. Plus tard peut-être un photographe et de la publicité Instagram, mais pas tout de suite. Je n'ai encore ni textes ni photos des produits.";

test('mockup example A: app Android+iOS = 4 850 € + 50 €/month, loyalty deferred, logo provided',()=>{
 const r=A.analyse(BRIEF_A);
 assert.equal(r.totals.once,4850);
 assert.equal(r.totals.monthly,50);
 assert.equal(r.totals.deposit,2425,'deposit is half the one-off, monthly excluded');
 assert.ok(r.excluded.some(x=>x.id==='mkt.fidelite.setup'&&x.state==='deferred'),'« pas pour le lancement » is not sold');
 assert.ok(r.excluded.some(x=>x.id==='mkt.identite.logo'&&x.state==='provided'),'existing logo is not sold');
 assert.ok(!r.lines.some(l=>l.include&&l.id==='mkt.fidelite.setup'));
 assert.ok(r.lines.every(l=>!l.include||l.evidence||l.id==='care.app'),'every priced line cites the brief');
 assert.ok(r.questions.length>=3);
 assert.ok(r.unmatched.length>=1,'unmatched text stays visible');
});

test('mockup example B: 3D video 45 s + voice + vertical = 2 030 €, internal range from the approved model',()=>{
 const r=A.analyse(BRIEF_B);
 assert.equal(r.totals.once,2030);
 assert.equal(r.totals.monthly,0);
 assert.equal(r.totals.low,900+400+150+100,'900–1 500 + one 400–700 tranche + voice + vertical');
 assert.equal(r.totals.high,1500+700+150+100);
 assert.ok(r.excluded.some(x=>x.id==='mkt.identite.logo'),'provided logo not sold');
 assert.ok(!r.lines.some(l=>l.include&&/^video\.anim/.test(l.id)),'3D XOR animated for one deliverable');
});

test('mockup example C: marketing launch = 1 330 € + 300 €/month (15 s video at the 2 Jan 2027 ladder), pack absorbs, photo/ads sur devis',()=>{
 const r=A.analyse(BRIEF_C);
 assert.equal(r.totals.once,1330);
 assert.equal(r.totals.monthly,300);
 assert.equal(r.totals.deposit,665);
 const pack=r.lines.find(l=>l.id==='mkt.pack.lancement');
 assert.ok(pack&&pack.include&&pack.price===890);
 for(const id of ['mkt.identite.logo','mkt.seo.google-business','mkt.social.profils'])
  assert.equal(r.lines.find(l=>l.id===id).include,false,id+' absorbed by the pack, never billed twice');
 assert.ok(r.lines.filter(l=>l.id.startsWith('mkt.print.flyer-recto-verso.part')).every(l=>!l.include),'flyer parts absorbed too');
 assert.ok(r.excluded.some(x=>x.id==='mkt.photo.shooting'),'photo deferred, not priced');
 assert.ok(r.excluded.some(x=>x.id==='mkt.pub.setup'),'ads deferred, not priced');
 assert.match(r.payment,/engagement minimum 3 mois/);
 assert.ok(r.exclusions.some(x=>/impression/i.test(x)),'printing excluded in writing');
});

test('negation: « pas de paiement » and « sans réseaux sociaux » sell nothing',()=>{
 const r=A.analyse("Je veux un site vitrine, pas de paiement en ligne, sans réseaux sociaux.");
 assert.ok(!r.lines.some(l=>l.include&&(l.id==='opt.pay'||l.id==='opt.inapp')));
 assert.ok(!r.lines.some(l=>l.include&&l.id==='mkt.social.gestion'));
 assert.ok(r.excluded.some(x=>x.state==='negated'));
 const q=Q.analyze('pas de paiement en ligne','site',Q.catalogueBlocks([]));
 assert.ok(!q.extras.some(x=>x.id==='opt.pay'),'old calculator has the same guard');
});

test('dedupe: preset + pack + keyword can never double-charge; flyer recto XOR recto-verso',()=>{
 const lines=A.dedupe([
  {id:'mkt.strategie.plan',label:'Plan marketing',qty:1,price:300,low:300,high:300,unit:'forfait',include:true},
  {id:'mkt.strategie.plan',label:'Plan marketing',qty:1,price:300,low:300,high:300,unit:'forfait',include:true},
  {id:'mkt.print.flyer-recto',label:'Flyer recto',qty:1,price:150,low:150,high:150,unit:'forfait',include:true},
  {id:'mkt.print.flyer-recto-verso',label:'Flyer recto verso',qty:1,price:250,low:250,high:250,unit:'forfait',include:true}
 ]);
 assert.equal(A.totalsFor(lines).once,550);
 const r=A.analyse('Il me faut un flyer recto et aussi un flyer recto verso, et 500 flyers à distribuer.');
 assert.equal(r.totals.once,250,'one flyer design; print quantity does not change the design price');
 const q=Q.analyze('flyer recto verso','marketing',Q.catalogueBlocks([]));
 assert.deepEqual(q.extras.map(x=>x.id),['mkt.print.flyer-recto-verso']);
});

test('monthly is always separate: never in the total, never in the deposit',()=>{
 const only=A.analyse('Je veux la gestion des réseaux sociaux, des publications régulières chaque mois.');
 assert.equal(only.totals.once,0);assert.equal(only.totals.monthly,300);assert.equal(only.totals.deposit,0);
 assert.match(only.payment,/mensuel uniquement/i);
 const mixed=A.totalsFor([
  {id:'x',qty:1,price:400,low:400,high:400,unit:'forfait',include:true},
  {id:'y',qty:1,price:300,low:300,high:300,unit:'mois',include:true}]);
 assert.equal(mixed.deposit,400,'under 500 € one-off: paid in full, monthly untouched');
 assert.match(A.paymentTerms(mixed,{social:true}),/engagement minimum 3 mois/);
});

test('FR/EN parity: the same brief in English prices the same lines',()=>{
 const en=A.analyse('Hello, I want a mobile app for my hair salon, on Android and iOS. Clients must create an account, book a slot online, receive a reminder before the appointment and pay a deposit by card. I also want an admin area to manage my schedule and services.');
 assert.equal(en.totals.once,4850);
 assert.equal(en.totals.monthly,50);
});

test('single price source: public, presets, admin and marketing-prepare agree',()=>{
 assert.equal(E.KINDS['Application mobile'].from,C.byId('base.mobile').price);
 assert.equal(E.KINDS.Marketing.options.find(o=>o.id==='social').low,300);
 assert.equal(E.KINDS.Marketing.options.find(o=>o.id==='social').month,true);
 for(const preset of C.presets().filter(p=>p.parts))
  assert.equal(preset.parts.reduce((n,x)=>n+x.p,0),C.byId(preset.id).price,preset.id+' parts = base price');
 assert.equal(C.byId('care.site').price,25);assert.equal(C.byId('care.app').price,50);
 assert.doesNotMatch(read('admin/suivi.html'),/quoteMonthly\(\) \|\| 15/,'no 15 € care default left');
 const blocks=Q.catalogueBlocks([{id:'mkt.print.flyer-recto',label:'Flyer renommé',price:175,unit:'forfait',words:['flyer']}]);
 assert.equal(blocks.find(b=>b.id==='mkt.print.flyer-recto').price,175,'owner override by stable id');
 assert.equal(blocks.filter(b=>b.id==='mkt.print.flyer-recto').length,1,'seed + override never duplicate');
});

test('renaming a catalogue label breaks nothing (marketing-prepare is id-keyed)',()=>{
 const src=read('admin/marketing-prepare.js');
 const ctx={document:{documentElement:{lang:'fr'}},console};ctx.window=ctx;
 vm.createContext(ctx);
 vm.runInContext(read('assets/pricing-catalogue.js'),ctx);
 vm.runInContext(src,ctx);
 const P=ctx.DzoftMarketingPrepare;
 const project={id:'p1',numero:'D-TEST-1',client_id:'c1',accepted_at:'2026-11-02T10:00:00Z',steps:[],
  data:{f:{},lines:[]},accepted_data:{f:{},lines:[{h:1,l:'Site vitrine'}]}};
 const renamed=[{id:'mkt.print.flyer-recto',label:'Tract une face',price:160},
                {id:'video.voice',label:'Voix renommée',price:150}];
 const draft=P.draft({project,client:{nom:'Exemple'},services:['flyer1'],blocks:renamed,summary:'S',number:'D-TEST-2',now:new Date('2026-12-29T12:00:00Z')});
 assert.equal(draft.total,160,'renamed label, same id, owner price followed');
 const missing=P.draft({project,client:{nom:'Exemple'},services:['plan'],blocks:[],summary:'S',number:'D-TEST-3',now:new Date('2026-12-29T12:00:00Z')});
 assert.equal(missing.total,300,'catalogue fallback instead of throwing');
});

test('sur devis families are flagged, never auto-priced; vague brief asks questions first',()=>{
 const r=A.analyse('Je veux un shooting photo de mon commerce et de la publicité Instagram.');
 assert.ok(r.lines.filter(l=>l.surDevis).length>=2);
 assert.equal(r.totals.once,0);
 const vague=A.analyse('Bonjour, je veux quelque chose pour mon activité, on verra ensemble.');
 assert.equal(vague.vague,true);
 assert.ok(vague.questions.length>=1);
 assert.match(A.questionsText(vague,'fr','Exemple'),/précisions/);
 assert.match(A.questionsText(vague,'en','Example'),/details/);
});

test('admin wiring: tabs, choice dialog, quick action, review modal, cancel paths, no auto-send',()=>{
 const index=read('admin/index.html'),devis=read('admin/devis.html'),panel=read('admin/brief-quote.js');
 for(const s of ['Liste des devis','Nouveau devis','Catalogue de prix','Depuis un brief','Depuis un modèle','Manuel',
   'Nouveau devis depuis un brief','id="q-new-choice"','id="sd-quick-brief"'])
  assert.ok(index.includes(s),s);
 assert.match(index,/value="cancel"[^>]*formnovalidate>Annuler/,'cancel creates nothing (#59)');
 assert.match(devis,/id="b-brief"/);assert.match(devis,/id="brief-quote"/);
 assert.match(devis,/pricing-catalogue\.js\?v=20270102/);
 assert.match(panel,/data-bq-review/,'mandatory review modal');
 assert.match(panel,/Retour à la révision/,'back path (#59)');
 assert.match(panel,/Annuler sans rien changer/,'cancel path (#59)');
 assert.doesNotMatch(panel,/sb\.insert|sb\.update|sb\.rpc|fetch\(/,'the panel never saves or sends by itself');
 assert.doesNotMatch(read('assets/brief-analyser.js'),/fetch\(|sb\.|localStorage/,'analysis is local and deterministic');
 new vm.Script(panel);new vm.Script(read('assets/brief-analyser.js'));new vm.Script(read('assets/pricing-catalogue.js'));
 const scripts=Array.from(devis.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g));
 for(const m of scripts){if(m[1].trim())new vm.Script(m[1]);}
});

test('catalogue page: label and unit editable, stable id kept',()=>{
 const src=read('assets/change-requests.js');
 assert.match(src,/data-block-label/);assert.match(src,/data-block-unit/);assert.match(src,/data-new-block-unit/);
 assert.match(src,/mergeOverrides\(stored\)/,'seeded from the versioned catalogue');
 assert.match(src,/Object\.assign\(\{\},bl,\{/,'saving keeps the stable id');
});

test('review fixes: clause guards, overrides, explicit pack, priced sur-devis, English questions',()=>{
 const a=A.analyse("J'ai déjà un logo, je veux un site vitrine.");
 assert.ok(a.totals.once>0,'site priced despite provided logo');
 const b=A.analyse('Je veux un site vitrine, le paiement en ligne viendra plus tard.');
 assert.ok(b.lines.some(l=>l.id.indexOf('base.site')===0&&l.include),'site kept, payment deferred');
 const flyer=A.analyse('Je veux un flyer recto.',{overrides:{'mkt.print.flyer-recto':{price:175}}});
 assert.equal(flyer.totals.once,175,'owner override reconciles component lines');
 const pack=A.analyse('Je veux un pack lancement.');
 assert.ok(pack.lines.some(l=>l.id==='mkt.pack.lancement'&&l.include));assert.equal(pack.totals.once,890);
 const monthlyPack=A.analyse('Je veux le marketing mensuel tout-en-un.');
 assert.ok(monthlyPack.totals.monthly>0,'monthly pack priced monthly');
 assert.equal(A.totalsFor([{id:'photo',qty:1,price:1000,low:1000,high:1000,unit:'forfait',include:true,surDevis:true}]).once,1000);
 const en=A.questionsText(A.analyse('I want a showcase website.'),'en','');
 assert.doesNotMatch(en,/Combien de pages/);assert.match(en,/How many pages/);
});

test('video ladder review fixes: editing keeps its price, pack absorbs base', () => {
  assert.equal(A.analyse('Editing my footage, 30 seconds.').totals.once, 300);
  assert.equal(A.analyse('Montage de mes vidéos, 60 secondes.').totals.once, 300);
  assert.equal(A.analyse('Vidéo animée. Pack vidéo lancement.').totals.once, 800);
});
