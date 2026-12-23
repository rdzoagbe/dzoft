const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const source=stripTypeScriptTypes(fs.readFileSync('supabase/functions/payment-reminder/index.ts','utf8').replace(/^import .*;$/m,'').replace(/export function/g,'function'));
let handler, lastBody=null, sent=0, records=[], owner=true, approved=true, paid=false, receipts=[];
const quote={id:'q',numero:'D-1',client_id:'c',shared:true,accepted_at:'2026-11-01',invoices:[{id:'i',num:'INV-1',n:'Acompte',amt:450}]};
function query(table){let insert=null,update=null;const api={select(){return api},eq(){return api},like(){return api},gte(){return api},order(){return api},limit(){return api},insert(v){insert=v;return api},update(v){update=v;return api},maybeSingle(){return api},then(resolve){let data=null,error=null;if(insert){if(records.length)error={message:'duplicate'};else records.push(insert);}else if(update){Object.assign(records[0],update);}else if(table==='quotes'){data={...quote,accepted_at:approved?quote.accepted_at:null,invoices:quote.invoices.map(x=>({...x,paid}))};}else if(table==='project_receipts')data=receipts;else if(table==='clients')data={user_id:'u1',id:'c',nom:'Test',email:'test@example.com',contact:'+33612345678'};else data=records;return Promise.resolve({data,error}).then(resolve)}};return api;}
vm.runInNewContext(source,{Response,TextEncoder,TextDecoder,Uint8Array,crypto,Date,console,btoa,createClient:()=>({auth:{getUser:async()=>({data:{user:{app_metadata:{dzoft_owner:owner}}}})},rpc:async()=>({data:owner}),from:query}),Deno:{env:{get:()=> 'test'},serve:fn=>handler=fn},fetch:async(_u,o)=>{sent++;lastBody=JSON.parse(o.body);return new Response('{}',{status:201})}});
async function call(action,extra={}){const r=await handler(new Request('https://test',{method:'POST',headers:{Authorization:'Bearer test'},body:JSON.stringify({action,quote_id:'q',invoice_id:'i',...extra})}));return {status:r.status,body:await r.json()};}
(async()=>{
 owner=false;assert.equal((await call('email')).status,403);assert.equal(sent,0);owner=true;
 approved=false;assert.equal((await call('email')).status,409);approved=true;
 paid=true;assert.equal((await call('email')).status,409);paid=false;
 const preview=await call('preview');assert.equal(preview.status,200);assert.match(preview.body.message,/450,00/);assert.equal(sent,0);
 const english=await call('preview',{lang:'en'});assert.match(english.body.message,/Hello Test/);assert.match(english.body.message,/450.00/);
 receipts=[{invoice_id:'i',amount:200}];const partial=await call('preview');assert.match(partial.body.message,/250,00/);assert.doesNotMatch(partial.body.message,/450,00/);receipts=[];
 const email=await call('email');assert.equal(email.status,200);assert.equal(sent,1);assert.equal(records[0].ok,true);
 assert.equal((await call('email')).status,409);assert.equal(sent,1);
 assert.equal(lastBody.cc,undefined);assert.equal(records[0].recipient,'test@example.com');
 records=[];assert.equal((await call('email',{cc:'not-an-address'})).status,400);assert.equal((await call('email',{cc:'a@b.fr, c@d.fr'})).status,400);assert.equal((await call('email',{cc:'TEST@example.com'})).status,400);assert.equal(sent,1);assert.equal(records.length,0);
 const copy=await call('email',{cc:'second@example.org'});assert.equal(copy.status,200);assert.equal(sent,2);assert.deepEqual(lastBody.to.map(x=>x.email),['test@example.com']);assert.deepEqual(lastBody.cc.map(x=>x.email),['second@example.org']);assert.equal(records[0].recipient,'test@example.com, copie : second@example.org');
 records=[];const wa=await call('whatsapp',{cc:'second@example.org'});assert.equal(wa.status,200);assert.match(wa.body.url,/^https:\/\/wa.me\/33612345678\?text=/);assert.equal(wa.body.status,'prepared');assert.equal(sent,2);assert.equal(records[0].recipient,'33612345678');
 records=[];assert.equal((await call('whatsapp',{phone:'invalid'})).status,400);
 // Balance invoice: Roland's wording of 15 Dec 2026, filled from the client's own records.
 records=[];quote.invoices=[{id:'i',num:'F-9',n:'Facture de solde',amt:700,basis:'final'}];quote.accepted_data={f:{pay:'Virement bancaire ; solde à la livraison',fix:'Gratuites pendant 1 mois après la livraison'}};quote.steps=[{k:'live',done:true,d:'2026-12-11'}];
 const bal=(await call('preview')).body.message;
 for(const part of ['Bonjour Test,','Votre projet est maintenant en production.','devis D-1 que vous avez signé (« solde à la livraison »)','la facture de solde n° F-9, d’un montant de 700,00 €','identifiants, code source et cession des droits','pendant un mois après la livraison, soit jusqu’au 11 janvier 2027','devis complémentaire','avant le début des travaux','https://dzoft.com/espace/?projet=q&facture=i'])assert.ok(bal.includes(part),part);
 assert.doesNotMatch(bal,/maintenance|undefined|null|NaN/);
 quote.steps=[{k:'live',done:false,d:''}];const notLive=(await call('preview')).body.message;assert.doesNotMatch(notLive,/en production|jusqu’au/);assert.match(notLive,/pendant un mois après la livraison, tout défaut/);
 const typedDate=(await call('preview',{delivered:'2026-12-11'})).body;assert.match(typedDate.message,/Votre projet est maintenant en production\./);assert.match(typedDate.message,/soit jusqu’au 11 janvier 2027/);assert.equal(typedDate.delivery,'2026-12-11');assert.equal(typedDate.delivery_recorded,false);assert.equal(typedDate.balance,true);
 assert.doesNotMatch((await call('preview',{delivered:'11/12/2026'})).body.message,/jusqu’au/);assert.equal(notLive.includes('jusqu’au'),false);
 quote.steps=[{k:'live',done:true,d:''}];const tickedNoDate=(await call('preview')).body;assert.match(tickedNoDate.message,/en production/);assert.doesNotMatch(tickedNoDate.message,/jusqu’au/);assert.equal(tickedNoDate.delivery,'');
 quote.steps=[{k:'live',done:true,d:'2026-12-11'}];const rec=(await call('preview')).body;assert.equal(rec.delivery_recorded,true);assert.equal(rec.delivery,'2026-12-11');assert.match((await call('preview',{delivered:'2026-12-20'})).body.message,/jusqu’au 20 janvier 2027/);quote.steps=[{k:'live',done:false,d:''}];
 quote.accepted_data={f:{pay:'Virement',fix:''}};const bare=(await call('preview')).body.message;assert.doesNotMatch(bare,/solde à la livraison/);assert.match(bare,/pendant la période de corrections indiquée sur votre devis/);
 quote.accepted_data={f:{pay:'solde à la livraison',fix:'Gratuites pendant 3 mois'}};quote.steps=[{k:'live',done:true,d:'2026-11-30'}];receipts=[{invoice_id:'i',amount:200}];
 const part2=(await call('preview')).body.message;assert.match(part2,/sur laquelle il reste 500,00 € à payer/);assert.match(part2,/pendant 3 mois après la livraison, soit jusqu’au 28 février 2027/);
 const balEn=(await call('preview',{lang:'en'})).body.message;assert.match(balEn,/Hello Test,/);assert.match(balEn,/with 500\.00 € still due/);assert.match(balEn,/for 3 months after delivery, until 28 February 2027/);assert.doesNotMatch(balEn,/undefined|null|NaN/);receipts=[];
 const sentBal=await call('email');assert.equal(sentBal.status,200);assert.ok(lastBody.textContent.includes('Dès réception du règlement'));assert.ok(lastBody.htmlContent.includes('white-space:pre-wrap'));
 const custom=(records=[],await call('email',{message:'Texte modifié par Roland'}));assert.equal(custom.status,200);assert.ok(lastBody.textContent.startsWith('Texte modifié par Roland'));
 // 23 Dec 2026: with an archived PDF the text says it is attached and that the client area has it too; never without one.
 {const keep=quote.invoices,file='u/u1/factures/q/i.pdf';
  for(const basis of ['final','deposit'])for(const lang of ['fr','en']){
   quote.invoices=[{id:'i',num:'F-9',n:'Facture',amt:700,basis,file}];
   const y=(await call('preview',{lang})).body;assert.match(y.message,lang==='en'?/attached as a PDF\. You can also find it in your client area/:/en pièce jointe \(PDF\)\. Vous pouvez aussi la retrouver dans votre espace client/);assert.match(y.message,/https:\/\/dzoft\.com\/espace\/\?projet=q&facture=i/);assert.equal(JSON.stringify(y.pdf),JSON.stringify({path:file,name:'F-9.pdf'}));
   for(const bad of ['','u/other/factures/q/i.pdf','u/u1/factures/q/../x.pdf']){quote.invoices=[{id:'i',num:'F-9',n:'Facture',amt:700,basis,file:bad}];const no=(await call('preview',{lang})).body;assert.equal(no.pdf,null);assert.equal(no.has_pdf,false);assert.doesNotMatch(no.message,/pièce jointe|attached/);}
  }quote.invoices=keep;}
 // An ordinary invoice keeps the short reminder.
 quote.invoices=[{id:'i',num:'F-8',n:'Facture d’acompte',amt:450}];assert.match((await call('preview')).body.message,/petit rappel concernant Facture d’acompte n° F-8/);
 records=[];quote.invoices=[];quote.accepted_total=1500;quote.accepted_data={f:{deppct:'30'}};quote.steps=[{k:'deposit',done:false}];
 const deposit=await call('preview',{invoice_id:'deposit',lang:'en'});assert.equal(deposit.status,200);assert.match(deposit.body.message,/450.00/);assert.match(deposit.body.message,/start your project/);assert.equal(deposit.body.deposit_only,true);assert.doesNotMatch(deposit.body.link,/facture=/);
 quote.steps[0].done=true;assert.equal((await call('preview',{invoice_id:'deposit'})).status,409);
 console.log('PASS: owner authorization, accepted/unpaid invoice guards, preview without sending, email dispatch and audit, duplicate prevention, optional copy address (validated, logged, never the main address twice), WhatsApp preparation and phone validation, balance-invoice wording built from the client’s records (FR/EN, with and without a delivery date, partial payment), still editable before sending. All services mocked; no real messages sent.');
})().catch(e=>{console.error(e);process.exitCode=1});
