const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function load(admin){const window={};const c=vm.createContext({window});
 if(admin)vm.runInContext(read('admin/english.js'),c);
 const s=read('assets/dzoft-language.js');vm.runInContext(s.slice(0,s.indexOf("(function(){\n  const storageKey"))+';this.t=dzoftAdminText;this.has=!!dzoftAdminEnglish;',c);return c;}
const {t}=load(true);
test('names, dates and amounts inside a sentence are kept, the sentence is English',()=>{
 assert.equal(t('Nouvelle demande de Marc · Site vitrine'),'New request from Marc · Business website');
 assert.equal(t('dernière relance il y a 9 jours'),'last reminder 9 days ago');
 assert.equal(t('Émettre un avoir de 1 250,00 € sur la facture F-2026-0003 ?'),'Issue a credit note of €1,250.00 on invoice F-2026-0003?');
 assert.equal(t('mercredi 23 décembre 2026'),'Wednesday 23 December 2026');
 assert.equal(t('14 déc., 09:00'),'14 Dec, 09:00');
 assert.equal(t('Retirer l’étape « Prix $& $1 » ?'),'Remove the step “Prix $& $1”?');
});
test('a text nobody listed is left alone',()=>{
 assert.equal(t('Bonjour, voici mes photos'),null);assert.equal(t('mai'),null);assert.equal(t('Boulangerie Martin'),null);
});
test('every English text is filled in and keeps its values',()=>{
 const w={};vm.runInNewContext(read('admin/english.js'),{window:w});const E=w.DzoftAdminEnglish;
 for(const [fr,en] of Object.entries(E.texts)){assert.ok(en&&en.trim(),fr);assert.equal(fr,fr.trim().replace(/\s+/g,' '),fr);}
 for(const [fr,en] of E.sentences)assert.ok((en.match(/\{\}/g)||[]).length<=(fr.match(/\{\}/g)||[]).length,fr);
});
test('admin pages load the English texts first and set the language early; client and public pages do not load them',()=>{
 for(const f of ['admin/index.html','admin/suivi.html','admin/devis.html']){const h=read(f);
  assert.ok(h.indexOf('english.js?v=')>0&&h.indexOf('english.js?v=')<h.indexOf('dzoft-language.js?v='),f);
  assert.ok(h.indexOf("documentElement.lang='en'")<h.indexOf('<title'),f);}
 assert.doesNotMatch(read('espace/index.html'),/english\.js/);assert.equal(load(false).has,false);
});
test('the quote is protected, and a choice without a value keeps its French value',()=>{
 assert.match(read('admin/devis.html'),/<main class="sheet" id="sheet" data-no-translate>/);
 assert.match(read('assets/dzoft-language.js'),/o\.tagName==='OPTION'&&!o\.hasAttribute\('value'\)/);
});
test('i18n audit 31 Dec 2026 labels are English, admin and client area',()=>{
 assert.equal(t('Terminé'),'Done');assert.equal(t('Fidélité'),'Loyalty');
 assert.equal(t('Créer le brouillon'),'Create the draft');assert.equal(t('Chef de projet'),'Project manager');
 const s=read('assets/dzoft-language.js');
 for(const pair of ["'Mes devis':'My quotes'","'Ma fidélité':'My loyalty'","'Vos factures':'Your invoices'"])assert.ok(s.includes(pair),pair);
});
