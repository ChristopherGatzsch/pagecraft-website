// Pagecraft — Checkout-Modal (sendet JSON ans eigene Backend: POST /api/orders)
//
// Bestellungen gehen same-origin an /api/orders (nginx proxyt intern zum
// Dashboard-Backend). Die Vorgangsnummer erzeugt der Server und liefert sie
// in der Antwort zurück (orderNumber).
//
// Optionale Demo-Simulation bei lokaler Vorschau:
//   window.PAGECRAFT_DEMO_MODE = true;  — im <head> der Seite setzen.
(function () {
  'use strict';

  const CONFIG = {
    REQUEST_TIMEOUT_MS: 20_000,
    MIN_FORM_FILL_MS:  2_000,            // schneller als 2 s = Bot
    ORDER_ENDPOINT:    '/api/orders',    // relativ = same-origin, kein CORS
  };

  // Demo-Modus: nur lokal beim Entwickeln (file://, localhost). In allen anderen
  // Umgebungen (page-craft.de) gehen Bestellungen echt an /api/orders.
  const DEMO_MODE = (() => {
    if (typeof window.PAGECRAFT_DEMO_MODE === 'boolean') return window.PAGECRAFT_DEMO_MODE;
    const h = location.hostname;
    if (['localhost','127.0.0.1','0.0.0.0',''].includes(h)) return true;
    if (location.protocol === 'file:') return true;
    return false;
  })();

  // Sichtbarer Demo-Hinweis am oberen Bildschirmrand (subtil, schließbar)
  function maybeShowDemoBanner() {
    if (!DEMO_MODE) return;
    if (document.getElementById('pc-demo-banner')) return;
    if (sessionStorage.getItem('pc-demo-banner-dismissed') === '1') return;
    const b = document.createElement('div');
    b.id = 'pc-demo-banner';
    b.style.cssText = 'position:fixed;bottom:16px;right:16px;max-width:340px;z-index:1000;'+
      'background:#131826;border:1px solid #5B73E8;border-left-width:3px;border-radius:8px;'+
      'padding:14px 16px;font-family:Inter,system-ui,sans-serif;font-size:13px;color:#F4F6FA;'+
      'box-shadow:0 12px 28px rgba(0,0,0,0.5);line-height:1.5';
    b.innerHTML =
      '<div style="font-family:DM Mono,monospace;font-size:10px;letter-spacing:0.12em;'+
      'text-transform:uppercase;color:#5B73E8;margin-bottom:6px">Demo-Vorschau</div>'+
      '<div>Diese Vorschau läuft ohne Backend. Bestellungen werden <b>simuliert</b> und '+
      'nicht gespeichert.</div>'+
      '<button style="margin-top:10px;background:transparent;border:1px solid rgba(255,255,255,0.2);'+
      'color:#A8A6A0;padding:6px 12px;border-radius:4px;font-size:11px;cursor:pointer;font-family:inherit"'+
      ' onclick="this.parentElement.remove();sessionStorage.setItem(\'pc-demo-banner-dismissed\',\'1\')">'+
      'Verstanden</button>';
    document.body.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', maybeShowDemoBanner);
  else maybeShowDemoBanner();

  // -------------------------------------------------------------------------
  // Pakete & Add-ons (Anzeige-Snapshot — Server berechnet die echten Totals)
  // -------------------------------------------------------------------------
  const PACKAGES = {
    basic:   { tier:'01 · Basic',   name:'Basic',   price: 690,  market: 5000,  days:'sehr kurzfristig',
      desc:'Der schlanke Auftritt — ideal für Selbstständige und kleine Vereine.',
      features:['1–3 Untertabs','Mobil-optimiertes Design','Kontaktformular','Impressum & Datenschutz','1 Korrekturrunde','Kurze Lieferzeit'] },
    pro:     { tier:'02 · Pro',     name:'Pro',     price: 1490, market: 10000, days:'sehr kurzfristig',
      desc:'Der ausgewogene Auftritt für KMU mit Marketing-Anspruch.',
      features:['Bis 7 Untertabs','Animationen & Interaktionen','Kontakt- & Anfrageformular','Basis-SEO (Meta, Performance, Sitemap)','Impressum & Datenschutz','2 Korrekturrunden','Kurze Lieferzeit'] },
    premium: { tier:'03 · Premium', name:'Premium', price: 2900, market: 20000, days:'sehr kurzfristig',
      desc:'Der individuelle Auftritt — für Unternehmen mit echtem Anspruch.',
      features:['10–13 Untertabs','Individuelles Design','Erweiterte Animationen','Mehrsprachigkeit möglich','Erweiterte SEO-Optimierung','5 Korrekturrunden','Kurze Lieferzeit'] }
  };

  // onlyFor: schränkt ein Add-on auf bestimmte Pakete ein (fehlt = für alle).
  const ADDONS = [
    { id:'wartung',   name:'Wartungs-Abo',               price:39,  unit:'/ Monat', recurring:true,  desc:'Updates, Backups, Monitoring, kleine Inhaltsänderungen. Monatlich kündbar.' },
    { id:'express',   name:'Express-Lieferung',          price:290, unit:'einmalig',recurring:false, desc:'Priorisierte Bearbeitung — Ihre Seite rückt in der Warteschlange ganz nach vorn.' },
    { id:'texte',     name:'Texterstellung',             price:390, unit:'einmalig',recurring:false, desc:'Wir texten alle Seiten in Ihrem Tonfall — Sie liefern nur Stichworte.' },
    { id:'logo',      name:'Logo-Design',                price:190, unit:'einmalig',recurring:false, desc:'Individuelles Logo für Ihre Marke — mehrere Entwürfe, finale Dateien in allen gängigen Formaten.' },
    { id:'korrektur', name:'Zusätzliche Korrekturrunde', price:90,  unit:'einmalig',recurring:false, onlyFor:['basic','pro'], desc:'Eine weitere Korrekturrunde über die im Paket enthaltenen hinaus.' },
    { id:'seo',       name:'SEO-Grundpaket',             price:150, unit:'einmalig',recurring:false, onlyFor:['basic'],        desc:'Meta-Tags, Sitemap, Performance-Optimierung und Anmeldung bei Suchmaschinen.' }
  ];

  const eur = (n) => new Intl.NumberFormat('de-DE').format(n) + ' €';

  // ---------------------------------------------------------------------------
  // Footer-Hinweis „Website von Pagecraft" — Rabatt- & White-Label-Modell
  // Inhaber-Entscheidung 2026-07-17. Es gilt ein Entweder-oder:
  //   Link behalten  →  bis 31.08.2026 einmalig −100 € (Sommer-Aktion)
  //   Link entfernen →  dauerhaft      einmalig +100 € (White-Label)
  // Beide Effekte schliessen sich gegenseitig aus, es gibt nie beide zugleich.
  // Die Befristung ist technisch echt: ab dem 01.09.2026 faellt der Rabatt-Zweig
  // von selbst weg, ohne dass jemand etwas aendern muss (PAngV / §5 UWG:
  // eine beworbene Frist muss wirklich enden).
  // ---------------------------------------------------------------------------
  const FOOTER_LINK_PREIS   = 100;
  const SOMMER_AKTION_ENDE  = new Date('2026-08-31T23:59:59');
  const sommerAktionLaeuft  = () => new Date() <= SOMMER_AKTION_ENDE;

  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------
  const state = {
    pkg: null,                  // { tier, name, price, ... }
    pkgKey: null,               // 'basic'|'pro'|'premium'
    addons: new Set(),
    whitelabel: false,          // false = Footer-Hinweis bleibt (Standard, 0 €).
                                // §312a III BGB: kostenpflichtige Option NIE vorausgewaehlt.
    notes: '',
    referred_by: '',
    mode: 'inquiry',
    email: '', name: '', firma: '', telefon: '',
    rgStrasse: '', rgPlz: '', rgOrt: '', ustId: '',
    consent: false, agb: false, widerruf: false, sofortBeginn: false,
    step: 1,
    openedAt: 0,                // für Time-Check (Bot-Schutz)
    turnstileToken: '',
    turnstileWidgetId: null,
    submitting: false,
  };

  // -------------------------------------------------------------------------
  // Telemetry-Helper (Sentry-ready, sonst Console)
  // -------------------------------------------------------------------------
  function reportError(category, payload) {
    try {
      if (window.Sentry?.captureMessage) {
        window.Sentry.captureMessage(category, { level: 'error', extra: payload });
      }
    } catch (_) {}
    console.error('[Pagecraft]', category, payload);
  }

  // -------------------------------------------------------------------------
  // Cloudflare Turnstile (lazy-load wenn Sitekey gesetzt)
  // -------------------------------------------------------------------------
  function loadTurnstileScript() {
    if (!CONFIG.TURNSTILE_SITEKEY) return;
    if (window.turnstile || document.querySelector('script[data-turnstile]')) return;
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    s.async = true; s.defer = true;
    s.dataset.turnstile = '1';
    document.head.appendChild(s);
  }
  function mountTurnstile(container) {
    if (!CONFIG.TURNSTILE_SITEKEY || !window.turnstile || !container) return;
    if (state.turnstileWidgetId !== null) {
      try { window.turnstile.reset(state.turnstileWidgetId); } catch (_) {}
    } else {
      state.turnstileWidgetId = window.turnstile.render(container, {
        sitekey: CONFIG.TURNSTILE_SITEKEY,
        theme:   'dark',
        callback: (token) => { state.turnstileToken = token; },
        'error-callback': () => { state.turnstileToken = ''; },
        'expired-callback': () => { state.turnstileToken = ''; },
      });
    }
  }

  // -------------------------------------------------------------------------
  // Modal-DOM aufbauen (idempotent)
  // -------------------------------------------------------------------------
  function ensureModal() {
    if (document.querySelector('.checkout')) return;
    const root = document.createElement('div');
    root.className = 'checkout';
    root.innerHTML = `
      <div class="checkout-overlay" data-close></div>
      <div class="checkout-panel">
        <div class="checkout-card" role="dialog" aria-modal="true" aria-labelledby="co-title" style="max-width:880px">
          <button class="checkout-close" data-close aria-label="Schließen">×</button>
          <div class="checkout-progress">
            <span class="label">Schritt <span data-step-num>1</span> von 4</span>
            <span class="dot" data-dot="1"></span>
            <span class="dot" data-dot="2"></span>
            <span class="dot" data-dot="3"></span>
            <span class="dot" data-dot="4"></span>
          </div>

          <!-- Honeypots — visuell versteckt, aber im DOM. Bots füllen sie aus. -->
          <div class="hp-field" aria-hidden="true">
            <label>Website (bitte leer lassen)
              <input type="text" name="website" tabindex="-1" autocomplete="off">
            </label>
            <label>Telefon (zweite Nummer)
              <input type="text" name="phone_alt" tabindex="-1" autocomplete="off">
            </label>
          </div>

          <!-- ============ STEP 1: Paket + Mode + Add-ons + Bemerkung ============ -->
          <div class="checkout-step" data-step="1">
            <div class="tier-line" data-fill="tier"></div>
            <h3 id="co-title" data-fill="head"></h3>
            <p class="sub" data-fill="desc"></p>

            <div class="summary-grid">
              <div class="summary-block">
                <h4>Im Paket enthalten</h4>
                <ul data-fill="features"></ul>
              </div>
              <div class="summary-block">
                <h4>Marktvergleich</h4>
                <div class="price-reveal">
                  <span class="market">Klassische Agentur: <s data-fill="market"></s></span>
                  <span class="ours">
                    <span class="from">Pagecraft ab</span>
                    <span class="num" data-fill="price"></span>
                    <span class="unit">€</span>
                  </span>
                  <span class="save" data-fill="save"></span>
                </div>
              </div>
            </div>

            <h4 style="font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:var(--text-tertiary);margin:24px 0 0;font-weight:500">Wie möchten Sie weitermachen?</h4>
            <div class="mode-toggle">
              <button type="button" class="mode active" data-mode="inquiry">
                <span class="mh">Kostenlose Ersteinschätzung</span>
                <span class="md">Unverbindliche Anfrage. Wir melden uns binnen 24 Stunden mit einer ehrlichen Einschätzung — ohne Verkaufsdruck.</span>
              </button>
              <button type="button" class="mode" data-mode="order">
                <span class="mh">Direkt verbindlich beauftragen</span>
                <span class="md">Sie wissen schon, dass es passt. Auftrag mit wenigen Klicks abschließen — wir starten innerhalb von 24 Stunden.</span>
              </button>
            </div>

            <div class="order-banner" data-order-only style="display:none">
              <div class="ob-head">So läuft Ihre Bestellung ab</div>
              <div class="ob-grid">
                <div class="ob-item"><span class="ob-l">01 · Bestätigung</span><span class="ob-v">Sofort per E-Mail</span></div>
                <div class="ob-item"><span class="ob-l">02 · Auftragsbestätigung</span><span class="ob-v">Innerhalb 24 Stunden</span></div>
                <div class="ob-item"><span class="ob-l">03 · Briefing</span><span class="ob-v">per E-Mail</span></div>
                <div class="ob-item"><span class="ob-l">04 · Lieferung</span><span class="ob-v" data-fill="lieferzeit">sehr kurzfristig</span></div>
                <div class="ob-item"><span class="ob-l">05 · Zahlung</span><span class="ob-v">Gesamtbetrag nach Live-Gang</span></div>
              </div>
              <div class="ob-foot">
                Vollständige Pflichtinformationen zur Bezahlung, Lieferung und Übergabe finden Sie im <a href="bestellprozess.html" target="_blank">Bestellprozess</a>. Es gelten unsere <a href="agb.html" target="_blank">AGB</a> und die <a href="widerruf.html" target="_blank">Widerrufsbelehrung</a>.
              </div>
            </div>

            <h4 style="font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:var(--text-tertiary);margin:24px 0 0;font-weight:500">Zusatzleistungen (optional)</h4>
            <div class="addons" data-addons></div>

            <div class="notes-field">
              <label for="co-notes">Bemerkungen / individuelle Wünsche <span style="text-transform:none;letter-spacing:0;color:var(--text-tertiary)">(optional)</span></label>
              <textarea id="co-notes" maxlength="4000" placeholder="Z. B. spezielle Funktionen, Designvorlieben, Inspirations-Webseiten, gewünschter Liefertermin, vorhandene Domain, vorhandenes Logo, Anzahl Sprachen, Sonstiges …"></textarea>
              <span class="field-help">Je konkreter Sie hier sind, desto besser können wir Ihre Webseite vorbereiten — diese Angaben gehen direkt an den Inhaber, der Ihre Webseite baut.</span>
            </div>

            <div class="notes-field">
              <label for="co-referred">Wer hat Sie auf uns aufmerksam gemacht? <span style="text-transform:none;letter-spacing:0;color:var(--text-tertiary)">(optional)</span></label>
              <input type="text" id="co-referred" maxlength="120" placeholder="Name oder Empfehlungs-Code des Partners (falls vorhanden)">
              <span class="field-help">Wenn Sie über einen unserer Partner zu uns gefunden haben, nennen Sie ihn gern — so können wir uns erkenntlich zeigen.</span>
            </div>

            <div class="checkout-actions">
              <div class="total-line">
                <span class="lbl">Geschätzte Gesamtsumme</span>
                <span class="val" data-fill="total"></span>
              </div>
              <button class="btn btn-primary" data-next>Weiter</button>
            </div>
          </div>

          <!-- ============ STEP 2: E-Mail ============ -->
          <div class="checkout-step" data-step="2">
            <div class="tier-line" data-fill="tier2"></div>
            <h3 data-fill="head2"></h3>
            <p class="sub" data-fill="sub2"></p>

            <div class="email-row">
              <label for="co-email">E-Mail-Adresse</label>
              <div class="input-group">
                <input id="co-email" type="email" placeholder="ihr.name@beispiel.de" autocomplete="email" required>
                <button class="btn btn-primary" data-next>Weiter</button>
              </div>
              <span class="field-error" data-error="customer.email"></span>
              <span class="field-help">An diese Adresse senden wir die Bestätigung, alle Rechnungen und am Ende den Live-Link Ihrer Webseite. Wir nutzen Ihre Adresse nur zur Bearbeitung — kein Newsletter, keine Weitergabe.</span>
            </div>

            <div class="checkout-actions" style="border-top:none;padding-top:14px">
              <a class="checkout-back" data-prev>Zurück</a>
            </div>
          </div>

          <!-- ============ STEP 3: Daten + Pflichtinfos + Consent ============ -->
          <div class="checkout-step" data-step="3">
            <div class="tier-line" data-fill="tier3"></div>
            <h3 data-fill="head3"></h3>
            <p class="sub" data-fill="sub3"></p>

            <div class="order-summary" style="margin-top:18px">
              <h4>Ihre Auswahl</h4>
              <div class="os-row"><span class="lbl">Paket</span><span class="val" data-fill="sum-pkg"></span></div>
              <div class="os-row" data-fill="sum-addons-row"><span class="lbl">Zusatzleistungen</span><span class="val" data-fill="sum-addons"></span></div>
              <div class="os-total"><span class="lbl">Geschätzte Gesamtsumme</span><span class="val" data-fill="sum-total"></span></div>
            </div>

            <div class="payment-info-strip" data-order-only style="display:none">
              <div class="pi-cell"><div class="pi-l">Bezahlung</div><div class="pi-v">Gesamtbetrag nach Live-Schaltung</div><div class="pi-d">SEPA-Überweisung oder Kartenzahlung (Stripe), 14 Tage Zahlungsziel</div></div>
              <div class="pi-cell"><div class="pi-l">Lieferzeit</div><div class="pi-v" data-fill="lieferzeit2"></div><div class="pi-d">Ab vollständigen Inhalten</div></div>
              <div class="pi-cell"><div class="pi-l">Lieferung</div><div class="pi-v">Live-Schaltung + Zugangsdaten per E-Mail</div><div class="pi-d">Hosting über IONOS in Deutschland, alle Logins gehören Ihnen</div></div>
            </div>

            <form class="form" data-final-form novalidate style="margin-top:24px">
              <div class="row">
                <div class="field">
                  <label for="co-name">Vor- und Nachname *</label>
                  <input id="co-name" type="text" autocomplete="name" required>
                  <span class="field-error" data-error="customer.name"></span>
                  <span class="field-help">Wie Sie auf der Rechnung erscheinen sollen.</span>
                </div>
                <div class="field">
                  <label for="co-firma">Firma / Verein <span style="text-transform:none;letter-spacing:0;color:var(--text-tertiary)">(optional)</span></label>
                  <input id="co-firma" type="text" autocomplete="organization">
                  <span class="field-error" data-error="customer.firma"></span>
                  <span class="field-help">Falls die Rechnung an ein Unternehmen geht.</span>
                </div>
              </div>
              <div data-order-only style="display:none;flex-direction:column;gap:18px">
                <div class="field">
                  <label for="co-strasse">Rechnungsadresse — Straße &amp; Hausnummer *</label>
                  <input id="co-strasse" type="text" autocomplete="street-address">
                  <span class="field-error" data-error="billing.str"></span>
                </div>
                <div class="row">
                  <div class="field">
                    <label for="co-plz">PLZ *</label>
                    <input id="co-plz" type="text" autocomplete="postal-code" inputmode="numeric">
                    <span class="field-error" data-error="billing.plz"></span>
                  </div>
                  <div class="field">
                    <label for="co-ort">Ort *</label>
                    <input id="co-ort" type="text" autocomplete="address-level2">
                    <span class="field-error" data-error="billing.ort"></span>
                  </div>
                </div>
                <div class="field">
                  <label for="co-ustid">USt-IdNr. <span style="text-transform:none;letter-spacing:0;color:var(--text-tertiary)">(nur bei Unternehmen, optional)</span></label>
                  <input id="co-ustid" type="text" placeholder="DE123456789" autocapitalize="characters">
                  <span class="field-error" data-error="billing.ust_id"></span>
                  <span class="field-help">Optional, falls vorhanden — erscheint dann auf der Rechnung.</span>
                </div>

                <div class="legal-notice">
                  <strong>Verbindliche Bestellung.</strong> Mit Klick auf „Zahlungspflichtig bestellen" geben Sie ein verbindliches Angebot zum Vertragsschluss ab. Die Annahme erfolgt durch unsere Auftragsbestätigung per E-Mail innerhalb von 24 Stunden. Es gelten unsere <a href="agb.html" target="_blank" style="color:var(--brand)">AGB</a>. Pflichtinformationen zur Bezahlung, Lieferung und Übergabe: siehe <a href="bestellprozess.html" target="_blank" style="color:var(--brand)">Bestellprozess</a>.
                </div>
              </div>

              <div class="consent-stack">
                <label class="field-check">
                  <input type="checkbox" id="co-consent" required>
                  <span>Ich habe die <a href="datenschutz.html" target="_blank" style="color:var(--brand)">Datenschutzerklärung</a> gelesen und stimme der Verarbeitung meiner Angaben zur Bearbeitung der Anfrage zu. *</span>
                </label>
                <label class="field-check" data-order-only style="display:none">
                  <input type="checkbox" id="co-agb">
                  <span>Ich habe die <a href="agb.html" target="_blank" style="color:var(--brand)">AGB</a> gelesen und akzeptiere sie. *</span>
                </label>
                <label class="field-check" data-order-only style="display:none">
                  <input type="checkbox" id="co-widerruf">
                  <span>Ich habe die <a href="widerruf.html" target="_blank" style="color:var(--brand)">Widerrufsbelehrung</a> zur Kenntnis genommen (14 Tage Widerrufsrecht für Verbraucher). *</span>
                </label>
                <label class="field-check" data-order-only style="display:none">
                  <input type="checkbox" id="co-sofort">
                  <span>Ich verlange ausdrücklich, dass Sie mit der Erstellung meiner Webseite vor Ablauf der Widerrufsfrist beginnen. Mir ist bekannt, dass mein Widerrufsrecht bei vollständiger Vertragserfüllung erlischt (§ 356 Abs. 4 BGB). <em style="color:var(--text-tertiary);font-style:normal">(Optional — ohne Häkchen beginnt die Erstellung erst nach 14 Tagen.)</em></span>
                </label>
                <label class="field-check" data-order-only style="display:none">
                  <input type="checkbox" id="co-referenz">
                  <span>Pagecraft darf meine fertige Webseite als Referenz im eigenen Portfolio nennen. <em style="color:var(--text-tertiary);font-style:normal">(Optional — jederzeit mit Wirkung für die Zukunft widerruflich.)</em></span>
                </label>
              </div>

              <div data-turnstile-host style="margin-top:16px"></div>

              <div class="checkout-actions">
                <a class="checkout-back" data-prev>Zurück</a>
                <button class="btn btn-primary" type="submit" data-submit-label>
                  <span data-submit-text>Anfrage absenden</span>
                  <svg data-submit-spinner xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" style="display:none;animation:spin 0.8s linear infinite">
                    <path d="M21 12a9 9 0 1 1-6.219-8.56"></path>
                  </svg>
                </button>
              </div>
              <div class="send-status" style="display:none" data-send-status></div>
            </form>
          </div>

          <!-- ============ STEP 4: Bestätigung ============ -->
          <div class="checkout-step" data-step="4">
            <div class="confirmation">
              <div class="check-ic">✓</div>
              <div class="tier-line" data-fill="tier4"></div>
              <h3 data-fill="head4"></h3>
              <p class="sub" data-fill="confirm-line"></p>

              <div data-order-number-box style="display:none;margin-top:8px;padding:14px 18px;background:var(--brand-soft);border:1px solid var(--brand-line);border-radius:6px">
                <div style="font-family:'DM Mono',monospace;font-size:11px;color:var(--text-tertiary);letter-spacing:0.14em;text-transform:uppercase">Ihre Bestellnummer</div>
                <div data-order-number style="font-family:'DM Mono',monospace;font-size:22px;color:var(--brand);font-weight:600;margin-top:4px;letter-spacing:0.04em"></div>
                <div style="font-size:12px;color:var(--text-secondary);margin-top:6px">Bitte bei Rückfragen bzw. — bei Zahlung per Überweisung — im Verwendungszweck angeben.</div>
              </div>

              <div class="next-steps" data-next-steps></div>

              <div class="checkout-actions" style="margin-top:24px">
                <span style="font-size:13px;color:var(--text-tertiary)" data-confirm-tip></span>
                <button class="btn btn-outline" data-close>Schließen</button>
              </div>
            </div>
          </div>

        </div>
      </div>`;
    document.body.appendChild(root);

    // Inline-Styles, die in styles.css fehlen (Honeypot + Spinner + Field-Error)
    if (!document.getElementById('pc-checkout-extras')) {
      const css = document.createElement('style');
      css.id = 'pc-checkout-extras';
      css.textContent = `
        @keyframes spin { to { transform: rotate(360deg); } }
        .hp-field { position:absolute !important; left:-9999px !important; top:-9999px !important;
                    width:1px !important; height:1px !important; opacity:0 !important;
                    overflow:hidden !important; pointer-events:none !important; }
        .field-error { display:none; font-size:12px; color:var(--error); margin-top:4px; line-height:1.4; }
        .field-error.show { display:block; }
        .field input.invalid, .field textarea.invalid, .field select.invalid,
        .email-row input.invalid { border-color: var(--error) !important; }
        .btn[disabled] { opacity:0.7; cursor:wait; pointer-events:none; }
      `;
      document.head.appendChild(css);
    }

    // Event-Listener
    root.addEventListener('click', (e) => {
      if (e.target.matches('[data-close]')) close();
      if (e.target.matches('[data-next]'))  next();
      if (e.target.matches('[data-prev]'))  prev();
      const modeBtn = e.target.closest('[data-mode]');
      if (modeBtn) setMode(modeBtn.dataset.mode);
    });
    root.querySelector('[data-final-form]').addEventListener('submit', submit);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && root.classList.contains('open')) close();
      if (e.key === 'Enter' && root.classList.contains('open') && state.step < 3) {
        const active = root.querySelector('.checkout-step.active');
        if (active && active.querySelector('[data-next]')) {
          e.preventDefault(); next();
        }
      }
    });
    root.querySelector('#co-email').addEventListener('input', (e) => {
      state.email = e.target.value.trim();
      clearFieldError(root, 'customer.email');
    });
    root.querySelector('#co-notes').addEventListener('input', (e) => state.notes = e.target.value);
    root.querySelector('#co-referred').addEventListener('input', (e) => state.referred_by = e.target.value);

    // Inputs entriegeln Fehler-Highlight beim Tippen
    root.querySelectorAll('input,textarea').forEach(el => {
      el.addEventListener('input', () => el.classList.remove('invalid'));
    });
  }

  // -------------------------------------------------------------------------
  // Mode-Toggle
  // -------------------------------------------------------------------------
  function setMode(mode) {
    state.mode = mode;
    const root = document.querySelector('.checkout');
    root.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    root.querySelectorAll('[data-order-only]').forEach(el => {
      el.style.display = mode === 'order'
        ? (el.classList.contains('field-check') ? 'flex' : 'flex')
        : 'none';
    });
    root.querySelector('[data-submit-text]').textContent =
      mode === 'order' ? 'Zahlungspflichtig bestellen' : 'Anfrage absenden';
  }

  // -------------------------------------------------------------------------
  // Modal öffnen/schließen
  // -------------------------------------------------------------------------
  function open(pkgKey) {
    if (!PACKAGES[pkgKey]) { reportError('checkout_unknown_package', { pkgKey }); return; }
    ensureModal();
    state.pkg     = PACKAGES[pkgKey];
    state.pkgKey  = pkgKey;
    state.addons  = new Set();
    state.whitelabel = false;   // MUSS bei jedem Oeffnen zurueck auf "Hinweis bleibt".
                                // Sonst waere die kostenpflichtige Option beim zweiten
                                // Besuch vorausgewaehlt — §312a III BGB verbietet das.
    state.notes   = '';
    state.referred_by = '';
    state.mode    = 'inquiry';
    state.step    = 1;
    state.consent = state.agb = state.widerruf = state.sofortBeginn = false;
    state.openedAt = Date.now();
    state.turnstileToken = '';
    state.turnstileWidgetId = null;
    state.submitting = false;
    render();
    setMode('inquiry');
    document.querySelector('.checkout').classList.add('open');
    document.body.classList.add('no-scroll');
    loadTurnstileScript();
  }

  function close() {
    const root = document.querySelector('.checkout');
    if (!root) return;
    root.classList.remove('open');
    document.body.classList.remove('no-scroll');
  }

  // -------------------------------------------------------------------------
  // Schritt-Navigation
  // -------------------------------------------------------------------------
  function next() {
    const root = document.querySelector('.checkout');
    if (state.step === 1) {
      goTo(2);
      setTimeout(() => root.querySelector('#co-email')?.focus(), 60);
    } else if (state.step === 2) {
      const inp = root.querySelector('#co-email');
      const email = inp.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        inp.classList.add('invalid');
        showFieldError(root, 'customer.email', 'Bitte eine gültige E-Mail-Adresse eingeben.');
        return;
      }
      state.email = email;
      goTo(3);
      setTimeout(() => root.querySelector('#co-name')?.focus(), 60);
    }
  }
  function prev() { if (state.step > 1 && state.step < 4) goTo(state.step - 1); }

  function goTo(step) {
    state.step = step;
    const root = document.querySelector('.checkout');
    root.querySelector('[data-step-num]').textContent = step;
    root.querySelectorAll('.checkout-step').forEach(s => s.classList.toggle('active', +s.dataset.step === step));
    root.querySelectorAll('.dot').forEach(d => {
      const n = +d.dataset.dot;
      d.classList.toggle('active', n === step);
      d.classList.toggle('done', n < step);
    });
    if (step === 2) {
      const isOrder = state.mode === 'order';
      root.querySelector('[data-fill="head2"]').textContent = isOrder
        ? 'Wohin geht die Auftragsbestätigung?'
        : 'Wohin dürfen wir die Bestätigung schicken?';
      root.querySelector('[data-fill="sub2"]').textContent = isOrder
        ? 'Eine E-Mail-Adresse genügt — alle Rechnungen, der Live-Link und die Zugangsdaten gehen später hierhin.'
        : 'Nur eine E-Mail. Den Rest klären wir, sobald Sie wissen, dass es Sinn macht.';
    }
    if (step === 3) {
      const isOrder = state.mode === 'order';
      root.querySelector('[data-fill="head3"]').textContent = isOrder ? 'Auftragsdaten' : 'Letzter Schritt.';
      root.querySelector('[data-fill="sub3"]').textContent  = isOrder
        ? 'Wir brauchen noch Ihre Rechnungsadresse und ein paar Bestätigungen — dann starten wir innerhalb von 24 Stunden.'
        : 'Damit wir Sie persönlich ansprechen können — alles Weitere klären wir in Ruhe per E-Mail.';
      updateOrderSummary();
      // Turnstile montieren wenn Sitekey gesetzt
      const host = root.querySelector('[data-turnstile-host]');
      if (host) mountTurnstile(host);
    }
  }

  // -------------------------------------------------------------------------
  // Render: Paket-Details, Add-ons
  // -------------------------------------------------------------------------
  function render() {
    const root = document.querySelector('.checkout');
    const p = state.pkg;
    if (!p) return;
    const save = p.market - p.price;

    ['tier','tier2','tier3','tier4'].forEach(k => root.querySelector(`[data-fill="${k}"]`).textContent = p.tier);
    root.querySelector('[data-fill="head"]').textContent  = p.name;
    root.querySelector('[data-fill="desc"]').textContent  = p.desc;
    root.querySelector('[data-fill="market"]').textContent = eur(p.market);
    root.querySelector('[data-fill="price"]').textContent  = new Intl.NumberFormat('de-DE').format(p.price);
    root.querySelector('[data-fill="save"]').textContent   = `Sie sparen rund ${eur(save)}`;
    root.querySelector('[data-fill="lieferzeit"]').textContent  = p.days;
    root.querySelector('[data-fill="lieferzeit2"]').textContent = p.days;

    const ulFeat = root.querySelector('[data-fill="features"]');
    ulFeat.innerHTML = '';
    p.features.forEach(f => {
      const li = document.createElement('li');
      li.textContent = f;
      ulFeat.appendChild(li);
    });

    const adWrap = root.querySelector('[data-addons]');
    adWrap.innerHTML = '';
    // Add-ons, die für das aktuelle Paket nicht verfügbar sind, zuvor abwählen
    // (z.B. nach Paket-Wechsel: SEO ist nur bei Basic, Korrekturrunde nicht bei Premium).
    ADDONS.forEach(a => {
      if (a.onlyFor && !a.onlyFor.includes(state.pkgKey)) state.addons.delete(a.id);
    });
    ADDONS.filter(a => !a.onlyFor || a.onlyFor.includes(state.pkgKey)).forEach(a => {
      const lbl = document.createElement('label');
      lbl.className = 'addon';
      lbl.innerHTML = `
        <input type="checkbox" data-addon="${a.id}"${state.addons.has(a.id) ? ' checked' : ''}>
        <div class="ad-body">
          <div class="ad-head">
            <span class="ad-name">${a.name}</span>
            <span class="ad-price">+ ${eur(a.price)} ${a.unit}</span>
          </div>
          <div class="ad-desc">${a.desc}</div>
        </div>`;
      lbl.querySelector('input').addEventListener('change', (e) => {
        if (e.target.checked) state.addons.add(a.id); else state.addons.delete(a.id);
        updateTotal();
      });
      adWrap.appendChild(lbl);
    });

    // --- Footer-Hinweis: Standard = bleibt (0 €). Checkbox startet IMMER leer. ---
    const wlLbl = document.createElement('label');
    wlLbl.className = 'addon';
    wlLbl.innerHTML = `
      <input type="checkbox" data-whitelabel${state.whitelabel ? ' checked' : ''}>
      <div class="ad-body">
        <div class="ad-head">
          <span class="ad-name">Footer-Hinweis „Website von Pagecraft" entfernen</span>
          <span class="ad-price">+ ${eur(FOOTER_LINK_PREIS)} einmalig</span>
        </div>
        <div class="ad-desc">Standardmäßig steht im Fußbereich Ihrer Seite ein dezenter Hinweis „Website von Pagecraft". ${
          sommerAktionLaeuft()
            ? `Lassen Sie ihn stehen, ziehen wir bis zum 31.08.2026 <strong>${eur(FOOTER_LINK_PREIS)} vom Preis ab</strong>. Setzen Sie hier ein Häkchen, entfällt der Hinweis — dann greift der Rabatt nicht und es kommen ${eur(FOOTER_LINK_PREIS)} hinzu.`
            : `Setzen Sie hier ein Häkchen, entfällt der Hinweis gegen einen einmaligen Aufpreis von ${eur(FOOTER_LINK_PREIS)}.`
        }</div>
      </div>`;
    wlLbl.querySelector('input').addEventListener('change', (e) => {
      state.whitelabel = e.target.checked;
      updateTotal();
    });
    adWrap.appendChild(wlLbl);

    updateTotal();
    goTo(1);
  }

  function totals() {
    const p = state.pkg;
    let oneTime = p.price, monthly = 0;
    ADDONS.forEach(a => {
      if (!state.addons.has(a.id)) return;
      if (a.recurring) monthly += a.price; else oneTime += a.price;
    });

    // Entweder-oder, nie beides: entfernen kostet, behalten spart (befristet).
    let footerLink = null;   // { art, betrag, text } oder null
    if (state.whitelabel) {
      oneTime += FOOTER_LINK_PREIS;
      footerLink = { art:'whitelabel', betrag:  FOOTER_LINK_PREIS,
                     text:'White-Label (Footer-Hinweis entfernt)' };
    } else if (sommerAktionLaeuft()) {
      oneTime -= FOOTER_LINK_PREIS;
      footerLink = { art:'rabatt',     betrag: -FOOTER_LINK_PREIS,
                     text:'Sommer-Aktion (Footer-Hinweis bleibt)' };
    }

    return { oneTime, monthly, footerLink };
  }

  function updateTotal() {
    const root = document.querySelector('.checkout');
    if (!root) return;
    const { oneTime, monthly } = totals();
    root.querySelector('[data-fill="total"]').textContent =
      monthly ? `${eur(oneTime)} + ${eur(monthly)}/Mo` : eur(oneTime);
  }

  function updateOrderSummary() {
    const root = document.querySelector('.checkout');
    const p = state.pkg;
    const { oneTime, monthly, footerLink } = totals();
    root.querySelector('[data-fill="sum-pkg"]').textContent = `${p.name} (${eur(p.price)})`;
    const addonNames = ADDONS.filter(a => state.addons.has(a.id))
      .map(a => `${a.name} (+${eur(a.price)} ${a.unit})`).join(', ');
    // Der Footer-Link-Posten gehoert in die Uebersicht, sonst stimmt die Summe
    // sichtbar nicht (§312j BGB: Preisklarheit vor dem Bestellbutton).
    const posten = [];
    if (addonNames) posten.push(addonNames);
    if (footerLink) {
      const vz = footerLink.betrag > 0 ? '+' : '−';
      posten.push(`${footerLink.text} (${vz}${eur(Math.abs(footerLink.betrag))})`);
    }
    root.querySelector('[data-fill="sum-addons"]').textContent = posten.join(', ') || '—';
    root.querySelector('[data-fill="sum-addons-row"]').style.display = 'flex';
    root.querySelector('[data-fill="sum-total"]').textContent =
      monthly ? `${eur(oneTime)} + ${eur(monthly)}/Mo` : eur(oneTime);
  }

  // -------------------------------------------------------------------------
  // Field-Error-Helpers
  // -------------------------------------------------------------------------
  function clearAllErrors(root) {
    root.querySelectorAll('[data-error]').forEach(el => { el.textContent = ''; el.classList.remove('show'); });
    root.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
  }
  function showFieldError(root, path, message) {
    const target = root.querySelector(`[data-error="${path}"]`);
    if (target) { target.textContent = message; target.classList.add('show'); }
    const inputId = pathToInputId(path);
    if (inputId) root.querySelector(inputId)?.classList.add('invalid');
  }
  function clearFieldError(root, path) {
    const target = root.querySelector(`[data-error="${path}"]`);
    if (target) { target.textContent = ''; target.classList.remove('show'); }
  }
  function pathToInputId(path) {
    const map = {
      'customer.email':   '#co-email',
      'customer.name':    '#co-name',
      'customer.firma':   '#co-firma',
      'customer.telefon': '#co-tel',
      'billing.str':      '#co-strasse',
      'billing.plz':      '#co-plz',
      'billing.ort':      '#co-ort',
      'billing.ust_id':   '#co-ustid',
      'notes':            '#co-notes',
    };
    return map[path] || null;
  }

  // -------------------------------------------------------------------------
  // Payload-Builder für POST /api/orders (JSON)
  // Der Server validiert customer.* und speichert den kompletten Body
  // (payload_json) — Zusatzfelder auf oberster Ebene gehen nicht verloren.
  // Die Vorgangsnummer erzeugt der Server (Antwort: orderNumber).
  // -------------------------------------------------------------------------
  function buildOrderPayload() {
    const root = document.querySelector('.checkout');
    const isOrder = state.mode === 'order';
    const { oneTime, monthly, footerLink } = totals();
    const addonNames = ADDONS.filter(a => state.addons.has(a.id))
      .map(a => `${a.name} (+${a.price} € ${a.unit})`);
    // Als Posten in die Liste, damit Mail-Templates und Dashboard die Summe
    // nachvollziehen koennen, ohne die Rabattlogik selbst zu kennen.
    if (footerLink) {
      addonNames.push(`${footerLink.text} (${footerLink.betrag > 0 ? '+' : '−'}${Math.abs(footerLink.betrag)} € einmalig)`);
    }

    return {
      // Explizit als eigene Felder — die Produktion muss wissen, ob der
      // Footer-Hinweis auf der fertigen Seite gesetzt wird oder nicht.
      footer_link_bleibt: !state.whitelabel,
      footer_link_posten: footerLink ? footerLink.text : 'keiner (Hinweis bleibt, ausserhalb der Aktion)',
      footer_link_betrag: footerLink ? footerLink.betrag : 0,
      website: root.querySelector('input[name="website"]').value || '', // Honeypot — Server wertet aus
      customer: {
        name:    root.querySelector('#co-name').value.trim(),
        email:   state.email,
        firma:   root.querySelector('#co-firma').value.trim(),
        telefon: '',
      },
      mode:          state.mode, // 'order' | 'inquiry'
      mode_label:    isOrder ? 'Verbindliche Bestellung' : 'Unverbindliche Anfrage',
      package:       `${state.pkg.name} (${state.pkg.price} €)`,
      addons:        addonNames,
      notes:         state.notes || '',
      total_price:   monthly ? `${oneTime} € + ${monthly} €/Monat` : `${oneTime} €`,
      referred_by:   state.referred_by || '',
      billing_str:   isOrder ? root.querySelector('#co-strasse').value.trim() : '',
      billing_plz:   isOrder ? root.querySelector('#co-plz').value.trim() : '',
      billing_ort:   isOrder ? root.querySelector('#co-ort').value.trim() : '',
      billing_ustid: isOrder ? root.querySelector('#co-ustid').value.trim() : '',
      datenschutz:   root.querySelector('#co-consent').checked ? 'ja' : 'nein',
      agb:           isOrder && root.querySelector('#co-agb').checked ? 'ja' : 'nein',
      widerruf:      isOrder && root.querySelector('#co-widerruf').checked ? 'ja' : 'nein',
      sofort_beginn: isOrder && root.querySelector('#co-sofort').checked ? 'ja' : 'nein',
      referenz_ok:   isOrder && root.querySelector('#co-referenz').checked ? 'ja' : 'nein',
    };
  }

  // -------------------------------------------------------------------------
  // Submit
  // -------------------------------------------------------------------------
  async function submit(e) {
    e.preventDefault();
    if (state.submitting) return;
    const root = document.querySelector('.checkout');
    const status = root.querySelector('[data-send-status]');
    const btn    = root.querySelector('button[type="submit"][data-submit-label]');
    const txt    = btn.querySelector('[data-submit-text]');
    const spin   = btn.querySelector('[data-submit-spinner]');

    clearAllErrors(root);
    status.style.display = 'none';
    status.classList.remove('err');

    // 1) Bot-Schutz: Time-Check + Honeypot phone_alt
    if (Date.now() - state.openedAt < CONFIG.MIN_FORM_FILL_MS) {
      reportError('checkout_too_fast', { ms: Date.now() - state.openedAt });
      // Stille Annahme-Vortäuschung — Bot soll's nicht merken
      goTo(4); renderConfirmation({ orderNumber: 'PC-XXXX-XXXXX', orderId: 'spam' });
      return;
    }
    if (root.querySelector('input[name="phone_alt"]').value) {
      reportError('checkout_honeypot_phone_alt', {});
      goTo(4); renderConfirmation({ orderNumber: 'PC-XXXX-XXXXX', orderId: 'spam' });
      return;
    }

    // 2) Client-side Vorab-Validierung (für sofortiges Feedback ohne Roundtrip)
    const isOrder = state.mode === 'order';
    const r = (id) => root.querySelector(id).value.trim();
    const showStatusErr = (msg) => {
      status.classList.add('err');
      status.style.display = 'block';
      status.textContent = msg;
      status.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    if (!r('#co-name'))    { showFieldError(root, 'customer.name', 'Bitte Vor- und Nachnamen eintragen.'); return; }
    if (!root.querySelector('#co-consent').checked) {
      showStatusErr('Bitte bestätigen Sie die Datenschutzerklärung, um fortzufahren.');
      return;
    }
    if (isOrder) {
      if (!r('#co-strasse')) return showFieldError(root, 'billing.str', 'Straße und Hausnummer fehlen.');
      if (!r('#co-plz'))     return showFieldError(root, 'billing.plz', 'PLZ fehlt.');
      if (!r('#co-ort'))     return showFieldError(root, 'billing.ort', 'Ort fehlt.');
      if (!root.querySelector('#co-agb').checked)
        return showStatusErr('Bitte akzeptieren Sie die AGB, um die Bestellung abzuschließen.');
      if (!root.querySelector('#co-widerruf').checked)
        return showStatusErr('Bitte nehmen Sie die Widerrufsbelehrung zur Kenntnis.');
    }

    // 3) Loading-State
    state.submitting = true;
    btn.setAttribute('disabled', 'true');
    txt.textContent = DEMO_MODE ? 'Wird simuliert …' : 'Wird gesendet …';
    spin.style.display = 'inline-block';

    // ----- DEMO-MODUS: lokale Vorschau / file:// → nur Simulation -----
    if (DEMO_MODE) {
      await new Promise(r => setTimeout(r, 1100));
      const fakeNumber = `PC-DEMO-${String(Math.floor(Math.random()*99999)).padStart(5,'0')}`;
      goTo(4);
      renderConfirmation({ orderNumber: fakeNumber, orderId: 'demo' });
      const root2 = document.querySelector('.checkout');
      const tip = root2.querySelector('[data-confirm-tip]');
      if (tip) tip.innerHTML = '<strong style="color:var(--brand)">Demo-Modus:</strong> Diese Bestellung wurde NICHT gespeichert und es wurde KEINE Mail versendet.';
      state.submitting = false;
      btn.removeAttribute('disabled');
      spin.style.display = 'none';
      txt.textContent = state.mode === 'order' ? 'Zahlungspflichtig bestellen' : 'Anfrage absenden';
      return;
    }

    // 4) Bestellung ans Backend senden (JSON, same-origin)
    const payload = buildOrderPayload();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), CONFIG.REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(CONFIG.ORDER_ENDPOINT, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
        signal:  ctrl.signal,
      });
      clearTimeout(timer);
      const data = await res.json().catch(() => null);

      if (res.ok && data && data.orderNumber) {
        // Vorgangsnummer kommt vom Server — nur diese anzeigen
        goTo(4);
        renderConfirmation({ orderNumber: data.orderNumber, orderId: data.orderId || 'backend' });
        return;
      }

      // 400 = Server-Validierung; issues[].path passt exakt zu showFieldError
      if (res.status === 400 && data && Array.isArray(data.issues) && data.issues.length) {
        data.issues.forEach(iss => showFieldError(root, iss.path, iss.message || 'Bitte prüfen.'));
        showStatusErr('Bitte prüfen Sie die markierten Felder.');
        reportError('checkout_validation_failed', { issues: data.issues.map(i => i.path) });
        return;
      }
      throw new Error('order_submit_failed_' + res.status);

    } catch (err) {
      const isAbort = err?.name === 'AbortError';
      reportError('checkout_submit_failed', {
        message: err?.message || String(err),
        isAbort,
        mode: state.mode,
      });
      status.classList.add('err');
      status.style.display = 'block';
      status.innerHTML = isAbort
        ? 'Die Anfrage hat zu lange gedauert. Bitte Internetverbindung prüfen und erneut versuchen.'
        : 'Senden fehlgeschlagen. Bitte erneut versuchen — oder schreiben Sie uns direkt: <a href="mailto:info@page-craft.de">info@page-craft.de</a>';

    } finally {
      clearTimeout(timer);
      state.submitting = false;
      btn.removeAttribute('disabled');
      spin.style.display = 'none';
      txt.textContent = state.mode === 'order' ? 'Zahlungspflichtig bestellen' : 'Anfrage absenden';
    }
  }

  // -------------------------------------------------------------------------
  // Confirmation-Screen
  // -------------------------------------------------------------------------
  function renderConfirmation(payload) {
    const root = document.querySelector('.checkout');
    const isOrder = state.mode === 'order';

    root.querySelector('[data-fill="head4"]').textContent = isOrder
      ? 'Bestellung eingegangen.'
      : 'Anfrage angekommen.';

    root.querySelector('[data-fill="confirm-line"]').textContent = isOrder
      ? `Vielen Dank, ${getFirstName()}. Die Bestellung ist bei uns eingegangen. Die verbindliche Auftragsbestätigung folgt innerhalb von 24 Stunden per E-Mail an ${state.email}.`
      : `Vielen Dank, ${getFirstName()}. Die Bestellung ist bei uns eingegangen. Wir melden uns innerhalb von 24 Stunden per E-Mail an ${state.email}.`;

    root.querySelector('[data-confirm-tip]').textContent =
      'Die E-Mail kann ein paar Minuten dauern — bitte schauen Sie auch in Ihren Spam-Ordner.';

    // Order-Number-Box (nur wenn echte Bestellnummer)
    const box = root.querySelector('[data-order-number-box]');
    const num = root.querySelector('[data-order-number]');
    if (payload?.orderNumber && payload.orderId !== 'spam') {
      num.textContent = payload.orderNumber;
      box.style.display = 'block';
    } else {
      box.style.display = 'none';
    }

    const ns = root.querySelector('[data-next-steps]');
    ns.innerHTML = '';
    const steps = isOrder ? [
      ['01','Auftragsbestätigung in 24 Stunden','Wir prüfen Ihre Angaben und bestätigen den Auftrag schriftlich per E-Mail.'],
      ['02','Briefing per E-Mail','Wir klären Inhalte und Stil schriftlich. Die offenen Fragen senden wir Ihnen mit der Auftragsbestätigung.'],
      ['03','Live-Entwurf in ' + state.pkg.days,'Sobald die Inhalte vorhanden sind, bauen wir Ihre Webseite. Den Live-Link erhalten Sie per E-Mail.'],
      ['04','Korrekturen, Freigabe &amp; Live','Sie geben Feedback, wir setzen um. Mit Ihrer Freigabe gehen wir live und übergeben alle Zugänge per E-Mail.'],
      ['05','Zahlung','Nach Live-Schaltung erhalten Sie die Rechnung über den Gesamtbetrag, zahlbar binnen 14 Tagen.']
    ] : [
      ['01','Antwort in 24 Stunden','Wir melden uns per E-Mail mit einer ehrlichen Einschätzung und den nächsten Schritten.'],
      ['02','Briefing per E-Mail','Wir klären Inhalte und Stil schriftlich — kurz, fokussiert, ohne Verkaufsdruck.'],
      ['03','Konkretes Angebot','Sie erhalten ein schriftliches Angebot mit Festpreis und Lieferzeit. Verbindlich wird es erst, wenn Sie zustimmen.']
    ];
    steps.forEach(([n,h,d]) => {
      const div = document.createElement('div');
      div.className = 'ns';
      div.innerHTML = `<div class="num">${n}</div><div class="body"><div class="h">${h}</div><div class="d">${d}</div></div>`;
      ns.appendChild(div);
    });
  }

  function getFirstName() {
    const n = (document.querySelector('#co-name')?.value || '').trim();
    return n.split(/\s+/)[0] || 'gerne';
  }

  // -------------------------------------------------------------------------
  // Wire-up
  // -------------------------------------------------------------------------
  function wire() {
    document.querySelectorAll('[data-pc-package]').forEach(el => {
      el.addEventListener('click', (e) => { e.preventDefault(); open(el.dataset.pcPackage); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();

  window.PagecraftCheckout = { open, close };
})();
