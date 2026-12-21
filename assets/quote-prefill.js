/* DZOFT quote page · link sent from the admin (« Envoyer le formulaire de projet », 17 Dec 2026, Roland's request).
   The link carries what Roland already knows after the « # » (never sent to the server): first name, project type,
   e-mail, phone. They only fill empty fields, as plain values; the visitor can change everything, and nothing is
   sent before « Envoyer ma demande ». Unknown keys or values are ignored. Same file for devis.html and en/quote.html. */
(function(){
  'use strict';
  var KINDS = { page: 'Page de présentation', vitrine: 'Site vitrine', pwa: 'Application web installable (PWA)', mobile: 'Application mobile', video: 'Vidéo de présentation', marketing: 'Marketing', conseil: 'Je ne sais pas encore' };
  var raw = String(location.hash || '').slice(1);
  if (raw.indexOf('=') < 0) return;
  var p;
  try { p = new URLSearchParams(raw); } catch (e) { return; }
  function clean(v, max){ return String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max); }
  function fill(id, v){ var el = document.getElementById(id); if (el && v && !el.value) el.value = v; }
  var email = clean(p.get('email'), 200), tel = clean(p.get('tel'), 40);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) email = '';
  if (tel && !/^\+?[0-9][0-9 ().-]{5,38}$/.test(tel)) tel = '';
  fill('prenom', clean(p.get('prenom'), 80));
  fill('contact', email || tel);
  fill('phone', tel);
  var kind = KINDS[clean(p.get('type'), 20)], sel = document.getElementById('projet');
  if (kind && sel && !sel.value) { sel.value = kind; sel.dispatchEvent(new Event('change')); }
})();
