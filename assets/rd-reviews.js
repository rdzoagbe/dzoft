/* Published client reviews (left from the client space, published from the admin).
   Fills <section id="avis-clients"> and keeps it hidden while there is none.
   Dates shown as required by the Code de la consommation (L111-7-2, D111-10).
   One anonymous read, without the visitor's session: nothing is stored in the browser. */
(function () {
  var box = document.getElementById('avis-clients');
  if (!box || !window.fetch) return;
  // Public "anon" key, the same as in admin/sb.js: row level security protects the data.
  var URL = 'https://rzghbvmszbjlqkdjzpxc.supabase.co/rest/v1/rpc/public_reviews';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ6Z2hidm1zemJqbHFrZGp6cHhjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMwMDQ0MTEsImV4cCI6MjEwODU4MDQxMX0.LtN4aeyRY8Xf7s6vmoLU1QfRl_aCXOdtyAGSYdgHkZM';
  var SHOWN = 3;
  var en = document.documentElement.lang === 'en';
  function t(fr, eng) { return en ? eng : fr; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function day(v) { return new Date(v).toLocaleDateString(en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }); }
  function card(r, i) {
    var n = Math.max(1, Math.min(5, Math.round(r.rating)));
    var project = r.live_on ? t('Projet mis en ligne le ', 'Project went live on ') + day(r.live_on) : r.signed_on ? t('Projet commandé le ', 'Project ordered on ') + day(r.signed_on) : '';
    return '<li class="rv"' + (i >= SHOWN ? ' hidden' : '') + '><div class="rv-stars" role="img" aria-label="' + n + t(' sur 5', ' out of 5') + '">' + '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n) + '</div>' +
      '<blockquote>' + esc(r.body) + '</blockquote>' +
      (r.reply ? '<p class="rv-reply"><b>' + t('Réponse de Roland :', 'Reply from Roland:') + '</b> ' + esc(r.reply) + '</p>' : '') +
      '<p class="rv-by"><b>' + esc(r.name) + '</b>' + (r.activity ? ' · ' + esc(r.activity) : '') + '<span>' + t('Avis publié le ', 'Review published on ') + day(r.published_at || r.at) +
      (r.edited_at ? t(', modifié par son auteur le ', ', edited by its author on ') + day(r.edited_at) : '') + '</span>' + (project ? '<span>' + project + '</span>' : '') + '</p></li>';
  }
  fetch(URL, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: '{}' })
    .then(function (r) { if (!r.ok) throw new Error('reviews'); return r.json(); })
    .then(function (list) {
      if (!Array.isArray(list) || !list.length) return;
      var avg = (list.reduce(function (s, r) { return s + r.rating; }, 0) / list.length).toFixed(1);
      box.querySelector('.rv-sum').textContent = en ? 'Average rating: ' + avg + ' / 5, from ' + list.length + (list.length > 1 ? ' reviews.' : ' review.') :
        'Note moyenne : ' + avg.replace('.', ',') + ' / 5, sur ' + list.length + ' avis.';
      var ul = box.querySelector('.rv-list'), more = box.querySelector('.rv-more');
      ul.innerHTML = list.map(card).join('');
      if (list.length > SHOWN) {
        more.textContent = t('Voir tous les avis (', 'See all reviews (') + list.length + ')';
        more.hidden = false;
        more.onclick = function () {
          var rest = ul.querySelectorAll('[hidden]');
          [].forEach.call(rest, function (x) { x.hidden = false; });
          more.hidden = true;
          rest[0].tabIndex = -1; rest[0].focus();
        };
      }
      box.hidden = false;
    }).catch(function () {}); // no review shown rather than a broken block
})();
