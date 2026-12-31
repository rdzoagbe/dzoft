/* FR/EN translator for standalone pages (demos, demo-video tool).
   The page defines window.DzoftPageEnglish = { "Texte français": "English text", ... }
   and optionally window.DzoftPagePatterns = [[/regex/, "replacement $1"], ...]
   for sentences built with a name, date or amount. The choice is saved under
   the same key as the admin/client workspace (dzoft-ui-locale), so it carries
   across pages. Only interface copy is translated: never what a visitor types. */
(function () {
  'use strict';
  var dict = window.DzoftPageEnglish || {};
  var patterns = (window.DzoftPagePatterns || []).concat([[/^Agrandir la photo : (.+)$/, function(m, alt){ return 'Enlarge photo: ' + (dict[alt] || alt); }]]);
  /* Shared demo chrome (lightbox). */
  var common = {
    'Photo en plein écran': 'Photo full screen',
    '← Précédente': '← Previous',
    'Fermer ✕': 'Close ✕',
    'Suivante →': 'Next →',
    'Photo précédente': 'Previous photo',
    'Photo suivante': 'Next photo',
    'Langue': 'Language'
  };
  Object.keys(common).forEach(function (k) { if (!(k in dict)) dict[k] = common[k]; });

  var storageKey = 'dzoft-ui-locale';
  var locale = 'fr';
  try { locale = localStorage.getItem(storageKey) === 'en' ? 'en' : 'fr'; } catch (_) {}
  var originalText = new WeakMap(), renderedText = new WeakMap();
  var originalAttrs = new WeakMap(), renderedAttrs = new WeakMap();
  var busy = false;

  /* French date words inside composed sentences (summaries, day buttons). */
  var dateWords = { lundi:'Monday', mardi:'Tuesday', mercredi:'Wednesday', jeudi:'Thursday', vendredi:'Friday', samedi:'Saturday', dimanche:'Sunday',
    'lun.':'Mon', 'mar.':'Tue', 'mer.':'Wed', 'jeu.':'Thu', 'ven.':'Fri', 'sam.':'Sat', 'dim.':'Sun',
    janvier:'January', 'février':'February', mars:'March', avril:'April', mai:'May', juin:'June', juillet:'July', 'août':'August',
    septembre:'September', octobre:'October', novembre:'November', 'décembre':'December',
    'janv.':'Jan', 'févr.':'Feb', 'avr.':'Apr', 'juil.':'Jul', 'sept.':'Sep', 'oct.':'Oct', 'nov.':'Nov', 'déc.':'Dec' };
  function dateEnglish(core) {
    var changed = false;
    var out = core.replace(/[A-Za-zÀ-ÿ]+\.?/g, function (w) {
      var en = dateWords[w.toLowerCase()];
      if (en) { changed = true; return en; }
      return w;
    });
    return changed ? out : null;
  }
  function coreEnglish(core, depth) {
    if (dict[core] != null) return dict[core];
    for (var i = 0; i < patterns.length; i++) {
      if (patterns[i][0].test(core)) {
        var repl = patterns[i][1];
        if (typeof repl === 'function') return core.replace(patterns[i][0], repl);
        /* Captures (a service, a date, a name) are translated too, never copied
           verbatim: "Votre rendez-vous : Coupe…, vendredi 2 janvier à 9 h 30." */
        return core.replace(patterns[i][0], function () {
          var args = arguments, out = repl;
          for (var n = 1; n < args.length - 2; n++) {
            var cap = String(args[n] == null ? '' : args[n]);
            var en = (depth || 0) < 3 ? coreEnglish(cap.trim(), (depth || 0) + 1) : null;
            out = out.split('$' + n).join(en != null ? en : cap);
          }
          return out;
        });
      }
    }
    /* Composed labels: "Coupe, shampooing, coiffage · 48 €" */
    if (core.indexOf(' · ') > -1 && (depth || 0) < 3) {
      var changed = false;
      var parts = core.split(' · ').map(function (part) {
        var en = coreEnglish(part.trim(), (depth || 0) + 1);
        if (en != null) { changed = true; return en; }
        return part;
      });
      if (changed) return parts.join(' · ');
    }
    return dateEnglish(core);
  }
  function translate(raw) {
    if (locale !== 'en') return raw;
    var lead = (raw.match(/^\s*/) || [''])[0], tail = (raw.match(/\s*$/) || [''])[0];
    var core = raw.trim().replace(/\s+/g, ' ');
    if (!core) return raw;
    var out = coreEnglish(core, 0);
    return out == null ? raw : lead + out + tail;
  }

  function process(root) {
    if (!root || busy) return;
    busy = true;
    try {
      var nodes = [];
      if (root.nodeType === Node.TEXT_NODE) nodes.push(root);
      else {
        var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) nodes.push(w.currentNode);
      }
      nodes.forEach(function (n) {
        var p = n.parentElement;
        if (!p || p.closest('script,style,textarea,[contenteditable],[data-no-translate]')) return;
        if (!originalText.has(n) || n.nodeValue !== renderedText.get(n)) originalText.set(n, n.nodeValue);
        var out = translate(originalText.get(n));
        renderedText.set(n, out);
        if (n.nodeValue !== out) {
          /* A choice without its own value would submit the translated word. */
          if (p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', originalText.get(n).trim());
          n.nodeValue = out;
        }
      });
      var els = root.nodeType === Node.ELEMENT_NODE ? [root].concat([].slice.call(root.querySelectorAll('*'))) : [].slice.call(document.querySelectorAll('*'));
      els.forEach(function (el) {
        if (el.closest && el.closest('script,style,[data-no-translate]')) return;
        ['placeholder', 'title', 'aria-label', 'alt', 'label'].forEach(function (attr) {
          if (!el.hasAttribute || !el.hasAttribute(attr)) return;
          var orig = originalAttrs.get(el), rend = renderedAttrs.get(el);
          if (!orig) { orig = {}; originalAttrs.set(el, orig); }
          if (!rend) { rend = {}; renderedAttrs.set(el, rend); }
          var cur = el.getAttribute(attr);
          if (!(attr in orig) || cur !== rend[attr]) orig[attr] = cur;
          var out = translate(orig[attr]);
          rend[attr] = out;
          if (cur !== out) el.setAttribute(attr, out);
        });
      });
    } finally { busy = false; }
  }

  function buildSwitcher() {
    if (document.querySelector('[data-page-lang-switcher]')) return;
    var style = document.createElement('style');
    style.textContent =
      '.dzoft-lang-switcher{display:inline-flex;gap:2px;align-items:center;background:rgba(20,24,40,.92);border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:3px;font:600 13px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}' +
      '.dzoft-lang-switcher button{border:0;background:transparent;color:#cfd8ea;border-radius:999px;padding:6px 12px;min-height:36px;cursor:pointer;font:inherit}' +
      '.dzoft-lang-switcher button[aria-pressed="true"]{background:#fff;color:#141828}' +
      '.dzoft-lang-switcher button:focus-visible{outline:3px solid #7aa2ff;outline-offset:2px}' +
      '.dzoft-lang-switcher--fixed{position:fixed;right:14px;bottom:14px;z-index:9999;box-shadow:0 6px 24px rgba(0,0,0,.35)}' +
      '.dzoft-lang-switcher--hover{opacity:0;transition:opacity .2s}.dzoft-lang-switcher--hover:hover,.dzoft-lang-switcher--hover:focus-within{opacity:1}';
    document.head.appendChild(style);
    var box = document.createElement('div');
    box.className = 'dzoft-lang-switcher' + (document.body.hasAttribute('data-lang-switcher-hover') ? ' dzoft-lang-switcher--fixed dzoft-lang-switcher--hover' : ' dzoft-lang-switcher--fixed');
    box.setAttribute('data-page-lang-switcher', '');
    box.setAttribute('data-no-translate', '');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Langue / Language');
    box.innerHTML = '<button type="button" data-page-lang="fr" aria-pressed="true" aria-label="Français">FR</button>' +
      '<button type="button" data-page-lang="en" aria-pressed="false" aria-label="English">EN</button>';
    var slot = document.querySelector('[data-lang-switcher-slot]');
    if (slot) { box.classList.remove('dzoft-lang-switcher--fixed'); slot.appendChild(box); }
    else document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-page-lang]');
      if (b) setLanguage(b.dataset.pageLang);
    });
  }

  function setLanguage(next) {
    locale = next === 'en' ? 'en' : 'fr';
    document.documentElement.lang = locale;
    try { localStorage.setItem(storageKey, locale); } catch (_) {}
    document.querySelectorAll('[data-page-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.pageLang === locale));
    });
    process(document);
    document.dispatchEvent(new CustomEvent('dzoft:locale-change', { detail: { locale: locale } }));
  }

  function init() {
    buildSwitcher();
    setLanguage(locale);
    new MutationObserver(function (records) {
      records.forEach(function (r) {
        if (r.type === 'childList') r.addedNodes.forEach(process);
        else if (r.type === 'characterData') process(r.target);
        else if (r.type === 'attributes') process(r.target);
      });
    }).observe(document.body, { childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label', 'alt', 'label'], subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
