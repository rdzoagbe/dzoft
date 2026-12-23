const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const src=stripTypeScriptTypes(fs.readFileSync(path.join(__dirname,'../supabase/functions/send-invoice/index.ts'),'utf8').replace(/^import .*;$/m,'').replace(/export function/g,'function'));
const QID='0f1e2d3c-4b5a-4697-8877-665544332211',KEY='11111111-2222-4333-8444-555555555555';
function world(o={}){
 const w=Object.assign({owner:true,flag:true,rows:[],mails:[],brevo:201,pdf:'%PDF-1.4 test',file:'u/U1/factures/'+QID+'/i.pdf'},o);let handler;
 const table=name=>{let ins,upd;const api={select:()=>api,eq:()=>api,insert(v){ins=v;return api;},update(v){upd=v;return api;},
  maybeSingle:async()=>({data:name==='quotes'?{id:QID,client_id:'c',accepted_at:'2026-12-01',deleted_at:null,invoices:[{id:'i',num:'F-2026-0009',file:w.file}]}:{id:'c',nom:'Test',user_id:'U1'}}),
  then(ok){if(ins){if(w.rows.some(r=>r.id===ins.id))return ok({error:{code:'23505'}});w.rows.push({...ins});}if(upd)Object.assign(w.rows[w.rows.length-1],upd);return ok({error:null});}};return api;};
 vm.runInNewContext(src,{Response,Request,TextDecoder,Uint8Array,btoa,JSON,console,createClient:()=>({auth:{getUser:async()=>({data:{user:{app_metadata:{dzoft_owner:w.flag}}}})},rpc:async()=>({data:w.owner}),from:table,
   storage:{from:()=>({download:async p=>{w.downloaded=p;return w.pdf==null?{error:{}}:{data:new Blob([w.pdf])};}})}}),
  Deno:{env:{get:k=>k==='SENDER_EMAIL'?'owner@example.org':'test'},serve:h=>{handler=h;}},
  fetch:async(u,i)=>{if(w.brevo==='down')throw new Error('net');w.mails.push(JSON.parse(i.body));return new Response('{}',{status:w.brevo});}});
 w.call=async(extra={})=>{const r=await handler(new Request('https://t',{method:'POST',headers:{Authorization:'Bearer t'},body:JSON.stringify({quote_id:QID,invoice_id:'i',request_key:KEY,to:'client@example.org',subject:'Facture',message:'Bonjour,\n<b>x</b> https://dzoft.com/espace/?projet=1&facture=2',...extra})}));return {status:r.status,body:await r.json()};};
 return w;}
test('only the owner with the second factor can send',async()=>{
 for(const o of [{owner:false},{flag:false}]){const w=world(o);assert.equal((await w.call()).status,403);assert.equal(w.mails.length,0);assert.equal(w.rows.length,0);}
});
test('the archived PDF is attached, the text is the one given, the owner gets a hidden copy, the send is logged',async()=>{
 const w=world();const r=await w.call();assert.equal(r.status,200);assert.equal(r.body.ok,true);
 const m=w.mails[0];assert.equal(m.attachment.length,1);assert.equal(m.attachment[0].name,'F-2026-0009.pdf');assert.equal(atob(m.attachment[0].content),'%PDF-1.4 test');
 assert.deepEqual(m.to.map(x=>x.email),['client@example.org']);assert.deepEqual(m.bcc.map(x=>x.email),['owner@example.org']);assert.equal(m.cc,undefined);
 assert.match(m.textContent,/^Bonjour,\n/);assert.match(m.htmlContent,/Bonjour,<br>&lt;b&gt;x&lt;\/b&gt; <a href="https:\/\/dzoft\.com\/espace\/\?projet=1&amp;facture=2"/);
 assert.equal(w.rows[0].ok,true);assert.equal(w.rows[0].kind,'invoice_email');assert.equal(w.rows[0].ref,'invoice:'+QID+':i:email');
});
test('the same press can never send twice',async()=>{const w=world();await w.call();assert.equal((await w.call()).status,409);assert.equal(w.mails.length,1);});
test('no PDF, no e-mail',async()=>{
 for(const o of [{pdf:null},{pdf:'<html>'},{file:''},{file:'u/OTHER/factures/'+QID+'/i.pdf'},{file:'u/U1/factures/'+QID+'/../../x.pdf'}]){const w=world(o),r=await w.call();assert.ok(r.status>=400,JSON.stringify(o));assert.match(r.body.error,/Rien n’a été envoyé/);assert.equal(w.mails.length,0);assert.equal(w.rows.length,0);}
});
test('a wrong address or an empty message is refused; several addresses too',async()=>{
 for(const e of [{to:'x'},{to:'a@b.fr, c@d.fr'},{message:' '},{subject:''},{request_key:'1'}]){const w=world();assert.equal((await w.call(e)).status,400);assert.equal(w.mails.length,0);}
});
test('a refusal says nothing left; a lost answer does not claim it',async()=>{
 const a=world({brevo:400}),r=await a.call();assert.equal(r.status,502);assert.match(r.body.error,/Rien n’a été envoyé/);assert.equal(a.rows[0].ok,false);
 const b=world({brevo:'down'}),s=await b.call();assert.equal(s.status,502);assert.match(s.body.error,/peut-être parti/);assert.doesNotMatch(s.body.error,/Rien n’a été envoyé/);assert.equal(b.rows[0].ok,false);
});
