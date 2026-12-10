/**
 * Unified GDPR / Cookie Compliance Manager powered by MIT open-source vanilla-cookieconsent v3.3.1.
 * Features:
 *  - Self-hosted MIT vanilla-cookieconsent CSS + UMD bundle (no pre-consent CDN tracker leaks)
 *  - Full disclosed Cookie & Storage Table (Necessary, Functionality/Widgets/Jobs, Analytics)
 *  - Device-aware "Cookies / Site Storage Disabled" modal with tailored instructions (iOS, Android, macOS, Windows/Desktop)
 *  - Contextual mini-prompt (SiteConsent.requireConsent) for Chatbot, Dictionary, YouTube/Media, & Jobs Tracker
 *  - Privacy-safe Consent Audit & Opt-Out Tracking (gj_consent_audit_v1 + anonymous consent_decision ping)
 */
(function () {
  "use strict";

  var CONSENT_KEY = "gj_consent_v1";
  var AUDIT_KEY = "gj_consent_audit_v1";
  var ORIGIN_KEY = "gj_consent_origin_v1";
  var VISIT_KEY = "gj_visit_analytics_v1";
  var SESSION_KEY = "analytics_lab_session_id";
  var DEFAULT_ENDPOINT = "https://events.colab.indevs.in/api/events";
  var KOYEB_DB_CONSENT_ENDPOINT = "https://typical-diana-mitsu96-df9a3fcc.koyeb.app/api/consent";

  var baseMeta = resolveBaseAssetPaths();

  function resolveBaseAssetPaths() {
    var fallback = {
      css: "./assets/vendor/cookieconsent/cookieconsent.css",
      js: "./assets/vendor/cookieconsent/cookieconsent.umd.js",
      cdnCss: "https://cdn.jsdelivr.net/npm/vanilla-cookieconsent@3.3.1/dist/cookieconsent.css",
      cdnJs: "https://cdn.jsdelivr.net/npm/vanilla-cookieconsent@3.3.1/dist/cookieconsent.umd.js",
      requiredFeature: ""
    };
    if (typeof document === "undefined") return fallback;
    try {
      var cur = document.currentScript || document.querySelector('script[src*="consent.js"]');
      var bodyReq = (document.body && document.body.getAttribute("data-requires-cookies")) || "";
      var scriptReq = (cur && cur.getAttribute("data-requires-cookies")) || "";
      fallback.requiredFeature = scriptReq || bodyReq || "";
      if (cur && cur.getAttribute("src")) {
        var src = cur.getAttribute("src").split("?")[0];
        var dir = src.replace(/\/[^/]*$/, "/");
        if (dir.indexOf("/assets/js/") !== -1) {
          var vDir = dir.replace(/\/assets\/js\/$/, "/assets/vendor/cookieconsent/");
          fallback.css = vDir + "cookieconsent.css?v=20261210-cc2";
          fallback.js = vDir + "cookieconsent.umd.js?v=20261210-cc2";
        } else {
          // Go engine / Vercel hub root-level /consent.js + /vendor/cookieconsent/
          fallback.css = dir + "vendor/cookieconsent/cookieconsent.css?v=20261210-cc2";
          fallback.js = dir + "vendor/cookieconsent/cookieconsent.umd.js?v=20261210-cc2";
        }
      }
    } catch (e) {}
    return fallback;
  }

  function safeLsGet(k) {
    try {
      return typeof localStorage !== "undefined" ? localStorage.getItem(k) : null;
    } catch (e) {
      return null;
    }
  }

  function safeLsSet(k, v) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(k, v);
      return true;
    } catch (e) {
      return false;
    }
  }

  function safeLsDel(k) {
    try {
      if (typeof localStorage !== "undefined") localStorage.removeItem(k);
    } catch (e) {}
  }

  function detectDeviceInfo() {
    var ua = (typeof navigator !== "undefined" && navigator.userAgent) || "";
    var plat = (typeof navigator !== "undefined" && navigator.platform) || "";
    var touch = (typeof navigator !== "undefined" && (navigator.maxTouchPoints || 0)) || 0;

    var isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(plat) && touch > 1);
    var isAndroid = /Android/i.test(ua);
    var isMac = !isIOS && /Mac/i.test(plat);
    var isBrave = typeof navigator !== "undefined" && !!navigator.brave;
    var isFirefox = /Firefox|FxiOS/i.test(ua);
    var isEdge = /Edg|EdgiOS|EdgA/i.test(ua);
    var isSamsung = /SamsungBrowser/i.test(ua);
    var isSafari = !isAndroid && /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|OPR/i.test(ua);
    var isChrome = /Chrome|CriOS/i.test(ua) && !isEdge && !isBrave && !isSamsung;

    if (isIOS) {
      return {
        id: "ios",
        label: "iPhone / iPad (iOS / iPadOS)",
        primaryTitle: "iPhone & iPad (Safari / Chrome)",
        primarySteps: [
          "Open the iOS Settings app and scroll down to Apps -> Safari (or Advanced -> Privacy).",
          "Turn OFF \"Block All Cookies\" and reload this page.",
          "If using Brave or Firefox on iOS, tap the shield icon in the address bar and lower strict blocking for this site."
        ]
      };
    }
    if (isAndroid) {
      var steps = isSamsung
        ? [
            "In Samsung Internet, tap the Menu (=) icon -> Settings -> Sites and downloads.",
            "Tap Site permissions / Cookies -> allow cookies for this site and reload."
          ]
        : isFirefox
        ? [
            "In Firefox for Android, tap the shield icon next to the URL and turn off Enhanced Tracking Protection for this site.",
            "Or go to Settings -> Enhanced Tracking Protection and switch from Strict."
          ]
        : [
            "In Chrome Android, tap the three-dot menu -> Settings -> Site settings -> Cookies -> select Allow cookies (or add this site under Exceptions).",
            "If using Brave Android, tap the orange Lion icon in the address bar and allow Cookies / Shields."
          ];
      return {
        id: "android",
        label: "Android Mobile / Tablet",
        primaryTitle: "Android Browser",
        primarySteps: steps
      };
    }
    if (isMac && isSafari) {
      return {
        id: "mac-safari",
        label: "macOS (Safari)",
        primaryTitle: "Mac Safari",
        primarySteps: [
          "Open Safari -> Settings (Cmd + ,) -> Privacy.",
          "Uncheck \"Block all cookies\", close Settings, and reload this page."
        ]
      };
    }
    if (isBrave) {
      return {
        id: "desktop-brave",
        label: "Desktop (Brave)",
        primaryTitle: "Brave Browser",
        primarySteps: [
          "Click the orange Lion (Shields) icon on the right side of the address bar.",
          "Set Shields down for this site OR change Cookie Blocking from \"Block all\" to \"Only cross-site\", then reload."
        ]
      };
    }
    if (isFirefox) {
      return {
        id: "desktop-firefox",
        label: "Desktop (Firefox)",
        primaryTitle: "Firefox",
        primarySteps: [
          "Click the Shield icon to the left of the URL bar and toggle Enhanced Tracking Protection OFF for this site.",
          "Also check Settings -> Privacy & Security -> Cookies and Site Data to make sure this domain is not blocked."
        ]
      };
    }
    var browserName = isEdge ? "Microsoft Edge" : isChrome ? "Google Chrome" : "Desktop Browser";
    return {
      id: "desktop-chromium",
      label: (isMac ? "macOS" : "Windows / Linux") + " (" + browserName + ")",
      primaryTitle: browserName,
      primarySteps: [
        "Click the tune / lock icon to the left of the website URL -> Cookies and site data.",
        "Enable \"Allow on-device site data\" (or go to Settings -> Privacy and security -> Cookies -> Allow this site), then click Recheck below."
      ]
    };
  }

  function isCookiesWorking() {
    try {
      if (typeof navigator !== "undefined" && navigator.cookieEnabled === false) return false;
      if (typeof document === "undefined") return true;
      var probe = "__cc_cookie_probe__=1; path=/; SameSite=Lax";
      document.cookie = probe;
      var ok = document.cookie.indexOf("__cc_cookie_probe__=1") !== -1;
      document.cookie = "__cc_cookie_probe__=; Max-Age=0; path=/; SameSite=Lax";
      return ok;
    } catch (e) {
      return false;
    }
  }

  function isBrowserStorageWorking() {
    try {
      var cookiesOk = isCookiesWorking();
      if (!cookiesOk) return false;
      var t = "__cc_storage_probe__";
      if (typeof localStorage === "undefined") return false;
      localStorage.setItem(t, "1");
      localStorage.removeItem(t);
      return true;
    } catch (e) {
      return false;
    }
  }

  function isDarkModeActive() {
    if (typeof document === "undefined") return false;
    var root = document.documentElement;
    if (root.classList.contains("dark") || root.getAttribute("data-theme") === "dark") return true;
    if (document.body && document.body.classList.contains("dark")) return true;
    try {
      if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) return true;
    } catch (e) {}
    return false;
  }

  function showBlockedCookiesModal(featureName) {
    if (typeof document === "undefined" || !document.body) return;
    var existing = document.getElementById("gdpr-blocked-modal");
    if (existing) existing.remove();

    var dev = detectDeviceInfo();
    var featLabel = String(featureName || baseMeta.requiredFeature || "interactive features");
    var modal = document.createElement("div");
    modal.id = "gdpr-blocked-modal";
    modal.setAttribute("role", "alertdialog");
    modal.setAttribute("aria-modal", "true");
    modal.style.cssText = "position:fixed;inset:0;z-index:2147483645;background:rgba(2,6,23,0.8);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;";

    var card = document.createElement("div");
    card.style.cssText = "max-width:560px;width:100%;max-height:90vh;overflow-y:auto;background:#0f172a;color:#f8fafc;border:1px solid rgba(245,158,11,0.5);border-radius:16px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,0.65);font-size:13px;line-height:1.5;";

    var stepsHtml = dev.primarySteps.map(function (s) {
      return "<li>" + s + "</li>";
    }).join("");

    card.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
        '<strong style="font-size:16px;color:#fcd34d;">Cookies / Site Storage Required</strong>' +
        '<button type="button" id="gdpr-blocked-close" style="background:transparent;border:none;color:#94a3b8;font-size:20px;cursor:pointer;line-height:1;">&times;</button>' +
      '</div>' +
      '<p style="color:#cbd5e1;margin:0 0 10px 0;">This page needs essential cookies and browser storage for <strong>' + escapeHtml(featLabel) + '</strong> (plus remembering your privacy choice). Reading public pages still works, but interactive saving, filter presets, chatbot history, media queue, and admin login will not work while cookies are disabled.</p>' +
      '<div style="background:rgba(56,189,248,0.1);border:1px solid rgba(56,189,248,0.35);border-radius:10px;padding:12px;margin-bottom:10px;">' +
        '<div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#7dd3fc;font-weight:700;margin-bottom:4px;">Detected Device: ' + escapeHtml(dev.label) + '</div>' +
        '<strong style="display:block;margin-bottom:6px;color:#e0f2fe;">How to enable cookies on ' + escapeHtml(dev.primaryTitle) + ':</strong>' +
        '<ol style="margin:0;padding-left:18px;color:#e2e8f0;display:flex;flex-direction:column;gap:4px;">' + stepsHtml + '</ol>' +
      '</div>' +
      '<details style="background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.25);border-radius:10px;padding:10px 12px;margin-bottom:14px;">' +
        '<summary style="cursor:pointer;font-weight:600;color:#cbd5e1;font-size:12px;">Instructions for other devices (Android, iOS, Mac, Windows)</summary>' +
        '<ul style="margin:8px 0 0 0;padding-left:18px;color:#cbd5e1;display:flex;flex-direction:column;gap:5px;font-size:12px;">' +
          '<li><strong>Chrome / Edge (Windows / Mac / Linux):</strong> Tune/Lock icon left of URL -> <em>Cookies and site data</em> -> Allow site data.</li>' +
          '<li><strong>Brave:</strong> Lion icon next to URL -> set <em>Shields</em> down or allow cookies for this site.</li>' +
          '<li><strong>Firefox:</strong> Shield icon left of URL -> turn off Enhanced Tracking Protection for this site.</li>' +
          '<li><strong>iPhone / iPad (iOS Safari):</strong> Settings -> Safari -> turn <strong>OFF</strong> <em>Block All Cookies</em>.</li>' +
          '<li><strong>Android Chrome / Samsung:</strong> Browser Menu -> Settings -> Site settings -> Cookies -> Allow.</li>' +
        '</ul>' +
      '</details>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">' +
        '<button type="button" id="gdpr-blocked-readonly" style="padding:7px 12px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:#1e293b;color:#e2e8f0;cursor:pointer;font-weight:600;font-size:12px;">Continue Read-Only</button>' +
        '<button type="button" id="gdpr-blocked-retry" style="padding:7px 14px;border-radius:8px;border:none;background:#0284c7;color:#fff;cursor:pointer;font-weight:700;font-size:12px;">Recheck Cookies</button>' +
      '</div>';

    modal.appendChild(card);
    document.body.appendChild(modal);

    document.getElementById("gdpr-blocked-close").addEventListener("click", function () { modal.style.display = "none"; });
    document.getElementById("gdpr-blocked-readonly").addEventListener("click", function () { modal.style.display = "none"; });
    document.getElementById("gdpr-blocked-retry").addEventListener("click", function () {
      if (isBrowserStorageWorking()) {
        modal.style.display = "none";
        if (typeof window !== "undefined" && window.location) window.location.reload();
      }
    });
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function readConsent() {
    if (typeof window !== "undefined" && window.CookieConsent && typeof window.CookieConsent.getUserPreferences === "function") {
      try {
        var prefs = window.CookieConsent.getUserPreferences();
        if (prefs && Array.isArray(prefs.acceptedCategories) && (prefs.acceptedCategories.length || (prefs.rejectedCategories && prefs.rejectedCategories.length))) {
          return {
            necessary: true,
            analytics: prefs.acceptedCategories.indexOf("analytics") !== -1,
            media: prefs.acceptedCategories.indexOf("functionality") !== -1,
            preferences: prefs.acceptedCategories.indexOf("functionality") !== -1,
            acceptType: prefs.acceptType || "custom",
            acceptedCategories: prefs.acceptedCategories.slice(),
            rejectedCategories: (prefs.rejectedCategories || []).slice(),
            acceptedServices: prefs.acceptedServices || {},
            rejectedServices: prefs.rejectedServices || {},
            source: "vanilla-cookieconsent",
            version: 2,
            ts: (safeLsGet(CONSENT_KEY) && JSON.parse(safeLsGet(CONSENT_KEY)).ts) || new Date().toISOString()
          };
        }
      } catch (e) {}
    }
    try {
      var raw = safeLsGet(CONSENT_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      return p && typeof p === "object" ? p : null;
    } catch (e) {
      return null;
    }
  }

  function cleanupOptedOutStorage(state) {
    if (!state || !state.analytics) {
      safeLsDel(SESSION_KEY);
      safeLsDel(VISIT_KEY);
      safeLsDel(ORIGIN_KEY);
    }
    if (!state || !state.media) {
      try {
        var keys = ["standalone_assistant_history_v1", "yt_panel_open", "music_queue_v1"];
        for (var i = 0; i < keys.length; i++) safeLsDel(keys[i]);
      } catch (e) {}
    }
  }

  function detectSiteId() {
    var h = (typeof window !== "undefined" && window.location && window.location.hostname) || "";
    if (h.indexOf("koyeb.app") !== -1 || h.indexOf("vercel.app") !== -1) return "railway-ui";
    if (h.indexOf("colab.indevs.in") !== -1) return "analytics-lab";
    if (h.indexOf("sumit") !== -1) return "portfolio";
    return h || "site";
  }

  function getDbConsentEndpoint() {
    if (typeof window !== "undefined" && window.__CONSENT_CONFIG__ && window.__CONSENT_CONFIG__.dbEndpoint) {
      return window.__CONSENT_CONFIG__.dbEndpoint;
    }
    var h = (typeof window !== "undefined" && window.location && window.location.hostname) || "";
    if (h.indexOf("koyeb.app") !== -1 || h === "localhost" || h === "127.0.0.1") {
      return (window.location.origin || "") + "/api/consent";
    }
    return KOYEB_DB_CONSENT_ENDPOINT;
  }

  function recordConsentAudit(action, acceptedCats, rejectedCats, acceptedServices) {
    var dev = detectDeviceInfo();
    var origin = (typeof window !== "undefined" && window.location && window.location.origin) || null;
    var host = (typeof window !== "undefined" && window.location && window.location.hostname) || null;
    var pathname = (typeof window !== "undefined" && window.location && window.location.pathname) || "/";
    var ts = new Date().toISOString();

    var entry = {
      ts: ts,
      action: action,
      acceptedCategories: acceptedCats.slice(),
      rejectedCategories: rejectedCats.slice(),
      acceptedServices: acceptedServices || {},
      origin: origin,
      host: host,
      path: pathname,
      browser: dev.primaryTitle || dev.label,
      device: dev.id,
      source: "vanilla-cookieconsent"
    };

    try {
      var raw = safeLsGet(AUDIT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) arr = [];
      arr.unshift(entry);
      if (arr.length > 30) arr = arr.slice(0, 30);
      safeLsSet(AUDIT_KEY, JSON.stringify(arr));
    } catch (e) {}

    // Respect opt-out: if analytics is rejected, strip all PII/session/device fields and only emit anonymous accept/reject breakdown.
    var analyticsAccepted = acceptedCats.indexOf("analytics") !== -1;
    var mediaAccepted = acceptedCats.indexOf("functionality") !== -1;
    var hostLower = (host || "").toLowerCase();
    var isLocal = hostLower === "localhost" || hostLower === "127.0.0.1" || hostLower === "0.0.0.0";

    // 1. Persist anonymous decision + browser/origin breakdown in Go Engine DB (/api/consent)
    try {
      var dbUrl = getDbConsentEndpoint();
      if (dbUrl && (!isLocal || dbUrl.indexOf("127.0.0.1") !== -1 || dbUrl.indexOf("localhost") !== -1)) {
        var dbBody = JSON.stringify({
          site: detectSiteId(),
          origin: origin || "",
          host: host || "",
          path: pathname,
          browser: dev.primaryTitle || dev.label || "",
          device: dev.id || "",
          action: action,
          accepted_categories: acceptedCats.slice(),
          rejected_categories: rejectedCats.slice(),
          accepted_services: acceptedServices || {},
          analytics_enabled: analyticsAccepted,
          media_enabled: mediaAccepted,
          source: "vanilla-cookieconsent"
        });
        if (typeof navigator !== "undefined" && navigator.sendBeacon) {
          navigator.sendBeacon(dbUrl, new Blob([dbBody], { type: "application/json" }));
        } else if (typeof fetch === "function") {
          fetch(dbUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: dbBody,
            keepalive: true,
            credentials: "omit"
          }).catch(function () {});
        }
      }
    } catch (e) {}

    if (isLocal) {
      return entry;
    }

    // 2. Also emit to Cloudflare Analytics Worker (/api/events)
    var proofPayload = {
      site: detectSiteId(),
      event: "consent_decision",
      sessionId: analyticsAccepted ? (safeLsGet(SESSION_KEY) || null) : null,
      ts: ts,
      path: pathname,
      referrer: null,
      userAgent: null,
      language: null,
      platform: null,
      device: null,
      fpTraits: null,
      consent: {
        action: action,
        analytics: analyticsAccepted,
        media: mediaAccepted,
        acceptedCategories: acceptedCats.slice(),
        rejectedCategories: rejectedCats.slice(),
        acceptedServices: acceptedServices || {},
        origin: origin,
        host: host,
        path: pathname,
        browser: dev.primaryTitle || dev.label,
        source: "vanilla-cookieconsent",
        version: "3.3.1",
        ts: ts
      }
    };

    try {
      var body = JSON.stringify(proofPayload);
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        navigator.sendBeacon(DEFAULT_ENDPOINT, new Blob([body], { type: "application/json" }));
      } else if (typeof fetch === "function") {
        fetch(DEFAULT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: body,
          keepalive: true,
          credentials: "omit"
        }).catch(function () {});
      }
    } catch (e) {}

    return entry;
  }

  function syncStateFromPrefs(emitAudit) {
    var cur = readConsent() || {
      necessary: true,
      analytics: false,
      media: false,
      preferences: false,
      acceptType: "necessary",
      acceptedCategories: ["necessary"],
      rejectedCategories: ["functionality", "analytics"],
      acceptedServices: {},
      source: "vanilla-cookieconsent",
      version: 2,
      ts: new Date().toISOString()
    };

    safeLsSet(CONSENT_KEY, JSON.stringify(cur));
    cleanupOptedOutStorage(cur);

    if (emitAudit) {
      var action = cur.acceptType === "all" ? "accept_all" : cur.acceptType === "necessary" ? "reject_all" : "custom";
      recordConsentAudit(action, cur.acceptedCategories || ["necessary"], cur.rejectedCategories || [], cur.acceptedServices || {});
    }

    try {
      if (typeof window !== "undefined" && window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent("gj:consent-changed", { detail: cur }));
      }
    } catch (e) {}

    ensureFloatingPill(true);
    return cur;
  }

  function saveConsentManual(next, skipCookieConsentSync) {
    var analyticsOn = !!(next && next.analytics);
    var mediaOn = !!(next && (next.media || next.preferences));
    var accepted = ["necessary"];
    var rejected = [];
    if (mediaOn) accepted.push("functionality"); else rejected.push("functionality");
    if (analyticsOn) accepted.push("analytics"); else rejected.push("analytics");
    var acceptType = analyticsOn && mediaOn ? "all" : (!analyticsOn && !mediaOn ? "necessary" : "custom");

    var state = {
      necessary: true,
      analytics: analyticsOn,
      media: mediaOn,
      preferences: mediaOn,
      acceptType: acceptType,
      acceptedCategories: accepted,
      rejectedCategories: rejected,
      source: "vanilla-cookieconsent",
      version: 2,
      ts: new Date().toISOString()
    };

    safeLsSet(CONSENT_KEY, JSON.stringify(state));
    cleanupOptedOutStorage(state);

    if (!skipCookieConsentSync && typeof window !== "undefined" && window.CookieConsent && typeof window.CookieConsent.acceptCategory === "function") {
      try {
        window.CookieConsent.acceptCategory(accepted);
      } catch (e) {}
    }

    var action = acceptType === "all" ? "accept_all" : acceptType === "necessary" ? "reject_all" : "custom";
    recordConsentAudit(action, accepted, rejected);

    try {
      if (typeof window !== "undefined" && window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent("gj:consent-changed", { detail: state }));
      }
    } catch (e) {}

    ensureFloatingPill(true);
    return state;
  }

  function ensureFloatingPill(visible) {
    if (typeof document === "undefined" || !document.body) return;
    var pill = document.getElementById("gdpr-consent-pill");
    if (!pill) {
      pill = document.createElement("button");
      pill.type = "button";
      pill.id = "gdpr-consent-pill";
      pill.textContent = "Privacy & Cookies";
      pill.title = "Open Cookie Preferences & Disclosed Cookie Table";
      pill.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:2147483630;padding:6px 12px;border-radius:999px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.9);color:#e2e8f0;font-size:11.5px;font-weight:600;cursor:pointer;backdrop-filter:blur(8px);box-shadow:0 4px 14px rgba(0,0,0,0.3);";
      pill.addEventListener("click", function () {
        if (window.SiteConsent && window.SiteConsent.showPreferences) {
          window.SiteConsent.showPreferences();
        }
      });
      document.body.appendChild(pill);
    }
    var hasChoice = !!readConsent();
    pill.style.display = visible !== undefined ? (visible ? "inline-block" : "none") : (hasChoice ? "inline-block" : "none");
  }

  function getCookieInventoryConfig() {
    var host = (typeof window !== "undefined" && window.location && window.location.hostname) || "this domain";
    return {
      necessary: [
        {
          name: "cc_cookie",
          domain: host,
          expiration: "182 days",
          description: "Stores your GDPR cookie category selections and consent revision."
        },
        {
          name: "gj_consent_v1 / gj_consent_audit_v1",
          domain: host,
          expiration: "Local Storage",
          description: "Stores category flags and your on-device consent opt-in/opt-out audit log."
        },
        {
          name: "hello_shown",
          domain: host,
          expiration: "Session",
          description: "Prevents replaying the opening greeting preloader repeatedly inside one tab session."
        },
        {
          name: "stats_auth_token / admin_session",
          domain: host + " / admin-api",
          expiration: "Session",
          description: "Only set when authenticating into private /stats telemetry or Portfolio Studio Admin."
        }
      ],
      functionality: [
        {
          name: "gj_user_skills / gj_pipeline",
          domain: host,
          expiration: "Local Storage",
          description: "Saves bookmarked/applied jobs and selected skills radar on the Jobs dashboard."
        },
        {
          name: "job_applications_v1 / job_filter_presets_v1",
          domain: host,
          expiration: "Local Storage",
          description: "Stores tracked application statuses and custom search presets on Colab Jobs."
        },
        {
          name: "standalone_assistant_history_v1 / music_queue_v1 / yt_panel_open",
          domain: host,
          expiration: "Local Storage",
          description: "Saves Learning Chatbot history, Dictionary panel state, and YouTube/JioSaavn queue."
        },
        {
          name: "analytics_theme / transformers-cache",
          domain: host,
          expiration: "Local Storage / Cache",
          description: "Remembers chosen UI dark/light accent and optional local Mini-AI model weights (~80MB)."
        }
      ],
      analytics: [
        {
          name: "analytics_lab_session_id",
          domain: "events.colab.indevs.in",
          expiration: "Local Storage",
          description: "Random anonymous UUID created only after Analytics consent is granted."
        },
        {
          name: "gj_visit_analytics_v1 / gj_consent_origin_v1",
          domain: host,
          expiration: "Local Storage",
          description: "Tracks most-visited pages, dwell time, and consent origin for Sitemap dashboards."
        },
        {
          name: "consent_decision (Cloudflare D1)",
          domain: "events.colab.indevs.in",
          expiration: "Aggregate Telemetry",
          description: "Anonymous opt-in / opt-out summary (IP and session stripped when analytics is rejected)."
        }
      ]
    };
  }

  function injectCookiebotThemeCss() {
    if (typeof document === "undefined" || !document.head || document.getElementById("cc-cookiebot-theme")) return;
    var st = document.createElement("style");
    st.id = "cc-cookiebot-theme";
    st.textContent =
      "#cc-main{--cc-modal-border-radius:16px;--cc-btn-border-radius:10px;--cc-font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;" +
      "--cc-btn-primary-bg:#0284c7;--cc-btn-primary-hover-bg:#0369a1;--cc-btn-primary-color:#ffffff;" +
      "--cc-toggle-on-bg:#0284c7;--cc-cookie-category-block-bg:#f8fafc;--cc-cookie-category-block-border:#e2e8f0;}" +
      ".cc--darkmode #cc-main{--cc-bg:#0f172a;--cc-primary-color:#f8fafc;--cc-secondary-color:#cbd5e1;" +
      "--cc-btn-primary-bg:#0284c7;--cc-btn-primary-hover-bg:#0ea5e9;--cc-btn-primary-color:#ffffff;" +
      "--cc-btn-secondary-bg:#1e293b;--cc-btn-secondary-color:#e2e8f0;--cc-btn-secondary-hover-bg:#334155;" +
      "--cc-separator-border-color:rgba(148,163,184,0.18);--cc-footer-bg:#0b1120;--cc-footer-border-color:rgba(148,163,184,0.16);" +
      "--cc-cookie-category-block-bg:#162033;--cc-cookie-category-block-border:rgba(148,163,184,0.2);" +
      "--cc-cookie-category-block-hover-bg:#1e293b;--cc-toggle-readonly-bg:#334155;--cc-toggle-readonly-knob-bg:#94a3b8;}" +
      "#cc-main .cm{border:1px solid rgba(148,163,184,0.28);box-shadow:0 22px 55px rgba(2,6,23,0.35);}" +
      "#cc-main .cm__title{font-size:1.08rem;font-weight:700;letter-spacing:-0.01em;}" +
      "#cc-main .pm{border:1px solid rgba(148,163,184,0.25);box-shadow:0 28px 70px rgba(2,6,23,0.48);}" +
      "#cc-main .pm__badge{background:rgba(2,132,199,0.14);color:#38bdf8;border:1px solid rgba(56,189,248,0.28);}" +
      "#cc-main .pm__section-table{border:1px solid var(--cc-separator-border-color);border-radius:10px;}" +
      "#cc-main .pm__table-head>tr{background:rgba(148,163,184,0.08);font-size:0.78rem;text-transform:uppercase;letter-spacing:0.03em;}";
    document.head.appendChild(st);
  }

  function initVanillaCookieConsent() {
    if (typeof window === "undefined" || !window.CookieConsent || window.__ccInitialized) return;
    window.__ccInitialized = true;

    injectCookiebotThemeCss();

    if (isDarkModeActive()) {
      try { document.documentElement.classList.add("cc--darkmode"); } catch (e) {}
    }

    var inv = getCookieInventoryConfig();
    var dev = detectDeviceInfo();
    var cookieDomain = "";
    try { cookieDomain = window.location.hostname || ""; } catch (e) {}

    window.CookieConsent.run({
      revision: 1,
      autoShow: true,
      disablePageInteraction: false,
      hideFromBots: true,
      respectGpc: false,
      manageScriptTags: true,
      autoClearCookies: true,
      cookie: {
        name: "cc_cookie",
        domain: cookieDomain,
        path: "/",
        sameSite: "Lax",
        secure: typeof window !== "undefined" && window.location && window.location.protocol === "https:",
        expiresAfterDays: 182
      },
      guiOptions: {
        consentModal: {
          layout: "box wide",
          position: "bottom center",
          equalWeightButtons: true,
          flipButtons: false
        },
        preferencesModal: {
          layout: "box",
          position: "right",
          equalWeightButtons: true,
          flipButtons: false
        }
      },
      categories: {
        necessary: {
          enabled: true,
          readOnly: true
        },
        functionality: {
          enabled: false,
          services: {
            jobs_tracker: {
              label: "Jobs Pipeline & Skill Filters (gj_pipeline, gj_user_skills, job_applications_v1)"
            },
            assistant_dict: {
              label: "Learning Chatbot & Dictionary API (standalone_assistant_history_v1)"
            },
            media_embeds: {
              label: "YouTube, Spotify & JioSaavn Player Queue (music_queue_v1, yt_panel_open)"
            }
          },
          autoClear: {
            cookies: [{ name: /^gj_(pipeline|user_skills)/ }]
          }
        },
        analytics: {
          enabled: false,
          services: {
            visit_metrics: {
              label: "Page Visit Frequency & Dwell Time (gj_visit_analytics_v1)"
            },
            consent_origin: {
              label: "Consent Origin & Browser Breakdown (consent_events DB)"
            }
          },
          autoClear: {
            cookies: [{ name: /^(_ga|_gid|analytics_lab)/ }]
          }
        }
      },
      onFirstConsent: function () {
        syncStateFromPrefs(true);
      },
      onConsent: function () {
        syncStateFromPrefs(false);
      },
      onChange: function () {
        syncStateFromPrefs(true);
      },
      onModalHide: function () {
        if (readConsent()) ensureFloatingPill(true);
      },
      language: {
        default: "en",
        translations: {
          en: {
            consentModal: {
              title: "This site uses cookies & local storage",
              description: "We use strictly necessary storage to remember your choice, plus optional trackers for interactive tools (Jobs Tracker, Chatbot, Dictionary, YouTube) and anonymous sitemap analytics. Detected browser: <strong>" + escapeHtml(dev.primaryTitle || dev.label) + "</strong>.",
              acceptAllBtn: "Allow all",
              acceptNecessaryBtn: "Necessary only",
              showPreferencesBtn: "Customize & view cookies",
              footer: '<a href="javascript:void(0)" data-cc="show-preferencesModal">Cookie Declaration (' + (inv.necessary.length + inv.functionality.length + inv.analytics.length) + ' keys)</a><a href="https://colab.indevs.in/pages/docs.html#sitemap-analytics" target="_blank" rel="noopener">Privacy &amp; Sitemap Dashboard</a>'
            },
            preferencesModal: {
              title: "Privacy & Cookie Declaration",
              acceptAllBtn: "Allow all",
              acceptNecessaryBtn: "Necessary only",
              savePreferencesBtn: "Allow selection",
              closeIconLabel: "Close modal",
              serviceCounterLabel: "Tracker|Trackers",
              sections: [
                {
                  title: "Browser & Consent Overview",
                  description: "Detected environment: <strong>" + escapeHtml(dev.label) + "</strong>. Inspect or opt out of individual tracker groups below. Necessary storage stays active only for your consent state and authenticated sessions."
                },
                {
                  title: "Strictly Necessary <span class=\"pm__badge\">Always Active</span>",
                  description: "Required for saving your consent preferences, preventing repeated greeting preloaders, and authenticating private admin/stats logins.",
                  linkedCategory: "necessary",
                  cookieTable: {
                    headers: { name: "Name", domain: "Provider", expiration: "Expiry", description: "Purpose" },
                    body: inv.necessary
                  }
                },
                {
                  title: "Preferences, Widgets & Jobs Tracker",
                  description: "Controls stateful tools on Portfolio, Colab Playground, and GoodJobs Engine. Leaving these off keeps browsing read-only unless you enable a widget later.",
                  linkedCategory: "functionality",
                  cookieTable: {
                    headers: { name: "Name", domain: "Provider", expiration: "Expiry", description: "Purpose" },
                    body: inv.functionality
                  }
                },
                {
                  title: "Analytics & Sitemap Telemetry",
                  description: "Measures page visit frequency and logs consent origin in our DB. Rejecting Analytics keeps your IP and session IDs excluded.",
                  linkedCategory: "analytics",
                  cookieTable: {
                    headers: { name: "Name", domain: "Provider", expiration: "Expiry", description: "Purpose" },
                    body: inv.analytics
                  }
                }
              ]
            }
          }
        }
      }
    });
  }

  function loadCookieConsentAssets() {
    if (typeof document === "undefined" || !document.head) return;
    if (!document.getElementById("cc-vendor-css")) {
      var link = document.createElement("link");
      link.id = "cc-vendor-css";
      link.rel = "stylesheet";
      link.href = baseMeta.css;
      link.onerror = function () {
        link.onerror = null;
        link.href = baseMeta.cdnCss;
      };
      document.head.appendChild(link);
    }

    if (typeof window !== "undefined" && window.CookieConsent) {
      initVanillaCookieConsent();
      return;
    }

    if (!document.getElementById("cc-vendor-umd")) {
      var s = document.createElement("script");
      s.id = "cc-vendor-umd";
      s.src = baseMeta.js;
      s.async = false;
      s.onload = initVanillaCookieConsent;
      s.onerror = function () {
        if (s.getAttribute("data-fallback")) return;
        s.setAttribute("data-fallback", "1");
        s.src = baseMeta.cdnJs;
      };
      (document.head || document.body).appendChild(s);
    }
  }

  function showFeatureConsentPrompt(category, featureTitle, reason, onAllow, onDeny) {
    if (typeof document === "undefined" || !document.body) return;
    if (!isBrowserStorageWorking()) {
      showBlockedCookiesModal(featureTitle);
      if (typeof onDeny === "function") onDeny();
      return;
    }
    var cur = readConsent() || { necessary: true, analytics: false, media: false };
    var wantAnalytics = category === "analytics";
    if (wantAnalytics && cur.analytics === true) {
      if (typeof onAllow === "function") onAllow();
      return;
    }
    if (!wantAnalytics && (cur.media === true || cur.preferences === true)) {
      if (typeof onAllow === "function") onAllow();
      return;
    }

    var existing = document.getElementById("gdpr-feature-prompt");
    if (existing) existing.remove();

    var promptBox = document.createElement("div");
    promptBox.id = "gdpr-feature-prompt";
    promptBox.setAttribute("role", "dialog");
    promptBox.setAttribute("aria-modal", "true");
    promptBox.style.cssText = "position:fixed;right:18px;bottom:76px;z-index:2147483644;max-width:365px;width:calc(100% - 36px);background:#0f172a;color:#f8fafc;border:1px solid rgba(56,189,248,0.45);border-radius:14px;padding:15px 16px;box-shadow:0 20px 48px rgba(0,0,0,0.55);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:12.5px;line-height:1.45;";

    var hdr = document.createElement("div");
    hdr.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;";
    var st = document.createElement("strong");
    st.style.cssText = "font-size:14px;color:#38bdf8;";
    st.textContent = "Enable cookies/storage for " + String(featureTitle || "this feature") + "?";
    var cls = document.createElement("button");
    cls.type = "button";
    cls.id = "gdpr-feature-close";
    cls.textContent = "×";
    cls.style.cssText = "background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer;";
    hdr.appendChild(st);
    hdr.appendChild(cls);

    var p = document.createElement("p");
    p.style.cssText = "color:#cbd5e1;margin:0 0 12px 0;";
    p.textContent = String(reason || "This page feature needs functional cookies or browser storage.") + " Currently disabled.";

    var row = document.createElement("div");
    row.style.cssText = "display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;";
    var prefsBtn = document.createElement("button");
    prefsBtn.type = "button";
    prefsBtn.id = "gdpr-feature-prefs";
    prefsBtn.textContent = "Cookie Table";
    prefsBtn.style.cssText = "padding:6px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.3);background:transparent;color:#94a3b8;cursor:pointer;font-size:12px;";
    var denyBtn = document.createElement("button");
    denyBtn.type = "button";
    denyBtn.id = "gdpr-feature-deny";
    denyBtn.textContent = "Keep Off";
    denyBtn.style.cssText = "padding:6px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:#1e293b;color:#e2e8f0;cursor:pointer;font-weight:600;font-size:12px;";
    var allowBtn = document.createElement("button");
    allowBtn.type = "button";
    allowBtn.id = "gdpr-feature-allow";
    allowBtn.textContent = "Allow & Continue";
    allowBtn.style.cssText = "padding:6px 12px;border-radius:8px;border:none;background:#0284c7;color:#ffffff;cursor:pointer;font-weight:700;font-size:12px;";
    row.appendChild(prefsBtn);
    row.appendChild(denyBtn);
    row.appendChild(allowBtn);

    promptBox.appendChild(hdr);
    promptBox.appendChild(p);
    promptBox.appendChild(row);
    document.body.appendChild(promptBox);

    function dismiss(denied) {
      if (promptBox && promptBox.parentNode) promptBox.parentNode.removeChild(promptBox);
      if (denied && typeof onDeny === "function") onDeny();
    }

    cls.addEventListener("click", function () { dismiss(true); });
    denyBtn.addEventListener("click", function () { dismiss(true); });
    prefsBtn.addEventListener("click", function () {
      dismiss(false);
      if (window.SiteConsent && window.SiteConsent.showPreferences) window.SiteConsent.showPreferences();
    });
    allowBtn.addEventListener("click", function () {
      var latest = readConsent() || { analytics: false, media: false };
      saveConsentManual({
        analytics: wantAnalytics ? true : !!latest.analytics,
        media: wantAnalytics ? !!latest.media : true
      });
      dismiss(false);
      if (typeof onAllow === "function") onAllow();
    });
  }

  function bootConsent() {
    if (typeof document === "undefined" || !document.body) return;
    if (!isBrowserStorageWorking()) {
      // If browser blocks cookies/storage: show tailored device guide automatically when page needs cookies or storage.
      if (baseMeta.requiredFeature || document.body.getAttribute("data-requires-cookies")) {
        showBlockedCookiesModal(baseMeta.requiredFeature || document.body.getAttribute("data-requires-cookies"));
      } else {
        showBlockedCookiesModal("remembering cookie preferences and saved site features");
      }
      return;
    }
    loadCookieConsentAssets();
    ensureFloatingPill();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", bootConsent);
    } else {
      bootConsent();
    }
  }

  var api = {
    __isCookieConsentManager: true,
    get: readConsent,
    hasAnalytics: function () {
      var c = readConsent();
      return !!(c && c.analytics === true);
    },
    hasMedia: function () {
      var c = readConsent();
      return !!(c && (c.media === true || c.preferences === true));
    },
    set: function (s) {
      return saveConsentManual(s);
    },
    open: function () {
      if (!isBrowserStorageWorking()) { showBlockedCookiesModal(); return; }
      if (typeof window !== "undefined" && window.CookieConsent && typeof window.CookieConsent.showPreferences === "function") {
        window.CookieConsent.showPreferences();
      } else if (typeof window !== "undefined" && window.CookieConsent && typeof window.CookieConsent.show === "function") {
        window.CookieConsent.show(true);
      } else {
        loadCookieConsentAssets();
      }
    },
    showPreferences: function () {
      return api.open();
    },
    getAuditLog: function () {
      try {
        var raw = safeLsGet(AUDIT_KEY);
        var arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    },
    getCookieInventory: getCookieInventoryConfig,
    getDeviceGuide: detectDeviceInfo,
    isCookiesEnabled: isCookiesWorking,
    isStorageAvailable: isBrowserStorageWorking,
    showBlockedHelp: showBlockedCookiesModal,
    requireConsent: showFeatureConsentPrompt,
    getVisitAnalytics: function () {
      var c = readConsent();
      if (!c || c.analytics !== true) {
        return { consented: false, consent: null, totalVisits: 0, pages: {}, referrers: {}, audit: api.getAuditLog() };
      }
      try {
        var raw = safeLsGet(VISIT_KEY);
        var parsed = raw ? JSON.parse(raw) : {};
        return {
          consented: true,
          consent: parsed.consent || null,
          totalVisits: parsed.totalVisits || 0,
          pages: parsed.pages || {},
          referrers: parsed.referrers || {},
          audit: api.getAuditLog()
        };
      } catch (e) {
        return { consented: true, consent: null, totalVisits: 0, pages: {}, referrers: {}, audit: api.getAuditLog() };
      }
    }
  };

  var gjCompat = {
    __isCookieConsentManager: true,
    get: function () {
      var c = readConsent();
      if (!c) return null;
      return {
        preferences: !!(c.media || c.preferences),
        ai: !!(c.media || c.preferences),
        analytics: !!c.analytics,
        ts: c.ts
      };
    },
    hasPreferences: function () { return api.hasMedia(); },
    hasAI: function () { return api.hasMedia(); },
    save: function (st) {
      var cur = readConsent() || { analytics: false };
      return api.set({ analytics: !!cur.analytics, media: !!(st && (st.preferences || st.ai || st.media)) });
    },
    mountBanner: bootConsent,
    open: api.open,
    isStorageWorking: isBrowserStorageWorking,
    showBlockedCookiesModal: showBlockedCookiesModal,
    requireConsent: function (kind, title, reason, onAllow, onDeny) {
      return showFeatureConsentPrompt(kind === "analytics" ? "analytics" : "functionality", title, reason, onAllow, onDeny);
    }
  };

  if (typeof window !== "undefined") {
    window.SiteConsent = api;
    window.GJConsent = gjCompat;
  }
})();

