const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const source=stripTypeScriptTypes(fs.readFileSync('supabase/functions/payment-reminder/index.ts','utf8').replace(/^import .*;$/m,'').replace(/export function/g,'function'));
let handler, lastBody=null, sent=0, records=[], owner=true, approved=true, paid=false, receipts=[];
const quote={id:'q',numero:'D-1',client_id:'c',shared:true,accepted_at:'2026-11-01',invoices:[{id:'i',num:'INV-1',n:'Acompte',amt:450}]};
function query(table){let insert=null,update=null;const api={select(){return api},eq(){return api},like(){return api},gte(){return api},order(){return api},limit(){return api},insert(v){insert=v;return api},update(v){update=v;return api},maybeSingle(){return api},then(resolve){let data=null,error=null;if(insert){if(records.length)error={message:'duplicate'};else records.push(insert);}else if(update){Object.assign(records[0],update);}else if(table==='quotes'){data={...quote,accepted_at:approved?quote.accepted_at:null,invoices:quote.invoices.map(x=>({...x,paid}))};}else if(table==='project_receipts')data=receipts;else if(table==='clients')data={id:'c',nom:'Test',email:'test@example.com',contact:'+33612345678'};else data=records;return Promise.resolve({data,error}).then(resolve)}};return api;}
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
 records=[];quote.invoices=[];quote.accepted_total=1500;quote.accepted_data={f:{deppct:'30'}};quote.steps=[{k:'deposit',done:false}];
 const deposit=await call('preview',{invoice_id:'deposit',lang:'en'});assert.equal(deposit.status,200);assert.match(deposit.body.message,/450.00/);assert.match(deposit.body.message,/start your project/);assert.equal(deposit.body.deposit_only,true);assert.doesNotMatch(deposit.body.link,/facture=/);
 quote.steps[0].done=true;assert.equal((await call('preview',{invoice_id:'deposit'})).status,409);
 console.log('PASS: owner authorization, accepted/unpaid invoice guards, preview without sending, email dispatch and audit, duplicate prevention, optional copy address (validated, logged, never the main address twice), WhatsApp preparation and phone validation. All services mocked; no real messages sent.');
})().catch(e=>{console.error(e);process.exitCode=1});
