// 23 Dec 2026: the contact line « e-mail · téléphone » of a quote. An e-mail with digits (name.75@…) was glued to the phone
// number (WhatsApp « 404 »), and the whole line was used as the e-mail recipient.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','admin/devis.html'),'utf8');
const a=html.indexOf('window.DzoftQuoteContact = function'),b=html.indexOf("$('b-mail').onclick",a);
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(html.slice(a,b),ctx);
const read=x=>({...ctx.window.DzoftQuoteContact(x)});
test('each button takes its own part of the contact line',()=>{
 const both={email:'name.75@example.com',phone:'33612345678'};
 assert.deepEqual(read('name.75@example.com · +33 6 12 34 56 78'),both);
 assert.deepEqual(read('06 12 34 56 78, name.75@example.com'),both);
 assert.deepEqual(read('+33 (0)6 12 34 56 78 / name.75@example.com'),both);
 assert.deepEqual(read('0033 6.12.34.56.78'),{email:'',phone:'33612345678'});
 assert.deepEqual(read('+44 7911 123456'),{email:'',phone:'447911123456'});
});
test('an e-mail alone never gives a phone number, and an empty line gives nothing',()=>{
 assert.deepEqual(read('name.0612345678@example.com'),{email:'name.0612345678@example.com',phone:''});
 assert.deepEqual(read(''),{email:'',phone:''});
 assert.deepEqual(read('75'),{email:'',phone:''});
});
