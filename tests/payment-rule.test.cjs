// Payment rule for new quotes (owner's decision, 13 Dec 2026):
// under 500 € the whole price is paid before the start; from 500 €, half before and half at delivery.
// Quotes already signed keep the percentage they were signed with.
const test=require('node:test');
const assert=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('the rule gives 100 % under 500 € and 50 % from 500 €',()=>{
  const html=read('admin/devis.html');
  const a=html.indexOf('window.DzoftPaymentRule = function'),b=html.indexOf('var PRESETS = [');
  const ctx={window:{}};vm.createContext(ctx);vm.runInContext(html.slice(a,b),ctx);
  const rule=ctx.window.DzoftPaymentRule;
  assert.strictEqual(rule(300).pct,100);assert.strictEqual(rule(499.99).pct,100);
  assert.strictEqual(rule(500).pct,50);assert.strictEqual(rule(2000).pct,50);
  assert.strictEqual(rule(0).pct,50,'an empty quote does not announce a full payment');
  assert.match(rule(300).pay,/paiement intégral avant le démarrage/);
  assert.match(rule(600).pay,/50 % avant le démarrage, solde à la livraison/);
});

test('only new, unsigned quotes follow the rule; typing a value by hand switches it off',()=>{
  const html=read('admin/devis.html');
  assert.match(html,/if \(\$\('depauto'\)\.checked\) \{ var rule = window\.DzoftPaymentRule\(once \+ vat\)/);
  assert.match(html,/\['deppct','payterms'\]\.forEach\(function\(id\)\{ \$\(id\)\.addEventListener\('input', function\(\)\{ \$\('depauto'\)\.checked = false; \}\); \}\);/);
  assert.match(html,/if \(quoteAccepted && d\.f\) d\.f\.depauto = false;/);
  assert.match(html,/\$\('depauto'\)\.checked = false;\n    Object\.keys\(saved\.f/,'a saved quote without the flag never gets the rule');
  assert.match(read('admin/index.html'),/deppct: '50', depauto: true/);
});

test('older quotes keep their own percentage in every reader',()=>{
  assert.match(read('admin/suivi.html'),/parseFloat\(f\.deppct\) \|\| 30/);
  assert.match(read('assets/project-tracking.js'),/parseFloat\(f\.deppct\)\|\|30/);
});

test('a 100 % payment is not called a deposit',()=>{
  for(const f of ['admin/devis.html','espace/index.html','assets/dzoft-documents.js'])assert.match(read(f),/Paiement intégral à la signature/,f);
});

test('the public pages state the same rule as the terms',()=>{
  assert.match(read('methode.html'),/moins de 500 €, le prix est réglé en totalité avant le démarrage ; à partir de 500 €, 50 % avant le démarrage et le solde à la livraison/);
  assert.match(read('en/methode.html'),/under €500, the price is paid in full before work starts; from €500, 50% before the start and the balance on delivery/);
  assert.doesNotMatch(read('methode.html')+read('en/methode.html'),/30 ?%/);
});
