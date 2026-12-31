/* All-pages FR/EN guard (31 Dec 2026): every HTML page must offer a language
   translator, and standalone pages (demos, demo-video tool) must not leak
   untranslated French copy in English mode. Exceptions, on purpose:
   - googlefe80f3bfe6ca8091.html: Google ownership file, no visible copy.
   - admin/projet.html: instant redirect; bilingual fallback, the target page
     (admin/suivi.html) carries the switcher and the saved language. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
function htmlFiles(dir = '') {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(e => {
    const rel = dir ? dir + '/' + e.name : e.name;
    if (e.isDirectory()) return e.name === 'node_modules' || e.name === '.git' ? [] : htmlFiles(rel);
    return e.name.endsWith('.html') ? [rel] : [];
  }).sort();
}

test('every page has a FR/EN translator (56 pages, 2 named exceptions)', () => {
  const files = htmlFiles();
  assert.equal(files.length, 56, files.join(','));
  for (const f of files) {
    const h = read(f);
    if (f.startsWith('google')) continue; // ownership file, no copy
    if (f === 'admin/projet.html') { // redirect: bilingual fallback
      assert.match(h, />Projets</, f); assert.match(h, /lang="en">Projects</, f); continue;
    }
    const hasSwitcher = /studio-languages|data-dzoft-lang|data-page-lang|dzoft-page-language\.js/.test(h);
    assert.ok(hasSwitcher, f + ' has no language switcher');
  }
});

test('public pages pair up FR <-> EN and link to their twin', () => {
  for (const f of fs.readdirSync(root).filter(x => x.endsWith('.html'))) {
    if (f === '404.html' || f.startsWith('google')) continue;
    const twin = f === 'devis.html' ? 'en/quote.html' : 'en/' + f;
    assert.ok(fs.existsSync(path.join(root, twin)), f + ' -> ' + twin);
    assert.ok(read(f).includes('href="' + twin + '"'), f + ' does not link ' + twin);
    assert.match(read(f), /<html lang="fr">/, f);
  }
  for (const f of fs.readdirSync(path.join(root, 'en')).filter(x => x.endsWith('.html'))) {
    const h = read('en/' + f);
    assert.match(h, /<html lang="en">/, f);
    assert.match(h, /href="\.\.\/[a-z][^"]*" lang="fr"/, 'en/' + f + ' has no FR switch link');
  }
});

test('signed-in pages show the switcher on the page itself, not only in settings', () => {
  for (const f of ['admin/index.html', 'admin/devis.html', 'admin/suivi.html', 'espace/index.html']) {
    const h = read(f);
    assert.match(h, /data-dzoft-lang="fr"/, f); assert.match(h, /data-dzoft-lang="en"/, f);
    assert.match(h, /dzoft-language\.js\?v=/, f);
  }
  for (const f of ['404.html', 'admin/offline.html']) {
    const h = read(f);
    assert.match(h, /data-lang-block="fr"/, f); assert.match(h, /data-lang-block="en"/, f);
    assert.match(h, /data-page-lang="en"/, f); assert.match(h, /dzoft-ui-locale/, f);
  }
});

/* Visible copy of a standalone page, split the way the translator sees it. */
function visibleStrings(h) {
  const attrs0 = [...h.matchAll(/\b(?:placeholder|title|aria-label|alt|label)="([^"]+)"/g)].map(m => m[1]);
  const body = h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ');
  const decode = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
  const text = body.split(/<[^>]+>/).map(s => decode(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
  return [...new Set([...text, ...attrs0.filter(s => !s.includes("' +")).map(s => s.replace(/&amp;/g, '&'))])];
}
const KEEP = /^(DZOFT|Le Fournil des Coquelicots|Atelier|Nacre|Dubreuil|Bondy|01 00 00 00 00|[\d,]+ €|\d+ €|\d+ rue des Lilas, 93140 Bondy|\d+ avenue des Tilleuls, 93140 Bondy)$/;

test('demos and the demo-video tool translate every visible string (no French leak)', () => {
  for (const f of ['demos/boulangerie/index.html', 'demos/coiffure/index.html', 'demos/plombier/index.html', 'tools/demo-video/fournil.html']) {
    const h = read(f);
    assert.match(h, /dzoft-page-language\.js\?v=20261231-all-pages/, f);
    const dict = JSON.parse(h.match(/window\.DzoftPageEnglish=(\{.*?\});(?:window|<\/script>)/s)[1]);
    for (const [fr, en] of Object.entries(dict)) assert.ok(en && en.trim() && (en !== fr || ['Menu','Services','Pâtisserie','Balayage','Simple,','Description'].includes(fr)), f + ': ' + fr);
    const missing = visibleStrings(h).filter(s => !(s in dict) && !KEEP.test(s));
    assert.deepEqual(missing, [], f + ' untranslated: ' + missing.join(' | '));
  }
});

test('legal English pages keep the French-prevails notice', () => {
  for (const f of ['en/cgv.html', 'en/cgv-2026-10.html', 'en/cgv-2026-11.html', 'en/cgv-2026-12.html', 'en/confidentialite.html']) {
    assert.match(read(f), /French version[^<]*prevails/, f);
    assert.match(read(f), /Translation provided for information only/, f);
  }
});

test('cache versions moved for the pages whose translator changed', () => {
  assert.match(read('admin/sw.js'), /dzoft-admin-offline-v20261231-all-pages/);
  for (const f of ['admin/devis.html', 'admin/suivi.html'])
    assert.match(read(f), /dzoft-language\.js\?v=20261231-all-pages/, f);
});
