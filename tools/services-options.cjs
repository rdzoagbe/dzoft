/* Options section of the Services page (21 Dec 2026, Roland's request), built from assets/dzoft-estimate.js, the one place
   where prices live, so the page shows exactly the ranges of the estimate page. Run `node tools/services-options.cjs` after
   changing a price: it rewrites the block between <!-- options:start --> and <!-- options:end --> in services.html and
   en/services.html. tests/services-options.test.cjs fails when a page is out of date. */
'use strict';
const fs = require('fs'), path = require('path');
const E = require('../assets/dzoft-estimate.js');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function price(o, en, plus) {
  const m = E.money;
  const p = o.high > o.low ? m(o.low).replace(/\s€$/, '') + (en ? ' to ' : ' à ') + m(o.high) : m(o.low);
  return (plus ? '+ ' : '') + p + (o.month ? (en ? ' a month' : ' par mois') : '');
}
function build(en) {
  const kinds = Object.entries(E.KINDS);
  const cols = kinds.map(([name, k]) => {
    // Marketing services are each a price of their own; the other options are added to a package.
    const plus = !(k.groups && !k.groups.some(g => g.id === 'style'));
    const rows = k.options.map(o => [en ? o.en : o.fr, price(o, en, plus)]);
    if (k.groups) {
      const style = k.groups.find(g => g.id === 'style'), len = k.groups.find(g => g.id === 'len');
      if (style) style.items.filter(i => i.base && i.base !== k.from).forEach(i => rows.unshift([(en ? i.en : i.fr) + (en ? ' (instead of animation)' : ' (au lieu de l’animation)'), (en ? 'from ' : 'dès ') + E.money(i.base)]));
      if (len) len.items.filter(i => i.add).forEach(i => rows.push([(en ? i.en : i.fr) + (en ? ' (animated video)' : ' (vidéo animée)'), '+ ' + E.money(i.add)]));
      const quote = [].concat(style ? style.items : [], len ? len.items : []).filter(i => i.quote).map(i => en ? i.en : i.fr);
      if (quote.length) rows.push([quote.map((q, n) => n ? q.charAt(0).toLowerCase() + q.slice(1) : q).join(', ').replace(/3d/, '3D'), en ? 'priced on request' : 'sur devis']);
    }
    return '      <details class="opt-col"><summary><h3>' + esc(en ? k.en : name) + ' <small>' + (en ? 'from ' : 'dès ') + esc(E.money(k.from)) + '</small></h3></summary><ul>' +
      rows.map(r => '<li><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></li>').join('') + '</ul></details>';
  });
  return '<!-- options:start -->\n<section class="opts" aria-labelledby="opts-title">\n  <div class="wrap">\n' +
    '    <h2 id="opts-title">' + (en ? 'Options' : 'Les options') + '</h2>\n' +
    '    <p class="opts-lead">' + (en ? 'Added to your package only if you need them. Choose your project to see its options and their prices. Indicative prices, net, VAT not applicable: the written quote sets the exact price. '
      : 'Ajoutées au forfait seulement si vous en avez besoin. Choisissez votre projet pour voir ses options et leurs prix. Prix indicatifs, nets, TVA non applicable : le devis écrit fixe le prix exact. ') +
    '<a href="' + (en ? 'quote.html' : 'devis.html') + '">' + (en ? 'Estimate my project' : 'Estimer mon projet') + '</a>.</p>\n' +
    '    <div class="opt-grid">\n' + cols.join('\n') + '\n    </div>\n  </div>\n</section>\n<!-- options:end -->';
}
function apply(file, en, write) {
  const p = path.join(__dirname, '..', file), s = fs.readFileSync(p, 'utf8');
  const out = s.replace(/<!-- options:start -->[\s\S]*?<!-- options:end -->/, build(en));
  if (write && out !== s) fs.writeFileSync(p, out);
  return out === s;
}
module.exports = { build, apply };
if (require.main === module) { apply('services.html', false, true); apply('en/services.html', true, true); console.log('Services options updated.'); }
