// Lightweight analytics helper for all pages in this project.
// Usage in HTML:
//   <script src="./assets/js/analytics.js"></script>
//   <script>
//     initAnalyticsTracking({
//       site: 'analytics-lab',
//       baseEvent: 'playground',
//       endpoint: 'https://events.colab.indevs.in/api/events'
//     });
//   </script>

(function () {
  var DEFAULT_ENDPOINT = "https://events.colab.indevs.in/api/events";
  var DEFAULT_SECRET = null; // unused, kept for API compatibility
  var SESSION_KEY = "analytics_lab_session_id";
  var DEBUG_KEY = "analytics_debug";
  var CONSENT_KEY = "gj_consent_v1";
  var pendingInitOptions = null;
  var initialized = false;

  function readConsent() {
    try {
      var raw = localStorage.getItem(CONSENT_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    } catch (e) {}
    return null;
  }

  function isBrowserStorageWorking() {
    try {
      if (typeof navigator !== "undefined" && navigator.cookieEnabled === false) return false;
      var t = "__gdpr_storage_test__";
      localStorage.setItem(t, "1");
      localStorage.removeItem(t);
      return true;
    } catch (e) {
      return false;
    }
  }

  function showBlockedCookiesModal() {
    if (typeof document === "undefined" || !document.body) return;
    var existing = document.getElementById("gdpr-blocked-modal");
    if (existing) {
      existing.style.display = "flex";
      return;
    }
    var modal = document.createElement("div");
    modal.id = "gdpr-blocked-modal";
    modal.setAttribute("role", "alertdialog");
    modal.setAttribute("aria-modal", "true");
    modal.style.cssText = "position:fixed;inset:0;z-index:2147483645;background:rgba(2,6,23,0.78);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;";
    modal.innerHTML =
      '<div style="max-width:540px;width:100%;background:#0f172a;color:#f8fafc;border:1px solid rgba(245,158,11,0.45);border-radius:16px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,0.65);font-size:13px;line-height:1.5;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">' +
          '<strong style="font-size:16px;color:#fcd34d;">Necessary Cookies / Site Storage Blocked</strong>' +
          '<button type="button" id="gdpr-blocked-close" style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer;">&times;</button>' +
        '</div>' +
        '<p style="color:#cbd5e1;margin-bottom:10px;">Your browser is currently blocking cookies or local site storage. You can still browse pages and run read-only job searches, but <strong>saved applications, skill presets, backend selection, and remembering your consent choice will not work</strong> until necessary site storage is enabled.</p>' +
        '<div style="background:rgba(15,23,42,0.9);border:1px solid rgba(148,163,184,0.25);border-radius:10px;padding:12px;margin-bottom:14px;">' +
          '<strong style="display:block;margin-bottom:6px;color:#7dd3fc;">How to enable necessary cookies &amp; site data:</strong>' +
          '<ul style="margin:0;padding-left:18px;color:#e2e8f0;display:flex;flex-direction:column;gap:5px;">' +
            '<li><strong>Chrome / Edge / Brave:</strong> Click the tune/lock icon to the left of the address bar &rarr; <em>Cookies and site data</em> &rarr; Allow site data (or lower Brave Shields / disable &ldquo;Block all cookies&rdquo;).</li>' +
            '<li><strong>Safari (iOS / macOS):</strong> Open <em>Settings &rarr; Safari</em> &rarr; turn <strong>OFF</strong> <em>Block All Cookies</em>.</li>' +
            '<li><strong>Firefox:</strong> Click the Shield icon left of the URL &rarr; disable strict blocking for this site, or allow Cookies &amp; Site Data in Settings.</li>' +
          '</ul>' +
        '</div>' +
        '<div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" id="gdpr-blocked-readonly" style="padding:7px 12px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:#1e293b;color:#e2e8f0;cursor:pointer;font-weight:600;font-size:12px;">Continue Read-Only</button>' +
          '<button type="button" id="gdpr-blocked-retry" style="padding:7px 14px;border-radius:8px;border:none;background:#0284c7;color:#fff;cursor:pointer;font-weight:700;font-size:12px;">Recheck Storage</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);
    document.getElementById("gdpr-blocked-close").addEventListener("click", function () { modal.style.display = "none"; });
    document.getElementById("gdpr-blocked-readonly").addEventListener("click", function () { modal.style.display = "none"; });
    document.getElementById("gdpr-blocked-retry").addEventListener("click", function () {
      if (isBrowserStorageWorking()) {
        modal.style.display = "none";
        if (typeof window.location !== "undefined") window.location.reload();
      }
    });
  }

  function hasAnalyticsConsent() {
    if (typeof window !== "undefined" && window.SiteConsent && window.SiteConsent.__isCookieConsentManager) {
      return !!window.SiteConsent.hasAnalytics();
    }
    var c = readConsent();
    return !!(c && c.analytics === true);
  }

  function saveConsent(state) {
    var payload = {
      necessary: true,
      analytics: !!(state && state.analytics),
      media: !!(state && state.media),
      version: 1,
      ts: new Date().toISOString()
    };
    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify(payload));
      if (!payload.analytics) {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch (e) {}
    if (payload.analytics && pendingInitOptions && !initialized) {
      startAnalyticsNow(pendingInitOptions);
    }
    return payload;
  }

  function ensureConsentUI() {
    if (typeof document === "undefined" || !document.body) return;
    if (typeof window !== "undefined" && window.SiteConsent && window.SiteConsent.__isCookieConsentManager) return;
    if (document.querySelector('script[src*="consent.js"]')) return;
    if (!isBrowserStorageWorking()) {
      showBlockedCookiesModal();
      return;
    }
    if (document.getElementById("gdpr-consent-root")) return;

    var root = document.createElement("div");
    root.id = "gdpr-consent-root";
    root.style.cssText = "position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483640;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;pointer-events:none;";

    var banner = document.createElement("div");
    banner.id = "gdpr-consent-banner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", "Cookie and Privacy Consent");
    banner.style.cssText = "max-width:720px;margin:0 auto;background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,0.28);border-radius:14px;padding:14px 16px;box-shadow:0 16px 40px rgba(0,0,0,0.45);pointer-events:auto;font-size:13px;line-height:1.45;";

    banner.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;">' +
        '<div style="flex:1 1 280px;">' +
          '<strong style="font-size:14px;display:block;margin-bottom:4px;">Privacy &amp; Telemetry Preferences</strong>' +
          '<span style="color:#cbd5e1;">Essential UI stays local. Analytics telemetry &amp; third-party widgets remain disabled unless you opt in.</span>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
          '<button type="button" id="gdpr-btn-essential" style="padding:7px 12px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:#1e293b;color:#f8fafc;cursor:pointer;font-weight:600;font-size:12px;">Essential Only</button>' +
          '<button type="button" id="gdpr-btn-prefs" style="padding:7px 12px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:#cbd5e1;cursor:pointer;font-weight:600;font-size:12px;">Preferences</button>' +
          '<button type="button" id="gdpr-btn-accept" style="padding:7px 14px;border-radius:8px;border:none;background:#0284c7;color:#ffffff;cursor:pointer;font-weight:700;font-size:12px;">Accept All</button>' +
        '</div>' +
      '</div>' +
      '<div id="gdpr-prefs-panel" style="display:none;margin-top:12px;padding-top:12px;border-top:1px solid rgba(148,163,184,0.2);">' +
        '<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;color:#e2e8f0;">' +
          '<label style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><span><strong>Strictly Necessary</strong> — Saves your consent selection locally</span><input type="checkbox" checked disabled /></label>' +
          '<label style="display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;"><span><strong>Analytics &amp; Telemetry</strong> — Anonymous session &amp; visit tracking</span><input type="checkbox" id="gdpr-chk-analytics" /></label>' +
          '<label style="display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;"><span><strong>External Widgets &amp; Media</strong> — Remember music/video embeds &amp; theme storage</span><input type="checkbox" id="gdpr-chk-media" /></label>' +
        '</div>' +
        '<div style="text-align:right;"><button type="button" id="gdpr-btn-save" style="padding:6px 14px;border-radius:8px;border:none;background:#10b981;color:#022c22;cursor:pointer;font-weight:700;font-size:12px;">Save Preferences</button></div>' +
      '</div>';

    var pill = document.createElement("button");
    pill.type = "button";
    pill.id = "gdpr-consent-pill";
    pill.textContent = "Privacy";
    pill.title = "Manage Cookie & Privacy Consent";
    pill.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:2147483639;padding:5px 11px;border-radius:999px;border:1px solid rgba(148,163,184,0.3);background:rgba(15,23,42,0.88);color:#cbd5e1;font-size:11px;font-weight:600;cursor:pointer;backdrop-filter:blur(8px);";

    root.appendChild(banner);
    document.body.appendChild(root);
    document.body.appendChild(pill);

    var existing = readConsent();
    if (existing) {
      banner.style.display = "none";
      pill.style.display = "inline-block";
    } else {
      banner.style.display = "block";
      pill.style.display = "none";
    }

    function hideBanner() {
      banner.style.display = "none";
      pill.style.display = "inline-block";
    }

    pill.addEventListener("click", function () {
      var cur = readConsent() || { analytics: false, media: false };
      var ca = document.getElementById("gdpr-chk-analytics");
      var cm = document.getElementById("gdpr-chk-media");
      if (ca) ca.checked = !!cur.analytics;
      if (cm) cm.checked = !!cur.media;
      banner.style.display = "block";
      pill.style.display = "none";
    });
    document.getElementById("gdpr-btn-prefs").addEventListener("click", function () {
      var p = document.getElementById("gdpr-prefs-panel");
      if (p) p.style.display = p.style.display === "none" ? "block" : "none";
    });
    document.getElementById("gdpr-btn-essential").addEventListener("click", function () {
      saveConsent({ analytics: false, media: false });
      hideBanner();
    });
    document.getElementById("gdpr-btn-accept").addEventListener("click", function () {
      saveConsent({ analytics: true, media: true });
      hideBanner();
    });
    document.getElementById("gdpr-btn-save").addEventListener("click", function () {
      var ca = document.getElementById("gdpr-chk-analytics");
      var cm = document.getElementById("gdpr-chk-media");
      saveConsent({ analytics: !!(ca && ca.checked), media: !!(cm && cm.checked) });
      hideBanner();
    });
  }

  function showFeatureConsentPrompt(category, featureTitle, reason, onAllow, onDeny) {
    if (typeof document === "undefined" || !document.body) return;
    if (!isBrowserStorageWorking()) {
      showBlockedCookiesModal();
      if (typeof onDeny === "function") onDeny();
      return;
    }
    var cur = readConsent() || { necessary: true, analytics: false, media: false };
    if (category === "analytics" && hasAnalyticsConsent()) {
      if (typeof onAllow === "function") onAllow();
      return;
    }
    if (category !== "analytics" && cur.media === true) {
      if (typeof onAllow === "function") onAllow();
      return;
    }

    var existing = document.getElementById("gdpr-feature-prompt");
    if (existing) existing.remove();

    var promptBox = document.createElement("div");
    promptBox.id = "gdpr-feature-prompt";
    promptBox.setAttribute("role", "dialog");
    promptBox.setAttribute("aria-modal", "true");
    promptBox.style.cssText = "position:fixed;right:18px;bottom:76px;z-index:2147483644;max-width:360px;width:calc(100% - 36px);background:#0f172a;color:#f8fafc;border:1px solid rgba(56,189,248,0.45);border-radius:14px;padding:15px 16px;box-shadow:0 20px 48px rgba(0,0,0,0.55);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:12.5px;line-height:1.45;";

    var titleText = String(featureTitle || "Optional Feature");
    var reasonText = String(reason || "This widget uses optional browser storage or third-party media/APIs.");

    var headerDiv = document.createElement("div");
    headerDiv.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;";
    var strongEl = document.createElement("strong");
    strongEl.style.cssText = "font-size:14px;color:#38bdf8;";
    strongEl.textContent = "Allow " + titleText + "?";
    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.id = "gdpr-feature-close";
    closeBtn.textContent = "×";
    closeBtn.style.cssText = "background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer;line-height:1;";
    headerDiv.appendChild(strongEl);
    headerDiv.appendChild(closeBtn);

    var pEl = document.createElement("p");
    pEl.style.cssText = "color:#cbd5e1;margin:0 0 12px 0;";
    pEl.textContent = reasonText + " Currently disabled under Essential-Only privacy mode.";

    var actionsDiv = document.createElement("div");
    actionsDiv.style.cssText = "display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;";
    var denyBtn = document.createElement("button");
    denyBtn.type = "button";
    denyBtn.id = "gdpr-feature-deny";
    denyBtn.textContent = "Keep Blocked";
    denyBtn.style.cssText = "padding:6px 11px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:#1e293b;color:#e2e8f0;cursor:pointer;font-weight:600;font-size:12px;";
    var allowBtn = document.createElement("button");
    allowBtn.type = "button";
    allowBtn.id = "gdpr-feature-allow";
    allowBtn.textContent = "Allow & Continue";
    allowBtn.style.cssText = "padding:6px 12px;border-radius:8px;border:none;background:#0284c7;color:#ffffff;cursor:pointer;font-weight:700;font-size:12px;";
    actionsDiv.appendChild(denyBtn);
    actionsDiv.appendChild(allowBtn);

    promptBox.appendChild(headerDiv);
    promptBox.appendChild(pEl);
    promptBox.appendChild(actionsDiv);
    document.body.appendChild(promptBox);

    function dismiss(denied) {
      if (promptBox && promptBox.parentNode) promptBox.parentNode.removeChild(promptBox);
      if (denied && typeof onDeny === "function") onDeny();
    }

    closeBtn.addEventListener("click", function () { dismiss(true); });
    denyBtn.addEventListener("click", function () { dismiss(true); });
    allowBtn.addEventListener("click", function () {
      var latest = readConsent() || { necessary: true, analytics: false, media: false };
      var nextState = {
        analytics: category === "analytics" ? true : !!latest.analytics,
        media: category === "analytics" ? !!latest.media : true
      };
      if (window.SiteConsent && typeof window.SiteConsent.set === "function") {
        window.SiteConsent.set(nextState);
      } else {
        saveConsent(nextState);
      }
      var b = document.getElementById("gdpr-consent-banner");
      var pill = document.getElementById("gdpr-consent-pill");
      if (b) b.style.display = "none";
      if (pill) pill.style.display = "inline-block";
      try {
        window.dispatchEvent(new CustomEvent("gj:consent-changed", { detail: nextState }));
      } catch (e) {}
      dismiss(false);
      if (typeof onAllow === "function") onAllow();
    });
  }

  if (typeof window === "undefined" || !window.SiteConsent || !window.SiteConsent.__isCookieConsentManager) {
    window.SiteConsent = {
      get: readConsent,
      hasAnalytics: hasAnalyticsConsent,
      hasMedia: function () {
        var c = readConsent();
        return !!(c && c.media === true);
      },
      set: saveConsent,
      open: function () {
        ensureConsentUI();
        var b = document.getElementById("gdpr-consent-banner");
        var p = document.getElementById("gdpr-consent-pill");
        if (b) b.style.display = "block";
        if (p) p.style.display = "none";
      },
      showBlockedHelp: showBlockedCookiesModal,
      isStorageAvailable: isBrowserStorageWorking,
      requireConsent: showFeatureConsentPrompt
    };
  }

  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("gj:consent-changed", function (ev) {
      var detail = ev && ev.detail;
      if (detail && detail.analytics && pendingInitOptions && !initialized) {
        startAnalyticsNow(pendingInitOptions);
      } else if (detail && !detail.analytics) {
        clearVisitAnalyticsIfRevoked();
      }
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", ensureConsentUI);
    } else {
      ensureConsentUI();
    }
  }

  function isDebug() {
    try {
      if (typeof window !== "undefined" && window.location && window.location.search) {
        if (window.location.search.indexOf("analytics_debug=1") !== -1) return true;
      }
      if (typeof localStorage !== "undefined" && localStorage.getItem(DEBUG_KEY) === "1") return true;
    } catch (e) {}
    return false;
  }

  function generateSessionId() {
    if (window.crypto && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return "s-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function getSessionId() {
    var existing = null;
    try {
      existing = localStorage.getItem(SESSION_KEY);
    } catch (e) {}
    if (existing) return existing;
    var id = generateSessionId();
    try {
      localStorage.setItem(SESSION_KEY, id);
    } catch (e) {}
    return id;
  }

  function getFingerprintTraits() {
    var nav = (typeof navigator !== "undefined" && navigator) || {};
    var scr = (typeof window !== "undefined" && window.screen) || {};
    var intlOpts = {};
    try {
      if (window.Intl && Intl.DateTimeFormat) {
        intlOpts = Intl.DateTimeFormat().resolvedOptions() || {};
      }
    } catch (e) {}

    var pointerCoarse = false;
    try {
      if (window.matchMedia) {
        pointerCoarse = window.matchMedia("(pointer: coarse)").matches;
      }
    } catch (e) {}

    return {
      hardwareConcurrency: nav.hardwareConcurrency || null,
      deviceMemory: nav.deviceMemory || null, // GB on some browsers
      colorDepth: scr.colorDepth || null,
      maxTouchPoints:
        typeof nav.maxTouchPoints === "number" ? nav.maxTouchPoints : null,
      timeZone: intlOpts.timeZone || null,
      languages: nav.languages || (nav.language ? [nav.language] : null),
      pointerCoarse: pointerCoarse,
      platform: nav.platform || null,
      vendor: nav.vendor || null,
      userAgent: nav.userAgent || null
    };
  }

  var VISIT_ANALYTICS_KEY = "gj_visit_analytics_v1";
  var CONSENT_ORIGIN_KEY = "gj_consent_origin_v1";

  function safeLsGet(key) {
    try {
      return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  }

  function safeLsSet(key, val) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, val);
    } catch (e) {}
  }

  function safeLsDel(key) {
    try {
      if (window.localStorage) window.localStorage.removeItem(key);
    } catch (e) {}
  }

  function getOrRecordConsentOrigin() {
    if (!hasAnalyticsConsent()) return null;
    var existing = null;
    try {
      var raw = safeLsGet(CONSENT_ORIGIN_KEY);
      if (raw) existing = JSON.parse(raw);
    } catch (e) {}
    if (existing && existing.origin) return existing;
    var cState = null;
    try {
      var cRaw = safeLsGet("gj_consent_v1");
      if (cRaw) cState = JSON.parse(cRaw);
    } catch (e) {}
    var info = {
      origin: (window.location && window.location.origin) || null,
      host: (window.location && window.location.hostname) || null,
      path: (window.location && window.location.pathname) || "/",
      source: typeof window.Cookiebot !== "undefined" ? "cookiebot" : "site_consent",
      ts: (cState && cState.ts) || new Date().toISOString()
    };
    safeLsSet(CONSENT_ORIGIN_KEY, JSON.stringify(info));
    return info;
  }

  function buildConsentMeta() {
    var cState = null;
    try {
      var cRaw = safeLsGet("gj_consent_v1");
      if (cRaw) cState = JSON.parse(cRaw);
    } catch (e) {}
    var originInfo = getOrRecordConsentOrigin();
    return {
      analytics: hasAnalyticsConsent(),
      media: !!(cState && cState.media === true),
      origin: (originInfo && originInfo.origin) || (window.location && window.location.origin) || null,
      host: (originInfo && originInfo.host) || (window.location && window.location.hostname) || null,
      path: (originInfo && originInfo.path) || (window.location && window.location.pathname) || "/",
      source: (originInfo && originInfo.source) || (typeof window.Cookiebot !== "undefined" ? "cookiebot" : "site_consent"),
      ts: (originInfo && originInfo.ts) || (cState && cState.ts) || null,
      version: 1
    };
  }

  function recordLocalVisitAnalytics(cfg, durationDeltaMs) {
    if (!hasAnalyticsConsent()) return;
    try {
      var raw = safeLsGet(VISIT_ANALYTICS_KEY);
      var store = raw ? JSON.parse(raw) : null;
      if (!store || typeof store !== "object") {
        store = { totalVisits: 0, pages: {}, referrers: {}, consent: null };
      }
      if (!store.pages || typeof store.pages !== "object") store.pages = {};
      if (!store.referrers || typeof store.referrers !== "object") store.referrers = {};
      store.consent = buildConsentMeta();

      var host = (window.location && window.location.hostname) || "unknown";
      var pathname = (window.location && window.location.pathname) || "/";
      var key = host + pathname;
      var nowIso = new Date().toISOString();

      var entry = store.pages[key] || {
        key: key,
        host: host,
        path: pathname,
        title: (document.title || pathname).slice(0, 80),
        site: (cfg && cfg.site) || host,
        visits: 0,
        totalDurationMs: 0,
        lastVisitedAt: nowIso
      };

      if (typeof durationDeltaMs === "number" && durationDeltaMs >= 0) {
        entry.totalDurationMs = (entry.totalDurationMs || 0) + Math.round(durationDeltaMs);
        entry.lastVisitedAt = nowIso;
      } else {
        entry.visits = (entry.visits || 0) + 1;
        entry.lastVisitedAt = nowIso;
        if (document.title) entry.title = document.title.slice(0, 80);
        store.totalVisits = (store.totalVisits || 0) + 1;

        var refKey = "direct";
        try {
          if (document.referrer) {
            refKey = new URL(document.referrer).hostname || "direct";
          }
        } catch (e) {
          refKey = "other";
        }
        store.referrers[refKey] = (store.referrers[refKey] || 0) + 1;
      }
      store.pages[key] = entry;

      var keys = Object.keys(store.pages);
      if (keys.length > 60) {
        keys.sort(function (a, b) {
          return (store.pages[b].visits || 0) - (store.pages[a].visits || 0);
        });
        var trimmed = {};
        for (var i = 0; i < 60; i++) trimmed[keys[i]] = store.pages[keys[i]];
        store.pages = trimmed;
      }
      safeLsSet(VISIT_ANALYTICS_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function clearVisitAnalyticsIfRevoked() {
    if (!hasAnalyticsConsent()) {
      safeLsDel(VISIT_ANALYTICS_KEY);
      safeLsDel(CONSENT_ORIGIN_KEY);
    }
  }

  function buildBasePayload(config, eventName) {
    return {
      site: config.site || "analytics-lab",
      event: eventName,
      sessionId: config.sessionId,
      ts: new Date().toISOString(),
      path: window.location.pathname + window.location.search,
      referrer: document.referrer || null,
      userAgent: navigator.userAgent || null,
      language: navigator.language || null,
      platform: navigator.platform || null,
      consent: buildConsentMeta(),
      device: {
        width: window.innerWidth || null,
        height: window.innerHeight || null,
        screenWidth: window.screen && window.screen.width,
        screenHeight: window.screen && window.screen.height,
        pixelRatio: window.devicePixelRatio || 1,
        touch: "ontouchstart" in window || navigator.maxTouchPoints > 0
      },
      fpTraits: getFingerprintTraits()
    };
  }

  function sendAnalyticsEvent(config, eventName, extra) {
    var debug = isDebug();
    if (!config.endpoint) {
      if (debug) console.warn("[Analytics] No endpoint configured, event not sent:", eventName);
      return;
    }
    if (debug) console.log("[Analytics] Sending:", eventName, "→", config.endpoint);

    var payload = buildBasePayload(config, eventName);
    if (extra && typeof extra === "object") {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) {
          payload[k] = extra[k];
        }
      }
    }

    var body = JSON.stringify(payload);

    // Extract base URL for fallback paths
    var baseUrl = config.endpoint;
    try {
      var urlObj = new URL(config.endpoint);
      baseUrl = urlObj.origin;
    } catch (e) {
      // If URL parsing fails, use as-is
    }

    // Fallback paths to try (less likely to be blocked)
    var fallbackPaths = ["/api/events", "/api/track", "/events", "/track", "/ping", "/log"];
    var endpointsToTry = [config.endpoint];
    
    // Add fallbacks if we can extract base URL
    if (baseUrl !== config.endpoint) {
      for (var i = 0; i < fallbackPaths.length; i++) {
        endpointsToTry.push(baseUrl + fallbackPaths[i]);
      }
    }

    // Strategy 1: Try sendBeacon first (often less blocked than fetch)
    var beaconSent = false;
    if (navigator.sendBeacon) {
      try {
        for (var b = 0; b < endpointsToTry.length; b++) {
          var blob = new Blob([body], { type: "application/json" });
          if (navigator.sendBeacon(endpointsToTry[b], blob)) {
            beaconSent = true;
            if (debug) console.log("[Analytics] Sent via sendBeacon:", endpointsToTry[b]);
            break; // Success
          }
        }
        if (debug && !beaconSent) console.warn("[Analytics] sendBeacon did not accept request, trying fetch");
      } catch (e) {
        // sendBeacon failed, continue to fetch fallback
      }
    }

    // Strategy 2: If sendBeacon didn't work, try fetch with multiple endpoints
    if (!beaconSent) {
      function tryEndpoint(index) {
        if (index >= endpointsToTry.length) {
          if (debug) console.warn("[Analytics] All endpoints failed (blocked or unreachable). Check ad-blockers or network.");
          return;
        }
        
        var endpoint = endpointsToTry[index];
        var timeoutId = setTimeout(function() {
          tryEndpoint(index + 1);
        }, 2000);

        fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: body,
          keepalive: true,
          credentials: "omit"
        })
          .then(function (response) {
            clearTimeout(timeoutId);
            if (response.ok) {
              if (debug) console.log("[Analytics] Sent via fetch:", endpoint);
              return;
            } else {
              if (debug) console.warn("[Analytics] fetch failed:", endpoint, response.status);
              tryEndpoint(index + 1);
            }
          })
          .catch(function (err) {
            clearTimeout(timeoutId);
            if (debug) console.warn("[Analytics] fetch error:", endpoint, err && err.message);
            tryEndpoint(index + 1);
          });
      }

      try {
        tryEndpoint(0);
      } catch (e) {
        // Never break the page
      }
    }
  }

  var lastConfig = null;

  window.trackEvent = function trackEvent(eventName, extra) {
    try {
      if (!hasAnalyticsConsent()) return;
      if (lastConfig && lastConfig.endpoint && eventName) {
        sendAnalyticsEvent(lastConfig, eventName, extra);
      }
    } catch (e) {}
  };

  function startAnalyticsNow(options) {
    if (initialized || !hasAnalyticsConsent()) return;
    initialized = true;
    try {
      var pageLoadMs = Date.now();
      var sessionId = getSessionId();
      var cfg = {
        site: (options && options.site) || "analytics-lab",
        baseEvent: (options && options.baseEvent) || "page",
        endpoint: (options && options.endpoint) || DEFAULT_ENDPOINT || null,
        secret: (options && options.secret) || DEFAULT_SECRET || null,
        sessionId: sessionId
      };
      lastConfig = cfg;

      if (!cfg.endpoint) return;

      if (isDebug()) console.log("[Analytics] Init (Consent Granted):", cfg.baseEvent, "site:", cfg.site, "endpoint:", cfg.endpoint);

      // Initial visit
      recordLocalVisitAnalytics(cfg);
      sendAnalyticsEvent(cfg, cfg.baseEvent + "_visit");

      // Time-on-page on unload
      window.addEventListener("beforeunload", function () {
        if (!hasAnalyticsConsent()) return;
        var durationMs = Date.now() - pageLoadMs;
        if (durationMs >= 0 && durationMs < 24 * 60 * 60 * 1000) {
          recordLocalVisitAnalytics(cfg, durationMs);
          sendAnalyticsEvent(cfg, cfg.baseEvent + "_unload", {
            durationMs: durationMs
          });
        }
      });
    } catch (e) {
      // Fail silently
    }
  }

  if (window.SiteConsent && typeof window.SiteConsent === "object") {
    var origSet = window.SiteConsent.set;
    if (typeof origSet === "function") {
      window.SiteConsent.set = function () {
        var res = origSet.apply(window.SiteConsent, arguments);
        clearVisitAnalyticsIfRevoked();
        return res;
      };
    }
    var origReset = window.SiteConsent.reset;
    if (typeof origReset === "function") {
      window.SiteConsent.reset = function () {
        var res = origReset.apply(window.SiteConsent, arguments);
        clearVisitAnalyticsIfRevoked();
        return res;
      };
    }
    window.SiteConsent.getVisitAnalytics = function () {
      var consented = hasAnalyticsConsent();
      if (!consented) {
        return { consented: false, consent: null, totalVisits: 0, pages: {}, referrers: {} };
      }
      try {
        var raw = safeLsGet(VISIT_ANALYTICS_KEY);
        var parsed = raw ? JSON.parse(raw) : {};
        return {
          consented: true,
          consent: parsed.consent || buildConsentMeta(),
          totalVisits: parsed.totalVisits || 0,
          pages: parsed.pages || {},
          referrers: parsed.referrers || {}
        };
      } catch (e) {
        return { consented: true, consent: buildConsentMeta(), totalVisits: 0, pages: {}, referrers: {} };
      }
    };
  }

  window.initAnalyticsTracking = function initAnalyticsTracking(options) {
    pendingInitOptions = options || {};
    ensureConsentUI();
    clearVisitAnalyticsIfRevoked();
    if (hasAnalyticsConsent()) {
      startAnalyticsNow(pendingInitOptions);
    } else if (isDebug()) {
      console.log("[Analytics] Waiting for explicit GDPR analytics consent before tracking.");
    }
  };
})();

