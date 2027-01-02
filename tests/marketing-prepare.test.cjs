'use strict';
/* « Préparer depuis un projet existant » (23 Dec 2026, Roland's request). Invented data only. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const src=read('admin/marketing-prepare.js');
const ctx={document:{documentElement:{lang:'fr'}},console};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);
const P=ctx.DzoftMarketingPrepare,plain=x=>JSON.parse(JSON.stringify(x));
const blocks=[{label:'Vidéo de présentation',price:250},{label:'Flyer recto',price:150},{label:'Flyer recto verso',price:250},{label:'Plan marketing',price:300},{label:'Gestion des réseaux sociaux',price:300,unit:'mois'}];
const project={id:'p1',numero:'D-TEST-1',client_id:'c1',accepted_at:'2026-11-02T10:00:00Z',steps:[{done:true}],data:{f:{cname:'Mauvaise version'},lines:[]},
 accepted_data:{f:{cname:'Camille Exemple',caddr:'2 rue Fictive',myaddr:'1 rue Inventée',desc:'Appli de Camille Exemple, 06 11 22 33 44, camille@example.com : réserver un créneau et payer 99 €.'},lines:[{h:1,l:'Application mobile'},{l:'Écrans',q:1,p:500}]}};
const make=(services,blk,pick)=>plain(P.draft({...(pick||{}),project,client:{nom:'Camille Exemple',email:'camille@example.com',phone:'+33 6 11 22 33 44'},services,blocks:blk||blocks,summary:'Résumé',number:'D-TEST-2',now:new Date('2026-12-23T12:00:00Z')}));

test('the draft follows the Catalogue, the payment rule and the usual exclusions',()=>{
 const v=make(['video']);
 assert.equal(v.total,250);assert.equal(v.source_quote_id,'p1');assert.equal(v.data.f.deppct,'100');assert.equal(v.data.f.novat,true);
 assert.deepEqual(Object.keys(v).sort(),['client_id','data','lead_id','numero','source_quote_id','total'],'never shared, sent, signed or invoiced');
 const both=make(['video','plan']);assert.equal(both.total,550);assert.equal(both.data.f.deppct,'50');
 assert.equal(make(['flyer1']).data.f.excl,'L’impression des flyers et les frais d’envoi');
 const s=make(['social']);assert.equal(s.total,0);assert.equal(s.data.lines[0].u,'mois');assert.equal(s.data.f.depauto,false);assert.match(s.data.f.pay,/chaque mois/);
 assert.equal(make(['video'],[{label:'Vidéo de présentation',price:500}]).total,500,'a price changed in the Catalogue is followed');
 assert.throws(()=>make(['video'],[]),/Catalogue/,'no invented price');
});
test('the sentences and the payment rule are those of the quote editor',()=>{
 const ed=read('admin/devis.html');
 for(const s of ['Deux séries de corrections avant le fichier final ; aucune après sa remise','Toute modification après la remise du fichier final (nouveau devis)','L’impression des flyers et les frais d’envoi','Le budget publicitaire (payé directement aux plateformes)','Virement bancaire ; paiement intégral avant le démarrage','Virement bancaire ; 50 % avant le démarrage, solde à la livraison'])
  {assert.ok(src.includes(s),s);assert.ok(ed.includes(s),s);}
 assert.equal(P.payment(499.99).pct,'100');assert.equal(P.payment(500).pct,'50');
});
test('the video direction uses fixed phrases only: no client text, name, contact or figure',()=>{
 for(const en of [false,true]){
  const t=P.videoDirection(project,en);
  for(const x of ['Camille','Exemple','06 11','@','99','Fictive','Inventée','D-TEST'])assert.ok(!t.includes(x),x);
 }
 assert.match(P.videoDirection(project,false),/une application mobile[\s\S]*créneau/);
 assert.match(P.videoDirection({data:{}},true),/a digital product/,'an empty project still gives a usable text');
});
test('the summary uses the signed version, without e-mail or phone',()=>{
 const s=P.summary(project);
 assert.match(s,/^Projet concerné : Application mobile \(devis D-TEST-1, signé le 2 novembre 2026\)\./);
 assert.doesNotMatch(s,/@|06 11/);
});
test('the new number counts quotes in the bin; the message follows the client’s language',()=>{
 assert.equal(P.nextNumber([{numero:'D-2026-001'},{numero:'D-2026-007',deleted_at:'x'},{numero:'D-2025-090'}],2026),'D-2026-008');
 assert.match(P.message({lang:'en',name:'Sam Example',services:['flyer2']}),/^Hello Sam,[\s\S]*a flyer/);
 assert.match(P.message({name:'Camille Exemple',services:['video','social']}),/une vidéo de présentation et la gestion de vos réseaux sociaux/);
});
test('two writes only (the new draft, the private direction), and the link never reaches the client',()=>{
 assert.deepEqual([...src.matchAll(/sb\.(insert|update|remove|rpc|fn)\(/g)].map(m=>m[1]).sort(),['insert','insert','update'],'draft insert + brief_snapshot-column fallback + private direction');
 assert.match(src,/sb\.update\('quotes',H\.quote\.id,\{video_direction:keep\}\)/,'the direction alone, on the new quote');
 assert.doesNotMatch(read('admin/linked-quotes.js'),/sb\.(insert|update|remove|rpc|fn)\(/);
 for(const page of ['espace/index.html','admin/devis.html','assets/dzoft-documents.js'])assert.doesNotMatch(read(page),/video_direction/,page);
 assert.doesNotMatch(read('espace/index.html'),/source_quote_id/);
 const sql=read('supabase/schema.sql'),i=sql.indexOf('function public.portal_data(');
 assert.doesNotMatch(sql.slice(i,sql.indexOf('$function$\n;',i)),/source_quote_id|video_direction/);
});
test('Catalogue: the base video is not offered twice, a monthly price is never a one-off',()=>{
 const Q=require('../assets/quote-pricing.js');
 const r=Q.analyze('gestion des reseaux sociaux','video',[{label:'Gestion des réseaux sociaux',price:300,unit:'mois',words:['reseaux sociaux']}]);
 assert.equal(r.extras[0].unit,'mois');
 assert.match(read('assets/quote-pricing.js'),/normalize\(x\.label\)!==base/);
 assert.match(read('assets/change-requests.js'),/blocks=allBlocks\.filter\(function\(x\)\{return x\.unit!=='mois';\}\)/);
 assert.match(read('assets/change-requests.js'),/addBlocks\(fresh\)/,'saving a price from an extra keeps the monthly items');
});

test('only what is ticked goes into the quote: parts of the video and Catalogue options',()=>{
 const all=blocks.concat([{label:'Version verticale (Instagram, TikTok, Stories)',price:100},{label:'Vidéo animée jusqu’à 60 secondes',price:500}]);
 const names=v=>v.data.lines.filter(l=>!l.h).map(l=>l.l);
 const base=make(['video'],all);
 assert.deepEqual(names(base),['Script','Animation et montage','Musique libre de droits et deux séries de corrections'],'no option is ever added by itself');
 const v=make(['video'],all,{parts:['edit','music'],options:['vertical']});
 assert.deepEqual(names(v),['Animation et montage','Musique libre de droits et deux séries de corrections','Version verticale (Instagram, TikTok, Stories)']);
 assert.equal(v.total,290);assert.doesNotMatch(JSON.stringify(v.data.lines),/[Ss]cript/,'an unticked part is not described anywhere');
 const long=make(['video'],all,{options:['s60']});
 assert.equal(long.total,500,'the duration price is the total, not an add-on');assert.doesNotMatch(long.data.lines[0].s,/15 secondes/);
 assert.deepEqual(plain(P.videoFacts({data:long.data})),{seconds:60,vertical:false});
 assert.match(P.videoDirection(project,true,{seconds:60,vertical:true}),/^Create a 60-second[^\n]*9:16/);
 assert.throws(()=>make(['video'],all,{options:['voice']}),/Catalogue/);
 assert.deepEqual(names(make(['video','plan'],all,{parts:[],options:[]})),['Plan marketing'],'nothing ticked in the video: no empty title');
});
test('the parts of the video are those of the quote editor (single pricing catalogue)',()=>{
 const C=require('../assets/pricing-catalogue.js');
 const preset=C.presets().find(x=>x.id==='video.anim');
 assert.deepEqual(plain(P.parts.map(x=>[x.l,x.s,x.p])),plain(preset.parts.map(x=>[x.l,x.s,x.p])));
 assert.match(read('admin/devis.html'),/DzoftPricingCatalogue\.presets\(\)/);
 // Another price in the Catalogue: one line at that price, never parts that do not add up.
 assert.deepEqual(make(['video'],[{label:'Vidéo de présentation',price:500}]).data.lines.map(l=>[l.l,l.p]),[['Vidéo de présentation',500]]);
});
