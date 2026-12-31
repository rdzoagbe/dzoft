// 31 Dec 2026, issue #59 acceptance pass over the surfaces added since the
// 20 Nov audit (deliverables, YourLoyalty panel, marketing prepare, brief
// calculator, collaboration preview, feature progress, project-form link).
// Rule: Cancel/Close discards only unsaved edits and never calls the server;
// while a save/upload is in flight it cannot make the action look cancelled.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('deliverables: the add form has a bilingual Cancel that sends nothing',()=>{
 const js=read('admin/deliverables.js');
 assert.match(js,/data-dv-cancel>'\+esc\(tr\('Annuler sans rien envoyer','Cancel without sending anything'\)\)/);
 const h=js.slice(js.indexOf("closest('[data-dv-cancel]')"),js.indexOf("closest('[data-dv-rm]')"));
 assert.match(h,/if\(busy\)return;/);
 assert.match(h,/det\.open=false/);
 assert.match(h,/invSel\.selectedIndex=0;/); // cancelled invoice-gate choice never leaks into the next save
 assert.doesNotMatch(h,/save\(|upload\(|sb\.|fetch\(/);
});

test('deliverables: upload/removal cannot be double-submitted or raced, failure is shown',()=>{
 const js=read('admin/deliverables.js');
 assert.match(js,/if\(e\.target\.closest\('\[data-dv-save\]'\)\)\{\n  if\(busy\)return;/);
 assert.match(js,/busy=true;btn\.disabled=true;btn\.setAttribute\('aria-busy','true'\);/);
 assert.match(js,/var cancelBtn=box\.querySelector\('\[data-dv-cancel\]'\);if\(cancelBtn\)cancelBtn\.disabled=true;/);
 assert.match(js,/Retrait impossible : rien n’a été supprimé\. /);
 assert.match(js,/document\.addEventListener\('dzoft:project-data',function\(\)\{if\(!busy\)render\(\);\}\);/);
});

test('yourloyalty panel: Close is disabled and guarded while an action is sending',()=>{
 const js=read('admin/yourloyalty-panel.js');
 assert.equal((js.match(/data-yl="close"'\+\(ui\.sending\?' disabled':''\)/g)||[]).length,2);
 assert.match(js,/else if\(ui\.sending&&\(what==='close'\|\|what==='suspend'\|\|what==='trial'\|\|what==='filter'\|\|what==='tile'\)\)return;/);
 assert.match(js,/t\.id!=='yl-search'\|\|ui\.sending/);
});

test('marketing prepare: the window cannot be left while creating or saving',()=>{
 const js=read('admin/marketing-prepare.js');
 assert.match(js,/function mayLeave\(\)\{if\(busy\|\|promptSaving\)\{say\(tr\('Enregistrement en cours/);
 assert.match(js,/promptSaving=true;b\.disabled=true;/);
 assert.match(js,/promptSaving=false;b\.disabled=false;/);
 // Escape and the Cancel/Close buttons both go through mayLeave.
 assert.match(js,/dlg\.addEventListener\('cancel',function\(ev\)\{if\(!mayLeave\(\)\)ev\.preventDefault\(\);\}\);/);
});

test('surfaces added since November already carry a safe escape (regression pins)',()=>{
 // Brief calculator: Cancel/Back discard only panel edits, dirty close asks.
 const bq=read('admin/brief-quote.js');
 assert.match(bq,/data-bq-cancel>'\+esc\(tr\('Annuler','Cancel'\)\)/);
 assert.match(bq,/data-bq-review-back>'\+esc\(tr\('Retour à la révision','Back to review'\)\)/);
 // Collaboration preview: both forms have Annuler/Cancel reset, nothing async.
 const collab=read('admin/collaboration.js');
 assert.equal((collab.match(/type="reset" class="btn sm line">/g)||[]).length,2);
 // Project-form link dialog: Fermer/Close via method="dialog" (Escape too), nothing saved.
 const pf=read('admin/project-form-link.js');
 assert.match(pf,/<form method="dialog" novalidate>/);
 assert.match(pf,/value="cancel" class="btn line" formnovalidate>'\+esc\(tr\('Fermer','Close'\)\)/);
 // Feature progress: inline add/status, every control disabled while saving.
 const fp=read('admin/feature-progress.js');
 assert.match(fp,/saving=true;render\(\);/);
 assert.match(fp,/data-fp-status[^>]*\(saving\?' disabled':''\)/);
 // Case finder + create menu: Escape closes.
 assert.match(read('admin/case-finder.js'),/if\(e\.key==='Escape'\)\{e\.preventDefault\(\);closeDialog\(\);\}/);
 assert.match(read('admin/create-menu.js'),/if\(e\.key==='Escape'&&wrap\.open\)/);
});

test('changed scripts are cache-bumped so the installed PWA picks them up',()=>{
 assert.match(read('admin/index.html'),/marketing-prepare\.js\?v=20261231cancel59/);
 assert.match(read('admin/index.html'),/yourloyalty-panel\.js\?v=20261231cancel59/);
 assert.match(read('admin/suivi.html'),/deliverables\.js\?v=20261231cancel59/);
});
