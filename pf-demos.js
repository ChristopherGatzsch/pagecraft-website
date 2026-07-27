/* ===================================================================
   Pagecraft Portfolio — interaktive Lightbox
   Karten mit [data-demo] öffnen die komplette Demo live in einem Overlay.
   Stört die alte Video-Lightbox in script.js nicht (eigene data-demo-Karten).
   Vanilla JS, keine Abhängigkeiten, CSP-konform (externe 'self'-Datei).
   =================================================================== */
(function () {
  'use strict';

  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-demo]'));
  if (!cards.length) return;

  var overlay = null, lastFocus = null;

  function close() {
    if (!overlay) return;
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = '';
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function onKey(e) { if (e.key === 'Escape') close(); }

  function open(card) {
    lastFocus = card;
    var src = card.getAttribute('data-demo');
    var title = card.getAttribute('data-title') || 'Demo';
    var tag = card.getAttribute('data-tag') || '';

    overlay = document.createElement('div');
    overlay.className = 'pf-lightbox is-demo';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', title + ' — Live-Demo');
    overlay.innerHTML =
      '<div class="pf-lb-inner is-demo">' +
        '<div class="pf-lb-bar">' +
          '<span class="pf-lb-title">' +
            (tag ? '<span class="pf-lb-tag"></span>' : '') +
            '<span></span>' +
          '</span>' +
          '<span class="pf-lb-actions">' +
            '<a class="pf-lb-open" target="_blank" rel="noopener">In neuem Tab öffnen ↗</a>' +
            '<button type="button" class="pf-lb-close" aria-label="Schließen">&times;</button>' +
          '</span>' +
        '</div>' +
        '<iframe class="pf-lb-frame"></iframe>' +
        '<div class="pf-lb-hint"></div>' +
      '</div>';

    // Inhalte sicher setzen (kein HTML-Injection)
    if (tag) overlay.querySelector('.pf-lb-tag').textContent = tag;
    overlay.querySelector('.pf-lb-title span:last-child').textContent = title;
    var hint = card.getAttribute('data-hint') ||
      'Fiktives Demo-Design aus dem Pagecraft-Studio — voll interaktiv. Esc oder Klick außerhalb schließt.';
    overlay.querySelector('.pf-lb-hint').textContent = hint;
    overlay.querySelector('.pf-lb-open').setAttribute('href', src);
    var frame = overlay.querySelector('.pf-lb-frame');
    frame.setAttribute('title', 'Live-Demo: ' + title);
    frame.setAttribute('src', src);

    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    overlay.querySelector('.pf-lb-close').addEventListener('click', close);

    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    overlay.querySelector('.pf-lb-close').focus();
  }

  cards.forEach(function (card) {
    card.addEventListener('click', function () { open(card); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(card); }
    });
  });
})();
