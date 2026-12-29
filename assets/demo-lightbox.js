/* Demo gallery lightbox (29 Dec 2026): gallery photos in the trade demos
   open full-screen instead of doing nothing. Keyboard: Esc closes,
   arrows move. The demo pages stay honest: this only enlarges the
   photos already on the page. */
(function () {
  'use strict';
  var imgs = [].slice.call(document.querySelectorAll('.photo img, figure img'));
  if (!imgs.length) return;
  var dialog = document.createElement('dialog');
  dialog.className = 'demo-lightbox';
  dialog.setAttribute('aria-label', 'Photo en plein écran');
  dialog.innerHTML =
    '<style>.demo-lightbox{border:0;padding:0;background:transparent;max-width:min(96vw,1100px)}' +
    '.demo-lightbox::backdrop{background:rgba(10,10,14,.88)}' +
    '.demo-lightbox figure{margin:0;text-align:center}' +
    '.demo-lightbox img{max-width:100%;max-height:82vh;border-radius:14px}' +
    '.demo-lightbox figcaption{color:#fff;font:500 15px system-ui,sans-serif;padding:12px 8px 4px}' +
    '.demo-lightbox .dl-bar{display:flex;gap:8px;justify-content:center;padding:10px}' +
    '.demo-lightbox button{font:600 15px system-ui,sans-serif;border:0;border-radius:999px;padding:10px 18px;cursor:pointer;background:#fff;color:#111}' +
    '.demo-lightbox button:focus-visible{outline:3px solid #7aa2ff;outline-offset:2px}' +
    '.demo-photo-btn{display:block;width:100%;height:100%;padding:0;border:0;background:none;cursor:zoom-in}' +
    '.demo-photo-btn:focus-visible{outline:3px solid #4361ee;outline-offset:3px;border-radius:inherit}</style>' +
    '<figure><img alt=""><figcaption></figcaption></figure>' +
    '<div class="dl-bar"><button type="button" data-dl="prev" aria-label="Photo précédente">← Précédente</button>' +
    '<button type="button" data-dl="close">Fermer ✕</button>' +
    '<button type="button" data-dl="next" aria-label="Photo suivante">Suivante →</button></div>';
  document.body.appendChild(dialog);
  var big = dialog.querySelector('img'), cap = dialog.querySelector('figcaption'), index = 0, opener = null;
  function show(i) {
    index = (i + imgs.length) % imgs.length;
    big.src = imgs[index].currentSrc || imgs[index].src;
    big.alt = imgs[index].alt || '';
    cap.textContent = (imgs[index].alt || '') + ' (' + (index + 1) + '/' + imgs.length + ')';
    dialog.querySelector('[data-dl="prev"]').hidden = imgs.length < 2;
    dialog.querySelector('[data-dl="next"]').hidden = imgs.length < 2;
  }
  imgs.forEach(function (img, i) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'demo-photo-btn';
    btn.setAttribute('aria-label', 'Agrandir la photo : ' + (img.alt || 'photo'));
    img.parentNode.insertBefore(btn, img);
    btn.appendChild(img);
    btn.addEventListener('click', function () {
      opener = btn; show(i);
      if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
      dialog.querySelector('[data-dl="close"]').focus();
    });
  });
  dialog.addEventListener('click', function (e) {
    var b = e.target.closest('[data-dl]');
    if (b) {
      if (b.dataset.dl === 'close') dialog.close();
      else show(index + (b.dataset.dl === 'next' ? 1 : -1));
    } else if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') show(index + 1);
    if (e.key === 'ArrowLeft') show(index - 1);
  });
  dialog.addEventListener('close', function () { if (opener) opener.focus(); });
})();
