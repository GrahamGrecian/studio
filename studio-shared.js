/* STUDIO Shared Core (v32)
 * Single source of truth for escaping, storage, timestamps, Sticky normalization,
 * STUDIO polish/transcription POST client, calendar dedupe, private feed fetching,
 * and zero-loop version.json auto-refresh.
 * Zero hardcoded secrets or URLs.
 */
(function (global) {
  "use strict";

  const STICKY_MAX_CHARS = 160;
  const STICKY_DEFAULT_HOURS = 24;
  const STICKY_ALLOWED_HOURS = [2, 12, 24];
  const UPDATE_GUARD_KEY = "studio_reloaded_for_version_v1";

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clampText(str, maxChars) {
    const limit = Number.isFinite(maxChars) && maxChars > 0 ? maxChars : STICKY_MAX_CHARS;
    return String(str == null ? "" : str).slice(0, limit);
  }

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch {
      return fallback;
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function parseTs(v) {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim()) {
      const n = Number(v);
      if (Number.isFinite(n)) return n;
      const p = Date.parse(v);
      if (Number.isFinite(p)) return p;
    }
    return 0;
  }

  function isMobileAudio() {
    try {
      return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
    } catch {
      return false;
    }
  }

  function sanitizeHttpUrl(url) {
    const s = String(url == null ? "" : url).trim();
    return /^https?:\/\//i.test(s) ? s : "";
  }

  function cleanErrorMessage(errOrRaw, fallback) {
    const raw = errOrRaw && errOrRaw.message ? String(errOrRaw.message) : String(errOrRaw || fallback || "error");
    return raw.replace(/\s+/g, " ").trim().slice(0, 90) || String(fallback || "error");
  }

  function defaultSticky() {
    return {
      text: "",
      createdAt: 0,
      expiresAt: 0,
      keep: false,
      durationHours: STICKY_DEFAULT_HOURS,
      updatedAt: 0,
    };
  }

  function normalizeSticky(raw) {
    const base = defaultSticky();
    if (!raw || typeof raw !== "object") return base;
    const text = clampText(raw.text, STICKY_MAX_CHARS);
    const keep = Boolean(raw.keep);
    const createdAt = parseTs(raw.createdAt);
    const expiresAt = parseTs(raw.expiresAt);
    const updatedAt = parseTs(raw.updatedAt);
    let durationHours = Number(raw.durationHours);
    if (!STICKY_ALLOWED_HOURS.includes(durationHours)) {
      if (!keep && createdAt > 0 && expiresAt > createdAt) {
        const hrs = Math.round((expiresAt - createdAt) / 3600000);
        if (hrs <= 4) durationHours = 2;
        else if (hrs <= 16) durationHours = 12;
        else durationHours = 24;
      } else {
        durationHours = STICKY_DEFAULT_HOURS;
      }
    }
    return { text, createdAt, expiresAt, keep, durationHours, updatedAt };
  }

  function isStickyExpired(note, nowMs) {
    if (!note || note.keep) return false;
    if (!note.text || !String(note.text).trim()) return false;
    const exp = parseTs(note.expiresAt);
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    return exp > 0 && now >= exp;
  }

  function formatStickyCountdown(note, nowMs) {
    if (!note || note.keep) return "Kept until cleared";
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    const exp = parseTs(note.expiresAt);
    if (!note.text || !String(note.text).trim() || exp <= now) {
      return `Auto-clears in ${note && STICKY_ALLOWED_HOURS.includes(Number(note.durationHours)) ? Number(note.durationHours) : STICKY_DEFAULT_HOURS}h`;
    }
    const remMs = Math.max(0, exp - now);
    const totalMin = Math.ceil(remMs / 60000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h > 0) return `${h}h ${m}m left`;
    return `${Math.max(1, m)}m left`;
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const s = String(reader.result || "");
        const comma = s.indexOf(",");
        resolve(comma >= 0 ? s.slice(comma + 1) : s);
      };
      reader.onerror = () => reject(new Error("read_failed"));
      reader.readAsDataURL(blob);
    });
  }

  async function postStudioAi(endpointUrl, payload) {
    const endpoint = sanitizeHttpUrl(endpointUrl);
    if (!endpoint) {
      return { ok: false, skipped: true, error: "No private endpoint configured" };
    }
    const label = payload && payload.mode === "transcribe" ? "STUDIO transcription" : "STUDIO polish";
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.error || typeof data.text !== "string" || !data.text.trim()) {
        const rawErr = data && data.error ? String(data.error) : (!res.ok ? `HTTP ${res.status}` : "empty response");
        return {
          ok: false,
          label,
          error: cleanErrorMessage(rawErr, "unavailable"),
        };
      }
      const limit = Number.isFinite(payload && payload.maxChars) && payload.maxChars > 0 ? payload.maxChars : STICKY_MAX_CHARS;
      return {
        ok: true,
        label,
        text: clampText(data.text.trim(), limit),
      };
    } catch (err) {
      return {
        ok: false,
        label,
        error: cleanErrorMessage(err, "network error"),
      };
    }
  }

  function normalizeEventTitle(title) {
    return String(title == null ? "" : title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function isDuplicateCalendarEvent(a, b, toleranceMinutes) {
    if (!a || !b) return false;
    const tolMs = (Number.isFinite(toleranceMinutes) ? toleranceMinutes : 5) * 60000;
    const ta = normalizeEventTitle(a.title || a.summary);
    const tb = normalizeEventTitle(b.title || b.summary);
    if (!ta || !tb || ta !== tb) return false;
    const sa = parseTs(a.startMs != null ? a.startMs : (a.start && (a.start.dateTime || a.start.date)));
    const sb = parseTs(b.startMs != null ? b.startMs : (b.start && (b.start.dateTime || b.start.date)));
    if (!sa || !sb) return false;
    return Math.abs(sa - sb) <= tolMs;
  }

  async function fetchPrivateFeedJson(endpointUrl) {
    const endpoint = sanitizeHttpUrl(endpointUrl);
    if (!endpoint) return null;
    const res = await fetch(endpoint, { method: "GET", cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  let _lastUserInteractionMs = 0;
  let _interactionListenersBound = false;
  let _pendingUpdateVersion = "";
  let _pendingUpdateData = null;
  let _pendingUpdateOpts = null;
  let _pendingIdleTimer = null;

  function recordUserInteraction(ts) {
    _lastUserInteractionMs = Number.isFinite(ts) ? ts : Date.now();
  }

  function bindInteractionTrackers() {
    if (_interactionListenersBound || typeof document === "undefined") return;
    _interactionListenersBound = true;
    const onAct = () => { _lastUserInteractionMs = Date.now(); };
    ["pointerdown", "keydown", "input", "touchstart"].forEach((evt) => {
      document.addEventListener(evt, onAct, { passive: true, capture: true });
    });
  }

  function isElementVisiblyOpen(el) {
    if (!el || !el.classList) return false;
    if (el.classList.contains("hidden")) return false;
    if (el.hasAttribute("hidden")) return false;
    try {
      const cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    } catch {
      return false;
    }
  }

  function isAppBusyForUpdate(options) {
    if (typeof document === "undefined") return false;
    const opts = options || {};
    const idleMs = Number.isFinite(opts.idleMs) ? opts.idleMs : 10000;

    // 1. Active editable field
    const ae = document.activeElement;
    if (ae && ae.tagName) {
      const tag = ae.tagName.toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || ae.isContentEditable) {
        return true;
      }
    }

    // 2. Open modal / overlay
    const modalSel = '[aria-modal="true"], #whiteboardModalBackdrop, #wbModal, #tasksFullscreenOverlay, #tasksFullOverlay, #dropModal, #goDropModal, #backupModal, .sync-modal-backdrop, .modal-backdrop, .modal-overlay';
    const modals = document.querySelectorAll(modalSel);
    for (let i = 0; i < modals.length; i++) {
      if (isElementVisiblyOpen(modals[i])) return true;
    }

    // 3. Dictation / recording / STUDIO polish / transcription in flight
    const micBtn = document.getElementById("wbMicBtn");
    if (micBtn && (micBtn.classList.contains("is-listening") || micBtn.classList.contains("is-recording") || micBtn.classList.contains("is-polishing") || micBtn.classList.contains("is-processing"))) {
      return true;
    }
    if (document.body && document.body.dataset && document.body.dataset.studioBusy === "1") {
      return true;
    }

    // 4. Recent user interaction within idleMs (skip only on initial load before first touch)
    if (_lastUserInteractionMs > 0 && (Date.now() - _lastUserInteractionMs) < idleMs) {
      return true;
    }
    return false;
  }

  function executeGuardedReload(remoteVer, data, opts) {
    try {
      if (sessionStorage.getItem(UPDATE_GUARD_KEY) === remoteVer) {
        _pendingUpdateVersion = "";
        _pendingUpdateData = null;
        return { checked: true, updated: false, reason: "already_reloaded", remoteVersion: remoteVer };
      }
      sessionStorage.setItem(UPDATE_GUARD_KEY, remoteVer);
    } catch {}
    _pendingUpdateVersion = "";
    _pendingUpdateData = null;
    if (_pendingIdleTimer) {
      clearInterval(_pendingIdleTimer);
      _pendingIdleTimer = null;
    }
    if (opts && typeof opts.onReload === "function") {
      opts.onReload(remoteVer, data);
    } else if (typeof location !== "undefined" && typeof location.reload === "function") {
      location.reload();
    }
    return { checked: true, updated: true, remoteVersion: remoteVer };
  }

  function flushPendingUpdate() {
    if (!_pendingUpdateVersion) {
      if (_pendingIdleTimer) {
        clearInterval(_pendingIdleTimer);
        _pendingIdleTimer = null;
      }
      return { checked: false, updated: false, reason: "no_pending_update" };
    }
    if (isAppBusyForUpdate(_pendingUpdateOpts)) {
      return { checked: true, updated: false, deferred: true, reason: "busy", remoteVersion: _pendingUpdateVersion };
    }
    return executeGuardedReload(_pendingUpdateVersion, _pendingUpdateData, _pendingUpdateOpts);
  }

  function queuePendingUpdate(remoteVer, data, opts) {
    _pendingUpdateVersion = remoteVer;
    _pendingUpdateData = data;
    _pendingUpdateOpts = opts || {};
    if (!_pendingIdleTimer && typeof setInterval === "function") {
      _pendingIdleTimer = setInterval(() => {
        flushPendingUpdate();
      }, 2500);
    }
  }

  function getPendingUpdateVersion() {
    return _pendingUpdateVersion;
  }

  async function checkForAppUpdate(currentVersion, options) {
    bindInteractionTrackers();
    const opts = options || {};
    const curVer = String(currentVersion || "").trim();
    if (!curVer) return { checked: false, updated: false, reason: "no_current_version" };
    if (typeof location !== "undefined" && location.protocol === "file:" && !opts.allowFileProtocol) {
      return { checked: false, updated: false, reason: "file_protocol" };
    }
    const manifestUrl = opts.url || `./version.json?t=${Date.now()}`;
    try {
      const res = await fetch(manifestUrl, { method: "GET", cache: "no-store" });
      if (!res.ok) return { checked: true, updated: false, reason: `http_${res.status}` };
      const data = await res.json().catch(() => null);
      const appVer = opts.appKey && data && data.apps && data.apps[opts.appKey] ? data.apps[opts.appKey] : (data && data.version);
      const remoteVer = appVer ? String(appVer).trim() : "";
      if (!remoteVer) return { checked: true, updated: false, reason: "missing_remote_version" };

      const curTs = parseTs(curVer);
      const remTs = parseTs(remoteVer);
      const isNewer = remTs > 0 && curTs > 0 ? remTs > curTs : remoteVer !== curVer;
      if (!isNewer) return { checked: true, updated: false, reason: "up_to_date", remoteVersion: remoteVer };

      try {
        if (sessionStorage.getItem(UPDATE_GUARD_KEY) === remoteVer) {
          return { checked: true, updated: false, reason: "already_reloaded", remoteVersion: remoteVer };
        }
      } catch {}

      if (isAppBusyForUpdate(opts)) {
        queuePendingUpdate(remoteVer, data, opts);
        return { checked: true, updated: false, deferred: true, reason: "busy", remoteVersion: remoteVer };
      }

      return executeGuardedReload(remoteVer, data, opts);
    } catch {
      return { checked: false, updated: false, reason: "network_error" };
    }
  }

  let _lastUpdateCheckMs = 0;
  function startAutoUpdateWatcher(currentVersion, options) {
    bindInteractionTrackers();
    const opts = options || {};
    const throttleMs = Number.isFinite(opts.throttleMs) ? opts.throttleMs : 60000;
    const run = (force) => {
      if (_pendingUpdateVersion) {
        flushPendingUpdate();
        return;
      }
      const now = Date.now();
      if (!force && now - _lastUpdateCheckMs < throttleMs) return;
      _lastUpdateCheckMs = now;
      checkForAppUpdate(currentVersion, opts);
    };
    if (typeof document !== "undefined") {
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => setTimeout(() => run(true), 1200), { once: true });
      } else {
        setTimeout(() => run(true), 1200);
      }
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") run(false);
      });
    }
  }


  let _themeWaveActive = false;
  function toggleThemeWithWave(triggerEl, applyThemeFn, options) {
    if (typeof applyThemeFn !== "function") return;
    const opts = options || {};
    const duration = Number.isFinite(opts.duration) ? opts.duration : 520;
    const easing = opts.easing || "cubic-bezier(0.22, 1, 0.36, 1)";

    const reduced = typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced || _themeWaveActive) {
      applyThemeFn();
      return;
    }

    let x = typeof window !== "undefined" ? window.innerWidth / 2 : 0;
    let y = typeof window !== "undefined" ? window.innerHeight / 2 : 0;
    if (triggerEl && typeof triggerEl.getBoundingClientRect === "function") {
      const r = triggerEl.getBoundingClientRect();
      if (r.width > 0 || r.height > 0) {
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
    }
    const vw = typeof window !== "undefined" ? window.innerWidth : 0;
    const vh = typeof window !== "undefined" ? window.innerHeight : 0;
    const endRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));

    if (typeof document !== "undefined" && typeof document.startViewTransition === "function") {
      _themeWaveActive = true;
      try {
        const vt = document.startViewTransition(() => {
          applyThemeFn();
        });
        vt.ready.then(() => {
          try {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration,
                easing,
                pseudoElement: "::view-transition-new(root)",
              }
            );
          } catch {}
        }).catch(() => {});
        vt.finished.finally(() => {
          _themeWaveActive = false;
        });
        return;
      } catch {
        _themeWaveActive = false;
      }
    }

    // Graceful fallback pulse for browsers without View Transitions API
    applyThemeFn();
    try {
      const isNight = document.documentElement.dataset.theme === "night";
      const pulse = document.createElement("div");
      const size = Math.ceil(endRadius * 2);
      pulse.setAttribute("aria-hidden", "true");
      pulse.style.cssText = [
        "position:fixed",
        `left:${x - endRadius}px`,
        `top:${y - endRadius}px`,
        `width:${size}px`,
        `height:${size}px`,
        "border-radius:50%",
        "pointer-events:none",
        "z-index:9999",
        `background:${isNight ? "rgba(8,12,22,0.42)" : "rgba(255,248,214,0.48)"}`,
        "transform:scale(0)",
        "opacity:1",
      ].join(";");
      document.body.appendChild(pulse);
      if (typeof pulse.animate === "function") {
        const anim = pulse.animate(
          [
            { transform: "scale(0)", opacity: 0.72 },
            { transform: "scale(1)", opacity: 0 },
          ],
          { duration, easing }
        );
        anim.onfinish = () => pulse.remove();
        anim.oncancel = () => pulse.remove();
      } else {
        setTimeout(() => pulse.remove(), duration);
      }
    } catch {}
  }

  global.StudioCore = {
    STICKY_MAX_CHARS,
    STICKY_DEFAULT_HOURS,
    STICKY_ALLOWED_HOURS,
    UPDATE_GUARD_KEY,
    escapeHtml,
    clampText,
    readJsonStorage,
    writeJsonStorage,
    parseTs,
    isMobileAudio,
    sanitizeHttpUrl,
    cleanErrorMessage,
    defaultSticky,
    normalizeSticky,
    isStickyExpired,
    formatStickyCountdown,
    blobToBase64,
    postStudioAi,
    normalizeEventTitle,
    isDuplicateCalendarEvent,
    fetchPrivateFeedJson,
    recordUserInteraction,
    isAppBusyForUpdate,
    getPendingUpdateVersion,
    flushPendingUpdate,
    checkForAppUpdate,
    startAutoUpdateWatcher,
    toggleThemeWithWave,
  };
})(window);
