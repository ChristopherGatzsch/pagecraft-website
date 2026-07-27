// Pagecraft — interactivity
(function () {
  'use strict';

  // ============================ Theme (Light/Dark) ============================
  // Priorität: localStorage > "light" (Light ist Standard)
  const THEME_KEY = 'pagecraft-theme';
  const root = document.documentElement;

  function getInitialTheme() {
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored === 'light' || stored === 'dark') return stored;
    } catch (e) {}
    return 'light';
  }

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
    document.querySelectorAll('.theme-toggle').forEach(btn => {
      btn.setAttribute('aria-label', theme === 'light' ? 'Auf Dark-Modus wechseln' : 'Auf Light-Modus wechseln');
      btn.setAttribute('title', theme === 'light' ? 'Dark-Modus' : 'Light-Modus');
    });
    // Browser-URL-Bar-Farbe an aktives Theme koppeln (statt System-Präferenz)
    const color = theme === 'dark' ? '#1E2433' : '#FAFBFD';
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', color));
  }

  // initial — falls noch nicht gesetzt (inline script in <head> setzt es früh, um Flash zu vermeiden)
  if (!root.hasAttribute('data-theme')) {
    applyTheme(getInitialTheme());
  } else {
    applyTheme(root.getAttribute('data-theme'));
  }

  // Toggle-Klicks
  document.querySelectorAll('.theme-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
    });
  });

  // ============================ Header-Scroll-Schatten ============================
  const header = document.querySelector('.header');
  const onScroll = () => {
    if (!header) return;
    if (window.scrollY > 8) header.classList.add('scrolled');
    else header.classList.remove('scrolled');
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ============================ Hamburger / Mobile Menu ============================
  const hamburger = document.querySelector('.hamburger');
  const mobileMenu = document.querySelector('.mobile-menu');
  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => {
      const open = mobileMenu.classList.toggle('open');
      hamburger.classList.toggle('open', open);
      document.body.classList.toggle('no-scroll', open);
    });
    mobileMenu.querySelectorAll('a').forEach(a =>
      a.addEventListener('click', () => {
        mobileMenu.classList.remove('open');
        hamburger.classList.remove('open');
        document.body.classList.remove('no-scroll');
      })
    );
  }

  // ============================ FAQ-Toggle (Fallback) ============================
  document.querySelectorAll('.faq-item').forEach(item => {
    const q = item.querySelector('.faq-q');
    if (!q) return;
    q.addEventListener('click', () => item.classList.toggle('open'));
  });

  // ============================ Reveal-Animation bei Scroll ============================
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  const reveals = document.querySelectorAll('.reveal');
  // Sofort einblenden, was beim Laden bereits im Sichtbereich ist — nicht auf Scroll/Klick/IO warten.
  // Verhindert, dass Inhalte beim ersten (kalten) Aufruf unsichtbar/„komisch" bleiben, bis man interagiert.
  const revealInView = () => reveals.forEach(el => {
    if (!el.classList.contains('in') && el.getBoundingClientRect().top < window.innerHeight * 0.95) el.classList.add('in');
  });
  revealInView();
  reveals.forEach(el => { if (!el.classList.contains('in')) io.observe(el); });
  window.addEventListener('load', revealInView);
})();

// Portfolio-Videos: abspielen, wenn sichtbar — pausieren, wenn nicht
(function () {
  var vids = document.querySelectorAll('video[data-pf-video]');
  if (!vids.length) return;
  if (!('IntersectionObserver' in window)) { vids.forEach(function(v){ v.play().catch(function(){}); }); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.play().catch(function(){}); }
      else { e.target.pause(); }
    });
  }, { threshold: 0.3 });
  vids.forEach(function (v) { io.observe(v); });
})();

// Portfolio-Lightbox: Klick auf Karte oeffnet Video-Overlay auf der Seite
(function () {
  var cards = document.querySelectorAll('.pf-card');
  if (!cards.length) return;

  function openLightbox(src, poster, caption) {
    var ov = document.createElement('div');
    ov.className = 'pf-lightbox';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', caption);
    ov.innerHTML =
      '<div class="pf-lb-inner">' +
        '<button type="button" class="pf-lb-close" aria-label="Schließen">&times;</button>' +
        '<video controls autoplay muted loop playsinline></video>' +
        '<div class="pf-lb-caption"></div>' +
      '</div>';
    var video = ov.querySelector('video');
    video.poster = poster || '';
    video.src = src;
    ov.querySelector('.pf-lb-caption').textContent = caption;

    function close() {
      try { video.pause(); } catch (e) {}
      ov.remove();
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    }
    function onKey(e) { if (e.key === 'Escape') close(); }

    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    ov.querySelector('.pf-lb-close').addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    document.body.appendChild(ov);
  }

  cards.forEach(function (card) {
    var v = card.querySelector('video[data-pf-video]');
    if (!v) return;
    card.addEventListener('click', function () {
      var source = v.querySelector('source');
      var src = source ? source.getAttribute('src') : v.getAttribute('src');
      if (!src) return;
      var title = card.querySelector('h3') ? card.querySelector('h3').textContent : 'Demo';
      var tag = card.querySelector('.pf-tag') ? card.querySelector('.pf-tag').textContent : '';
      openLightbox(src, v.getAttribute('poster'), (tag ? tag + ' · ' : '') + title + ' — Demo-Konzept (fiktives Unternehmen)');
    });
  });
})();
