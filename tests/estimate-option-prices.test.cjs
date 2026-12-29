// Option ranges of the public estimate (15 Dec 2026, Roland's choice after a market check):
// app features priced from effort, not below a freelancer's day rate.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const C=require('../assets/pricing-catalogue.js');
const js=fs.readFileSync(path.join(__dirname,'..','assets/dzoft-estimate.js'),'utf8');
test('app and payment options use the checked ranges (single pricing catalogue)',()=>{
 for(const [id,lo,hi] of [['opt.pay',300,800],['opt.accounts',400,900],['opt.admin',400,1000],['opt.inapp',800,2000]]){
  const item=C.byId(id);assert.deepEqual([item.low,item.high],[lo,hi],id);
 }
 assert.match(js,/pricing-catalogue\.js/,'the estimator reads the catalogue, it holds no prices of its own');
 for(const f of ['devis.html','en/quote.html','espace/index.html'])
  assert.match(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),/pricing-catalogue\.js\?v=20261229/,f);
});
test('both quote pages load the new version',()=>{
 for(const f of ['devis.html','en/quote.html'])assert.match(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),/dzoft-estimate\.js\?v=8/);
});
