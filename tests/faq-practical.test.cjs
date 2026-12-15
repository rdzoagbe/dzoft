// Les questions pratiques de la FAQ (paiement, coûts annuels, corrections, réponse) reprennent les CGV et Services, en FR et en EN.
const test=require('node:test');const assert=require('node:assert');const fs=require('fs');const path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const ld=t=>JSON.parse(t.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity.map(q=>q.name);
test('FAQ française : paiement, coûts annuels, corrections, délai de réponse',()=>{
  const t=read('faq.html');
  for(const s of ['moins de 500 €, tout est réglé à la commande','50 % à la commande et le solde à la livraison','environ 12 € par an','dès 25 € par mois','dès 50 € pour une application','14 jours','un mois par défaut','sous 48 h','cgv.html#a4','cgv.html#a10'])assert.ok(t.includes(s),s);
  assert.ok(ld(t).includes('Quand et comment se fait le paiement ?'));
  assert.ok(read('cgv.html').includes('de 100 % lorsque le montant du devis est inférieur à 500 €'));
});
test('FAQ anglaise : mêmes réponses',()=>{
  const t=read('en/faq.html');
  for(const s of ['under €500, everything is paid when you order','50% when you order and the balance on delivery','about €12 a year','from €25 a month','from €50 for an app','14 days','one month by default','within 48 hours','cgv.html#a4','cgv.html#a10'])assert.ok(t.includes(s),s);
  assert.ok(ld(t).includes('When and how do I pay?'));
});
