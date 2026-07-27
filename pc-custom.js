/* ===========================================================================
   Pagecraft — Custom-Paket-Konfigurator
   Eigenständig; sendet als UNVERBINDLICHE ANFRAGE (JSON, mode 'inquiry') an
   denselben Backend-Endpoint POST /api/orders wie das Bestell-Modal
   (gleicher Posteingang, Vorgangsnummer vom Server). Lokal = Demo.
   Preise sind geschätzte Richtwerte und unten zentral editierbar.
   =========================================================================== */
(function () {
  'use strict';
  const cfgEl = document.getElementById('cc-config');
  const sumEl = document.getElementById('cc-summary');
  if (!cfgEl || !sumEl) return;

  const DEMO_MODE = (() => {
    if (typeof window.PAGECRAFT_DEMO_MODE === 'boolean') return window.PAGECRAFT_DEMO_MODE;
    const h = location.hostname;
    if (['localhost', '127.0.0.1', '0.0.0.0', ''].includes(h)) return true;
    if (location.protocol === 'file:') return true;
    return false;
  })();

  const eur = n => new Intl.NumberFormat('de-DE').format(Math.round(n)) + ' €';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ======================= KATALOG (Richtwerte, editierbar) ================= */
  const BASE  = { name: 'Grundgerüst', price: 590, desc: 'Startseite, responsives Design, Impressum & Datenschutz, 1 Korrekturrunde, kurze Lieferzeit.' };
  const TABS  = { name: 'Weitere Unterseiten', unit: 120, max: 14, note: 'zusätzliche Untertabs · je Seite' };
  const LANGS = { name: 'Weitere Sprachen', unit: 400, max: 5, note: 'mehrsprachig · je zusätzliche Sprache' };
  const DESIGN = [
    { id: 'tpl',  name: 'Vorlagen-basiert',     price: 0,    desc: 'sauber & bewährt — im Grundgerüst enthalten' },
    { id: 'ind',  name: 'Individuelles Design',  price: 790,  desc: 'eigenes Layout, auf deine Marke abgestimmt' },
    { id: 'prem', name: 'Premium-individuell',   price: 1490, desc: 'kein Limit bei Gestaltung & Interaktion' },
  ];
  const FEATURES = [
    { id: 'anim',    name: 'Animationen & Interaktionen',           price: 300 },
    { id: 'form',    name: 'Erweitertes Kontakt-/Anfrageformular',  price: 90 },
    { id: 'seo',     name: 'Basis-SEO (Meta, Sitemap, Performance)',price: 150 },
    { id: 'seopro',  name: 'Erweiterte SEO-Optimierung',           price: 350 },
    { id: 'blog',    name: 'Blog / News-Bereich',                  price: 350 },
    { id: 'gallery', name: 'Bildergalerie / Portfolio',            price: 200 },
    { id: 'booking', name: 'Termin-/Buchungsanfrage',              price: 250 },
    { id: 'news',    name: 'Newsletter-Anbindung',                 price: 150 },
  ];
  const SERVICES = [
    { id: 'express', name: 'Express-Lieferung', price: 290, desc: 'priorisierte Bearbeitung' },
    { id: 'texte',   name: 'Texterstellung',    price: 390, desc: 'wir texten alle Seiten in deinem Ton' },
    { id: 'logo',    name: 'Logo-Design',       price: 190, desc: 'individuelles Logo, mehrere Entwürfe' },
    { id: 'korrektur', name: 'Zusätzliche Korrekturrunde', price: 90, desc: 'eine weitere Runde über die enthaltene hinaus' },
  ];
  const ABO = { id: 'wartung', name: 'Wartungs-Abo', price: 39, desc: 'Nur 39 €/Monat — Updates, Backups, Monitoring & kleine Inhaltsänderungen. Jederzeit kündbar.' };
  /* ========================================================================= */

  // Sichtbare, sinnvolle Voreinstellung (typische Kleinseite: Startseite + 2 Unterseiten + Kontaktformular).
  // Alles im Konfigurator sichtbar angehakt/zählend und jederzeit abwählbar — keine versteckten Posten.
  const state = { tabs: 2, langs: 0, design: 'tpl', features: new Set(['form']), services: new Set(), abo: false };

  const priceTag = (p, suffix) => `<span class="cc-oprice${p ? '' : ' free'}">${p ? '+ ' + eur(p) + (suffix || '') : 'inklusive'}</span>`;

  function optCheck(kind, o, suffix) {
    const on = (kind === 'feature' && state.features.has(o.id)) || (kind === 'service' && state.services.has(o.id)) || (kind === 'abo' && state.abo);
    return `<label class="cc-opt${on ? ' is-on' : ''}" data-kind="${kind}" data-id="${o.id}">
      <input type="checkbox" value="${o.id}"${on ? ' checked' : ''}>
      <div class="cc-obody"><div class="cc-ohead"><span class="cc-oname">${esc(o.name)}</span>${priceTag(o.price, suffix)}</div>${o.desc ? `<div class="cc-odesc">${esc(o.desc)}</div>` : ''}</div>
    </label>`;
  }
  function optRadio(o) {
    return `<label class="cc-opt${o.id === state.design ? ' is-on' : ''}" data-kind="design" data-id="${o.id}">
      <input type="radio" name="cc-design" value="${o.id}"${o.id === state.design ? ' checked' : ''}>
      <div class="cc-obody"><div class="cc-ohead"><span class="cc-oname">${esc(o.name)}</span>${priceTag(o.price)}</div><div class="cc-odesc">${esc(o.desc)}</div></div>
    </label>`;
  }
  function stepper(kind, o) {
    const v = kind === 'tabs' ? state.tabs : state.langs;
    const max = kind === 'tabs' ? TABS.max : LANGS.max;
    return `<div class="cc-stepper-row">
      <div class="cc-sr-txt"><span class="cc-sr-name">${esc(o.name)}</span><span class="cc-sr-note">${esc(o.note)}</span></div>
      <div class="cc-stepper" data-step-kind="${kind}">
        <button type="button" data-step="-1" aria-label="weniger"${v <= 0 ? ' disabled' : ''}>−</button>
        <span class="cc-val" data-val>${v}</span>
        <button type="button" data-step="1" aria-label="mehr"${v >= max ? ' disabled' : ''}>+</button>
      </div>
    </div>`;
  }

  cfgEl.innerHTML = `
    <div class="cc-group">
      <div class="cc-gtitle"><h4>1 · Grundgerüst</h4><span class="cc-gnote">immer enthalten</span></div>
      <div class="cc-base">
        <span class="cc-base-txt">${esc(BASE.desc)}</span>
        <span class="cc-incl">${eur(BASE.price)}</span>
      </div>
    </div>

    <div class="cc-group">
      <div class="cc-gtitle"><h4>2 · Umfang & Sprachen</h4></div>
      <p class="cc-gsub">Wie viele Unterseiten und Sprachen soll die Seite haben?</p>
      ${stepper('tabs', TABS)}
      <div style="height:12px"></div>
      ${stepper('langs', LANGS)}
    </div>

    <div class="cc-group">
      <div class="cc-gtitle"><h4>3 · Design-Stufe</h4></div>
      <p class="cc-gsub">Wähle, wie individuell das Design sein soll.</p>
      ${DESIGN.map(optRadio).join('')}
    </div>

    <div class="cc-group">
      <div class="cc-gtitle"><h4>4 · Funktionen</h4></div>
      <p class="cc-gsub">Alles anklickbar, was du dabei haben möchtest.</p>
      ${FEATURES.map(f => optCheck('feature', f)).join('')}
    </div>

    <div class="cc-group">
      <div class="cc-gtitle"><h4>5 · Zusatzleistungen</h4></div>
      ${SERVICES.map(s => optCheck('service', s)).join('')}
    </div>

    <div class="cc-group">
      <div class="cc-gtitle"><h4>6 · Betrieb (Abo)</h4><span class="cc-gnote">monatlich kündbar</span></div>
      ${optCheck('abo', ABO, ' /Mon')}
    </div>

    <div class="cc-group cc-note-field">
      <div class="cc-gtitle"><h4>7 · Noch etwas Spezielles?</h4><span class="cc-gnote">optional</span></div>
      <p class="cc-gsub">Etwas, das oben nicht dabei ist? Beschreib es — wir kalkulieren es individuell.</p>
      <textarea id="cc-notes" maxlength="2000" placeholder="Z. B. Online-Shop, Mitgliederbereich, Schnittstelle zu einem Tool, besondere Idee …"></textarea>
    </div>`;

  sumEl.innerHTML = `
    <div id="cc-form-body">
      <h4>Deine Auswahl</h4>
      <div class="cc-sumlist" id="cc-sumlist"></div>
      <div class="cc-total">
        <div class="cc-t-lbl">Geschätzter Festpreis</div>
        <div class="cc-t-num" id="cc-total">ca. ${eur(BASE.price)}</div>
        <div class="cc-t-mo" id="cc-monthly" style="display:none"></div>
        <div class="cc-t-hint">Unverbindlicher Richtwert. Den finalen Festpreis bestätigen wir nach kurzer Rücksprache — je nach Aufwand kann er abweichen. Bezahlt wird erst nach Live-Gang.</div>
        <div class="cc-nudge" id="cc-nudge" style="display:none"></div>
      </div>
      <div class="cc-contact">
        <div class="cc-in"><label for="cc-name">Name</label><input type="text" id="cc-name" autocomplete="name" maxlength="120"></div>
        <div class="cc-in"><label for="cc-email">E-Mail</label><input type="email" id="cc-email" autocomplete="email" placeholder="ihr.name@beispiel.de" maxlength="160"></div>
        <label class="cc-consent"><input type="checkbox" id="cc-consent"><span>Ich habe die <a href="datenschutz.html" target="_blank" rel="noopener">Datenschutzerklärung</a> gelesen und stimme der Verarbeitung meiner Angaben zur Bearbeitung der Anfrage zu.</span></label>
        <div class="cc-hp"><label>Website (bitte leer lassen)<input type="text" id="cc-website" tabindex="-1" autocomplete="off"></label></div>
        <button type="button" class="btn btn-primary cc-send" id="cc-send">Unverbindliche Anfrage senden</button>
        <div class="cc-status" id="cc-status"></div>
      </div>
    </div>`;

  const totalEl = document.getElementById('cc-total');
  const monthlyEl = document.getElementById('cc-monthly');
  const listEl = document.getElementById('cc-sumlist');

  function selectedItems() {
    const items = [{ l: BASE.name, v: BASE.price }];
    if (state.tabs > 0)  items.push({ l: `${TABS.name} × ${state.tabs}`,  v: state.tabs * TABS.unit });
    if (state.langs > 0) items.push({ l: `${LANGS.name} × ${state.langs}`, v: state.langs * LANGS.unit });
    const d = DESIGN.find(x => x.id === state.design);
    if (d && d.price > 0) items.push({ l: d.name, v: d.price });
    FEATURES.forEach(f => { if (state.features.has(f.id)) items.push({ l: f.name, v: f.price }); });
    SERVICES.forEach(s => { if (state.services.has(s.id)) items.push({ l: s.name, v: s.price }); });
    return items;
  }

  function recompute() {
    const items = selectedItems();
    const oneTime = items.reduce((a, b) => a + b.v, 0);
    const monthly = state.abo ? ABO.price : 0;

    listEl.innerHTML = items.map(i =>
      `<div class="cc-si"><span class="cc-si-l">${esc(i.l)}</span><span class="cc-si-v">${eur(i.v)}</span></div>`
    ).join('') + (monthly
      ? `<div class="cc-si muted"><span class="cc-si-l">${esc(ABO.name)}</span><span class="cc-si-v">${eur(monthly)} /Mon</span></div>`
      : '');

    totalEl.textContent = 'ca. ' + eur(oneTime);
    if (monthly) { monthlyEl.style.display = 'block'; monthlyEl.textContent = '+ nur ' + eur(monthly) + ' / Monat · Wartung, jederzeit kündbar'; }
    else monthlyEl.style.display = 'none';

    // Ehrlicher Hinweis: wenn ein festes Paket bei diesem Umfang günstiger ist, sagen wir es.
    const nudge = document.getElementById('cc-nudge');
    if (nudge) {
      let msg = '';
      if (oneTime >= 2500) msg = '💡 Für diesen Umfang bekommst du mit unserem <strong>Premium-Paket (ab 2.900 €)</strong> oft mehr fürs Geld.';
      else if (oneTime >= 1200) msg = '💡 Ähnliches deckt unser <strong>Pro-Paket (ab 1.490 €)</strong> ab — bei diesem Umfang oft günstiger.';
      nudge.innerHTML = msg;
      nudge.style.display = msg ? 'block' : 'none';
    }

    return { oneTime, monthly, items };
  }

  // Auswahl-Optik (is-on) + State
  cfgEl.addEventListener('change', (e) => {
    const inp = e.target;
    const opt = inp.closest('.cc-opt');
    if (opt && inp.type === 'radio') {
      state.design = inp.value;
      cfgEl.querySelectorAll('.cc-opt[data-kind="design"]').forEach(o => o.classList.toggle('is-on', o.dataset.id === inp.value));
    } else if (opt && inp.type === 'checkbox') {
      const kind = opt.dataset.kind, id = opt.dataset.id;
      const on = inp.checked;
      opt.classList.toggle('is-on', on);
      if (kind === 'feature') on ? state.features.add(id) : state.features.delete(id);
      else if (kind === 'service') on ? state.services.add(id) : state.services.delete(id);
      else if (kind === 'abo') state.abo = on;
    }
    recompute();
  });

  // Stepper
  cfgEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.cc-stepper button');
    if (!btn) return;
    const wrap = btn.closest('.cc-stepper');
    const kind = wrap.dataset.stepKind;
    const max = kind === 'tabs' ? TABS.max : LANGS.max;
    let v = kind === 'tabs' ? state.tabs : state.langs;
    v = Math.min(max, Math.max(0, v + (+btn.dataset.step)));
    if (kind === 'tabs') state.tabs = v; else state.langs = v;
    wrap.querySelector('[data-val]').textContent = v;
    wrap.querySelector('[data-step="-1"]').disabled = v <= 0;
    wrap.querySelector('[data-step="1"]').disabled = v >= max;
    recompute();
  });

  // ---- Absenden ----
  const statusEl = document.getElementById('cc-status');
  function err(msg) { statusEl.className = 'cc-status err'; statusEl.textContent = msg; statusEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }

  document.getElementById('cc-send').addEventListener('click', async () => {
    const name = document.getElementById('cc-name').value.trim();
    const email = document.getElementById('cc-email').value.trim();
    const consent = document.getElementById('cc-consent').checked;
    const notes = document.getElementById('cc-notes').value.trim();
    const hp = document.getElementById('cc-website').value;
    const nameEl = document.getElementById('cc-name'), emailEl = document.getElementById('cc-email');
    nameEl.classList.remove('invalid'); emailEl.classList.remove('invalid');

    if (!name) { nameEl.classList.add('invalid'); return err('Bitte trag deinen Namen ein.'); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { emailEl.classList.add('invalid'); return err('Bitte eine gültige E-Mail-Adresse eingeben.'); }
    if (!consent) return err('Bitte bestätige die Datenschutzerklärung, um fortzufahren.');

    const { oneTime, monthly, items } = recompute();
    const addonArr = items.slice(1).map(i => `${i.l} (+${i.v} €)`).concat(monthly ? [`${ABO.name} (+${monthly} €/Monat)`] : []);
    const totalStr = `ca. ${oneTime} € (geschätzt)` + (monthly ? ` + ${monthly} €/Monat` : '');
    const cfgLines = items.map(i => `- ${i.l}: ${i.v} €`).concat(monthly ? [`- ${ABO.name}: ${monthly} €/Monat`] : []).join('\n');

    const btn = document.getElementById('cc-send');
    btn.setAttribute('disabled', 'true');
    btn.textContent = DEMO_MODE ? 'Wird simuliert …' : 'Wird gesendet …';
    statusEl.className = 'cc-status'; statusEl.textContent = '';

    const showDone = (n, demo) => {
      document.getElementById('cc-form-body').innerHTML =
        `<div class="cc-done"><div class="cc-check">✓</div><h4>Anfrage angekommen.</h4>
         <p>Danke, ${esc(name.split(/\s+/)[0] || '')}. Wir melden uns binnen 24 Stunden per E-Mail an <strong>${esc(email)}</strong> mit einer ehrlichen Einschätzung und einem konkreten Festpreis-Angebot — unverbindlich.</p>
         ${n ? `<div class="cc-ordernum">${esc(n)}</div>` : ''}
         ${demo ? '<p style="margin-top:12px"><strong style="color:var(--brand)">Demo-Modus:</strong> lokal – es wurde nichts gespeichert und keine Mail versendet.</p>' : ''}</div>`;
    };

    if (hp) { showDone(null, false); return; } // Honeypot: still "success" für Bots

    if (DEMO_MODE) { await new Promise(r => setTimeout(r, 900)); showDone('PC-DEMO-' + String(Math.floor(Math.random() * 99999)).padStart(5, '0'), true); return; }

    const payload = {
      website: '',                        // Honeypot — oben bereits geprüft, Server wertet erneut aus
      customer: { name: name, email: email, firma: '', telefon: '' },
      mode: 'inquiry',
      mode_label: 'Unverbindliche Anfrage (Custom)',
      package: 'Custom — individuell zusammengestellt',
      addons: addonArr,
      notes: `Custom-Konfiguration:\n${cfgLines}\nGeschätzte Summe: ${totalStr}\n\nExtrawünsche:\n${notes || '—'}`,
      total_price: totalStr,
      referred_by: '',
      billing_str: '', billing_plz: '', billing_ort: '', billing_ustid: '',
      datenschutz: 'ja', agb: 'nein', widerruf: 'nein', sofort_beginn: 'nein',
    };

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctrl.signal });
      clearTimeout(timer);
      const data = await res.json().catch(() => null);
      // Vorgangsnummer kommt vom Server (data.orderNumber)
      if (res.ok && data && data.orderNumber) { showDone(data.orderNumber, false); return; }
      throw new Error('status_' + res.status);
    } catch (e2) {
      clearTimeout(timer);
      btn.removeAttribute('disabled');
      btn.textContent = 'Unverbindliche Anfrage senden';
      err('Senden fehlgeschlagen. Bitte erneut versuchen — oder schreib uns direkt: info@page-craft.de');
    }
  });

  // Custom als schlichtes „4. Paket": Karte öffnet den Konfigurator im Modal (wie die anderen Pakete)
  const ccModal = document.getElementById('cc-modal');
  function openModal(e) { if (e) e.preventDefault(); if (!ccModal) return; ccModal.classList.add('open'); ccModal.setAttribute('aria-hidden', 'false'); document.body.classList.add('no-scroll'); }
  function closeModal() { if (!ccModal) return; ccModal.classList.remove('open'); ccModal.setAttribute('aria-hidden', 'true'); document.body.classList.remove('no-scroll'); }
  document.querySelectorAll('[data-cc-open]').forEach(b => b.addEventListener('click', openModal));
  if (ccModal) {
    ccModal.querySelectorAll('[data-cc-close]').forEach(b => b.addEventListener('click', closeModal));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ccModal.classList.contains('open')) closeModal(); });
    if (location.hash === '#custom') openModal();
    window.addEventListener('hashchange', () => { if (location.hash === '#custom') openModal(); });
  }

  recompute();
})();
