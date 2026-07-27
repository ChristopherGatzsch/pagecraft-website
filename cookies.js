/* ===========================================================================
   Pagecraft — Cookie-Hinweis
   Diese Webseite verwendet AUSSCHLIESSLICH technisch notwendige Speicherung
   (Theme-Einstellung im localStorage). Es findet KEIN Tracking und KEINE
   Besucher-Analyse statt — daher ist keine Einwilligung erforderlich und es
   wird beim Besuch kein Consent-Banner gezeigt (§ 25 Abs. 2 TDDDG).
   Der Footer-Link „Cookie-Einstellungen" öffnet einen reinen Info-Hinweis.
   =========================================================================== */
(function () {
  'use strict';

  // Es läuft kein Tracking. Flag bleibt false, falls andere Skripte es prüfen.
  window.PAGECRAFT_TRACKING_ALLOWED = false;

  function buildInfo() {
    if (document.querySelector('.cookie-banner')) return;
    var wrap = document.createElement('div');
    wrap.className = 'cookie-banner';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'Cookie-Hinweis');
    wrap.innerHTML =
      '<div class="cb-inner">' +
        '<div class="cb-text">' +
          '<strong>Cookies &amp; Datenschutz</strong>' +
          '<p>Diese Webseite verwendet nur technisch notwendige Speicherung ' +
          '(Ihre Hell-/Dunkel-Einstellung). Es findet <strong>kein Tracking</strong> ' +
          'und <strong>keine Besucher-Analyse</strong> statt — daher ist keine ' +
          'Einwilligung erforderlich. Details in der ' +
          '<a href="datenschutz.html">Datenschutzerklärung</a>.</p>' +
        '</div>' +
        '<div class="cb-actions">' +
          '<button type="button" class="cb-btn cb-accept">Verstanden</button>' +
        '</div>' +
      '</div>';

    wrap.querySelector('.cb-accept').addEventListener('click', function () {
      hide(wrap);
    });

    document.body.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add('show'); });
  }

  function hide(el) {
    el.classList.remove('show');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 350);
  }

  function init() {
    // Footer-Link „Cookie-Einstellungen" zeigt den Info-Hinweis
    document.querySelectorAll('[data-cookie-settings]').forEach(function (a) {
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        buildInfo();
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
