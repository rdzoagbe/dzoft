'use strict';
/* One header and one menu on every admin page (15 Dec 2026): on a phone, the project page and the quote editor
   carry the dashboard's dark top bar and its bottom bar (four entries + « Plus »). */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const nav=read('admin/editor-navigation.js'),css=read('admin/editor-navigation.css'),v6css=read('admin/workspace-v6.css');

test('the project page and the quote editor load the same menu version',()=>{
  for(const f of ['admin/suivi.html','admin/devis.html']){
    const html=read(f);
    assert.match(html,/editor-navigation\.css\?v=20261229-phase3/,f);
    assert.match(html,/editor-navigation\.js\?v=(?:20261229-(?:phase3|nav)|20270102-navflat)/,f);
  }
});

test('the phone bottom bar has the dashboard’s five entries, then « Plus »',()=>{
  assert.match(nav,/tableau-de-bord\|clients\|devis\|projets\|messages/);
  // Same four entries as the dashboard bar (workspace-v6.css keeps exactly these when the bar is closed).
  for(const slug of ['tableau-de-bord','clients','devis','projets','messages'])assert.ok(v6css.includes(':not([data-route="'+slug+'"])'),slug);
  assert.match(nav,/class="dzoft-editor-more" aria-expanded="false" aria-controls="dzoft-editor-sidebar"/);
  assert.match(nav,/more\.addEventListener\('click',function\(\)\{flip\(more\);\}\)/,'« Plus » opens the same drawer as ☰');
});

test('the bars are for phones only, never in print, and keep the page clear of the bar',()=>{
  assert.match(css,/\.dzoft-editor-phonebar,body\.dzoft-admin\.dzoft-editor \.dzoft-editor-bottom\{display:none\}/);
  assert.match(css,/@media screen and \(max-width:650px\)\{[\s\S]*?\.dzoft-editor-bottom\{display:flex;[^}]*position:fixed/);
  assert.match(css,/body\.dzoft-admin\.dzoft-editor\{padding-bottom:92px\}/);
  assert.match(css,/@media print\{[\s\S]*\.dzoft-editor-phonebar,[\s\S]*\.dzoft-editor-bottom\{display:none!important\}/);
});

test('same colours and sizes as the dashboard bar',()=>{
  assert.ok(v6css.includes('bottom:7px;left:8px;right:8px;z-index:18;background:#171b30;min-height:70px;border-radius:16px'));
  assert.match(css,/left:8px;right:8px;bottom:7px;min-height:70px;padding:8px;border-radius:16px;background:#171b30/);
  assert.match(css,/\.dzoft-editor-phonebar\{[^}]*min-height:64px[^}]*background:#171b30/);
});

test('focus returns to the button that opened the menu',()=>{
  assert.match(nav,/if\(open\)opener=from;/);
  assert.match(nav,/\(opener\.offsetParent\?opener:toggle\)\.focus\(\)/);
});
