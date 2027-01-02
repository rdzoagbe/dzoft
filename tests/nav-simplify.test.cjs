'use strict';
/* Safe navigation simplification (29 Dec 2026): Marketing / Fidélité / Argent
   top-level, Plus = Catalogue/Paramètres/Corbeille only, one « Créer » entry
   (admin + dossier), grouped settings anchors, clickable Argent KPI tiles,
   one money name per language (FR Argent / EN Accounts). Routes preserved. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const P=require('../assets/phase3-shell.js');

test('ten flat entries incl. Assistant in every nav owner, Catalogue/Corbeille merged',()=>{
 assert.deepEqual(P.ADMIN_PLUS,[]);
 assert.deepEqual(P.ADMIN_PRIMARY.map(r=>r.slug).slice(5),['marketing','yourloyalty','comptabilite','assistant','parametres']);
 for(const f of ['admin/workspace-nav-v6.js','admin/editor-navigation.js','admin/installed-app-menu.js']){
  const src=read(f);
  for(const slug of ['marketing','yourloyalty','comptabilite','assistant','parametres'])
   assert.ok(src.includes(slug),f+' '+slug);
  assert.doesNotMatch(src,/slug:'catalogue'|slug:'corbeille'|#\/catalogue|#\/corbeille/,f);
 }
 const editor=read('admin/editor-navigation.js');
 assert.doesNotMatch(editor,/inPlus|dzoft-editor-plus/);
 const html=read('admin/index.html');
 assert.match(html,/id="b-qcatalogue" href="#\/catalogue"/);
 assert.match(html,/id="settings-group-corbeille"[\s\S]*?href="#\/corbeille"/);
 assert.doesNotMatch(html,/id="settings-group-assistant"/);
 assert.deepEqual(P.ADMIN_PHONE,['tableau-de-bord','clients','devis','projets','messages']);
});

test('one money concept: FR Argent, EN Accounts, route #/comptabilite preserved',()=>{
 const argent=P.ADMIN_PRIMARY.find(r=>r.slug==='comptabilite');
 assert.deepEqual([argent.fr,argent.en],['Argent','Accounts']);
 for(const f of ['admin/workspace-nav-v6.js','admin/editor-navigation.js','admin/installed-app-menu.js','admin/unified-app-shell.js'])
  assert.match(read(f),/Argent/,f);
 const ui=read('admin/simplified-ui.js');
 assert.match(ui,/finance-title'\)\.textContent=tr\('Argent','Accounts'\)/);
 assert.match(ui,/La comptabilité de tous vos projets/); // descriptor kept in the intro
 assert.doesNotMatch(ui,/Factures & paiements|FINANCES/);
 const html=read('admin/index.html');
 assert.match(html,/finance:'comptabilite'/);
 assert.match(html,/OLD_ROUTES = \{paiements:'comptabilite',factures:'comptabilite'/);
});

test('one Créer entry in admin header and dossier, linking existing flows only',()=>{
 const js=read('admin/create-menu.js'),html=read('admin/index.html');
 assert.match(html,/create-menu\.js\?v=20270102/);
 assert.match(html,/create-menu\.css\?v=20270102/);
 for(const id of ['devis','flyer','post','video'])assert.ok(js.includes("id:'"+id+"'"),id);
 assert.match(js,/dz-create-admin/);
 assert.match(js,/dzoft:dossier-rendered/);
 assert.match(js,/\.dz-head-actions/);
 /* Existing flows: quote choice dialog, brand-kit templates, marketing prepare. */
 assert.match(js,/location\.hash='#\/devis'/);
 assert.match(js,/#b-qnew/);
 assert.match(js,/\/marque'/);
 assert.match(js,/#dz-bk3-template/);
 assert.match(js,/flyer-recto/);
 assert.match(js,/location\.hash='#\/marketing'/);
 assert.match(js,/data-a="prepare"/);
 /* Creates/saves/sends nothing itself. */
 assert.doesNotMatch(js,/\.insert\(|\.update\(|\.rpc\(|fetch\(/);
 assert.match(js,/tr\('Créer','Create'\)/);
 assert.match(js,/window\.addEventListener\('dzoft:dossier-rendered'/); // dispatched on window, not document
 assert.match(read('admin/create-menu.css'),/dzoft-installed-mobile #app \.top \.in>\.dz-create-admin\{display:block!important/);
 const css=read('admin/create-menu.css');
 assert.match(css,/min-height:48px/); // touch targets
 assert.match(css,/100vw - 24px/); // menu fits a phone
 /* Installed-mobile header puts « Créer » top-left: menu opens rightwards,
    never right-aligned off the left edge (blank white panel, 2 Jan 2027). */
 assert.match(css,/dzoft-installed-mobile #app \.top \.in>\.dz-create-admin \.dz-create-menu\{left:0;right:auto\}/);
 assert.doesNotMatch(css,/\.dz-create-menu\{right:-4px\}/);
 /* Every « Créer » menu (admin + dossier) is clamped into the viewport. */
 assert.match(js,/addEventListener\('toggle',place\)/);
 assert.match(js,/window\.innerWidth-width-margin/);
 assert.match(js,/menu\.style\.right='auto'/);
});

test('settings grouped Compte/Entreprise/Prix/Équipe/Sauvegarde with route anchors',()=>{
 const html=read('admin/index.html');
 const settings=html.split('<section id="v-settings" hidden>')[1].split('</section>')[0];
 const groups=['compte','entreprise','prix','equipe','sauvegarde'];
 let last=-1;
 for(const g of groups){
  assert.ok(settings.includes('href="#/parametres/'+g+'"'),g+' anchor');
  const at=settings.indexOf('id="settings-group-'+g+'"');
  assert.ok(at>last,g+' heading in order');last=at;
 }
 /* Existing panels land in their group. */
 const between=(a,b)=>settings.slice(settings.indexOf(a),settings.indexOf(b));
 assert.match(between('settings-group-compte','settings-group-entreprise'),/settings-security/);
 assert.match(between('settings-group-entreprise','settings-group-prix'),/settings-payment[\s\S]*settings-legal/);
 assert.match(between('settings-group-prix','settings-group-equipe'),/href="#\/catalogue"/);
 assert.match(between('settings-group-sauvegarde','settings-backup'),/settings-group-sauvegarde/);
 assert.ok(settings.indexOf('settings-group-sauvegarde')<settings.indexOf('id="settings-backup"'));
 /* Router: #/parametres/<group> still opens Settings and scrolls. */
 assert.match(html,/settingsGroup=h\.indexOf\('parametres\/'\)===0/);
 assert.match(html,/getElementById\('settings-group-'\+settingsGroup\)/);
 for(const label of ['data-en="Account"','data-en="Business"','data-en="Prices"','data-en="Team"','data-en="Backup"'])
  assert.ok(settings.includes(label),label);
});

test('Argent KPI tiles are buttons that filter or scroll',()=>{
 const html=read('admin/index.html');
 assert.match(html,/class="finance-kpi" data-finance-filter=/);
 for(const f of ['all','received','remaining','pending'])
  assert.ok(html.includes("kpi('"+f+"'"),f);
 assert.match(html,/aria-pressed="/);
 assert.match(html,/data-remaining=/);
 assert.match(html,/data-awaiting=/);
 assert.match(html,/id="finance-balances"/);
 assert.match(html,/id="finance-book"/);
 assert.match(html,/financeFilter==='remaining'&&d&&d\.remaining>0\.005/);
 assert.match(html,/No project matches this filter|Aucun projet ne correspond/);
 assert.match(html,/financeScrollTarget=financeFilter==='received'/);
 assert.doesNotMatch(html,/setTimeout\(function\(\)\{var t=document\.getElementById\(targetId\)/); // no fixed-delay scroll
 const css=read('admin/simplified-ui.css');
 assert.match(css,/button\.finance-kpi\[aria-pressed="true"\]/);
 assert.match(css,/\.finance-line\[hidden\]\{display:none\}/);
});
