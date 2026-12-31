/* STUDIO Shared Core (v48)
 * Single source of truth for escaping, storage, timestamps, Sticky normalization,
 * STUDIO polish/transcription POST client, calendar dedupe, private feed fetching,
 * zero-loop version.json auto-refresh, and liquid ripple theme wave transition.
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

  // ── Shared Liquid Ripple Wave Theme Transition ──
  let _themeWaveActive = false;
  let _lastThemeWaveOrigin = null;
  let _liquidRafId = 0;

  function getLastThemeWaveOrigin() {
    return _lastThemeWaveOrigin;
  }

  function resolveWaveCenter(triggerEl) {
    let x = typeof window !== "undefined" ? window.innerWidth / 2 : 0;
    let y = typeof window !== "undefined" ? window.innerHeight / 2 : 0;
    if (!triggerEl) return { x, y };

    // Prefer the visible inner SVG circle face if present so padding/badges/orbiting dots never offset origin
    const iconEl = (typeof triggerEl.querySelector === "function") ? triggerEl.querySelector("svg") : null;
    const btnRect = typeof triggerEl.getBoundingClientRect === "function" ? triggerEl.getBoundingClientRect() : null;
    const iconRect = iconEl && typeof iconEl.getBoundingClientRect === "function" ? iconEl.getBoundingClientRect() : null;

    if (iconRect && iconRect.width > 0 && iconRect.height > 0) {
      x = iconRect.left + iconRect.width / 2;
      y = iconRect.top + iconRect.height / 2;
    } else if (btnRect && (btnRect.width > 0 || btnRect.height > 0)) {
      x = btnRect.left + btnRect.width / 2;
      y = btnRect.top + btnRect.height / 2;
    }
    return { x, y };
  }

  function ensureLiquidWaveFilter() {
    if (typeof document === "undefined") return null;
    let svg = document.getElementById("studioLiquidWaveSvg");
    if (!svg) {
      const ns = "http://www.w3.org/2000/svg";
      svg = document.createElementNS(ns, "svg");
      svg.setAttribute("id", "studioLiquidWaveSvg");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("width", "0");
      svg.setAttribute("height", "0");
      svg.style.cssText = "position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;left:-9999px;top:-9999px;";
      const defs = document.createElementNS(ns, "defs");
      const filter = document.createElementNS(ns, "filter");
      filter.setAttribute("id", "studioLiquidFilter");
      filter.setAttribute("x", "-5%");
      filter.setAttribute("y", "-5%");
      filter.setAttribute("width", "110%");
      filter.setAttribute("height", "110%");
      filter.setAttribute("color-interpolation-filters", "sRGB");
      const turb = document.createElementNS(ns, "feTurbulence");
      turb.setAttribute("id", "studioLiquidTurb");
      turb.setAttribute("type", "fractalNoise");
      turb.setAttribute("baseFrequency", "0.014 0.022");
      turb.setAttribute("numOctaves", "2");
      turb.setAttribute("seed", "7");
      turb.setAttribute("result", "noise");
      const disp = document.createElementNS(ns, "feDisplacementMap");
      disp.setAttribute("id", "studioLiquidDisp");
      disp.setAttribute("in", "SourceGraphic");
      disp.setAttribute("in2", "noise");
      disp.setAttribute("scale", "0");
      disp.setAttribute("xChannelSelector", "R");
      disp.setAttribute("yChannelSelector", "G");
      filter.appendChild(turb);
      filter.appendChild(disp);
      defs.appendChild(filter);
      svg.appendChild(defs);
      document.body.appendChild(svg);
    }
    return {
      svg,
      turb: document.getElementById("studioLiquidTurb"),
      disp: document.getElementById("studioLiquidDisp"),
    };
  }

  function animateLiquidFilter(duration) {
    const nodes = ensureLiquidWaveFilter();
    if (!nodes || !nodes.disp) return () => {};
    if (_liquidRafId) {
      cancelAnimationFrame(_liquidRafId);
      _liquidRafId = 0;
    }
    const disp = nodes.disp;
    const turb = nodes.turb;
    const startTs = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    let stopped = false;

    const sampleScale = (t) => {
      // Smooth liquid curve: 0 -> ~22px -> ~8px -> 0
      if (t <= 0 || t >= 1) return 0;
      if (t < 0.28) {
        const u = t / 0.28;
        return 22 * Math.sin((u * Math.PI) / 2);
      }
      if (t < 0.65) {
        const u = (t - 0.28) / 0.37;
        return 22 - 14 * (u * u * (3 - 2 * u));
      }
      const u = (t - 0.65) / 0.35;
      return 8 * Math.cos((u * Math.PI) / 2);
    };

    const tick = (now) => {
      if (stopped) return;
      const t = Math.min(1, Math.max(0, (now - startTs) / duration));
      const scale = sampleScale(t);
      disp.setAttribute("scale", scale.toFixed(2));
      if (turb) {
        const fx = (0.014 + Math.sin(t * Math.PI) * 0.008).toFixed(4);
        const fy = (0.022 + Math.cos(t * Math.PI) * 0.006).toFixed(4);
        turb.setAttribute("baseFrequency", `${fx} ${fy}`);
      }
      if (t < 1) {
        _liquidRafId = requestAnimationFrame(tick);
      } else {
        _liquidRafId = 0;
        disp.setAttribute("scale", "0");
      }
    };
    _liquidRafId = requestAnimationFrame(tick);

    return () => {
      stopped = true;
      if (_liquidRafId) {
        cancelAnimationFrame(_liquidRafId);
        _liquidRafId = 0;
      }
      try {
        disp.setAttribute("scale", "0");
        const existing = document.getElementById("studioLiquidWaveSvg");
        if (existing) existing.remove();
      } catch {}
    };
  }

  function spawnWaveCrest(x, y, endRadius, targetTheme, duration, easing) {
    const themeClass = targetTheme === "day" ? "is-to-day" : "is-to-night";
    const rings = [
      { className: "studio-wave-crest " + themeClass, delay: 0, dur: duration, peak: 0.94, mid: 0.84, scaleEnd: 1.06 },
      { className: "studio-wave-crest studio-wave-crest-trail " + themeClass, delay: 85, dur: duration + 90, peak: 0.62, mid: 0.48, scaleEnd: 1.12 },
    ];
    const finalR = Math.ceil(endRadius + 145);
    const size = finalR * 2;
    rings.forEach((cfg) => {
      try {
        const crest = document.createElement("div");
        crest.className = cfg.className;
        crest.setAttribute("aria-hidden", "true");
        crest.style.left = x + "px";
        crest.style.top = y + "px";
        crest.style.width = size + "px";
        crest.style.height = size + "px";
        document.body.appendChild(crest);
        if (typeof crest.animate === "function") {
          const anim = crest.animate(
            [
              { transform: "translate3d(-50%, -50%, 0) scale(0)", opacity: cfg.peak },
              { transform: "translate3d(-50%, -50%, 0) scale(0.55)", opacity: cfg.mid, offset: 0.55 },
              { transform: `translate3d(-50%, -50%, 0) scale(${cfg.scaleEnd})`, opacity: 0 },
            ],
            { duration: cfg.dur, delay: cfg.delay, easing }
          );
          anim.onfinish = () => crest.remove();
          anim.oncancel = () => crest.remove();
          setTimeout(() => { if (crest.isConnected) crest.remove(); }, cfg.dur + cfg.delay + 120);
        } else {
          setTimeout(() => crest.remove(), cfg.dur + cfg.delay);
        }
      } catch {}
    });
  }

  function collectWaveModules() {
    if (typeof document === "undefined") return [];
    const maxModules = 14;
    const isMobileApp = Boolean(document.querySelector(".app .capture-card"));
    const candidates = isMobileApp
      ? document.querySelectorAll(".capture-card, .go-sprint-module, .list-tabs, .list-panel.active .task-item, .list-panel.active .task-card, .list-panel.active")
      : document.querySelectorAll(".focus-banner, .active-widget-slot, .tools-dock-shell, .workspace-col.prep-panel, .workspace-col#goalsSection, .goal-card, .prep-card, .card, .widget-slot, .panel");

    const visible = [];
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (!el || !el.getBoundingClientRect) continue;
      if (el.closest('.hidden, [hidden], .modal-backdrop, .sync-modal-backdrop, .tasks-fs-overlay, #whiteboardModalBackdrop, #goDropModal, #dropModal, #backupModal')) {
        continue;
      }
      try {
        const cs = window.getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;
      } catch {
        continue;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 24 || r.height < 24) continue;
      if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) continue;
      visible.push(el);
    }

    // Deduplicate nested containers: if a container holds other selected containers, prefer the outer container
    // on desktop sections OR prefer individual items if there are only 1–2 parent wrappers.
    const topLevel = visible.filter((el) => !visible.some((other) => other !== el && other.contains(el)));
    if (isMobileApp) {
      // On mobile keep list-panel.active out if we have individual visible task rows so each card ripples cleanly
      const withoutListParent = visible.filter((el) => {
        if (el.classList.contains("list-panel")) {
          return !visible.some((other) => other !== el && el.contains(other));
        }
        return true;
      });
      return withoutListParent.slice(0, maxModules);
    }
    if (topLevel.length >= 4) {
      return topLevel.slice(0, maxModules);
    }
    return visible.slice(0, maxModules);
  }

  function applyModuleWaveStagger(modules, x, y, targetTheme) {
    if (!modules || !modules.length) return () => {};
    const themeCls = targetTheme === "day" ? "is-wave-to-day" : "is-wave-to-night";
    const meta = modules.map((el) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dist = Math.hypot(cx - x, cy - y);
      return { el, dist };
    });
    const maxDist = Math.max(1, ...meta.map((m) => m.dist));

    meta.forEach(({ el, dist }) => {
      const delayMs = Math.min(220, (dist / maxDist) * 190);
      el.style.setProperty("--studio-mod-delay", delayMs.toFixed(1) + "ms");
      el.classList.add("studio-wave-module-ripple", themeCls);
    });

    let cleaned = false;
    return () => {
      if (cleaned) return;
      cleaned = true;
      meta.forEach(({ el }) => {
        el.classList.remove("studio-wave-module-ripple", "is-wave-to-day", "is-wave-to-night");
        el.style.removeProperty("--studio-mod-delay");
      });
    };
  }

  function supportsCssRegisterProperty() {
    try {
      return typeof CSS !== "undefined" && typeof CSS.registerProperty === "function";
    } catch {
      return false;
    }
  }

  function toggleThemeWithWave(triggerEl, applyThemeFn, options) {
    if (typeof applyThemeFn !== "function") return;
    const opts = options || {};
    const duration = Number.isFinite(opts.duration) ? opts.duration : 700;
    const easing = opts.easing || "cubic-bezier(0.22, 1, 0.36, 1)";

    const reduced = typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const { x, y } = resolveWaveCenter(triggerEl);
    const vw = typeof window !== "undefined" ? window.innerWidth : 0;
    const vh = typeof window !== "undefined" ? window.innerHeight : 0;
    const endRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
    const currentTheme = typeof document !== "undefined" ? document.documentElement.dataset.theme : "";
    const targetTheme = currentTheme === "day" ? "night" : "day";
    _lastThemeWaveOrigin = { x, y, endRadius, targetTheme };

    if (reduced || _themeWaveActive) {
      applyThemeFn();
      return;
    }

    const waveModules = collectWaveModules();

    if (typeof document !== "undefined" && typeof document.startViewTransition === "function") {
      _themeWaveActive = true;
      const root = document.documentElement;
      const useFeatheredMask = supportsCssRegisterProperty();

      if (useFeatheredMask) {
        root.style.setProperty("--studio-wave-x", x + "px");
        root.style.setProperty("--studio-wave-y", y + "px");
        root.style.setProperty("--studio-wave-r", "0px");
        root.classList.add("studio-wave-active", "studio-wave-liquid");
      }

      let cleanupLiquid = () => {};
      let cleanupModules = () => {};
      let safetyTimer = null;

      const finishAll = () => {
        if (safetyTimer) {
          clearTimeout(safetyTimer);
          safetyTimer = null;
        }
        cleanupLiquid();
        cleanupModules();
        root.classList.remove("studio-wave-active", "studio-wave-liquid");
        root.style.removeProperty("--studio-wave-x");
        root.style.removeProperty("--studio-wave-y");
        root.style.removeProperty("--studio-wave-r");
        _themeWaveActive = false;
      };

      try {
        const vt = document.startViewTransition(() => {
          applyThemeFn();
        });
        vt.ready.then(() => {
          const resolvedTheme = document.documentElement.dataset.theme || targetTheme;
          cleanupLiquid = animateLiquidFilter(duration);
          spawnWaveCrest(x, y, endRadius, resolvedTheme, duration, easing);
          cleanupModules = applyModuleWaveStagger(waveModules, x, y, resolvedTheme);
          safetyTimer = setTimeout(finishAll, duration + 380);
          try {
            if (useFeatheredMask) {
              const targetR = Math.ceil(endRadius + 145) + "px";
              root.animate(
                { "--studio-wave-r": ["0px", targetR] },
                { duration, easing, fill: "forwards" }
              );
            } else {
              root.animate(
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
            }
          } catch {}
        }).catch(() => {});
        vt.finished.finally(() => {
          // Wait briefly if staggered module buoy settle is still finishing
          setTimeout(finishAll, 160);
        });
        return;
      } catch {
        finishAll();
      }
    }

    // Graceful fallback for browsers without View Transitions API
    applyThemeFn();
    const resolvedTheme = document.documentElement.dataset.theme || targetTheme;
    const cleanupModulesFallback = applyModuleWaveStagger(waveModules, x, y, resolvedTheme);
    spawnWaveCrest(x, y, endRadius, resolvedTheme, duration, easing);
    setTimeout(cleanupModulesFallback, duration + 360);
  }


  const MAX_KEPT_STICKIES = 10;
  const MAX_KEPT_STICKIES_MOBILE = MAX_KEPT_STICKIES;
  const MAX_KEPT_STICKIES_DESKTOP = MAX_KEPT_STICKIES;
  function getKeptCap() {
    return MAX_KEPT_STICKIES;
  }

  function normalizeKeptStickies(arr, maxCap) {
    const cap = Number.isFinite(maxCap) && maxCap > 0 ? maxCap : MAX_KEPT_STICKIES_DESKTOP;
    if (!Array.isArray(arr)) return [];
    const byId = new Map();
    for (let i = 0; i < arr.length; i++) {
      const raw = arr[i];
      if (!raw || typeof raw !== "object") continue;
      const id = String(raw.id || "").trim();
      const text = clampText(raw.text, STICKY_MAX_CHARS);
      if (!id || !text.trim()) continue;
      const createdAt = parseTs(raw.createdAt);
      const updatedAt = parseTs(raw.updatedAt) || createdAt || 0;
      const prev = byId.get(id);
      if (!prev || updatedAt >= prev.updatedAt) {
        byId.set(id, {
          id,
          text,
          createdAt: createdAt || updatedAt,
          updatedAt,
        });
      }
    }
    return Array.from(byId.values())
      .sort((a, b) => (b.updatedAt - a.updatedAt) || (b.createdAt - a.createdAt))
      .slice(0, cap);
  }

  function isKeptStickyTombstoned(item, deletedIds) {
    if (!item || !item.id || !deletedIds || typeof deletedIds !== "object") return false;
    const rawDel = deletedIds[item.id];
    if (!rawDel) return false;
    const delTs = parseTs(rawDel);
    if (!delTs) return false;
    const updTs = parseTs(item.updatedAt);
    return updTs <= delTs;
  }

  function mergeKeptStickies(localArr, remoteArr, deletedIds, maxCap) {
    const cap = Number.isFinite(maxCap) && maxCap > 0 ? maxCap : MAX_KEPT_STICKIES_DESKTOP;
    const del = (deletedIds && typeof deletedIds === "object") ? deletedIds : {};
    const map = new Map();
    normalizeKeptStickies(remoteArr, cap).forEach((item) => {
      if (!isKeptStickyTombstoned(item, del)) map.set(item.id, item);
    });
    normalizeKeptStickies(localArr, cap).forEach((item) => {
      if (isKeptStickyTombstoned(item, del)) return;
      const prev = map.get(item.id);
      if (!prev || item.updatedAt >= prev.updatedAt) {
        map.set(item.id, item);
      }
    });
    return Array.from(map.values())
      .sort((a, b) => (b.updatedAt - a.updatedAt) || (b.createdAt - a.createdAt))
      .slice(0, cap);
  }

  function animateKeptStickyPullOff(sourceBtn, item, options) {
    try {
      const reduced = typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced || !sourceBtn || typeof sourceBtn.getBoundingClientRect !== "function") return;
      const targetCard = document.querySelector("#whiteboardModalBackdrop .wb-modal-card, #whiteboardModalBackdrop .go-wb-modal");
      if (!targetCard || !targetCard.parentElement || typeof targetCard.getBoundingClientRect !== "function") return;

      const isNew = Boolean(options && options.isNew);
      const fromRect = sourceBtn.getBoundingClientRect();
      const toRect = targetCard.getBoundingClientRect();
      if (!fromRect.width || !fromRect.height || !toRect.width || !toRect.height) return;

      const parent = targetCard.parentElement;
      const parentPos = window.getComputedStyle(parent).position;
      if (parentPos === "static") parent.style.position = "relative";

      // Clean up any leftover under-sheet from rapid taps
      parent.querySelectorAll(".studio-wb-under-sheet").forEach((n) => n.remove());
      targetCard.classList.remove("studio-wb-stack-incoming");

      // Snapshot the previous note text & style before state swap
      const ta = document.getElementById("wbTextarea");
      const prevText = ta ? String(ta.value || "") : "";
      const csTarget = window.getComputedStyle(targetCard);

      const underSheet = document.createElement("div");
      underSheet.className = "studio-wb-under-sheet";
      underSheet.setAttribute("aria-hidden", "true");
      underSheet.style.left = targetCard.offsetLeft + "px";
      underSheet.style.top = targetCard.offsetTop + "px";
      underSheet.style.width = toRect.width + "px";
      underSheet.style.height = toRect.height + "px";
      underSheet.style.borderRadius = csTarget.borderRadius || "14px";
      if (prevText.trim().length > 0) {
        const underText = document.createElement("div");
        underText.className = "studio-wb-under-text";
        underText.textContent = prevText;
        underSheet.appendChild(underText);
      }

      parent.insertBefore(underSheet, targetCard);
      targetCard.classList.add("studio-wb-stack-incoming");

      const fromCx = fromRect.left + fromRect.width / 2;
      const toCx = toRect.left + toRect.width / 2;
      const rawDx = fromCx - toCx;
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const smallDx = isNew ? clamp(rawDx * 0.12, -16, 16) : clamp(rawDx * 0.16, -24, 24);
      const startY = isNew ? -20 : -28;
      const smallTilt = isNew ? -1.0 : clamp(rawDx * 0.015, -2.2, 2.2);
      const startScale = isNew ? 0.96 : 0.95;
      const duration = isNew ? 440 : 500;
      const easing = "cubic-bezier(0.16, 1, 0.3, 1)";

      const isDay = document.documentElement.getAttribute("data-theme") === "day";
      const liftedShadow = isDay
        ? "0 18px 34px rgba(29, 26, 16, 0.22)"
        : "0 18px 34px rgba(0, 0, 0, 0.52), 0 0 18px rgba(255, 224, 102, 0.18)";
      const restShadow = csTarget.boxShadow && csTarget.boxShadow !== "none" ? csTarget.boxShadow : "0 4px 12px rgba(0,0,0,0.12)";

      underSheet.style.opacity = "1";
      targetCard.style.opacity = "1";

      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        if (underSheet.isConnected) underSheet.remove();
        targetCard.classList.remove("studio-wb-stack-incoming");
        targetCard.style.opacity = "";
      };

      // Under-sheet stays completely solid (opacity: 1, no darkening) until covered by the new sheet
      if (typeof targetCard.animate === "function") {
        const anim = targetCard.animate(
          [
            {
              transform: `translate3d(${smallDx.toFixed(1)}px, ${startY}px, 0) scale(${startScale}) rotate(${smallTilt.toFixed(2)}deg)`,
              boxShadow: liftedShadow,
              opacity: 1,
            },
            {
              transform: "translate3d(0, 0, 0) scale(1) rotate(0deg)",
              boxShadow: restShadow,
              opacity: 1,
            },
          ],
          { duration, easing }
        );
        anim.onfinish = cleanup;
        anim.oncancel = cleanup;
        setTimeout(cleanup, duration + 80);
      } else {
        setTimeout(cleanup, duration);
      }
    } catch {}
  }

  function renderKeptStickiesRow(containerEl, items, activeId, onSelect, options) {
    if (!containerEl) return;
    const opts = options || {};
    const maxCap = Number.isFinite(opts.maxCap) && opts.maxCap > 0 ? opts.maxCap : MAX_KEPT_STICKIES;
    const list = normalizeKeptStickies(items, maxCap);
    if (!list.length) {
      containerEl.classList.add("hidden");
      containerEl.classList.remove("is-multi-row");
      containerEl.innerHTML = "";
      containerEl.removeAttribute("data-count");
      return;
    }
    const showNewBtn = Boolean(opts.showNewButton && typeof opts.onNew === "function");
    const totalCount = list.length + (showNewBtn ? 1 : 0);
    containerEl.classList.remove("hidden");
    containerEl.classList.toggle("is-multi-row", Boolean(opts.isDesktop && totalCount > 5));
    containerEl.classList.toggle("is-mobile-scroll", !opts.isDesktop);
    containerEl.setAttribute("data-count", String(totalCount));
    containerEl.style.setProperty("--wb-kept-max", String(opts.isDesktop ? Math.min(5, maxCap) : maxCap));
    containerEl.innerHTML = "";
    if (showNewBtn) {
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "studio-wb-kept-new";
      addBtn.setAttribute("role", "listitem");
      addBtn.setAttribute("data-kept-new", "true");
      addBtn.setAttribute("aria-label", "Start a new sticky");
      addBtn.title = "New sticky";
      addBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>';
      addBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        animateKeptStickyPullOff(addBtn, null, { isNew: true });
        opts.onNew();
      });
      containerEl.appendChild(addBtn);
    }
    list.forEach((item, idx) => {
      const isDesktopOnly = false;
      const btn = document.createElement("button");
      const isActive = Boolean(activeId && item.id === activeId);
      btn.type = "button";
      btn.className = "studio-wb-kept-card" + (isActive ? " is-active" : "") + (isDesktopOnly ? " is-desktop-only" : "");
      btn.setAttribute("role", "listitem");
      btn.setAttribute("data-kept-id", item.id);
      if (isDesktopOnly) btn.setAttribute("data-desktop-only", "true");
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      btn.setAttribute("aria-label", isDesktopOnly ? `Kept sticky (Desktop only): ${item.text}` : `Kept sticky: ${item.text}`);
      btn.title = isDesktopOnly ? `${item.text} (Desktop only — first ${MAX_KEPT_STICKIES_MOBILE} sync to mobile)` : item.text;

      const span = document.createElement("span");
      span.className = "studio-wb-kept-preview";
      span.textContent = item.text;
      btn.appendChild(span);

      if (isDesktopOnly) {
        const badge = document.createElement("span");
        badge.className = "studio-wb-desk-badge";
        badge.textContent = "Desk";
        badge.setAttribute("aria-hidden", "true");
        btn.appendChild(badge);
      }

      if (typeof opts.onPinOut === "function") {
        const pinBtn = document.createElement("span");
        pinBtn.className = "studio-wb-kept-pin";
        pinBtn.setAttribute("role", "button");
        pinBtn.setAttribute("tabindex", "0");
        pinBtn.setAttribute("aria-label", "Pull duplicate onto desktop");
        pinBtn.title = "Pull duplicate onto desktop";
        pinBtn.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 1 1 0 0 0 0-2H8a1 1 0 0 0 0 2 1 1 0 0 1 1 1z"/></svg>';
        pinBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          e.preventDefault();
          opts.onPinOut(item, null);
        });
        pinBtn.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.stopPropagation();
            e.preventDefault();
            opts.onPinOut(item, null);
          }
        });
        btn.appendChild(pinBtn);

        // Pointer drag-out to drop a duplicate anywhere on the desktop page
        let startX = 0, startY = 0, dragging = false, ghost = null;
        const onMove = (ev) => {
          const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
          if (!dragging && dist > 18) {
            dragging = true;
            ghost = document.createElement("div");
            ghost.className = "studio-wb-drag-ghost";
            ghost.textContent = item.text;
            document.body.appendChild(ghost);
          }
          if (dragging && ghost) {
            ghost.style.left = ev.clientX + "px";
            ghost.style.top = ev.clientY + "px";
          }
        };
        const onUp = (ev) => {
          window.removeEventListener("pointermove", onMove, true);
          window.removeEventListener("pointerup", onUp, true);
          window.removeEventListener("pointercancel", onUp, true);
          if (dragging) {
            btn.dataset.skipNextClick = "1";
            setTimeout(() => { delete btn.dataset.skipNextClick; }, 60);
            if (ghost) { ghost.remove(); ghost = null; }
            const rRow = containerEl.getBoundingClientRect();
            const droppedOutsideRow = ev.clientY < rRow.top - 12 || ev.clientY > rRow.bottom + 12 || ev.clientX < rRow.left - 12 || ev.clientX > rRow.right + 12;
            if (droppedOutsideRow) {
              opts.onPinOut(item, {
                x: Math.max(12, Math.round(ev.pageX - 98)),
                y: Math.max(12, Math.round(ev.pageY - 22)),
              });
            }
          }
        };
        btn.addEventListener("pointerdown", (e) => {
          if (e.target && e.target.closest && e.target.closest(".studio-wb-kept-pin")) return;
          if (e.button !== 0 && e.pointerType === "mouse") return;
          startX = e.clientX;
          startY = e.clientY;
          dragging = false;
          window.addEventListener("pointermove", onMove, true);
          window.addEventListener("pointerup", onUp, true);
          window.addEventListener("pointercancel", onUp, true);
        });
      }

      if (typeof onSelect === "function") {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (btn.dataset.skipNextClick) return;
          animateKeptStickyPullOff(btn, item);
          onSelect(item);
        });
      }
      containerEl.appendChild(btn);
    });
  }


  // ── Pure offline NOAA solar sunrise/sunset calculation (privacy-local in localStorage) ──
  const SUN_COORDS_KEY = "studio_sun_coords_v1";
  const SUN_REFRESH_MS = 24 * 60 * 60 * 1000;
  const SUN_GEO_MAX_AGE_MS = 6 * 60 * 60 * 1000;
  const SUN_GEO_TIMEOUT_MS = 6000;
  let _sunGeoInFlight = false;

  function _deg2rad(d) { return (d * Math.PI) / 180; }
  function _rad2deg(r) { return (r * 180) / Math.PI; }
  function _normDeg(d) { let x = d % 360; if (x < 0) x += 360; return x; }

  function _calcSolarEventUtcMs(lat, lng, utcYear, utcMonth0, utcDay, isSunrise) {
    // NOAA / US Naval Observatory zenith 90.833 deg (refraction + solar disc radius)
    const zenith = 90.833;
    const baseUtcMs = Date.UTC(utcYear, utcMonth0, utcDay, 0, 0, 0, 0);
    const jan1Ms = Date.UTC(utcYear, 0, 1, 0, 0, 0, 0);
    const N = Math.floor((baseUtcMs - jan1Ms) / 86400000) + 1;

    const lngHour = lng / 15;
    const t = N + (((isSunrise ? 6 : 18) - lngHour) / 24);
    const M = (0.9856 * t) - 3.289;
    let L = M + (1.916 * Math.sin(_deg2rad(M))) + (0.020 * Math.sin(_deg2rad(2 * M))) + 282.634;
    L = _normDeg(L);

    let RA = _rad2deg(Math.atan(0.91764 * Math.tan(_deg2rad(L))));
    RA = _normDeg(RA);
    const Lquad = Math.floor(L / 90) * 90;
    const RAquad = Math.floor(RA / 90) * 90;
    RA = (RA + (Lquad - RAquad)) / 15;

    const sinDec = 0.39782 * Math.sin(_deg2rad(L));
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(_deg2rad(zenith)) - (sinDec * Math.sin(_deg2rad(lat)))) / (cosDec * Math.cos(_deg2rad(lat)));
    if (!Number.isFinite(cosH) || cosH > 1 || cosH < -1) return null;

    let H = isSunrise ? (360 - _rad2deg(Math.acos(cosH))) : _rad2deg(Math.acos(cosH));
    H = H / 15;

    const T = H + RA - (0.06571 * t) - 6.622;
    let UT = (T - lngHour) % 24;
    if (UT < 0) UT += 24;

    // Anchor relative to local solar date so western-hemisphere sunset after 00:00Z stays on the right UTC day
    let eventMs = baseUtcMs + UT * 3600000;
    const approxLocalNoonMs = baseUtcMs + (12 - lngHour) * 3600000;
    while (eventMs - approxLocalNoonMs > 12 * 3600000) eventMs -= 86400000;
    while (approxLocalNoonMs - eventMs > 12 * 3600000) eventMs += 86400000;
    return Math.round(eventMs);
  }

  function getSunTimes(lat, lng, date) {
    const la = Number(lat);
    const lo = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || la < -90 || la > 90 || lo < -180 || lo > 180) {
      return null;
    }
    const dt = date instanceof Date ? date : new Date(date != null ? date : Date.now());
    if (Number.isNaN(dt.getTime())) return null;
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    const d = dt.getUTCDate();
    const sunriseMs = _calcSolarEventUtcMs(la, lo, y, m, d, true);
    const sunsetMs = _calcSolarEventUtcMs(la, lo, y, m, d, false);
    if (!Number.isFinite(sunriseMs) || !Number.isFinite(sunsetMs)) return null;
    return { sunriseMs, sunsetMs };
  }

  function _readSunCoordsCache() {
    try {
      const raw = localStorage.getItem(SUN_COORDS_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== "object") return null;
      return obj;
    } catch {
      return null;
    }
  }

  function _hasValidSunCoords(cache) {
    return Boolean(
      cache &&
      Number.isFinite(Number(cache.lat)) &&
      Number.isFinite(Number(cache.lng)) &&
      Number(cache.lat) >= -90 && Number(cache.lat) <= 90 &&
      Number(cache.lng) >= -180 && Number(cache.lng) <= 180
    );
  }

  function _isNightFallback(nowMs) {
    const hr = new Date(nowMs).getHours();
    return hr < 6 || hr >= 19;
  }

  function isNightNow(nowMs) {
    const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    const cache = _readSunCoordsCache();
    if (!_hasValidSunCoords(cache)) return _isNightFallback(now);

    const lat = Number(cache.lat);
    const lng = Number(cache.lng);
    let anyValid = false;
    for (let offset = -1; offset <= 1; offset++) {
      const st = getSunTimes(lat, lng, new Date(now + offset * 86400000));
      if (!st) continue;
      anyValid = true;
      if (now >= st.sunriseMs && now < st.sunsetMs) return false;
    }
    return anyValid ? true : _isNightFallback(now);
  }

  function getNextSunBoundaryMs(nowMs) {
    const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    const cache = _readSunCoordsCache();
    const candidates = [];
    if (_hasValidSunCoords(cache)) {
      const lat = Number(cache.lat);
      const lng = Number(cache.lng);
      for (let offset = -1; offset <= 2; offset++) {
        const st = getSunTimes(lat, lng, new Date(now + offset * 86400000));
        if (!st) continue;
        if (st.sunriseMs > now) candidates.push(st.sunriseMs);
        if (st.sunsetMs > now) candidates.push(st.sunsetMs);
      }
      if (candidates.length > 0) {
        return Math.min(...candidates);
      }
    }
    // Fallback to next local 6:00 AM or 7:00 PM boundary
    const d = new Date(now);
    const d6 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 6, 0, 0, 0).getTime();
    const d19 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 19, 0, 0, 0).getTime();
    const next6 = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 6, 0, 0, 0).getTime();
    if (d6 > now) candidates.push(d6);
    if (d19 > now) candidates.push(d19);
    candidates.push(next6);
    return Math.min(...candidates);
  }

  function requestSunLocation(onUpdated) {
    if (_sunGeoInFlight) return;
    if (typeof navigator === "undefined" || !navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== "function") {
      return;
    }
    const now = Date.now();
    const cache = _readSunCoordsCache();
    if (_hasValidSunCoords(cache) && Number.isFinite(Number(cache.updatedAt)) && (now - Number(cache.updatedAt)) < SUN_REFRESH_MS) {
      return;
    }
    if (cache && Number.isFinite(Number(cache.deniedAt)) && (now - Number(cache.deniedAt)) < SUN_REFRESH_MS) {
      return;
    }
    _sunGeoInFlight = true;
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          _sunGeoInFlight = false;
          try {
            const lat = pos && pos.coords ? Number(pos.coords.latitude) : NaN;
            const lng = pos && pos.coords ? Number(pos.coords.longitude) : NaN;
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
            localStorage.setItem(SUN_COORDS_KEY, JSON.stringify({
              lat: Math.round(lat * 10000) / 10000,
              lng: Math.round(lng * 10000) / 10000,
              updatedAt: Date.now()
            }));
            if (typeof onUpdated === "function") onUpdated();
          } catch {}
        },
        () => {
          _sunGeoInFlight = false;
          try {
            const prev = _readSunCoordsCache() || {};
            prev.deniedAt = Date.now();
            localStorage.setItem(SUN_COORDS_KEY, JSON.stringify(prev));
          } catch {}
        },
        {
          maximumAge: SUN_GEO_MAX_AGE_MS,
          timeout: SUN_GEO_TIMEOUT_MS,
          enableHighAccuracy: false
        }
      );
    } catch {
      _sunGeoInFlight = false;
    }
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
    MAX_KEPT_STICKIES_MOBILE,
    MAX_KEPT_STICKIES_DESKTOP,
    MAX_KEPT_STICKIES,
    getKeptCap,
    normalizeKeptStickies,
    mergeKeptStickies,
    renderKeptStickiesRow,
    SUN_COORDS_KEY,
    getSunTimes,
    isNightNow,
    getNextSunBoundaryMs,
    requestSunLocation,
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
    getLastThemeWaveOrigin,
  };
})(window);
