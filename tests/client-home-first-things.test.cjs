'use strict';
/* Client home (15 Dec 2026, client mock-up approved by Roland): every action at the top, the project card does
   not repeat the action, and an unpaid invoice is worded as something to pay. The balance wording is unchanged. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','espace/index.html'),'utf8');
const home=html.slice(html.indexOf('VIEWS.accueil = function(){'),html.indexOf('function quoteFormUrl()'));
test('all actions come before the project card',()=>{
  const actions=home.indexOf("todo.slice(1).map"),project=home.indexOf("class=\"card current-project\"");
  assert.ok(actions>0&&project>0&&actions<project);
  assert.equal((home.match(/todo\.slice\(1\)/g)||[]).length,1,'listed once');
});
test('the project card says « En cours » instead of repeating the step to act on',()=>{
  assert.match(home,/if \(cur && st\[1\] === ''\) st = \[L\('En cours', 'In progress'\), ''\];/);
});
test('an unpaid invoice reads « Facture à régler » with its number, and opens Payments',()=>{
  assert.match(html,/L\('Facture à régler : ', 'Invoice to pay: '\) \+ invoiceName\(x\) \+ \(x\.num \? L\(' n° ', ' no\. '\) \+ x\.num : ''\)/);
  assert.match(html,/'#\/projets\/' \+ q\.id \+ '\/paiements', L\('Voir et payer', 'View and pay'\), 3\]/);
  assert.doesNotMatch(html,/Facture à vérifier/);
});
test('the balance block on the home page is unchanged',()=>{
  assert.match(home,/paymentSummary\(q\)/);
});
