const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('one admin workspace preserves all existing routes behind four primary destinations',()=>{
 const html=read('admin/index.html'),ui=read('admin/simplified-ui.js');
 assert.match(html,/dossiers:'dossiers'/);
 assert.match(html,/finance:'comptabilite'/);
 assert.match(html,/paiements:'comptabilite',factures:'comptabilite'/);
 for(const slug of ["leads:'demandes'","clients:'clients'","quotes:'devis'","projects:'projets'","inbox:'messages'","settings:'parametres'","trash:'corbeille'"])
  assert.ok(html.includes(slug),'route preserved: '+slug);
 assert.match(ui,/dossiers\.appendChild\(node\)/);
 assert.match(ui,/input\.dispatchEvent\(new Event\('input'/);
 assert.match(html,/if\(v==='finance'\)renderFinance\(\)/);
});

test('finance figures are sourced from confirmed server receipts, never from UI guesses',()=>{
 const html=read('admin/index.html');
 assert.match(html,/sb\.rpc\('project_tracking',\{p_quote:q\.id\},true\)/);
 assert.match(html,/r\.summary\.received/);
 assert.match(html,/r\.summary\.remaining/);
 assert.match(html,/Some project balances are unavailable/);
 assert.doesNotMatch(read('admin/simplified-ui.js'),/localStorage\./);
});

test('one project workspace reuses existing payment, progress and messaging components',()=>{
 const ui=read('admin/project-workspace.js'),page=read('admin/suivi.html'),tracking=read('assets/project-tracking.js');
 for(const id of ['c-steps','c-inv','c-msg','c-note','c-docs','c-files','c-journal','c-care','c-share','c-acc','c-env','c-activity','c-rv'])
  assert.ok(ui.includes("'"+id+"'"),'section kept: '+id);
 assert.match(ui,/DzoftPlacePaymentSteps/);
 assert.match(ui,/workspace-action="payment"/);
 assert.match(tracking,/record_project_payment/);
 assert.match(tracking,/publish_project_updates/);
 assert.match(page,/DzoftTracking\.admin\(Q, sb, load\)/);
});

test('client portal keeps secondary pages available and authenticated',()=>{
 const html=read('espace/index.html');
 assert.match(html,/primaryNav = \['accueil','projets','paiements','messages','compte'\]/); // Phase 3: 4 + Paiements
 assert.match(html,/client-more/);
 assert.match(html,/NAV\.filter\(function\(n\)\{return primaryNav\.indexOf\(n\[0\]\)<0;\}\)/);
 assert.match(html,/DzoftTracking\.client\(sb\)/);
 // Phone: Phase 3 five entries (Paiements visible) + « Plus », which lists every other page.
 assert.match(html,/var PHONE_NAV = \['accueil','projets','paiements','messages','compte'\];/);
 assert.match(html,/var others = NAV\.filter\(function\(n\)\{ return PHONE_NAV\.indexOf\(n\[0\]\) < 0; \}\);/);
 assert.match(html,/phoneBar\(page, pend, navigationLink\);/);
 assert.match(html,/\['nav', 'cbar'\]\.forEach\(function\(id\)\{ var box = \$\(id\), badge = box && box\.querySelector\('a\[href="#\/messages"\] i'\); if \(badge\) badge\.remove\(\); \}\);/,'read messages clear both badges');
 const css=read('espace/simplified-client.css');
 assert.match(css,/@media\(max-width:950px\)\{\n body\.dzoft-client \.side\{display:none\}/);
 assert.match(css,/@media print\{\.cbar\{display:none!important\}\}/);
});

test('updated scripts parse as JavaScript and provide compact layouts on mobile',()=>{
 for(const name of ['admin/project-workspace.js','admin/simplified-ui.js']){
  new vm.Script(read(name),{filename:name});
 }
 for(const p of ['admin/index.html','espace/index.html'])
  for(const m of read(p).matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))
   if(m[1].trim())new vm.Script(m[1],{filename:p});
 for(const p of ['admin/project-workspace.css','admin/simplified-ui.css','espace/simplified-client.css']){
  const css=read(p);
  assert.match(css,/@media\(max-width:/);
  assert.ok(css.length>1000);
 }
});
