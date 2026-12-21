'use strict';
/* Services page options (21 Dec 2026, Roland's request): the same ranges as the estimate page, built from
   assets/dzoft-estimate.js. If a price changes, run `node tools/services-options.cjs`; this test fails until then. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../tools/services-options.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('Services shows every option of the estimate page, up to date, in French and English',()=>{
  for(const [file,en] of [['services.html',false],['en/services.html',true]]){
    const html=read(file),block=T.build(en);
    assert.ok(html.includes(block),file+' is out of date: run node tools/services-options.cjs');
    assert.equal((block.match(/class="opt-col"/g)||[]).length,6,file);
  }
  const fr=read('services.html');
  for(const s of ['Prise de rendez-vous en ligne</span><b>+ 50 à 100 €','Comptes utilisateurs (inscription, connexion)</span><b>+ 400 à 900 €',
    'Paiements ou abonnements dans l’application</span><b>+ 800 à 2 000 €','Voix off</span><b>+ 150 €','Flyer recto (fichier prêt à imprimer)</span><b>150 €',
    'Gestion des réseaux sociaux</span><b>300 € par mois','plus de 90 secondes</span><b>sur devis','le devis écrit fixe le prix exact'])
    assert.ok(fr.replace(/\u202f|\u00a0/g,' ').includes(s.replace(/\u202f|\u00a0/g,' ')),s);
  assert.match(read('en/services.html'),/Estimate my project/);
});
