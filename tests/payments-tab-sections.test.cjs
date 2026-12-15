'use strict';
/* Payments tab, one subject at a time (15 Dec 2026, step 4 of the admin review): three chips show one block each.
   The blocks are the same elements as before; a chip only shows or hides them. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const tabs=read('admin/project-workspace-tabs.js'),follow=read('admin/project-follow.js'),css=read('admin/project-workspace-tabs.css'),html=read('admin/suivi.html');

test('three chips: invoices and payments first, then extra work, then monthly care',()=>{
  const names=[...tabs.matchAll(/\{name:'([a-z]+)',fr:'([^']+)',en:'([^']+)'/g)].map(m=>m[1]+':'+m[2]+':'+m[3]);
  assert.deepEqual(names,['invoices:Factures et paiements:Invoices and payments','extras:Suppléments:Extra work','care:Suivi mensuel:Monthly care']);
  assert.match(tabs,/showMoney\('invoices'\);/,'invoices and payments are shown first');
});

test('a chip only shows or hides the existing blocks: nothing is moved, rebuilt or saved',()=>{
  const a=tabs.indexOf('function showMoney'),b=tabs.indexOf('function moneyFor');
  const body=tabs.slice(a,b);
  assert.match(body,/part\.node\.classList\.toggle\('money-off',moneyParts\.length>1&&part\.name!==id\);/);
  assert.doesNotMatch(body,/\.hidden=/,'never the availability flag that suivi.html sets on each render');
  assert.doesNotMatch(body,/innerHTML|appendChild|remove\(|RDsb|fetch\(|rpc\(/);
});

test('whatever aims at a block shows it first',()=>{
  assert.match(tabs,/if\(id==='billing'\)moneyFor\(element\);/,'deep links and action buttons (#billing/c-changes, #billing/pay, « Ajouter un supplément »)');
  assert.match(follow,/if\(W&&W\.money\)W\.money\('extras'\);/,'a follow-up line that opens an extra');
  assert.match(tabs,/money:function\(what\)\{/);
});

test('the extra-work chip counts the open proposals; chips are touch-sized and not printed',()=>{
  assert.match(tabs,/window\.DzoftProjectSummary\.changes\(\)\.length/);
  assert.match(tabs,/document\.addEventListener\('dzoft:project-summary',moneyCount\);/);
  assert.match(css,/\.money-parts button\{min-height:44px/);
  assert.match(css,/@media print\{\.money-parts\{display:none\}\}/);
  assert.match(html,/project-workspace-tabs\.js\?v=20261215-money2/);
});

test('overview and follow-up buttons name the block they open',()=>{
  const summary=read('admin/project-summary.js');
  for(const b of ['Préparer une relance','Voir le supplément','Ouvrir le brouillon','Voir la demande'])assert.match(summary,new RegExp("part:'(invoices|extras)',button:tr\\('"+b));
  assert.match(summary,/if\(g\.dataset\.psPart&&W&&W\.money\)W\.money\(g\.dataset\.psPart\);/);
  assert.match(follow,/if\(r\.go\.key==='deposit'\)\{if\(W\)W\.open\('billing'\);if\(W&&W\.money\)W\.money\('invoices'\);/);
  assert.match(css,/body \.money-off\{display:none!important\}/);
});
