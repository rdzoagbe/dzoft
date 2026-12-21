'use strict';
/* Terms 2027-01, articles 2 and 11 completed on 21 Dec 2026 (Roland's request): marketing services. Same version, because no
   quote had been signed under 2027-01 yet (only 2026-10). French text is binding; the English page mirrors it. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('article 2 covers marketing, with no promised result, in French and English',()=>{
  const fr=read('cgv.html'),en=read('en/cgv.html');
  assert.match(fr,/création de supports de communication \(plans marketing, flyers\), gestion de réseaux sociaux, mise en ligne, et suivi mensuel\./);
  assert.match(en,/creation of marketing materials \(marketing plans, flyers\), social media management, publishing online, and monthly support\./);
  assert.match(fr,/DZOFT ne garantit ni un nombre de clients, de ventes, de vues ou d’abonnés, ni un résultat commercial\./);
  assert.match(en,/DZOFT does not guarantee a number of customers, sales, views or followers, nor any commercial result\./);
  assert.match(fr,/le budget publicitaire, l’impression et la distribution des flyers ne sont pas compris dans le prix/);
  assert.match(en,/the advertising budget and the printing and distribution of flyers are not included in the price/);
  assert.match(fr,/Les comptes de réseaux sociaux et de publicité restent au nom du client/);
  assert.match(en,/Social media and advertising accounts remain in the client’s name/);
});
test('article 11 assigns flyers, plans and posts after full payment; the date is shown',()=>{
  assert.match(read('cgv.html'),/\(code, maquettes, éléments graphiques, vidéos, flyers, plans marketing, publications\)/);
  assert.match(read('en/cgv.html'),/\(code, mock-ups, graphic elements, videos, flyers, marketing plans, posts\)/);
  assert.match(read('cgv.html'),/Version 2027-01 · en vigueur depuis le 13 décembre 2026 · articles 2 et 11 complétés le 17 décembre 2026 \(vidéos de présentation\), articles 2, 11 et 12 le 21 décembre 2026 \(marketing\)/);
  assert.match(read('en/cgv.html'),/articles 2, 11 and 12 on 21 December 2026 \(marketing\)/);
});
test('article 12: monthly social media management has the same rules as monthly support (Roland, 21 Dec 2026)',()=>{
  assert.match(read('cgv.html'),/La gestion des réseaux sociaux suit les mêmes règles : elle est optionnelle et sans engagement de durée, payable chaque mois, et peut être arrêtée à tout moment par le client ou par DZOFT, avec effet à la fin du mois en cours\./);
  assert.match(read('en/cgv.html'),/Social media management follows the same rules: it is optional and has no minimum term, is payable monthly, and may be stopped at any time by the client or by DZOFT, taking effect at the end of the current month\./);
});
