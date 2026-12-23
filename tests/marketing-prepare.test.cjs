'use strict';
/* « Préparer depuis un projet existant » (23 Dec 2026, Roland's request). Invented data only. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const src=read('admin/marketing-prepare.js');
const ctx={document:{documentElement:{lang:'fr'}},console};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);
const P=ctx.DzoftMarketingPrepare,plain=x=>JSON.parse(JSON.stringify(x));
const blocks=[{label:'Vidéo de présentation',price:450},{label:'Flyer recto',price:150},{label:'Flyer recto verso',price:250},{label:'Plan marketing',price:300},{label:'Gestion des réseaux sociaux',price:300,unit:'mois'}];
const project={id:'p1',numero:'D-TEST-1',client_id:'c1',accepted_at:'2026-11-02T10:00:00Z',steps:[{done:true}],data:{f:{cname:'Mauvaise version'},lines:[]},
 accepted_data:{f:{cname:'Camille Exemple',caddr:'2 rue Fictive',myaddr:'1 rue Inventée',desc:'Appli de Camille Exemple, 06 11 22 33 44, camille@example.com : réserver un créneau et payer 99 €.'},lines:[{h:1,l:'Application mobile'},{l:'Écrans',q:1,p:500}]}};
const make=(services,blk)=>plain(P.draft({project,client:{nom:'Camille Exemple',email:'camille@example.com',phone:'+33 6 11 22 33 44'},services,blocks:blk||blocks,summary:'Résumé',number:'D-TEST-2',now:new Date('2026-12-23T12:00:00Z')}));

test('the draft follows the Catalogue, the payment rule and the usual exclusions',()=>{
 const v=make(['video']);
 assert.equal(v.total,450);assert.equal(v.source_quote_id,'p1');assert.equal(v.data.f.deppct,'100');assert.equal(v.data.f.novat,true);
 assert.deepEqual(Object.keys(v).sort(),['client_id','data','lead_id','numero','source_quote_id','total'],'never shared, sent, signed or invoiced');
 const both=make(['video','plan']);assert.equal(both.total,750);assert.equal(both.data.f.deppct,'50');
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
test('one write only (the new draft), and the link never reaches the client',()=>{
 assert.deepEqual([...src.matchAll(/sb\.(insert|update|remove|rpc|fn)\(/g)].map(m=>m[1]),['insert']);
 assert.doesNotMatch(read('admin/linked-quotes.js'),/sb\.(insert|update|remove|rpc|fn)\(/);
 assert.doesNotMatch(read('espace/index.html'),/source_quote_id/);
 const sql=read('supabase/schema.sql'),i=sql.indexOf('function public.portal_data(');
 assert.doesNotMatch(sql.slice(i,sql.indexOf('$function$\n;',i)),/source_quote_id/);
});
test('Catalogue: the base video is not offered twice, a monthly price is never a one-off',()=>{
 const Q=require('../assets/quote-pricing.js');
 const r=Q.analyze('gestion des reseaux sociaux','video',[{label:'Gestion des réseaux sociaux',price:300,unit:'mois',words:['reseaux sociaux']}]);
 assert.equal(r.extras[0].unit,'mois');
 assert.match(read('assets/quote-pricing.js'),/normalize\(x\.label\)!==base/);
 assert.match(read('assets/change-requests.js'),/blocks=allBlocks\.filter\(function\(x\)\{return x\.unit!=='mois';\}\)/);
 assert.match(read('assets/change-requests.js'),/addBlocks\(fresh\)/,'saving a price from an extra keeps the monthly items');
});
