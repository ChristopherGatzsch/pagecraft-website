/* Pagecraft — Support-Ticket-Formular.
   Sendet als JSON ans eigene Backend: POST /api/support/submit (same-origin,
   nginx proxyt intern). Die Ticket-Nummer erzeugt der Server (ticket_number). */
(function () {
  'use strict';
  var form = document.getElementById('support-form');
  if (!form) return;
  var statusEl = document.getElementById('sup-status');
  var submitBtn = document.getElementById('sup-submit');
  var DEMO = location.protocol === 'file:';

  function showErr(msg) {
    statusEl.className = 'sup-status err';
    statusEl.textContent = msg;
    statusEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }
  function genTicket() {
    var s = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = '';
    for (var i = 0; i < 6; i++) r += s[Math.floor(Math.random() * s.length)];
    return 'SUP-2026-' + r;
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    statusEl.className = 'sup-status'; statusEl.style.display = 'none';
    if (!val('sup-name'))    return showErr('Bitte Namen eintragen.');
    if (!val('sup-email'))   return showErr('Bitte E-Mail eintragen.');
    if (!val('sup-subject')) return showErr('Bitte Betreff eintragen.');
    if (!val('sup-message')) return showErr('Bitte beschreiben Sie Ihr Anliegen.');
    if (!document.getElementById('sup-consent').checked)
      return showErr('Bitte bestätigen Sie die Datenschutzerklärung, um fortzufahren.');

    var type = (document.querySelector('input[name="sup_type"]:checked') || {}).value || 'kunde';
    var honeypot = (form.querySelector('[name="website"]') || {}).value || '';

    submitBtn.setAttribute('disabled', 'true');
    submitBtn.textContent = 'Wird gesendet …';

    var payload = {
      website: honeypot,                 // Honeypot — Server wertet aus
      ticket_type: type,
      name: val('sup-name'),
      email: val('sup-email'),
      subject: val('sup-subject'),
      message: val('sup-message'),
      datenschutz: 'ja',
    };

    // Ticket-Nummer kommt vom Server; bei Honeypot-Treffern liefert er null
    // (stille Annahme) — dann Bestätigung ohne Nummer anzeigen.
    function done(ticketNo) {
      form.style.display = 'none';
      var d = document.getElementById('sup-done');
      document.getElementById('sup-done-line').textContent =
        'Vielen Dank. Die Anfrage ist bei uns eingegangen. Wir melden uns innerhalb von 24 Stunden per E-Mail an ' + val('sup-email') + '.' + (ticketNo ? ' Ihre Ticket-Nummer: ' + ticketNo + '.' : '');
      d.style.display = 'block';
      d.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }

    if (DEMO) { setTimeout(function () { done(genTicket()); }, 800); return; }

    try {
      var res = await fetch('/api/support/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      var data = null;
      try { data = await res.json(); } catch (e2) {}
      if (res.ok && data && data.ok) done(data.ticket_number);
      else throw new Error('support_' + res.status);
    } catch (err) {
      submitBtn.removeAttribute('disabled');
      submitBtn.textContent = 'Ticket absenden';
      showErr('Senden fehlgeschlagen. Bitte später erneut versuchen oder direkt per E-Mail melden.');
    }
  });
})();
