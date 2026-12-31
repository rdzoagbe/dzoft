// 31 Dec 2026, issue #59 follow-up evidence pass (after PR #265 merged):
// every remaining editable surface where Cancel/Back/Close/Escape stayed
// live during an async write, so the action could look cancelled while it
// landed. Rule unchanged: Cancel discards only unsaved edits, never calls
// the server; in flight, the escape stays visible but disabled/guarded and
// the real outcome is shown. FR/EN labels and PWA cache bumps pinned here;
// behaviour in a real browser (desktop + 390px, FR + EN) is pinned by
// e2e/ux-cancel-safety.spec.mjs with synthetic data only.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('quote send review: Back and Escape are locked while the send is in flight',()=>{
 const h=read('admin/devis.html');
 assert.match(h,/function qwSendBusy\(on\)\{\n    qwSending=on;\n    \$\('qw-send-confirm'\)\.disabled=on;\$\('qw-send-back'\)\.disabled=on;/);
 assert.match(h,/\$\('qw-send-dialog'\)\.addEventListener\('cancel',function\(e\)\{if\(qwSending\)e\.preventDefault\(\);\}\);/);
 assert.match(h,/function closeSendReview\(\)\{\n    if\(qwSending\)return;/);
 // Choices frozen at confirm, so editing the dialog mid-drain cannot change the send.
 assert.match(h,/var days=parseInt\(\$\('qw-validity'\)\.value,10\)\|\|30; \/\/ frozen at confirm/);
 // FR labels in the page, EN in the dictionary.
 assert.match(h,/id="qw-send-back">Retour à l’éditeur</);
 assert.match(read('admin/english.js'),/"Retour à l’éditeur":"Back to the editor"/);
});

test('credit-note dialog: Cancel/Escape locked while issuing (UI only, RPC untouched)',()=>{
 const h=read('admin/suivi.html');
 assert.match(h,/q\('\[data-cancel\]'\)\.onclick = function\(\)\{ if \(!issuing\) d\.close\(\); \};/);
 assert.match(h,/d\.addEventListener\('cancel', function\(e\)\{ if \(issuing\) e\.preventDefault\(\); \}\);/);
 assert.match(h,/issuing = true; q\('\[data-go\]'\)\.disabled = true; q\('\[data-cancel\]'\)\.disabled = true;/);
 assert.match(h,/issuing = false; q\('\[data-go\]'\)\.disabled = false; q\('\[data-cancel\]'\)\.disabled = false;/);
});

test('manual-share dialog: Close/Escape locked while confirming the manual send',()=>{
 const js=read('assets/change-requests.js');
 assert.match(js,/q\('\[data-share-close\]'\)\.onclick=function\(\)\{if\(!busy\)d\.close\(\);\};/);
 assert.match(js,/d\.addEventListener\('cancel',function\(e\)\{if\(busy\)e\.preventDefault\(\);\}\);/);
 assert.match(js,/q\('\[data-share-close\]'\)\.disabled=true;busy=true;/);
});

test('brand kit form: Cancel/Back/save cannot race a save or upload',()=>{
 const js=read('admin/dossier-brandkit.js');
 assert.match(js,/if\(cancel\)cancel\.onclick=function\(\)\{if\(kitBusy\)return;renderDossier\(\);\};/);
 assert.match(js,/if\(backLink\)backLink\.addEventListener\('click',function\(e\)\{if\(kitBusy\)e\.preventDefault\(\);\}\);/);
 assert.match(js,/form\.onsubmit=function\(e\)\{\n  e\.preventDefault\(\);\n  if\(kitBusy\)return;/);
 assert.match(js,/if\(!file\|\|kitBusy\)return;\n   setKitBusy\(true\);/);
 assert.match(js,/esc\(tr\('Annuler','Cancel'\)\)/);
 assert.match(js,/esc\(tr\('Retour au dossier','Back to the dossier'\)\)/);
});

test('work-item edit: Cancel disabled and guarded while saving',()=>{
 const js=read('admin/work-items.js');
 assert.match(js,/editCancel\.onclick=function\(\)\{if\(editSave\.disabled\)return;/);
 assert.match(js,/editSave\.disabled=true;editCancel\.disabled=true;/);
 assert.match(js,/\.finally\(function\(\)\{editSave\.disabled=false;editCancel\.disabled=false;\}\);/);
});

test('client espace: question Cancel and withdrawal Back cannot hide an in-flight send',()=>{
 const h=read('espace/index.html');
 assert.match(h,/\$\('q-question-cancel'\)\.onclick = function\(\)\{ if \(\$\('q-question-send'\)\.disabled\) return;/);
 assert.match(h,/id="wd-back" href="#\/accueil"/);
 assert.match(h,/if \(\$\('wd-back'\)\) \$\('wd-back'\)\.onclick = function\(e\)\{ if \(wdBusy\) e\.preventDefault\(\); \};/);
 assert.match(h,/L\('Retour sans rien changer', 'Go back, change nothing'\)/);
 assert.match(h,/L\('Annuler', 'Cancel'\)/);
});

test('admin settings and paste-a-request: Cancel locked, no double submit',()=>{
 const h=read('admin/index.html');
 assert.match(h,/\$\('p-cancel'\)\.onclick = function\(\)\{ if \(\$\('p-save'\)\.disabled\) return;/);
 assert.match(h,/\$\('p-save'\)\.disabled = \$\('p-cancel'\)\.disabled = true;/);
 assert.match(h,/\$\('mp-close'\)\.onclick = function\(\)\{ if \(\$\('mp-go'\)\.disabled\) return;/);
 assert.match(h,/\$\('mp-go'\)\.disabled = \$\('mp-close'\)\.disabled = true;/);
});

test('changed scripts are cache-bumped so the installed PWA picks them up',()=>{
 assert.match(read('admin/index.html'),/dossier-brandkit\.js\?v=20261231cancel59b/);
 assert.match(read('admin/index.html'),/change-requests\.js\?[^"]*&c59=20261231/);
 assert.match(read('admin/suivi.html'),/work-items\.js\?v=20261231cancel59b/);
 assert.match(read('admin/suivi.html'),/change-requests\.js\?[^"]*&c59=20261231/);
 assert.match(read('espace/index.html'),/change-requests\.js\?[^"]*&c59=20261231/);
});
