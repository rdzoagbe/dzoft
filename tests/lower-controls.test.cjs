'use strict';
/* Lower dead-control findings (29 Dec 2026): finance/suivi tiles act,
   demo galleries open a lightbox, wordmarks link home, uploads show
   they are sending. Invented data only. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('suivi invoice tiles are buttons that scroll to their section', () => {
  const html = read('admin/suivi.html');
  for (const go of ['iv-explanation', 'iv-history', 'iv-create']) {
    assert.match(html, new RegExp(`<button type="button" data-iv-go="${go}">`), go);
  }
  assert.match(html, /id="iv-create"/);
  assert.match(html, /id="iv-history"/);
  assert.match(html, /querySelectorAll\('\[data-iv-go\]'\)[\s\S]{0,300}scrollIntoView/);
  assert.doesNotMatch(html, /<div><span>Devis accepté<\/span>/, 'no inert tile left');
});

test('suivi payment rows open the payments tab', () => {
  const js = read('admin/project-summary.js');
  assert.match(js, /<button type="button" class="ps-row ps-row-go/);
  assert.match(js, /data-ps-go="billing" data-ps-part="invoices"/);
  assert.match(read('admin/project-workspace-tabs.css'), /button\.ps-row\{[^}]*cursor:pointer/);
});

test('demo galleries open a lightbox with keyboard navigation', () => {
  for (const demo of ['boulangerie', 'coiffure', 'plombier']) {
    assert.match(read(`demos/${demo}/index.html`), /demo-lightbox\.js/, demo);
  }
  const js = read('assets/demo-lightbox.js');
  assert.match(js, /querySelectorAll\('\.photo img, figure img'\)/);
  assert.match(js, /showModal/);
  assert.match(js, /ArrowRight/);
  assert.match(js, /Agrandir la photo/);
});

test('wordmarks link home where they were inert', () => {
  assert.match(read('admin/index.html'), /<a class="brand" href="\.\.\/" aria-label="DZOFT — retour au site">/);
  assert.match(read('admin/devis.html'), /<a href="\.\.\/" aria-label="DZOFT — retour au site"><img class="wordmark"/);
  assert.match(read('espace/index.html'), /qbrand"><div><a href="\.\.\/" aria-label="DZOFT — retour au site"><img class="wordmark"/);
});

test('uploads show pending and cannot be sent twice', () => {
  const suivi = read('admin/suivi.html');
  assert.match(suivi, /id="f-up-state" role="status"/);
  assert.match(suivi, /upLabel\.setAttribute\('aria-busy', 'true'\)/);
  assert.match(suivi, /Envoi en cours…/);
  const espace = read('espace/index.html');
  assert.match(espace, /id="up-label"/);
  assert.match(espace, /upLabel\.setAttribute\('aria-busy', 'true'\)/);
  assert.match(read('admin/dossier-brandkit.js'), /label\.setAttribute\('aria-busy','true'\)/);
  assert.match(read('admin/deliverables.js'), /btn\.setAttribute\('aria-busy','true'\)/);
});
