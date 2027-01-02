/* STUDIO Shared Core (v48)
 * Single source of truth for escaping, storage, timestamps, Sticky normalization,
 * STUDIO polish/transcription POST client, calendar dedupe, private feed fetching,
 * zero-loop version.json auto-refresh, and liquid ripple theme wave transition.
 * Zero hardcoded secrets or URLs.
 */
(function (global) {
  "use strict";

  const STICKY_MAX_CHARS = 168;
  const STICKY_PHOTO_MAX_CHARS = 168;
  const STICKY_PHOTO_MAX_LEN = 350000;
  const MAX_VOICE_SECONDS = 7;
  const VOICE_WAVEFORM_BARS = 24;
  const STICKY_AUDIO_MAX_LEN = 120000;


  function normalizePhotoCrop(raw) {
    if (!raw || typeof raw !== "object") return null;
    const x = Number(raw.x);
    const y = Number(raw.y);
    const zoom = Number(raw.zoom);
    return {
      x: Number.isFinite(x) ? Math.max(0, Math.min(100, Math.round(x * 10) / 10)) : 50,
      y: Number.isFinite(y) ? Math.max(0, Math.min(100, Math.round(y * 10) / 10)) : 50,
      zoom: Number.isFinite(zoom) ? Math.max(1, Math.min(3, Math.round(zoom * 100) / 100)) : 1,
    };
  }

  function applyPhotoCropStyle(imgEl, crop) {
    if (!imgEl || !imgEl.style) return;
    const c = normalizePhotoCrop(crop) || { x: 50, y: 50, zoom: 1 };
    imgEl.style.objectFit = "cover";
    imgEl.style.objectPosition = `${c.x}% ${c.y}%`;
    imgEl.style.transformOrigin = `${c.x}% ${c.y}%`;
    imgEl.style.transform = c.zoom > 1.001 ? `scale(${c.zoom})` : "";
  }

  function openPhotoCropModal(photoSrc, initialCrop, onDone) {
    if (!photoSrc || typeof document === "undefined") return;
    const existing = document.getElementById("studioPhotoCropBackdrop");
    if (existing) existing.remove();
    const state = normalizePhotoCrop(initialCrop) || { x: 50, y: 50, zoom: 1 };

    const backdrop = document.createElement("div");
    backdrop.id = "studioPhotoCropBackdrop";
    backdrop.className = "studio-crop-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Crop and resize photo");

    backdrop.innerHTML =
      '<div class="studio-crop-card">' +
      '  <div class="studio-crop-head">' +
      '    <span class="studio-crop-title">Adjust photo (4:3)</span>' +
      '    <button type="button" class="studio-crop-close" aria-label="Cancel">&times;</button>' +
      '  </div>' +
      '  <div class="studio-crop-stage" id="studioCropStage">' +
      '    <img class="studio-crop-img" id="studioCropImg" alt="Crop preview" draggable="false">' +
      '  </div>' +
      '  <div class="studio-crop-controls">' +
      '    <label class="studio-crop-zoom-label" for="studioCropZoom">Zoom <span id="studioCropZoomVal">1.0×</span></label>' +
      '    <input type="range" id="studioCropZoom" class="studio-crop-slider" min="1" max="3" step="0.05" value="1">' +
      '  </div>' +
      '  <div class="studio-crop-actions">' +
      '    <button type="button" class="studio-crop-btn is-secondary" id="studioCropReset">Reset</button>' +
      '    <button type="button" class="studio-crop-btn is-primary" id="studioCropDone">Done</button>' +
      '  </div>' +
      '</div>';

    document.body.appendChild(backdrop);
    const stage = backdrop.querySelector("#studioCropStage");
    const img = backdrop.querySelector("#studioCropImg");
    const slider = backdrop.querySelector("#studioCropZoom");
    const zoomVal = backdrop.querySelector("#studioCropZoomVal");
    img.src = photoSrc;
    slider.value = String(state.zoom);

    const sync = () => {
      applyPhotoCropStyle(img, state);
      if (zoomVal) zoomVal.textContent = `${state.zoom.toFixed(1)}×`;
    };
    sync();

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      try { stage.setPointerCapture(e.pointerId); } catch {}
    };
    const onMove = (e) => {
      if (!dragging) return;
      const rect = stage.getBoundingClientRect();
      const dx = (e.clientX - lastX) / Math.max(80, rect.width);
      const dy = (e.clientY - lastY) / Math.max(60, rect.height);
      lastX = e.clientX;
      lastY = e.clientY;
      const factor = 110 / Math.max(1, state.zoom * 0.7);
      state.x = Math.max(0, Math.min(100, Math.round((state.x - dx * factor) * 10) / 10));
      state.y = Math.max(0, Math.min(100, Math.round((state.y - dy * factor) * 10) / 10));
      sync();
    };
    const onUp = () => { dragging = false; };
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);

    slider.addEventListener("input", () => {
      state.zoom = Math.max(1, Math.min(3, Number(slider.value) || 1));
      sync();
    });
    const close = () => backdrop.remove();
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    backdrop.querySelector(".studio-crop-close")?.addEventListener("click", close);
    backdrop.querySelector("#studioCropReset")?.addEventListener("click", () => {
      state.x = 50; state.y = 50; state.zoom = 1;
      slider.value = "1";
      sync();
    });
    backdrop.querySelector("#studioCropDone")?.addEventListener("click", () => {
      if (typeof onDone === "function") onDone({ x: state.x, y: state.y, zoom: state.zoom });
      close();
    });
  }

  function sanitizeStickyPhoto(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed.startsWith("data:image/")) return "";
    if (trimmed.length > STICKY_PHOTO_MAX_LEN) return "";
    return trimmed;
  }

  function sanitizeStickyAudio(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed.startsWith("data:audio/")) return "";
    if (trimmed.length > STICKY_AUDIO_MAX_LEN) return "";
    return trimmed;
  }

  function normalizeStickyWaveform(arr, bars) {
    const count = Number.isFinite(bars) && bars > 0 ? Math.round(bars) : VOICE_WAVEFORM_BARS;
    if (!Array.isArray(arr) || !arr.length) return [];
    const nums = [];
    for (let i = 0; i < arr.length; i++) {
      const v = Number(arr[i]);
      if (Number.isFinite(v)) nums.push(Math.max(0, v));
    }
    if (!nums.length) return [];
    const resampled = [];
    if (nums.length === count) {
      for (let i = 0; i < count; i++) resampled.push(nums[i]);
    } else {
      for (let i = 0; i < count; i++) {
        const start = (i * nums.length) / count;
        const end = ((i + 1) * nums.length) / count;
        let maxV = 0;
        const lo = Math.floor(start);
        const hi = Math.min(nums.length, Math.max(lo + 1, Math.ceil(end)));
        for (let j = lo; j < hi; j++) {
          if (nums[j] > maxV) maxV = nums[j];
        }
        resampled.push(maxV);
      }
    }
    const peak = Math.max(0.001, ...resampled);
    return resampled.map((v) => {
      const scaled = peak > 1.0 ? v / peak : v;
      return Math.round(Math.min(1.0, Math.max(0.15, scaled)) * 100) / 100;
    });
  }

  function buildFallbackWaveform(seed, bars) {
    const count = Number.isFinite(bars) && bars > 0 ? Math.round(bars) : VOICE_WAVEFORM_BARS;
    let h = 2166136261 >>> 0;
    const str = String(seed || "voice");
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const out = [];
    for (let i = 0; i < count; i++) {
      h ^= (i + 1) * 2654435761;
      h = Math.imul(h, 2246822507) >>> 0;
      const r = (h % 1000) / 1000;
      const env = Math.sin(((i + 0.5) / count) * Math.PI);
      const val = 0.18 + (0.28 + r * 0.48) * (0.45 + 0.55 * env);
      out.push(Math.round(Math.min(1.0, Math.max(0.15, val)) * 100) / 100);
    }
    return out;
  }

  function formatVoiceDuration(sec) {
    const n = Number(sec);
    const clamped = Number.isFinite(n) ? Math.max(0, Math.min(MAX_VOICE_SECONDS, Math.round(n))) : 0;
    return `0:${String(clamped).padStart(2, "0")}`;
  }

  function compressStickyPhoto(file, maxDim, quality) {
    const dim = Number.isFinite(maxDim) && maxDim > 0 ? maxDim : 640;
    const q = Number.isFinite(quality) && quality > 0 && quality <= 1 ? quality : 0.72;
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error("No file"));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Read failed"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Image decode failed"));
        img.onload = () => {
          try {
            let w = img.naturalWidth || img.width || 1;
            let h = img.naturalHeight || img.height || 1;
            if (w > dim || h > dim) {
              if (w >= h) {
                h = Math.max(1, Math.round((h * dim) / w));
                w = dim;
              } else {
                w = Math.max(1, Math.round((w * dim) / h));
                h = dim;
              }
            }
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (!ctx) return reject(new Error("Canvas unavailable"));
            ctx.drawImage(img, 0, 0, w, h);
            const dataUrl = canvas.toDataURL("image/jpeg", q);
            resolve(sanitizeStickyPhoto(dataUrl));
          } catch (err) {
            reject(err);
          }
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });
  }
  const STICKY_DEFAULT_HOURS = 2;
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
    ["pointerdown", "keydown", "input", "mousemove", "wheel", "touchstart", "scroll"].forEach((evt) => {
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
      let rawAppEntry = (opts.appKey && data && data.apps && data.apps[opts.appKey] !== undefined)
        ? data.apps[opts.appKey]
        : null;
      let remoteVer = "";
      if (rawAppEntry && typeof rawAppEntry === "object") {
        remoteVer = String(rawAppEntry.updatedAt || rawAppEntry.version || (data && data.version) || "").trim();
      } else if (typeof rawAppEntry === "string" && parseTs(rawAppEntry) > 0) {
        remoteVer = rawAppEntry.trim();
      } else {
        remoteVer = String((data && data.version) || (typeof rawAppEntry === "string" ? rawAppEntry : "") || "").trim();
      }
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
  let _idleUpdateTimer = null;
  function startAutoUpdateWatcher(currentVersion, options) {
    bindInteractionTrackers();
    const opts = options || {};
    const throttleMs = Number.isFinite(opts.throttleMs) ? opts.throttleMs : 60000;
    const idleCheckMs = Number.isFinite(opts.idleCheckMs) && opts.idleCheckMs > 0 ? opts.idleCheckMs : 0;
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
    const scheduleIdleCheck = () => {
      if (!idleCheckMs || typeof setTimeout !== "function") return;
      if (_idleUpdateTimer) {
        clearTimeout(_idleUpdateTimer);
        _idleUpdateTimer = null;
      }
      const baseMs = _lastUserInteractionMs > 0 ? _lastUserInteractionMs : Date.now();
      const elapsed = Math.max(0, Date.now() - baseMs);
      const waitMs = Math.max(1000, idleCheckMs - elapsed);
      _idleUpdateTimer = setTimeout(() => {
        _idleUpdateTimer = null;
        const now = Date.now();
        const refMs = _lastUserInteractionMs > 0 ? _lastUserInteractionMs : now;
        if (now - refMs >= idleCheckMs) {
          if (!isAppBusyForUpdate(opts)) {
            _lastUpdateCheckMs = now;
            checkForAppUpdate(currentVersion, opts);
          }
          // Re-check every idleCheckMs while sitting idle
          _idleUpdateTimer = setTimeout(() => scheduleIdleCheck(), idleCheckMs);
        } else {
          scheduleIdleCheck();
        }
      }, waitMs);
    };
    if (typeof document !== "undefined") {
      if (idleCheckMs > 0) {
        const onUserAct = () => { scheduleIdleCheck(); };
        ["pointerdown", "keydown", "input", "mousemove", "wheel", "touchstart", "scroll"].forEach((evt) => {
          document.addEventListener(evt, onUserAct, { passive: true, capture: true });
        });
        scheduleIdleCheck();
      }
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => setTimeout(() => run(true), 1200), { once: true });
      } else {
        setTimeout(() => run(true), 1200);
      }
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") run(false);
      });
    }
    return {
      stop() {
        if (_idleUpdateTimer) {
          clearTimeout(_idleUpdateTimer);
          _idleUpdateTimer = null;
        }
      }
    };
  }

  // ── Shared GPU-Composited Ripple Wave Theme Transition ──
  let _themeWaveActive = false;
  let _lastThemeWaveOrigin = null;
  let _activeTransition = null;
  let _activeWaveGen = 0;
  let _activeWaveTimers = [];
  let _activeWaveCrests = [];
  let _activeModuleCleanup = null;

  function _clearWaveTimers() {
    for (let i = 0; i < _activeWaveTimers.length; i++) {
      clearTimeout(_activeWaveTimers[i]);
    }
    _activeWaveTimers.length = 0;
  }

  function _trackWaveTimer(fn, ms) {
    const id = setTimeout(() => {
      const idx = _activeWaveTimers.indexOf(id);
      if (idx !== -1) _activeWaveTimers.splice(idx, 1);
      fn();
    }, ms);
    _activeWaveTimers.push(id);
    return id;
  }

  function _removeActiveCrests() {
    for (let i = 0; i < _activeWaveCrests.length; i++) {
      const item = _activeWaveCrests[i];
      try { if (item.anim && typeof item.anim.cancel === "function") item.anim.cancel(); } catch {}
      try { if (item.el && item.el.isConnected) item.el.remove(); } catch {}
    }
    _activeWaveCrests.length = 0;
  }

  function _abortActiveWave() {
    _activeWaveGen++;
    _clearWaveTimers();
    _removeActiveCrests();
    if (_activeModuleCleanup) {
      const fn = _activeModuleCleanup;
      _activeModuleCleanup = null;
      try { fn(); } catch {}
    }
    if (typeof document !== "undefined" && document.documentElement) {
      const root = document.documentElement;
      root.classList.remove("studio-wave-active");
      root.style.removeProperty("--studio-wave-x");
      root.style.removeProperty("--studio-wave-y");
    }
    if (_activeTransition) {
      const prev = _activeTransition;
      _activeTransition = null;
      try { prev.skipTransition(); } catch {}
    }
    _themeWaveActive = false;
  }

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

  function spawnWaveCrest(x, y, endRadius, targetTheme, duration, easing) {
    const themeClass = targetTheme === "day" ? "is-to-day" : "is-to-night";
    const rings = [
      { className: "studio-wave-crest " + themeClass, delay: 0, dur: duration, peak: 0.9, mid: 0.78, scaleEnd: 1.05 },
      { className: "studio-wave-crest studio-wave-crest-trail " + themeClass, delay: 65, dur: duration + 70, peak: 0.55, mid: 0.4, scaleEnd: 1.1 },
    ];
    const finalR = Math.ceil(endRadius + 120);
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
        const rec = { el: crest, anim: null };
        _activeWaveCrests.push(rec);
        const removeRec = () => {
          const idx = _activeWaveCrests.indexOf(rec);
          if (idx !== -1) _activeWaveCrests.splice(idx, 1);
          try { if (crest.isConnected) crest.remove(); } catch {}
        };
        if (typeof crest.animate === "function") {
          const anim = crest.animate(
            [
              { transform: "translate3d(-50%, -50%, 0) scale(0)", opacity: cfg.peak },
              { transform: "translate3d(-50%, -50%, 0) scale(0.55)", opacity: cfg.mid, offset: 0.55 },
              { transform: `translate3d(-50%, -50%, 0) scale(${cfg.scaleEnd})`, opacity: 0 },
            ],
            { duration: cfg.dur, delay: cfg.delay, easing }
          );
          rec.anim = anim;
          anim.onfinish = removeRec;
          anim.oncancel = removeRec;
          _trackWaveTimer(removeRec, cfg.dur + cfg.delay + 120);
        } else {
          _trackWaveTimer(removeRec, cfg.dur + cfg.delay);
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

  function toggleThemeWithWave(triggerEl, applyThemeFn, options) {
    if (typeof applyThemeFn !== "function") return;
    const opts = options || {};
    const duration = Number.isFinite(opts.duration) ? opts.duration : 520;
    const easing = opts.easing || "cubic-bezier(0.22, 1, 0.36, 1)";

    const reduced = typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Immediately abort any in-flight wave/transition so rapid toggles stay O(1) and instant
    if (_themeWaveActive || _activeTransition || _activeWaveCrests.length || _activeModuleCleanup) {
      _abortActiveWave();
    }

    const { x, y } = resolveWaveCenter(triggerEl);
    const vw = typeof window !== "undefined" ? window.innerWidth : 0;
    const vh = typeof window !== "undefined" ? window.innerHeight : 0;
    const endRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
    const currentTheme = typeof document !== "undefined" ? document.documentElement.dataset.theme : "";
    const targetTheme = currentTheme === "day" ? "night" : "day";
    _lastThemeWaveOrigin = { x, y, endRadius, targetTheme };

    if (reduced) {
      applyThemeFn();
      return;
    }

    const waveModules = collectWaveModules();
    const myGen = ++_activeWaveGen;

    if (typeof document !== "undefined" && typeof document.startViewTransition === "function") {
      _themeWaveActive = true;
      const root = document.documentElement;
      root.style.setProperty("--studio-wave-x", x + "px");
      root.style.setProperty("--studio-wave-y", y + "px");
      root.classList.add("studio-wave-active");

      const finishAll = () => {
        if (myGen !== _activeWaveGen) return;
        _clearWaveTimers();
        _removeActiveCrests();
        if (_activeModuleCleanup) {
          const fn = _activeModuleCleanup;
          _activeModuleCleanup = null;
          try { fn(); } catch {}
        }
        root.classList.remove("studio-wave-active");
        root.style.removeProperty("--studio-wave-x");
        root.style.removeProperty("--studio-wave-y");
        _activeTransition = null;
        _themeWaveActive = false;
      };

      try {
        const vt = document.startViewTransition(() => {
          applyThemeFn();
        });
        _activeTransition = vt;
        vt.ready.then(() => {
          if (myGen !== _activeWaveGen) return;
          const resolvedTheme = document.documentElement.dataset.theme || targetTheme;
          spawnWaveCrest(x, y, endRadius, resolvedTheme, duration, easing);
          _activeModuleCleanup = applyModuleWaveStagger(waveModules, x, y, resolvedTheme);
          _trackWaveTimer(finishAll, duration + 260);
          try {
            root.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${Math.ceil(endRadius)}px at ${x}px ${y}px)`,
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
          if (myGen !== _activeWaveGen) return;
          _trackWaveTimer(finishAll, 140);
        });
        return;
      } catch {
        finishAll();
      }
    }

    // Graceful fallback for browsers without View Transitions API
    applyThemeFn();
    const resolvedTheme = document.documentElement.dataset.theme || targetTheme;
    _activeModuleCleanup = applyModuleWaveStagger(waveModules, x, y, resolvedTheme);
    spawnWaveCrest(x, y, endRadius, resolvedTheme, duration, easing);
    _trackWaveTimer(() => {
      if (myGen !== _activeWaveGen) return;
      _removeActiveCrests();
      if (_activeModuleCleanup) {
        const fn = _activeModuleCleanup;
        _activeModuleCleanup = null;
        try { fn(); } catch {}
      }
    }, duration + 240);
  }


  const LOGO_FILE = "studio-logo.png";
  const LOGO_SRC = "./studio-logo.png?v=61";

  const MAX_SAVED_STICKIES = 256;
  const MAX_PINNED_STICKIES = 3;
  const MAX_KEPT_STICKIES = MAX_SAVED_STICKIES;
  const MAX_KEPT_STICKIES_MOBILE = MAX_SAVED_STICKIES;
  const MAX_KEPT_STICKIES_DESKTOP = MAX_SAVED_STICKIES;

  function normalizePinnedIds(ids, activeStickies, maxCap) {
    const cap = Number.isFinite(maxCap) && maxCap > 0 ? maxCap : MAX_PINNED_STICKIES;
    if (!Array.isArray(ids)) return [];
    const valid = new Set(Array.isArray(activeStickies) ? activeStickies.map(s => s && s.id).filter(Boolean) : []);
    const seen = new Set();
    const out = [];
    for (let i = 0; i < ids.length; i++) {
      const id = String(ids[i] || "").trim();
      if (!id || seen.has(id)) continue;
      if (valid.size > 0 && !valid.has(id)) continue;
      seen.add(id);
      out.push(id);
      if (out.length >= cap) break;
    }
    return out;
  }

  function animateStickyFallOff(el, onDone) {
    if (!el) { if (typeof onDone === "function") onDone(); return; }
    el.classList.remove("is-swap-wiggle");
    el.classList.add("is-falling-off");
    setTimeout(() => {
      if (typeof onDone === "function") onDone();
    }, 160);
  }
  function getKeptCap() {
    return MAX_KEPT_STICKIES;
  }

  function formatCalendarDateLabel(dateKey, nowDate) {
    if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey || "";
    const parts = dateKey.split("-").map(Number);
    const target = new Date(parts[0], parts[1] - 1, parts[2]);
    const now = nowDate instanceof Date ? nowDate : new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
    const md = target.toLocaleDateString([], { month: "short", day: "numeric" });
    if (diffDays === 0) return `Today · ${md}`;
    if (diffDays === 1) return `Tomorrow · ${md}`;
    if (diffDays === -1) return `Yesterday · ${md}`;
    const wd = target.toLocaleDateString([], { weekday: "short" });
    return `${wd}, ${md}`;
  }

  function formatStickyShortTime(ts, nowMs) {
    const t = parseTs(ts);
    if (!t) return "";
    const d = new Date(t);
    const now = new Date(Number.isFinite(nowMs) ? nowMs : Date.now());
    const sameDay = d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    const timeStr = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (sameDay) return timeStr;
    const dateStr = d.toLocaleDateString([], { month: "short", day: "numeric" });
    return `${dateStr}, ${timeStr}`;
  }

  function formatStickyTimestamps(createdAt, updatedAt, nowMs) {
    const c = parseTs(createdAt);
    const u = parseTs(updatedAt);
    if (!c && !u) return "";
    const madeTs = c || u;
    const updTs = u || c;
    const madeStr = formatStickyShortTime(madeTs, nowMs);
    if (!madeStr) return "";
    if (updTs > madeTs && (updTs - madeTs) >= 60000) {
      return `Made ${madeStr} · Updated ${formatStickyShortTime(updTs, nowMs)}`;
    }
    return `Made ${madeStr}`;
  }

  function formatStickyTileTimer(item, nowMs) {
    if (!item || item.keep) return "";
    const exp = parseTs(item.expiresAt);
    if (!exp) return "";
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    const remMs = exp - now;
    if (remMs <= 0) return "Exp";
    const totalMin = Math.ceil(remMs / 60000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
    return `${Math.max(1, m)}m`;
  }

  function buildLocalStickySummary(text, maxChars) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    const limit = Number.isFinite(maxChars) && maxChars > 8 ? maxChars : 26;
    if (!clean) return "";
    if (clean.length <= limit) return clean;
    const stripped = clean
      .replace(/^(?:please|remember to|don'?t forget to|need to|make sure to|note:?|todo:?)\s+/i, "")
      .trim();
    const base = stripped.length >= 6 ? stripped : clean;
    if (base.length <= limit) return base;
    const words = base.split(" ");
    let out = "";
    for (let i = 0; i < words.length; i++) {
      const next = out ? `${out} ${words[i]}` : words[i];
      if (next.length > limit - 1) break;
      out = next;
    }
    if (!out) out = base.slice(0, limit - 1).trim();
    return out.replace(/[.,;:!?\-]+$/, "") + "…";
  }

  function sortStickiesList(arr) {
    return arr.sort((a, b) => {
      const ao = (typeof a.sortOrder === "number" && Number.isFinite(a.sortOrder)) ? a.sortOrder : null;
      const bo = (typeof b.sortOrder === "number" && Number.isFinite(b.sortOrder)) ? b.sortOrder : null;
      if (ao !== null && bo !== null && ao !== bo) return ao - bo;
      if (ao !== null && bo === null) return 1;
      if (ao === null && bo !== null) return -1;
      return (b.updatedAt - a.updatedAt) || (b.createdAt - a.createdAt);
    });
  }

  function reorderStickiesByIds(arr, orderedIds) {
    if (!Array.isArray(arr) || !Array.isArray(orderedIds) || !orderedIds.length) return arr || [];
    const byId = new Map();
    arr.forEach((item) => { if (item && item.id) byId.set(item.id, item); });
    const next = [];
    orderedIds.forEach((id) => {
      const item = byId.get(id);
      if (item) {
        next.push({ ...item, sortOrder: next.length });
        byId.delete(id);
      }
    });
    byId.forEach((item) => {
      next.push({ ...item, sortOrder: next.length });
    });
    return next;
  }

  function normalizeKeptStickyEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = String(raw.id || "").trim();
    const photo = sanitizeStickyPhoto(raw.photo || raw.imageData);
    const audio = sanitizeStickyAudio(raw.audio || raw.audioData);
    const rawDur = Number(raw.audioDuration);
    const audioDuration = audio && Number.isFinite(rawDur)
      ? Math.round(Math.max(0, Math.min(MAX_VOICE_SECONDS, rawDur)) * 10) / 10
      : 0;
    const waveform = audio ? normalizeStickyWaveform(raw.waveform, VOICE_WAVEFORM_BARS) : [];
    const maxChars = photo ? STICKY_PHOTO_MAX_CHARS : STICKY_MAX_CHARS;
    const text = clampText(raw.text, maxChars);
    if (!id || (!text.trim() && !photo && !audio)) return null;
    const createdAt = parseTs(raw.createdAt);
    const updatedAt = parseTs(raw.updatedAt) || createdAt || 0;
    const rawExp = parseTs(raw.expiresAt);
    const keep = raw.keep === undefined ? !(rawExp > 0) : Boolean(raw.keep);
    let durationHours = Number(raw.durationHours);
    if (!STICKY_ALLOWED_HOURS.includes(durationHours)) {
      if (!keep && createdAt > 0 && rawExp > createdAt) {
        const hrs = Math.round((rawExp - createdAt) / 3600000);
        if (hrs <= 4) durationHours = 2;
        else if (hrs <= 16) durationHours = 12;
        else durationHours = 24;
      } else {
        durationHours = STICKY_DEFAULT_HOURS;
      }
    }
    const expiresAt = keep ? 0 : (rawExp > 0 ? rawExp : 0);
    const summary = (typeof raw.summary === "string" && raw.summary.trim())
      ? raw.summary.replace(/\s+/g, " ").trim().slice(0, 40)
      : "";
    const sortOrder = (typeof raw.sortOrder === "number" && Number.isFinite(raw.sortOrder))
      ? raw.sortOrder
      : null;
    const entry = {
      id,
      text,
      createdAt: createdAt || updatedAt,
      updatedAt,
      keep,
      durationHours,
      expiresAt,
    };
    if (photo) {
      entry.photo = photo;
      const crop = normalizePhotoCrop(raw.photoCrop);
      if (crop) entry.photoCrop = crop;
      const pSum = (typeof raw.photoSummary === "string" && raw.photoSummary.trim())
        ? raw.photoSummary.replace(/\s+/g, " ").trim().slice(0, 40)
        : "";
      if (pSum) entry.photoSummary = pSum;
    }
    if (audio) {
      entry.audio = audio;
      entry.audioDuration = audioDuration;
      if (waveform.length) entry.waveform = waveform;
    }
    if (summary) entry.summary = summary;
    if (sortOrder !== null) entry.sortOrder = sortOrder;
    return entry;
  }

  function pruneExpiredStickies(arr, nowMs) {
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    const active = [];
    const expiredIds = [];
    if (!Array.isArray(arr)) return { active, expiredIds };
    for (let i = 0; i < arr.length; i++) {
      const entry = normalizeKeptStickyEntry(arr[i]);
      if (!entry) continue;
      if (!entry.keep && entry.expiresAt > 0 && now >= entry.expiresAt) {
        expiredIds.push(entry.id);
      } else {
        active.push(entry);
      }
    }
    return { active, expiredIds };
  }

  function normalizeKeptStickies(arr, maxCap, options) {
    const cap = Number.isFinite(maxCap) && maxCap > 0 ? maxCap : MAX_KEPT_STICKIES_DESKTOP;
    const opts = options || {};
    const prune = opts.pruneExpired !== false;
    const now = Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
    if (!Array.isArray(arr)) return [];
    const byId = new Map();
    for (let i = 0; i < arr.length; i++) {
      const entry = normalizeKeptStickyEntry(arr[i]);
      if (!entry) continue;
      if (prune && !entry.keep && entry.expiresAt > 0 && now >= entry.expiresAt) continue;
      const prev = byId.get(entry.id);
      if (!prev || entry.updatedAt >= prev.updatedAt) {
        byId.set(entry.id, entry);
      }
    }
    // bak89/bak110: collapse true duplicate entries sharing identical createdAt (>0), exact text, and photo fingerprint
    const bySig = new Map();
    for (const entry of byId.values()) {
      const cTs = Number(entry.createdAt) > 0 ? Number(entry.createdAt) : 0;
      const tNorm = String(entry.text || "").trim();
      const photo = sanitizeStickyPhoto(entry.photo);
      const pSig = photo ? `${photo.length}:${photo.slice(-24)}` : "";
      const audio = sanitizeStickyAudio(entry.audio);
      const aSig = audio ? `${audio.length}:${audio.slice(-24)}` : "";
      if (!cTs || (!tNorm && !pSig && !aSig)) {
        bySig.set("id:" + entry.id, entry);
        continue;
      }
      const sig = `${cTs}|${tNorm}|${pSig}|${aSig}`;
      const prev = bySig.get(sig);
      if (!prev || Number(entry.updatedAt || 0) >= Number(prev.updatedAt || 0)) {
        bySig.set(sig, entry);
      }
    }
    return sortStickiesList(Array.from(bySig.values())).slice(0, cap);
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
    return sortStickiesList(Array.from(map.values())).slice(0, cap);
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
        ? "0 18px 34px rgba(7, 7, 7, 0.22)"
        : "0 18px 34px rgba(0, 0, 0, 0.52), 0 0 18px rgba(255, 177, 0, 0.18)";
      const restShadow = csTarget.boxShadow && csTarget.boxShadow !== "none" ? csTarget.boxShadow : "0 4px 12px rgba(0, 0, 0,0.12)";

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

  function computeStickyRotation(id, fallbackIdx) {
    const seed = String(id || `sticky-${fallbackIdx || 0}`);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    const sign = (h & 1) === 0 ? -1 : 1;
    const norm = ((h >>> 1) % 1000) / 1000;
    const mag = 0.3 + norm * 3.0; // 0.3deg .. 3.3deg
    return Number((sign * mag).toFixed(2));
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
      const hasPhoto = Boolean(sanitizeStickyPhoto(item.photo));
      const hasAudio = Boolean(sanitizeStickyAudio(item.audio));
      btn.type = "button";
      btn.className = "studio-wb-kept-card" + (hasPhoto ? " has-photo" : "") + (hasAudio ? " has-audio" : "") + (isActive ? " is-active" : "") + (isDesktopOnly ? " is-desktop-only" : "") + (opts.isSwapping ? " is-swap-wiggle" : "");
      btn.setAttribute("role", "listitem");
      btn.setAttribute("data-kept-id", item.id);
      const stickyRot = computeStickyRotation(item.id, idx);
      btn.style.setProperty("--sticky-rot", `${stickyRot}deg`);
      if (isDesktopOnly) btn.setAttribute("data-desktop-only", "true");
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      const timerLabel = formatStickyTileTimer(item);
      if (timerLabel) btn.setAttribute("data-timed", "true");
      const labelText = (item.text && item.text.trim()) ? item.text.trim() : (hasPhoto ? "Photo sticky" : (hasAudio ? `Voice sticky (${formatVoiceDuration(item.audioDuration)})` : ""));
      const ariaBase = timerLabel ? `Sticky (${timerLabel} left): ${labelText}` : `Kept sticky: ${labelText}`;
      btn.setAttribute("aria-label", isDesktopOnly ? `Kept sticky (Desktop only): ${labelText}` : ariaBase);

      if (hasPhoto) {
        const frame = document.createElement("span");
        frame.className = "studio-wb-kept-polaroid-imgwrap";
        const img = document.createElement("img");
        img.className = "studio-wb-kept-photo";
        img.src = sanitizeStickyPhoto(item.photo);
        img.alt = "";
        img.draggable = false;
        applyPhotoCropStyle(img, item.photoCrop);
        frame.appendChild(img);
        btn.appendChild(frame);
        const capText = (item.photoSummary && item.photoSummary.trim())
          ? item.photoSummary.trim()
          : ((item.summary && item.summary.trim()) ? item.summary.trim() : buildLocalStickySummary(item.text || ""));
        const cap = document.createElement("span");
        cap.className = "studio-wb-kept-polaroid-cap";
        cap.textContent = capText;
        btn.appendChild(cap);
      } else if (hasAudio && !(item.text && item.text.trim())) {
        const vBadge = document.createElement("span");
        vBadge.className = "studio-wb-kept-voice";
        vBadge.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/></svg>';
        const durSpan = document.createElement("span");
        durSpan.className = "studio-wb-kept-voice-dur";
        durSpan.textContent = formatVoiceDuration(item.audioDuration);
        vBadge.appendChild(durSpan);
        btn.appendChild(vBadge);
      } else {
        const span = document.createElement("span");
        span.className = "studio-wb-kept-preview";
        const displayText = (item.summary && item.summary.trim()) ? item.summary.trim() : buildLocalStickySummary(item.text);
        span.textContent = displayText;
        btn.appendChild(span);
      }

      if (timerLabel) {
        const tBadge = document.createElement("span");
        tBadge.className = "studio-wb-kept-timer";
        tBadge.textContent = timerLabel;
        tBadge.setAttribute("aria-hidden", "true");
        btn.appendChild(tBadge);
      }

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
          const jr = Number(containerEl.dataset.justReordered || 0);
          if (jr && (Date.now() - jr) < 350) return;
          animateKeptStickyPullOff(btn, item);
          if (opts.isSwapping) { onSelect(item, btn); return; }
          onSelect(item, btn);
        });
      }
      containerEl.appendChild(btn);
    });

    if (typeof opts.onReorder === "function" && list.length > 1) {
      let dragState = null;
      const cancelHold = () => {
        if (dragState && dragState.timer) { clearTimeout(dragState.timer); dragState.timer = null; }
      };
      const finishDrag = (commit) => {
        if (!dragState) return;
        cancelHold();
        const { el, active } = dragState;
        if (active) {
          el.classList.remove("is-dragging");
          containerEl.classList.remove("is-reordering");
          containerEl.dataset.justReordered = String(Date.now());
          if (commit) {
            const ids = Array.from(containerEl.querySelectorAll(".studio-wb-kept-card[data-kept-id]"))
              .map(n => n.getAttribute("data-kept-id"))
              .filter(Boolean);
            opts.onReorder(ids);
          }
        }
        dragState = null;
      };
      containerEl.onpointerdown = (e) => {
        if (opts.isSwapping) return;
        if (e.button !== undefined && e.button !== 0) return;
        const card = e.target && e.target.closest ? e.target.closest(".studio-wb-kept-card[data-kept-id]") : null;
        if (!card || (e.target.closest && e.target.closest(".studio-wb-kept-pin"))) return;
        dragState = { el: card, startX: e.clientX, startY: e.clientY, pointerId: e.pointerId, active: false, timer: null };
        dragState.timer = setTimeout(() => {
          if (!dragState) return;
          dragState.active = true;
          dragState.el.classList.add("is-dragging");
          containerEl.classList.add("is-reordering");
          try { dragState.el.setPointerCapture(dragState.pointerId); } catch {}
          if (navigator.vibrate) { try { navigator.vibrate(12); } catch {} }
        }, 280);
      };
      containerEl.onpointermove = (e) => {
        if (!dragState) return;
        if (!dragState.active) {
          if (Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > 8) {
            cancelHold();
            dragState = null;
          }
          return;
        }
        e.preventDefault();
        const cards = Array.from(containerEl.querySelectorAll(".studio-wb-kept-card[data-kept-id]"));
        for (let i = 0; i < cards.length; i++) {
          const other = cards[i];
          if (other === dragState.el) continue;
          const r = other.getBoundingClientRect();
          if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - 16 && e.clientY <= r.bottom + 16) {
            const after = e.clientX > (r.left + r.width / 2);
            if (after) {
              if (other.nextSibling !== dragState.el) containerEl.insertBefore(dragState.el, other.nextSibling);
            } else {
              if (other.previousSibling !== dragState.el) containerEl.insertBefore(dragState.el, other);
            }
            break;
          }
        }
      };
      containerEl.onpointerup = () => finishDrag(true);
      containerEl.onpointercancel = () => finishDrag(false);
    }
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

  /* ── bak72: Shared Feed Headlines Modal (clickable FEED badge) ── */
  const FRIENDLY_FEED_HOSTS = {
    "mail.google.com": "Gmail",
    "drive.google.com": "Google Drive",
    "calendar.google.com": "Google Calendar",
    "docs.google.com": "Google Docs",
    "sheets.google.com": "Google Sheets",
    "slides.google.com": "Google Slides",
    "youtube.com": "YouTube",
    "youtu.be": "YouTube",
    "reddit.com": "Reddit",
    "x.com": "X",
    "twitter.com": "X"
  };

  function deriveFeedSource(item) {
    if (!item) return "";
    if (typeof item.source === "string" && item.source.trim()) return item.source.trim();
    const rawUrl = typeof item.url === "string" ? item.url.trim() : "";
    if (!rawUrl) return "";
    try {
      const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
      return FRIENDLY_FEED_HOSTS[host] || host;
    } catch (_) {
      return "";
    }
  }

  function isSafeHttpUrl(url) {
    if (typeof url !== "string") return false;
    const t = url.trim();
    return /^https?:\/\//i.test(t);
  }

  let _feedModalState = { items: [], activeTag: "ALL", keyBound: false };

  function ensureFeedModalDom() {
    let backdrop = document.getElementById("studioFeedListBackdrop");
    if (backdrop) return backdrop;
    backdrop = document.createElement("div");
    backdrop.id = "studioFeedListBackdrop";
    backdrop.className = "studio-feed-backdrop hidden";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "studioFeedModalTitle");
    backdrop.innerHTML = `
      <div class="studio-feed-card" id="studioFeedModalCard">
        <div class="studio-feed-head">
          <div class="studio-feed-title-wrap">
            <span class="studio-feed-live-dot" aria-hidden="true"></span>
            <h2 class="studio-feed-title" id="studioFeedModalTitle">Feed</h2>
            <span class="studio-feed-count" id="studioFeedCount">0</span>
          </div>
          <button type="button" class="studio-feed-close" id="btnCloseStudioFeedModal" aria-label="Close feed headlines">×</button>
        </div>
        <div class="studio-feed-filters hidden" id="studioFeedFilters" role="tablist" aria-label="Filter feed by tag"></div>
        <div class="studio-feed-list" id="studioFeedList" role="list"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeFeedModal();
    });
    backdrop.querySelector("#btnCloseStudioFeedModal")?.addEventListener("click", () => closeFeedModal());
    backdrop.querySelector("#studioFeedFilters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-feed-filter-tag]");
      if (!btn) return;
      _feedModalState.activeTag = btn.dataset.feedFilterTag || "ALL";
      renderFeedModalList();
    });
    backdrop.querySelector("#studioFeedList")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-feed-save-idx]");
      if (!btn || btn.disabled) return;
      const idx = Number(btn.dataset.feedSaveIdx);
      const item = (_feedModalState.items || [])[idx];
      if (!item || typeof _feedModalState.onSave !== "function") return;
      const ok = _feedModalState.onSave(item);
      if (ok !== false) {
        btn.textContent = "Saved ✓";
        btn.classList.add("is-saved");
        btn.disabled = true;
      }
    });
    if (!_feedModalState.keyBound) {
      _feedModalState.keyBound = true;
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && isFeedModalOpen()) closeFeedModal();
      });
    }
    return backdrop;
  }

  function renderFeedModalList() {
    const backdrop = ensureFeedModalDom();
    const listEl = backdrop.querySelector("#studioFeedList");
    const countEl = backdrop.querySelector("#studioFeedCount");
    const filtersEl = backdrop.querySelector("#studioFeedFilters");
    const allItems = _feedModalState.items || [];

    const tags = [];
    const seen = new Set();
    for (const h of allItems) {
      const t = String(h.tag || "NEWS").trim().toUpperCase();
      if (t && !seen.has(t)) {
        seen.add(t);
        tags.push(t);
      }
    }
    if (filtersEl) {
      if (tags.length >= 2) {
        filtersEl.classList.remove("hidden");
        const chips = ["ALL", ...tags];
        filtersEl.innerHTML = chips.map((t) => {
          const active = _feedModalState.activeTag === t;
          const label = t === "ALL" ? "All" : t;
          return `<button type="button" class="studio-feed-filter-chip${active ? " is-active" : ""}" data-feed-filter-tag="${escapeHtml(t)}" role="tab" aria-selected="${active ? "true" : "false"}">${escapeHtml(label)}</button>`;
        }).join("");
      } else {
        filtersEl.classList.add("hidden");
        filtersEl.innerHTML = "";
        _feedModalState.activeTag = "ALL";
      }
    }

    const filtered = _feedModalState.activeTag === "ALL"
      ? allItems
      : allItems.filter((h) => String(h.tag || "NEWS").trim().toUpperCase() === _feedModalState.activeTag);

    if (countEl) countEl.textContent = String(filtered.length);
    if (!listEl) return;

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="studio-feed-empty">No headlines loaded yet. Connect Drive or check your Private Feed URL in Sync, then refresh.</div>`;
      return;
    }

    listEl.innerHTML = filtered.map((h) => {
      const tag = String(h.tag || "NEWS").trim().toUpperCase();
      const tagCls = `tag-${tag.toLowerCase().replace(/[^a-z0-9-]/g, "")}`;
      const text = String(h.text || h.title || "").trim();
      const detail = String(h.detail || h.summary || "").trim();
      const showDetail = Boolean(detail && detail !== text);
      const url = typeof h.url === "string" ? h.url.trim() : "";
      const safeUrl = isSafeHttpUrl(url);
      const source = deriveFeedSource(h);

      const sourceHtml = source
        ? (safeUrl
            ? `<a class="studio-feed-source is-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source)} <span aria-hidden="true">↗</span></a>`
            : `<span class="studio-feed-source">${escapeHtml(source)}</span>`)
        : (safeUrl
            ? `<a class="studio-feed-source is-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Open source <span aria-hidden="true">↗</span></a>`
            : `<span class="studio-feed-source is-muted">No source link</span>`);

      const headlineHtml = safeUrl
        ? `<a class="studio-feed-item-title is-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(text)}</a>`
        : `<div class="studio-feed-item-title">${escapeHtml(text)}</div>`;

      const isSaved = (typeof _feedModalState.isSaved === "function") ? Boolean(_feedModalState.isSaved(h)) : false;
      const saveBtnHtml = (typeof _feedModalState.onSave === "function")
        ? `<button type="button" class="studio-feed-save-btn${isSaved ? " is-saved" : ""}" data-feed-save-idx="${allItems.indexOf(h)}" ${isSaved ? "disabled" : ""}>${isSaved ? "Saved ✓" : "Save to My Tasks"}</button>`
        : "";

      return `<article class="studio-feed-item" role="listitem">
        <div class="studio-feed-item-top">
          <span class="studio-feed-tag ${escapeHtml(tagCls)}">${escapeHtml(tag)}</span>
          ${sourceHtml}
        </div>
        ${headlineHtml}
        ${showDetail ? `<p class="studio-feed-item-detail">${escapeHtml(detail)}</p>` : ""}
        ${saveBtnHtml ? `<div class="studio-feed-item-actions">${saveBtnHtml}</div>` : ""}
      </article>`;
    }).join("");
  }

  function openFeedModal(headlines, opts) {
    const clean = (Array.isArray(headlines) ? headlines : [])
      .filter((h) => h && (h.text || h.title));
    _feedModalState.items = clean;
    _feedModalState.activeTag = "ALL";
    _feedModalState.onSave = (opts && typeof opts.onSave === "function") ? opts.onSave : _feedModalState.defaultOnSave || null;
    _feedModalState.isSaved = (opts && typeof opts.isSaved === "function") ? opts.isSaved : _feedModalState.defaultIsSaved || null;
    const backdrop = ensureFeedModalDom();
    renderFeedModalList();
    backdrop.classList.remove("hidden");
  }
  function setFeedSaveHandlers(handlers) {
    _feedModalState.defaultOnSave = (handlers && typeof handlers.onSave === "function") ? handlers.onSave : null;
    _feedModalState.defaultIsSaved = (handlers && typeof handlers.isSaved === "function") ? handlers.isSaved : null;
  }

  function closeFeedModal() {
    document.getElementById("studioFeedListBackdrop")?.classList.add("hidden");
  }

  function isFeedModalOpen() {
    const el = document.getElementById("studioFeedListBackdrop");
    return Boolean(el && !el.classList.contains("hidden"));
  }


  function pulseEl(el, cls = "studio-tactile-pop", ms = 260) {
    if (!el || !el.classList) return;
    el.classList.remove(cls);
    // force reflow so repeated taps re-trigger cleanly
    void el.offsetWidth;
    el.classList.add(cls);
    if (el._pulseTimer) clearTimeout(el._pulseTimer);
    el._pulseTimer = setTimeout(() => {
      el.classList.remove(cls);
      el._pulseTimer = null;
    }, ms);
  }

  function flashCopyBtn(el, ms = 900) {
    if (!el || !el.classList) return;
    el.classList.add("studio-copy-flash");
    if (el._copyFlashTimer) clearTimeout(el._copyFlashTimer);
    el._copyFlashTimer = setTimeout(() => {
      el.classList.remove("studio-copy-flash");
      el._copyFlashTimer = null;
    }, ms);
  }


  /**
   * Shared touch-only condense-and-launch pull-to-refresh engine (bak99).
   * Strictly ignores mouse wheel scrolling and gates on scrollY === 0.
   * Phase 1 (0 -> 0.68): Straight horizontal blue-yellow-blue bar shortens
   *   symmetrically into a crisp circular dot (zero downward bowing).
   * Phase 2 (0.68 -> 1.0+): Condensed dot pulls straight downward with elastic
   *   resistance and brightens/scales slightly (1.08) once armed past threshold.
   * Phase 3 (release >= threshold): Dot rockets straight upward off the top
   *   edge (~250ms, cubic-bezier(0.32, 0, 0.2, 1)) while firing onRefresh.
   */
  function createSlingshotPtr(options) {
    const opts = options || {};
    const threshold = Number(opts.threshold) || 100;
    const slop = Number(opts.slop) || 8;
    const maxDrop = Math.max(24, Number(opts.maxSag) || 44);
    const getTopOffset = typeof opts.getTopOffset === "function" ? opts.getTopOffset : () => 0;
    const isBlocked = typeof opts.isBlocked === "function" ? opts.isBlocked : () => false;
    const onRefresh = typeof opts.onRefresh === "function" ? opts.onRefresh : () => {};
    const reloadDelayMs = Number.isFinite(opts.reloadDelayMs) ? opts.reloadDelayMs : 0;

    const CONDENSE_END = 0.68;
    const DOT_SIZE = 16;
    const BASE_Y = 10;
    const BAR_BASE_H = 5;
    const BAR_CONDENSE_H = 12;

    const host = document.createElement("div");
    host.className = "studio-ptr-overlay";
    host.setAttribute("aria-hidden", "true");
    host.innerHTML =
      `<div class="studio-ptr-bar"></div>` +
      `<div class="studio-ptr-ball"></div>`;
    document.body.appendChild(host);

    const barEl = host.querySelector(".studio-ptr-bar");
    const ballEl = host.querySelector(".studio-ptr-ball");

    let armed = false;
    let engaged = false;
    let busy = false;
    let startX = 0;
    let startY = 0;
    let currentDy = 0;
    let currentProgress = 0;
    let currentBarW = 0;
    let currentBarH = BAR_BASE_H;
    let currentBallY = BASE_Y;
    let phase = "idle"; // idle | condensing | pulling | armed | launching | canceling
    let t1 = 0, t2 = 0, rafCancel = 0;

    function getMaxBarWidth() {
      const w = (host && host.clientWidth) || (typeof window !== "undefined" ? window.innerWidth : 0) || 400;
      return Math.max(140, Math.round(w * 0.92));
    }

    function clearTimers() {
      if (t1) { clearTimeout(t1); t1 = 0; }
      if (t2) { clearTimeout(t2); t2 = 0; }
      if (rafCancel) { cancelAnimationFrame(rafCancel); rafCancel = 0; }
    }

    function syncTop() {
      const topPx = Math.max(0, Math.round(Number(getTopOffset()) || 0));
      host.style.setProperty("--ptr-top", topPx + "px");
    }

    function applyVisuals(barW, barH, barOpacity, ballY, ballOpacity, ballScale) {
      currentBarW = Math.round(barW * 10) / 10;
      currentBarH = Math.round(barH * 10) / 10;
      currentBallY = Math.round(ballY * 10) / 10;
      host.style.setProperty("--ptr-bar-w", currentBarW + "px");
      host.style.setProperty("--ptr-bar-h", currentBarH + "px");
      host.style.setProperty("--ptr-bar-opacity", String(Math.max(0, Math.min(1, Math.round(barOpacity * 100) / 100))));
      host.style.setProperty("--ptr-ball-y", currentBallY + "px");
      host.style.setProperty("--ptr-ball-opacity", String(Math.max(0, Math.min(1, Math.round(ballOpacity * 100) / 100))));
      host.style.setProperty("--ptr-ball-scale", String(Math.round(ballScale * 1000) / 1000));
    }

    function isAtTop() {
      return (window.scrollY || 0) <= 0 && (document.documentElement.scrollTop || 0) <= 0;
    }

    function resetAll() {
      clearTimers();
      armed = false;
      engaged = false;
      busy = false;
      currentDy = 0;
      currentProgress = 0;
      phase = "idle";
      host.classList.remove("is-condensing", "is-pulling", "is-armed", "is-launching", "is-canceling");
      applyVisuals(getMaxBarWidth(), BAR_BASE_H, 1, BASE_Y, 0, 0.72);
    }

    function updatePull(dy) {
      const safeDy = Math.max(0, dy);
      currentDy = safeDy;
      const progress = safeDy / threshold;
      currentProgress = progress;
      const maxBarW = getMaxBarWidth();

      if (progress < CONDENSE_END) {
        // Phase 1: Straight horizontal bar shortens symmetrically into the dot (zero Y bow)
        const t = Math.min(1, progress / CONDENSE_END);
        const e = Math.sin(t * (Math.PI / 2));
        const barW = Math.max(DOT_SIZE, maxBarW * (1 - e) + DOT_SIZE * e);
        const barH = BAR_BASE_H + (BAR_CONDENSE_H - BAR_BASE_H) * e;
        // Crossfade dot in softly right as bar finishes condensing
        const cross = t > 0.86 ? (t - 0.86) / 0.14 : 0;
        const barOpacity = 1 - cross * 0.85;
        const ballOpacity = cross;
        const ballScale = 0.78 + 0.22 * cross;
        applyVisuals(barW, barH, barOpacity, BASE_Y, ballOpacity, ballScale);
        phase = "condensing";
        host.classList.add("is-condensing", "is-pulling");
        host.classList.remove("is-armed", "is-canceling");
      } else {
        // Phase 2: Condensed dot moves straight downward with smooth elastic resistance
        const pullNorm = Math.min(1, (progress - CONDENSE_END) / (1 - CONDENSE_END));
        const pullEased = 1 - Math.pow(1 - pullNorm, 2.0);
        const over = Math.max(0, safeDy - threshold);
        const overRatio = over > 0 ? (1 - Math.exp(-over / 80)) : 0;
        const ballY = BASE_Y + pullEased * (maxDrop - BASE_Y) + overRatio * 14;
        const isReady = safeDy >= threshold;
        applyVisuals(DOT_SIZE, BAR_CONDENSE_H, 0, ballY, 1, isReady ? 1.08 : 1);
        phase = isReady ? "armed" : "pulling";
        host.classList.remove("is-condensing", "is-canceling");
        host.classList.add("is-pulling");
        host.classList.toggle("is-armed", isReady);
      }
    }

    function springCancel() {
      const fromBallY = currentBallY;
      const fromBarW = currentBarW;
      const fromBarH = currentBarH;
      const fromProgress = currentProgress;
      const maxBarW = getMaxBarWidth();
      armed = false;
      engaged = false;
      if (busy) return;
      if (fromProgress <= 0.01 && fromBallY <= BASE_Y + 0.5) {
        resetAll();
        return;
      }
      clearTimers();
      phase = "canceling";
      host.classList.remove("is-condensing", "is-pulling", "is-armed");
      host.classList.add("is-canceling");
      const start = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      const dur = fromBallY > BASE_Y + 0.5 ? 250 : 190;
      function step(now) {
        const cur = now || ((typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now());
        const p = Math.min(1, (cur - start) / dur);
        const easeOut = 1 - Math.pow(1 - p, 2.5);
        if (fromBallY > BASE_Y + 0.5) {
          if (p < 0.6) {
            const tp = p / 0.6;
            const te = 1 - Math.pow(1 - tp, 2.2);
            const y = fromBallY + (BASE_Y - fromBallY) * te;
            applyVisuals(DOT_SIZE, BAR_CONDENSE_H, 0, y, 1, 1 - 0.08 * te);
          } else {
            const ep = (p - 0.6) / 0.4;
            const ee = 1 - Math.pow(1 - ep, 1.8);
            const w = DOT_SIZE + (maxBarW * 0.55 - DOT_SIZE) * ee;
            const h = BAR_CONDENSE_H + (BAR_BASE_H - BAR_CONDENSE_H) * ee;
            applyVisuals(w, h, (1 - ee) * 0.9, BASE_Y, 1 - ee, 0.78);
          }
        } else {
          const w = fromBarW + (maxBarW - fromBarW) * easeOut;
          const h = fromBarH + (BAR_BASE_H - fromBarH) * easeOut;
          applyVisuals(w, h, 1 - easeOut, BASE_Y, 0, 0.72);
        }
        if (p < 1) {
          rafCancel = requestAnimationFrame(step);
        } else {
          resetAll();
        }
      }
      rafCancel = requestAnimationFrame(step);
    }

    function launchBall() {
      clearTimers();
      armed = false;
      engaged = false;
      busy = true;
      const launchY = Math.max(BASE_Y + 4, currentBallY);
      applyVisuals(DOT_SIZE, BAR_CONDENSE_H, 0, launchY, 1, 1.08);
      host.classList.remove("is-condensing", "is-pulling", "is-armed", "is-canceling");
      void host.offsetWidth;
      phase = "launching";
      host.classList.add("is-launching");

      if (reloadDelayMs <= 0) {
        try { onRefresh(); } catch {}
      }

      t1 = setTimeout(() => {
        if (reloadDelayMs > 0) {
          try { onRefresh(); } catch {}
        }
      }, Math.max(255, reloadDelayMs));

      t2 = setTimeout(() => {
        resetAll();
      }, Math.max(290, reloadDelayMs + 20));
    }

    function onTouchStart(e) {
      if (busy || !e.touches || e.touches.length !== 1) return;
      if (!isAtTop() || isBlocked(e.target)) {
        armed = false;
        return;
      }
      clearTimers();
      syncTop();
      armed = true;
      engaged = false;
      currentDy = 0;
      currentProgress = 0;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }

    function onTouchMove(e) {
      if (!armed || busy || !e.touches || e.touches.length !== 1) return;
      if (!isAtTop() && !engaged) {
        springCancel();
        return;
      }
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!engaged) {
        if (Math.abs(dx) < slop && Math.abs(dy) < slop) return;
        if (dy <= 0 || dy <= Math.abs(dx) * 1.35) {
          springCancel();
          return;
        }
        engaged = true;
      }
      updatePull(Math.max(0, dy));
    }

    function onTouchEnd() {
      if (!armed) return;
      if (engaged && currentDy >= threshold && !busy) {
        launchBall();
      } else {
        springCancel();
      }
    }

    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: true });
    document.addEventListener("touchend", onTouchEnd, { passive: true });
    document.addEventListener("touchcancel", springCancel, { passive: true });
    window.addEventListener("resize", syncTop, { passive: true });
    syncTop();
    resetAll();

    return {
      isEngaged: () => engaged,
      isReady: () => host.classList.contains("is-armed"),
      isRefreshing: () => busy,
      getPhase: () => phase,
      getSag: () => 0,
      getProgress: () => currentProgress,
      getBarWidthPx: () => currentBarW,
      getBarHeightPx: () => currentBarH,
      getBallY: () => currentBallY,
      getBarEl: () => barEl,
      getBallEl: () => ballEl,
      getHostEl: () => host,
      reset: resetAll,
    };
  }

  /**
   * Shared tombstone check & two-way LWW goals/tasks merge engine (bak100).
   * Preserves all Desktop project goals and tasks, never wipes local tasks
   * when given legacy summary-only goal objects, and filters tombstoned IDs.
   */
  function isTombstoned(item, deletedIds) {
    if (!item || !item.id || !deletedIds || typeof deletedIds !== "object") return false;
    const delIso = deletedIds[String(item.id)];
    if (!delIso) return false;
    const delTs = Date.parse(delIso) || 0;
    const itemTs = Date.parse(item.updatedAt || item.createdAt || 0) || 0;
    return delTs >= itemTs;
  }

  function normalizeGoalTask(raw, fallbackTs) {
    if (!raw || typeof raw !== "object") return null;
    const id = String(raw.id || "").trim();
    const text = String(raw.text != null ? raw.text : (raw.title != null ? raw.title : "")).trim();
    if (!id || !text) return null;
  
  // bak130: Toggle html.is-tab-hidden so CSS animations pause in background tabs
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    const _syncTabHidden = () => {
      try { document.documentElement.classList.toggle("is-tab-hidden", Boolean(document.hidden)); } catch {}
    };
    _syncTabHidden();
    document.addEventListener("visibilitychange", _syncTabHidden, { passive: true });
  }

  return {
      id,
      text: text.slice(0, 200),
      done: Boolean(raw.done),
      updatedAt: String(raw.updatedAt || fallbackTs || new Date().toISOString())
    };
  }

  function mergeGoals(localGoals, remoteGoals, deletedIds) {
    const del = (deletedIds && typeof deletedIds === "object" && !Array.isArray(deletedIds)) ? deletedIds : {};
    const out = new Map();
    const order = [];

    function upsertGoal(g, isRemote) {
      if (!g || typeof g !== "object" || !g.id) return;
      const gid = String(g.id);
      if (isTombstoned({ id: gid, updatedAt: g.updatedAt }, del)) return;
      const hasTasks = Array.isArray(g.tasks);
      const existing = out.get(gid);
      if (!existing) {
        const tasks = hasTasks
          ? g.tasks.map(t => normalizeGoalTask(t, g.updatedAt)).filter(t => t && !isTombstoned(t, del))
          : [];
        out.set(gid, {
          id: gid,
          title: String(g.title || "Untitled Module"),
          subtitle: String(g.subtitle || ""),
          accent: g.accent ? String(g.accent) : "#2D7DD2",
          pinnedTaskId: g.pinnedTaskId || null,
          updatedAt: String(g.updatedAt || ""),
          tasks
        });
        order.push(gid);
        return;
      }

      // Merge goal metadata (prefer newer updatedAt; if remote is summary-only, keep local tasks intact)
      const exTs = Date.parse(existing.updatedAt || 0) || 0;
      const inTs = Date.parse(g.updatedAt || 0) || 0;
      if (isRemote && inTs >= exTs) {
        if (g.title) existing.title = String(g.title);
        if (typeof g.subtitle === "string") existing.subtitle = g.subtitle;
        if (g.accent) existing.accent = String(g.accent);
        if (g.pinnedTaskId !== undefined) existing.pinnedTaskId = g.pinnedTaskId;
        existing.updatedAt = String(g.updatedAt || existing.updatedAt || "");
      }

      if (!hasTasks) return; // Legacy summary-only goal: never wipe local tasks!

      const tMap = new Map();
      const tOrder = [];
      (existing.tasks || []).forEach(t => {
        if (!t || !t.id || isTombstoned(t, del)) return;
        tMap.set(t.id, t);
        tOrder.push(t.id);
      });
      g.tasks.forEach(rawT => {
        const nt = normalizeGoalTask(rawT, g.updatedAt);
        if (!nt || isTombstoned(nt, del)) return;
        const prev = tMap.get(nt.id);
        if (!prev) {
          tMap.set(nt.id, nt);
          tOrder.push(nt.id);
        } else {
          const prevTs = Date.parse(prev.updatedAt || 0) || 0;
          const nextTs = Date.parse(nt.updatedAt || 0) || 0;
          if (nextTs >= prevTs) {
            tMap.set(nt.id, nt);
          }
        }
      });
      existing.tasks = tOrder.map(id => tMap.get(id)).filter(Boolean);
    }

    (Array.isArray(localGoals) ? localGoals : []).forEach(g => upsertGoal(g, false));
    (Array.isArray(remoteGoals) ? remoteGoals : []).forEach(g => upsertGoal(g, true));

    return order.map(id => out.get(id)).filter(g => g && !isTombstoned(g, del));
  }

  global.StudioCore = {
    STICKY_MAX_CHARS,
    STICKY_PHOTO_MAX_CHARS,
    STICKY_PHOTO_MAX_LEN,
    MAX_VOICE_SECONDS,
    VOICE_WAVEFORM_BARS,
    STICKY_AUDIO_MAX_LEN,
    sanitizeStickyPhoto,
    normalizePhotoCrop,
    applyPhotoCropStyle,
    openPhotoCropModal,
    sanitizeStickyAudio,
    normalizeStickyWaveform,
    buildFallbackWaveform,
    formatVoiceDuration,
    compressStickyPhoto,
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
    LOGO_FILE,
    LOGO_SRC,
    MAX_SAVED_STICKIES,
    MAX_PINNED_STICKIES,
    MAX_KEPT_STICKIES,
    normalizePinnedIds,
    animateStickyFallOff,
    getKeptCap,
    formatCalendarDateLabel,
    formatStickyShortTime,
    formatStickyTimestamps,
    formatStickyTileTimer,
    buildLocalStickySummary,
    reorderStickiesByIds,
    pruneExpiredStickies,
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
    deriveFeedSource,
    openFeedModal,
    setFeedSaveHandlers,
    closeFeedModal,
    isFeedModalOpen,
    pulseEl,
    flashCopyBtn,
    createSlingshotPtr,
    isTombstoned,
    normalizeGoalTask,
    mergeGoals,
  };
})(window);
