const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../admin/suivi.html'),'utf8');
const start=source.indexOf('function sendInvoiceDialog(x, fresh){');
const end=source.indexOf('function mailInvoice(x, b){',start);
const dialog=source.slice(start,end);
test('invoice dialog sends only on « Envoyer », and never queues, marks sent, or writes invoices',()=>{
 assert.ok(start>0&&end>start);
 assert.match(dialog,/data-outlook/);
 assert.match(dialog,/data-wa-open/);
 assert.match(dialog,/data-pdf/);
 assert.match(dialog,/data-recipient/);
 assert.match(dialog,/data-subject/);
 assert.match(dialog,/openHotmail\(f\.to,f\.subject,f\.message\)/);
 assert.match(dialog,/wa\.me/);
 assert.match(dialog,/sb\.files\.link\(x\.file,true\)/);
 assert.doesNotMatch(dialog,/mailInvoice\(|sb\.rpc\(|save\(|emailAt\s*=|attachPdf\s*=|process-notification-outbox/);
 // One server call, inside the « Envoyer » button and after its question.
 assert.equal((dialog.match(/sb\.fn\(/g)||[]).length,1);
 assert.match(dialog,/\[data-send\]'\)\.onclick=function\(\)\{[\s\S]*?if\(!confirm\([\s\S]*?sb\.fn\('send-invoice'/);
});
test('invoice buttons route through the manual send dialog, not the automatic mail queue',()=>{
 assert.match(source,/data-a="invoice-send"/);
 assert.match(source,/b\.dataset\.a === 'invoice-email'\) return sendInvoiceDialog\(x, false\)/);
 assert.match(source,/b\.dataset\.a === 'invoice-send'\) return sendInvoiceDialog\(x, false\)/);
 assert.match(source,/Envoyer la facture \(PDF\)/);
});
test('Outlook draft uses saved client email, asks for explicit send, and cannot auto-attach PDF',()=>{
 assert.match(source,/var recipient=mailTo\(\)/);
 assert.match(source,/https:\/\/outlook\.live\.com\/mail\/0\/deeplink\/compose\?to=/);
 assert.match(dialog,/joignez le PDF vous-même/);
 assert.match(dialog,/DZOFT ne sait pas si vous avez envoyé le message/);
 const scripts=[...source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
 for(const m of scripts)if(m[1].trim())new vm.Script(m[1]);
});
