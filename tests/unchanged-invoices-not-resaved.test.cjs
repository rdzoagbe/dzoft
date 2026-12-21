// 14 Dec 2026: the project page must not send untouched invoices back to the server.
// The server stores amounts as « 350.00 », the browser would send « 350 », and the guard on paid invoices refused the save.
const test=require('node:test');
const assert=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','admin','suivi.html'),'utf8');

test('the page remembers the invoices as loaded and leaves them out of a save when unchanged',()=>{
  assert.match(html,/Q = r && r\[0\];\n      invoicesLoaded = JSON\.stringify\(\(Q && Q\.invoices\) \|\| \[\]\);/);
  assert.match(html,/if \(sentInvoices === invoicesLoaded && !invoiceSavesInFlight\) \{ row = Object\.assign\(\{\}, row\); delete row\.invoices; sentInvoices = null; \}/);
  // a real change is still sent, and becomes the new reference once the server accepted it
  assert.match(html,/then\(function\(\)\{ if \(counted\) \{ invoiceSavesInFlight--; invoicesLoaded = sentInvoices; \}/);
});

test('the same logic, run: unchanged → left out, changed → sent',()=>{
  const a=html.indexOf("  var invoicesLoaded = '[]', invoiceSavesInFlight = 0;"),b=html.indexOf('  // Private recipient used only to prepare a manual e-mail draft.');
  const sent=[];
  let release=[];
  const ctx={$:()=>({}),QID:'q',sb:{update:(t,id,row)=>{sent.push(row);return new Promise(r=>release.push(r));}},load(){},fail(){}};
  const fn=new Function('ctx','with(ctx){'+html.slice(a,b)+';return {save:save,set:function(v){invoicesLoaded=v;}};}')(ctx);
  const invoices=[{id:'a',amt:350,num:'F-1'}];
  fn.set(JSON.stringify(invoices));
  fn.save({steps:[],invoices:invoices});
  assert.deepStrictEqual(Object.keys(sent[0]),['steps']);
  fn.save({steps:[],invoices:[{id:'a',amt:350,num:'F-1',file:'x.pdf'}]});
  assert.deepStrictEqual(Object.keys(sent[1]),['steps','invoices']);
  // An edit is still being saved and the owner puts the original value back: the original must be sent too,
  // or the server would keep the edit while the page shows the original.
  fn.save({steps:[],invoices:invoices});
  assert.deepStrictEqual(Object.keys(sent[2]),['steps','invoices']);
});

test('linking a payment proposes the existing unpaid invoice first, never a new one by default', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'project-tracking.js'), 'utf8');
  const select = src.slice(src.indexOf('<select name="linkInvoice">'), src.indexOf('</select>', src.indexOf('<select name="linkInvoice">')));
  assert.ok(select.indexOf('invoiceOptions') < select.indexOf('value="auto"'), 'existing invoices are listed before « Générer »');
  assert.match(src, /candidates\.map\(function\(i,n\)\{return '<option value="'\+esc\(i\.id\)\+'"'\+\(n===0\?' selected':''\)/);
});
