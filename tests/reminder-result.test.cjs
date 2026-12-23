const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/payment-reminder.js','utf8');
const body=source.split("box.querySelector('[data-send]').onclick=async function(){")[1].split('\n        };')[0];
async function scenario(email,wa,fail,cc,pdf){
 const saved=[];
 const close={disabled:false,textContent:''},popup={closed:false,location:{},close(){this.closed=true;}};
 const controls={'[data-email]':{checked:email},'[data-wa]':{checked:wa},'[data-phone]':{value:'+33612345678'},'[data-message]':{value:'Test message'},'[data-cc]':{value:cc||''},'[data-result]':{},'[data-outcome]':{focus(){}}};
 const box={innerHTML:'',querySelector:s=>controls[s]};let calls=[],sent=[];
 const ctx={box,busy:false,pdfFile:null,pdfReady:pdf==='bad'?Promise.reject(Error('x')):pdf?Promise.resolve(pdf):null,canShare:f=>!!(f&&f.share),savePdf:f=>saved.push(f.name),pendingPreview:null,dialog:{querySelector:()=>close,scrollTop:0,isConnected:true},p:{email:'test@example.com',pdf:pdf?{path:'x',name:'F-1.pdf'}:null},window:{open:()=>popup},t:(fr,en)=>en,en:()=>true,escape:String,errorText:()=> 'Service error',setTimeout,clearTimeout,Date,call:async (action,values)=>{calls.push(action);sent.push(values);if(action===fail)throw Error('failure');return action==='email'?{ok:true}:{ok:true,url:'https://wa.me/33612345678?text=test'};}};
 if(pdf==='bad')ctx.pdfReady.catch(()=>{});if(pdf&&pdf.share)ctx.pdfFile=pdf;vm.createContext(ctx);await vm.runInContext('(async function(){'+body+'})()',ctx);return {box,close,calls,sent,saved,popup};
}
(async()=>{
 let r=await scenario(true,false);assert.match(r.box.innerHTML,/Email submitted successfully/);assert.match(r.box.innerHTML,/Delivery to the client/);assert.equal(r.close.disabled,false);
 r=await scenario(true,false,'email');assert.match(r.box.innerHTML,/sending not confirmed/);assert.match(r.box.innerHTML,/role="alert"/);
 r=await scenario(true,true,'whatsapp');assert.match(r.box.innerHTML,/Email submitted successfully/);assert.match(r.box.innerHTML,/preparation not confirmed/);assert.deepEqual(r.calls,['email','whatsapp']);
 r=await scenario(true,false,null,'second@example.org');assert.match(r.box.innerHTML,/copy: second@example.org/);assert.equal(r.sent[0].cc,'second@example.org');
 r=await scenario(true,false,null,'not an address');assert.deepEqual(r.calls,[]);assert.match(r.box.querySelector('[data-result]').textContent,/copy address is not valid/);
 r=await scenario(true,false,null,'TEST@example.com');assert.deepEqual(r.calls,[]);
 r=await scenario(true,false);assert.equal(r.sent[0].cc,undefined);
 r=await scenario(false,true);assert.match(r.box.innerHTML,/WhatsApp: finish sending/);assert.doesNotMatch(r.box.innerHTML,/Email submitted/);
 // The PDF always goes with the reminder (23 Dec 2026): attached to the e-mail, downloaded for a computer, shared on a phone.
 assert.equal(r.sent[0].attach_pdf,undefined);
 r=await scenario(true,true,null,null,{name:'F-1.pdf'});assert.equal(r.sent[0].attach_pdf,true);assert.deepEqual(r.saved,['F-1.pdf']);assert.match(r.popup.location.href,/wa\.me/);assert.match(r.box.innerHTML,/in your downloads/);
 r=await scenario(false,true,null,null,{name:'F-1.pdf',share:true});assert.deepEqual(r.saved,[]);assert.equal(r.popup.location.href,undefined);assert.match(r.box.innerHTML,/data-share /);
 r=await scenario(false,true,null,null,'bad');assert.deepEqual(r.calls,[]);assert.match(r.box.innerHTML,/nothing was prepared/);assert.equal(r.popup.closed,true);
 console.log('PASS: email success, failure, mixed channel results, WhatsApp-only status, optional copy address (sent, shown, invalid or duplicate refused before any call), and enabled Done button; no live sends.');
})().catch(e=>{console.error(e);process.exitCode=1});
// 15 Dec 2026: the page translator rewrites text nodes and collapses their line breaks. The message box holds the text that
// is sent to the client, so it must be left alone (the reminder arrived as one block of text).
require('node:assert/strict').match(source,/<textarea data-message data-no-translate /,'the client message box is never rewritten by the translator');
// A new preview (delivery date, language, invoice) keeps the owner's choices and cannot be overtaken by a send.
require('node:assert/strict').match(source,/kept=q\('\[data-send\]'\)\?\{email:.*cc:.*wa:.*phone:/,'choices are kept across a new preview');
require('node:assert/strict').match(source,/if\(pendingPreview\)\{[\s\S]{0,260}await pendingPreview;/,'a send waits for the preview on its way, it is never dropped');
require('node:assert/strict').match(source,/if\(!dialog\.isConnected\|\|!box\.querySelector\('\[data-message\]'\)\)return;/,'no send after the window was closed');
require('node:assert/strict').match(source,/if\(fresh===false\)\{[^}]*return;\}/,'no send with a message that could not be updated');
require('node:assert/strict').match(source,/if\(turn!==previewTurn\)return true;/,'an older preview never overwrites a newer one');
require('node:assert/strict').doesNotMatch(source,/previewing/,'no flag that could leave the Send button dead');
