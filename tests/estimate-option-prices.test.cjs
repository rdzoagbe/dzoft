// Option ranges of the public estimate (15 Dec 2026, Roland's choice after a market check):
// app features priced from effort, not below a freelancer's day rate.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const js=fs.readFileSync(path.join(__dirname,'..','assets/dzoft-estimate.js'),'utf8');
test('app and payment options use the checked ranges',()=>{
 for(const [label,lo,hi] of [['Online orders or payments',300,800],['User accounts (sign-up, sign-in)',400,900],['An admin area for you',400,1000],['In-app payments or subscriptions',800,2000]])
  assert.ok(js.includes(`'${label}',${lo},${hi}]`),label);
});
test('both quote pages load the new version',()=>{
 for(const f of ['devis.html','en/quote.html'])assert.match(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),/dzoft-estimate\.js\?v=7/);
});
