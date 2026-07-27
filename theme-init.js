// Pagecraft — frühe Initialisierung (läuft blockierend im <head>)
// 1) Theme setzen, bevor gerendert wird (kein Hell/Dunkel-Flackern)
// 2) Lokales Entwicklungs-Setup erkennen (Backend-Basis-URL)
// Ausgelagert aus dem Inline-Skript, damit die CSP (script-src 'self') greift.
(function () {
  try {
    var t = localStorage.getItem('pagecraft-theme');
    if (t !== 'light' && t !== 'dark') t = 'light';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
  // Markiert, dass JS aktiv ist — ohne JS bleiben .reveal-Inhalte sichtbar (kein leerer/„komischer" Erstaufbau).
  document.documentElement.classList.add('js');
  if (['localhost', '127.0.0.1', '0.0.0.0'].indexOf(location.hostname) !== -1) {
    window.PAGECRAFT_API_BASE = location.origin;
  }
})();
