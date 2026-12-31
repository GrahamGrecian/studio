/* STUDIO Shared Core (v30)
 * Single source of truth for escaping, storage, timestamps, Sticky normalization,
 * STUDIO polish/transcription POST client, calendar dedupe, and private feed fetching.
 * Zero hardcoded secrets or URLs.
 */
(function (global) {
  "use strict";

  const STICKY_MAX_CHARS = 160;
  const STICKY_DEFAULT_HOURS = 24;
  const STICKY_ALLOWED_HOURS = [2, 12, 24];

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

  global.StudioCore = {
    STICKY_MAX_CHARS,
    STICKY_DEFAULT_HOURS,
    STICKY_ALLOWED_HOURS,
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
  };
})(window);
