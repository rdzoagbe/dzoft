'use strict';
/* Public marketing page (21 Dec 2026, Roland's request), like the video page. Prices must stay equal to
   assets/dzoft-estimate.js; the page repeats the CGV rules (articles 2, 4, 11, 12) and links to them. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const E=require('../assets/dzoft-estimate.js');
const flat=s=>s.replace(/\u202f|\u00a0/g,' ');
test('marketing page prices are the estimate prices, in French and English',()=>{
  const p=Object.fromEntries(E.KINDS.Marketing.options.map(o=>[o.id,o.low]));
  const fr=flat(read('marketing.html')),en=flat(read('en/marketing.html'));
  assert.ok(fr.includes('<span>Plan marketing écrit</span><b>'+p.plan+' €</b>'));
  assert.ok(fr.includes('<span>Flyer recto (fichier prêt à imprimer)</span><b>'+p.flyer1+' €</b>'));
  assert.ok(fr.includes('<span>Flyer recto verso (fichier prêt à imprimer)</span><b>'+p.flyer2+' €</b>'));
  assert.ok(fr.includes('<span>Gestion de vos réseaux sociaux</span><b>dès '+p.social+' € / mois</b>'));
  assert.ok(en.includes('<b>€'+p.plan+'</b>')&&en.includes('<b>€'+p.flyer1+'</b>')&&en.includes('<b>€'+p.flyer2+'</b>')&&en.includes('from €'+p.social+' / month'));
});
test('the page states what is not included, no promised result, and links to the terms',()=>{
  const fr=read('marketing.html'),en=read('en/marketing.html');
  for(const a of ['a2','a4','a11','a12'])assert.ok(fr.includes('href="cgv.html#'+a+'"')&&en.includes('href="cgv.html#'+a+'"'),a);
  assert.match(fr,/Aucun nombre de clients, de ventes, de vues ou d’abonnés n’est garanti/);
  assert.match(en,/No number of customers, sales, views or followers is guaranteed/);
  assert.match(fr,/l’impression et la distribution des flyers, le budget publicitaire \(payé directement aux plateformes\)/);
  assert.match(fr,/href="\.\/devis\.html#type=marketing">Estimer mon projet/);
  assert.match(en,/href="\.\/quote\.html#type=marketing">Estimate my project/);
});
test('the page is reachable: Services, sitemap, language links',()=>{
  assert.match(read('services.html'),/<a href="marketing\.html">Marketing<\/a>/);
  assert.match(read('en/services.html'),/<a href="marketing\.html">Marketing<\/a>/);
  const sm=read('sitemap.xml');assert.ok(sm.includes('dzoft.com/marketing.html</loc>')&&sm.includes('dzoft.com/en/marketing.html</loc>'));
  assert.match(read('marketing.html'),/<link rel="alternate" hreflang="en" href="https:\/\/dzoft\.com\/en\/marketing\.html">/);
  assert.match(read('marketing.html'),/<a href="en\/marketing\.html" lang="en">EN<\/a>/);
});
