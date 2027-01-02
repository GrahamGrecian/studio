/* STUDIO Desktop — Extracted & debloated script bundle (bak80) */
const DesktopTicker = {
  timer: null,
  fns: [],
  add(fn) { if (typeof fn === "function") this.fns.push(fn); },
  run() {
    if (document.hidden || document.visibilityState !== "visible") return;
    for (let i = 0; i < this.fns.length; i++) {
      try { this.fns[i](); } catch (e) {}
    }
  },
  start(intervalMs) {
    if (this.timer) return;
    const ms = Number.isFinite(intervalMs) && intervalMs >= 5000 ? intervalMs : 30000;
    this.timer = setInterval(() => this.run(), ms);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && document.visibilityState === "visible") this.run();
    });
  }
};

(function () {
  "use strict";

  /* =====================================================================
   * STUDIO_CONFIG — Shared feature toggles & Drive sync config (matches STUDIO Quick)
   * ===================================================================== */
  const STUDIO_CONFIG = {
    schemaVersion: 1,
    syncMetaKey: "studio_desktop_drive_meta_v1",
    syncFolderUrl: "https://drive.google.com/drive/folders/1W34mA-Gw1a1m96wTU5gM6vqwXeVvAfJZ",
    googleClientId: "811099108044-2s4sj5k0do7csiat8ojuit7ask6okvq1.apps.googleusercontent.com",
    driveFolderName: "STUDIO Sync",
    driveFolderId: "",
    driveFileId: "",
    driveFileName: "prep.json",
    newsFileName: "news.json",
    newsFileId: "1ZYf7vcwxrlzY2gJXpycW-S-HCxoiGFjt",
    newsCacheKey: "studio_news_cache_v1",
    privateFeedUrlKey: "studio_private_feed_url_v1",
    privateFeedUrlUpdatedKey: "studio_private_feed_url_updated_v1",
    autoPushDebounceMs: 1200,
    autoPullIntervalMs: 30000,
    focusSyncThrottleMs: 5000,
    tokenExpiryBufferMs: 60000,
    calendarAutoSync: true,
    calendarId: "primary",
    calendarDaysAhead: 14,
    calendarCacheKey: "studio_gcal_cache_v1",
    features: {
      driveAutoSync: true,
      newsTicker: true,
      calendarSync: true
    }
  };

  const STORAGE_KEY = "studio_boot_dashboard_v2";
  const LEGACY_KEY = "studio_boot_dashboard_v1";

  const STATUS_META = {
    queued: { label: "Queued", order: 0 },
    in_progress: { label: "In Progress", order: 1 },
    ready_for_review: { label: "Ready for Review", order: 2 },
    needs_revision: { label: "Needs Revision", order: 3 },
    done: { label: "Done", order: 4 }
  };

  const PRIORITY_ORDER = { High: 0, Normal: 1, Low: 2 };

  const DOW_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const PHASE_LABELS = {
    all: "All Recurring",
    dec2026: "Dec 29–31",
    winterBreak: "Jan 1–18",
    spring2027: "Spring 2027"
  };

  function makeDefaultRecurringBlocks() {
    const allDays = [0, 1, 2, 3, 4, 5, 6];
    return [
      { id: "rb-gym", title: "Gym & Morning Routine", startMin: 420, endMin: 525, phase: "all", days: allDays, enabled: true, nudge: "<strong>Get to work:</strong> knock out the gym &amp; morning routine before touching distractions." },
      { id: "rb-day", title: "Flexible / Studio Block", startMin: 525, endMin: 1125, phase: "all", days: allDays, enabled: true, isDaytimeToggle: true, nudge: "Open studio window. Pick one high-leverage Next Action before drifting." },
      { id: "rb-dinner", title: "Dinner & Reset", startMin: 1125, endMin: 1185, phase: "all", days: allDays, enabled: true, nudge: "Refuel, reset the desk, and queue up tonight's block." },
      // Dec 29–31
      { id: "rb-dec-rp", title: "Ruined Place Concept Art", startMin: 1200, endMin: 1320, phase: "dec2026", days: allDays, enabled: true, nudge: "<strong>Get to work:</strong> 2-hour sprint to push Ruined Place concept art over the finish line before 2027." },
      { id: "rb-dec-em", title: "Emerald Layouts (4/night)", startMin: 1320, endMin: 1350, phase: "dec2026", days: allDays, enabled: true, nudge: "<strong>Final 30 min:</strong> rough out 4 quick Emerald layouts—momentum over perfection." },
      // Jan 1–18 Winter Break
      { id: "rb-wb-em", title: "Emerald Comic (Full Sprint)", startMin: 1200, endMin: 1350, phase: "winterBreak", days: allDays, enabled: true, nudge: "<strong>Get to work:</strong> full 2.5-hour Winter Break Emerald block." },
      // Spring 2027 (starting Jan 19)
      { id: "rb-sp-study", title: "Homework / Study", startMin: 1200, endMin: 1275, phase: "spring2027", days: [0, 1, 5, 6], enabled: true, nudge: "<strong>Get to work:</strong> clear Washburn study/homework cleanly in 75 minutes." },
      { id: "rb-sp-em", title: "Emerald Comic (1 page/day)", startMin: 1275, endMin: 1350, phase: "spring2027", days: [0, 1, 5, 6], enabled: true, nudge: "<strong>Get to work:</strong> 75-minute Emerald sprint—one page a day keeps the issue on pace." },
      { id: "rb-sp-pers", title: "Personal Time", startMin: 1185, endMin: 1350, phase: "spring2027", days: [2, 4], enabled: true, nudge: "Protected Tue/Thu personal evening. Enjoy it guilt-free." },
      { id: "rb-sp-movie", title: "Movie Night", startMin: 1140, endMin: 1350, phase: "spring2027", days: [3], enabled: true, nudge: "Protected Wednesday Movie Night. Close the dashboard and relax." },
      // Wind-down & Sleep
      { id: "rb-wind", title: "Wind-Down", startMin: 1350, endMin: 1380, phase: "all", days: allDays, enabled: true, nudge: "Save files, queue tomorrow's handoff tasks, and shut down on time." },
      { id: "rb-sleep", title: "Sleep Window", startMin: 1380, endMin: 1440, phase: "all", days: allDays, enabled: true, nudge: "Clock's past 11 PM. Protect your sleep so 7:00 AM doesn't hurt." },
      { id: "rb-sleep-am", title: "Sleep Window", startMin: 0, endMin: 420, phase: "all", days: allDays, enabled: true, nudge: "It's past 11 PM. Rest up for tomorrow's 7:00 AM routine." }
    ];
  }

  const DEFAULT_SCHEDULE = {
    phaseOverride: "auto",
    workTitle: "Work Shift / Daytime Focus",
    studioTitle: "Flexible / Studio Block"
  };

  const DEFAULT_OPEN_WINDOW_NUDGES = {
    under30: "Quick window — knock out one small task, send a reply, or reset your desk.",
    from30to120: "Solid 30m–2h stretch. Pick one focused deliverable and finish it clean.",
    from120to240: "Deep 2–4h block. Silence distractions and push a major milestone forward.",
    over240: "Open studio window. Pick one high-leverage Next Action before drifting."
  };

  function getOpenWindowNudge(remMins) {
    const cfg = (state && state.openWindowNudges && typeof state.openWindowNudges === "object")
      ? state.openWindowNudges
      : DEFAULT_OPEN_WINDOW_NUDGES;
    if (remMins < 30) return cfg.under30 || DEFAULT_OPEN_WINDOW_NUDGES.under30;
    if (remMins < 120) return cfg.from30to120 || DEFAULT_OPEN_WINDOW_NUDGES.from30to120;
    if (remMins < 240) return cfg.from120to240 || DEFAULT_OPEN_WINDOW_NUDGES.from120to240;
    return cfg.over240 || DEFAULT_OPEN_WINDOW_NUDGES.over240;
  }

  function makeDefaultState() {
    return {
      version: 2,
      dayMode: "studio",
      dayModeOverride: {},
      openWindowNudges: { ...DEFAULT_OPEN_WINDOW_NUDGES },
      chimeEnabled: true,
      startAsBubble: false,
      schedule: { ...DEFAULT_SCHEDULE },
      recurringBlocks: makeDefaultRecurringBlocks(),
      dayOverrides: {},
      activeWidget: "timer",
      lastBackupAt: "",
      categoryColors: {},
      appTiles: makeDefaultAppTiles(),
      goals: [
        {
          id: "goal-emerald",
          title: "EMERALD Comic",
          subtitle: "4 layouts/night → 1 page/day",
          accent: "#2D7DD2",
          pinnedTaskId: "em-1",
          tasks: [
            { id: "em-1", text: "Sketch tonight's 4 panel layouts (rough thumbnails first)", done: false },
            { id: "em-2", text: "Confirm dialogue beats & page-turn cliffhanger", done: false },
            { id: "em-3", text: "Scan or export finished pages for clean issue PDF", done: false }
          ]
        },
        {
          id: "goal-ruined",
          title: "Ruined Place",
          subtitle: "Concept art before 2027",
          accent: "#2D7DD2",
          pinnedTaskId: "rp-1",
          tasks: [
            { id: "rp-1", text: "Block out main architectural silhouette & overgrown lighting", done: false },
            { id: "rp-2", text: "Finalize 2–3 key props and environmental mood swatches", done: false },
            { id: "rp-3", text: "Export high-res hero concept sheet before Jan 1", done: false }
          ]
        },
        {
          id: "goal-website",
          title: "Website & Portfolio",
          subtitle: "Wix updates, bio/link, grad photo booking",
          accent: "#34D1BF",
          pinnedTaskId: "web-1",
          tasks: [
            { id: "web-1", text: "Add Grad & Senior Mini Sessions section ($75 / 30 min)", done: false },
            { id: "web-2", text: "Tighten artist bio & verify link-in-bio buttons", done: false },
            { id: "web-3", text: "Check mobile layout for portfolio gallery & contact link", done: false }
          ]
        },
        {
          id: "goal-ig",
          title: "Instagram & Client Work",
          subtitle: "Sculpture carousel, cover/poster samples, grad promo",
          accent: "#34D1BF",
          pinnedTaskId: "ig-1",
          tasks: [
            { id: "ig-1", text: "Edit & post Waving → Duel → Peek sculpture carousel", done: false },
            { id: "ig-2", text: "Pin top sculpture work alongside Emerald promo", done: false },
            { id: "ig-3", text: "Prep 2–3 cover/poster samples & Washburn grad promo post", done: false },
            { id: "ig-4", text: "Send NOTO shop/cafe mini-shoot pitch emails", done: false }
          ]
        },
        {
          id: "goal-school",
          title: "School & Admin",
          subtitle: "Washburn Spring 2027 prep, emails, quick errands",
          accent: "#34D1BF",
          pinnedTaskId: "sch-1",
          tasks: [
            { id: "sch-1", text: "Confirm Spring 2027 syllabus materials & Jan 19 start checklist", done: false },
            { id: "sch-2", text: "Clear priority emails & internship outreach follow-ups", done: false },
            { id: "sch-3", text: "Bundle quick errands into one trip to protect studio time", done: false }
          ]
        }
      ],
      prepQueue: [
        {
          id: "prep-grad-copy",
          title: "Grad & Senior Mini Sessions Copy",
          category: "Website",
          priority: "High",
          status: "ready_for_review",
          instructions: "Draft concise, straightforward booking copy for the Wix site covering $75 / 30 min / 10 edited photos.",
          cue: "Drop into your Wix booking section, link your contact form, and hit Publish.",
          output: "GRAD & SENIOR MINI SESSIONS — SPRING 2027\n$75  |  30 Minutes  |  10 Edited High-Res Photos\n\nQuick, relaxed campus or Topeka location shoots designed for seniors who want sharp portraits without booking a full-day session. You get 10 color-graded digital files delivered within a week—ready for announcements, LinkedIn, and printing.\n\nSpots open on select weekends & weekday golden hours. Message or book your slot below with your preferred date and location.",
          followUps: [],
          updatedAt: "2026-12-30T00:15:00-06:00"
        },
        {
          id: "prep-noto-email",
          title: "NOTO Shop / Cafe Product Mini-Shoot Pitch",
          category: "Email",
          priority: "Normal",
          status: "ready_for_review",
          instructions: "Write a low-pressure cold outreach template for local NOTO cafes/shops offering short product photo mini-shoots.",
          cue: "Swap in the shop name & 1 item you actually like, then send to 3 local spots.",
          output: "Subject: Quick product photo mini-shoot idea for [Shop Name]\n\nHey [Name],\n\nI'm a local photographer and graphic design student here in Topeka, and I love what you're doing at [Shop Name]. I'm putting together a small batch of affordable product photo mini-shoots for NOTO shops and cafes this season.\n\nHere's the simple offer: a quick 45-minute on-site session covering your featured drinks, goods, or displays, with 10–15 clean, edited photos delivered ready for Instagram, your website, or signage.\n\nIf that's useful heading into the new year, reply with a couple of mornings that work and I'll send over a quick shot list. No pressure either way!\n\nBest,\nGraham",
          followUps: [],
          updatedAt: "2026-12-30T00:15:00-06:00"
        },
        {
          id: "prep-ig-sculpture",
          title: "Waving → Duel → Peek Sculpture Carousel",
          category: "Instagram",
          priority: "Normal",
          status: "ready_for_review",
          instructions: "Caption + Story poll idea for the 3-photo sculpture carousel sequence (Waving, Duel, Peek).",
          cue: "Order slides 1: Waving, 2: Duel, 3: Peek; copy caption & run the Story poll after posting.",
          output: "CAPTION:\nFrom polite hello to instant standoff.\n\nSwipe through the sequence: Waving → Duel → Peek. Built these to test posture, silhouette, and how much attitude you can squeeze out of one sculptural frame before it even hits paint.\n\nWhich shot wins slide one energy—1, 2, or 3?\n\n#sculpture #characterdesign #indieartist #studio #wip #3dart\n\nSTORY POLL IDEA:\nShare slide 2 to Stories with a quick poll sticker:\n\"Which pose should I make a limited print of?\"\nOptions: [Waving]  /  [Duel Standoff]  /  [Peek]",
          followUps: [],
          updatedAt: "2026-12-30T00:15:00-06:00"
        }
      ]
    };
  }

  let state = loadState();
  let prepFilter = "all";
  let editingPrepId = null;
  let editingGoalId = null;
  let openFollowUpId = null;
  let prepModalTab = "single";
  let timerDurationSec = 25 * 60;
  let timerRemainingSec = 25 * 60;
  let timerInterval = null;
  let timerRunning = false;
  let pendingUncheckReset = false;
  let bubbleModeActive = false;
  let bubbleSpeechOpen = false;
  let lastBannerSnapshot = { range: "--:-- – --:--", title: "Loading...", nudge: "" };
  let schedSelectedDateKey = toDateKey(new Date());
  let schedActiveTab = "day";
  let schedEditingBlockId = null;
  let pendingResetDefaults = false;

  function normalizeStatus(rawStatus) {
    const s = String(rawStatus || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (s === "queued" || s === "queue" || s === "todo") return "queued";
    if (s === "in_progress" || s === "working" || s === "active") return "in_progress";
    if (s === "ready_for_review" || s === "ready" || s === "review" || s === "pending") return "ready_for_review";
    if (s === "needs_revision" || s === "revision" || s === "revise" || s === "followup") return "needs_revision";
    if (s === "done" || s === "approved" || s === "complete" || s === "completed") return "done";
    return "queued";
  }

  function normalizePriority(rawP) {
    const p = String(rawP || "").trim().toLowerCase();
    if (p === "high" || p === "p1" || p === "urgent") return "High";
    if (p === "low" || p === "p3") return "Low";
    return "Normal";
  }

  function normalizeFollowUps(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map(entry => {
      if (typeof entry === "string") {
        const text = entry.trim();
        return text ? { id: uid("fu"), text, createdAt: new Date().toISOString() } : null;
      }
      if (entry && typeof entry === "object" && String(entry.text || entry.note || "").trim()) {
        return {
          id: entry.id ? String(entry.id) : uid("fu"),
          text: String(entry.text || entry.note).trim(),
          createdAt: entry.createdAt || new Date().toISOString()
        };
      }
      return null;
    }).filter(Boolean);
  }

  function normalizePrepRecord(raw) {
    if (!raw || typeof raw !== "object") return null;
    const title = String(raw.title || "").trim();
    if (!title) return null;
    const output = String(raw.output != null ? raw.output : (raw.content || raw.body || raw.draft || "")).trim();
    const instructions = String(raw.instructions != null ? raw.instructions : (raw.notes || "")).trim();
    const rawStatus = raw.status !== undefined ? raw.status : (raw.approved === true ? "done" : (output ? "ready_for_review" : "queued"));

    return {
      id: raw.id ? String(raw.id) : uid("prep"),
      title,
      category: String(raw.category || "Admin").trim() || "Admin",
      priority: normalizePriority(raw.priority),
      status: normalizeStatus(rawStatus),
      instructions,
      cue: String(raw.cue || raw.action || "").trim(),
      output,
      followUps: normalizeFollowUps(raw.followUps || raw.followups),
      updatedAt: raw.updatedAt || raw.createdAt || new Date().toISOString()
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
      if (!raw) return makeDefaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.goals) || !Array.isArray(parsed.prepQueue)) {
        return makeDefaultState();
      }
      parsed.schedule = { ...DEFAULT_SCHEDULE, ...(parsed.schedule || {}) };
      if (!Array.isArray(parsed.recurringBlocks) || parsed.recurringBlocks.length === 0) {
        parsed.recurringBlocks = makeDefaultRecurringBlocks();
      }
      if (!parsed.dayOverrides || typeof parsed.dayOverrides !== "object") {
        parsed.dayOverrides = {};
      }
      parsed.prepQueue = parsed.prepQueue.map(normalizePrepRecord).filter(Boolean);
      if (typeof parsed.chimeEnabled !== "boolean") parsed.chimeEnabled = true;
      if (typeof parsed.startAsBubble !== "boolean") parsed.startAsBubble = false;
      if (parsed.dayMode !== "work" && parsed.dayMode !== "studio") parsed.dayMode = "studio";
      if (!parsed.dayModeOverride || typeof parsed.dayModeOverride !== "object") parsed.dayModeOverride = {};
      if (!parsed.openWindowNudges || typeof parsed.openWindowNudges !== "object") {
        parsed.openWindowNudges = { ...DEFAULT_OPEN_WINDOW_NUDGES };
      } else {
        parsed.openWindowNudges = {
          under30: String(parsed.openWindowNudges.under30 || DEFAULT_OPEN_WINDOW_NUDGES.under30),
          from30to120: String(parsed.openWindowNudges.from30to120 || DEFAULT_OPEN_WINDOW_NUDGES.from30to120),
          from120to240: String(parsed.openWindowNudges.from120to240 || DEFAULT_OPEN_WINDOW_NUDGES.from120to240),
          over240: String(parsed.openWindowNudges.over240 || DEFAULT_OPEN_WINDOW_NUDGES.over240)
        };
      }
      if (!Array.isArray(parsed.appTiles) || parsed.appTiles.length === 0) {
        parsed.appTiles = makeDefaultAppTiles();
      } else if (!parsed.appTiles.some(t => t && t.id === "drop")) {
        parsed.appTiles.push({ id: "drop", name: "Drop", category: "Productivity", widgetId: "drop", builtin: true, prominent: true, requested: false, hidden: false, desc: "Two-way file drop via Google Drive", url: "", notes: "" });
      }
      if (!["timer", "schedule", "pdf", "boot", "backup"].includes(parsed.activeWidget)) {
        parsed.activeWidget = "timer";
      }
      if (typeof parsed.lastBackupAt !== "string") parsed.lastBackupAt = "";
      if (!parsed.categoryColors || typeof parsed.categoryColors !== "object") parsed.categoryColors = {};
      parsed.version = 2;
      return parsed;
    } catch (err) {
      return makeDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast("Could not save to localStorage (storage full or blocked).");
    }
    if (typeof DriveSync !== "undefined") DriveSync.schedulePush();
  }

  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTimestamp(iso) {
    if (!iso) return "Just now";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function showToast(msg) {
    const stack = document.getElementById("toastStack");
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<span style="color:var(--accent-bright);font-weight:700;">●</span><span>${escapeHtml(msg)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(6px)";
      el.style.transition = "opacity 0.2s ease, transform 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 2600);
  }

  async function copyText(text, _successMsg, flashEl) {
    const targetBtn = flashEl || (document.activeElement && document.activeElement.closest ? document.activeElement.closest("button") : null);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        window.StudioCore?.flashCopyBtn?.(targetBtn);
        return;
      }
    } catch (err) {
      // fallback below
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      window.StudioCore?.flashCopyBtn?.(targetBtn);
    } catch (err) {
      showToast("Copy blocked — select text manually.");
    }
    ta.remove();
  }

  /* ---------------- Schedule & Time-Block Engine ---------------- */
  function detectPhase(date) {
    const override = state.schedule.phaseOverride || "auto";
    if (override !== "auto") return override;
    const y = date.getFullYear();
    const m = date.getMonth() + 1;
    const d = date.getDate();
    if (y < 2027) return "dec2026";
    if (y === 2027 && m === 1 && d <= 18) return "winterBreak";
    return "spring2027";
  }

  function getPhaseLabel(phase) {
    if (phase === "dec2026") return "Dec 29–31 Sprint";
    if (phase === "winterBreak") return "Winter Break · Jan 1–18";
    return "Spring 2027";
  }

  function formatSprintLabel(rawName) {
    const clean = String(rawName || "").trim().replace(/\s+/g, " ");
    if (!clean) return "Active Sprint";
    return /\bsprint$/i.test(clean) ? clean : `${clean} Sprint`;
  }

  function formatSprintRangeShort(startKey, endKey) {
    const fmt = (k) => {
      const d = parseDateKey(k);
      if (isNaN(d.getTime())) return k;
      return d.toLocaleDateString([], { month: "short", day: "numeric" });
    };
    return startKey === endKey ? fmt(startKey) : `${fmt(startKey)} – ${fmt(endKey)}`;
  }

  function getActiveCustomSprint(date) {
    const list = Array.isArray(state.customSprints) ? state.customSprints : [];
    const todayKey = toDateKey(date || new Date());
    const matches = list.filter(s => s && s.name && s.startDate && s.endDate && s.startDate <= todayKey && todayKey <= s.endDate);
    if (matches.length === 0) return null;
    // Prefer shortest/most specific range; break ties by most recently updated/created
    matches.sort((a, b) => {
      const spanA = (parseDateKey(a.endDate) - parseDateKey(a.startDate)) || 0;
      const spanB = (parseDateKey(b.endDate) - parseDateKey(b.startDate)) || 0;
      if (spanA !== spanB) return spanA - spanB;
      return (Date.parse(b.updatedAt || b.createdAt || 0) || 0) - (Date.parse(a.updatedAt || a.createdAt || 0) || 0);
    });
    return matches[0];
  }

  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = String(key).split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
  }

  function minsToTimeInput(mins) {
    const clamped = Math.max(0, Math.min(1439, Math.round(mins)));
    return String(Math.floor(clamped / 60)).padStart(2, "0") + ":" + String(clamped % 60).padStart(2, "0");
  }

  function timeInputToMins(str) {
    const [h, m] = String(str || "00:00").split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return 0;
    return Math.max(0, Math.min(1440, h * 60 + m));
  }

  function fmtMin12(mins) {
    if (mins >= 1440) return "12:00 AM";
    const h24 = Math.floor(mins / 60) % 24;
    const m = mins % 60;
    const ampm = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
  }

  function formatRange(startMin, endMin) {
    return `${fmtMin12(startMin)} – ${fmtMin12(endMin)}`;
  }

  const WORK_SHIFT_RE = /\b(work|shift|store\s*\d+|millwork|lowe'?s)\b/i;

  function detectWorkDayFromCalendar(dateKey) {
    if (typeof CalendarSync === "undefined" || !STUDIO_CONFIG.calendarAutoSync) return null;
    const events = CalendarSync.getEventsForDate(dateKey);
    if (!Array.isArray(events) || events.length === 0) return null;
    const hasWork = events.some(ev => {
      if (!ev) return false;
      const hay = `${ev.title || ""} ${ev.description || ""}`;
      return WORK_SHIFT_RE.test(hay) || ev.isWork === true || ev.category === "work";
    });
    return hasWork ? "work" : "studio";
  }

  function resolveDayMode(date) {
    const key = toDateKey(date || new Date());
    const ov = state.dayModeOverride && state.dayModeOverride[key];
    if (ov === "work" || ov === "studio") return { mode: ov, source: "manual" };
    const calMode = detectWorkDayFromCalendar(key);
    if (calMode === "work" || calMode === "studio") return { mode: calMode, source: "calendar" };
    return { mode: "studio", source: "default" };
  }

  function getTemplateBlocksForDate(date) {
    const phase = detectPhase(date);
    const dow = date.getDay();
    const effectiveMode = resolveDayMode(date).mode;
    const raw = (state.recurringBlocks || []).filter(b => {
      if (!b.enabled) return false;
      const phaseOk = b.phase === "all" || b.phase === phase;
      const dayOk = !Array.isArray(b.days) || b.days.includes(dow);
      return phaseOk && dayOk;
    });

    const mapped = raw.map(b => {
      let title = b.title;
      let nudge = b.nudge || "<strong>Get to work:</strong> stay locked on this block.";
      if (b.isDaytimeToggle) {
        title = effectiveMode === "work" ? state.schedule.workTitle : state.schedule.studioTitle;
        nudge = effectiveMode === "work"
          ? "Get through the shift clean—save your studio energy for tonight's protected block."
          : "Open studio window. Pick one high-leverage Next Action before drifting.";
      }
      return {
        id: b.id,
        title,
        startMin: Number(b.startMin) || 0,
        endMin: Number(b.endMin) || 0,
        nudge
      };
    });

    mapped.sort((a, b) => a.startMin - b.startMin);
    return mapped;
  }

  function buildDayBlocks(date) {
    const key = toDateKey(date);
    const override = state.dayOverrides && state.dayOverrides[key];
    const source = Array.isArray(override)
      ? override.map(b => ({ ...b }))
      : getTemplateBlocksForDate(date);
    const gcalMap = new Map();
    if (typeof CalendarSync !== "undefined" && STUDIO_CONFIG.calendarAutoSync) {
      CalendarSync.getEventsForDate(key).forEach(ev => {
        if (ev && ev.gcalEventId) gcalMap.set(ev.gcalEventId, ev);
      });
    }
    const normCalTitle = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    const isSameCalEvent = (a, b, tolMin = 5) => {
      if (!a || !b) return false;
      const ta = normCalTitle(a.title);
      const tb = normCalTitle(b.title);
      if (!ta || ta !== tb) return false;
      return Math.abs(Number(a.startMin) - Number(b.startMin)) <= tolMin
        && Math.abs(Number(a.endMin) - Number(b.endMin)) <= tolMin;
    };
    const seenGcalIds = new Set();
    const merged = source.map(b => {
      if (b.gcalEventId) {
        seenGcalIds.add(b.gcalEventId);
        const remote = gcalMap.get(b.gcalEventId);
        return {
          ...b,
          calendarId: b.calendarId || (remote && remote.calendarId) || STUDIO_CONFIG.calendarId || "primary",
          htmlLink: b.htmlLink || (remote && remote.htmlLink) || "",
          source: "gcal",
          isGcal: true
        };
      }
      // Smart merge unlinked STUDIO Only / recurring block with matching GCal event
      for (const [gcalId, ev] of gcalMap.entries()) {
        if (seenGcalIds.has(gcalId)) continue;
        if (isSameCalEvent(b, ev, 5)) {
          seenGcalIds.add(gcalId);
          return {
            ...b,
            gcalEventId: gcalId,
            calendarId: ev.calendarId || STUDIO_CONFIG.calendarId || "primary",
            htmlLink: ev.htmlLink || "",
            source: "gcal",
            isGcal: true
          };
        }
      }
      return { ...b, isGcal: false };
    });
    gcalMap.forEach((ev, gcalId) => {
      if (seenGcalIds.has(gcalId)) return;
      merged.push({
        id: `gcal-${gcalId}`,
        gcalEventId: gcalId,
        calendarId: ev.calendarId || STUDIO_CONFIG.calendarId || "primary",
        htmlLink: ev.htmlLink || "",
        source: "gcal",
        isGcal: true,
        startMin: ev.startMin,
        endMin: ev.endMin,
        title: ev.title,
        nudge: ev.description
          ? `<strong>Google Calendar:</strong> ${escapeHtml(ev.description.slice(0, 140))}`
          : "<strong>Google Calendar:</strong> synced scheduled event."
      });
    });
    merged.sort((a, b) => a.startMin - b.startMin);
    return merged.map(b => ({
      id: b.id,
      gcalEventId: b.gcalEventId || "",
      calendarId: b.calendarId || "",
      htmlLink: b.htmlLink || "",
      color: b.color || "",
      isGcal: Boolean(b.gcalEventId || b.isGcal),
      source: b.source || (b.gcalEventId ? "gcal" : "local"),
      start: b.startMin,
      end: b.endMin,
      startMin: b.startMin,
      endMin: b.endMin,
      range: formatRange(b.startMin, b.endMin),
      title: b.title,
      nudge: b.nudge || "<strong>Get to work:</strong> focus on this scheduled block."
    }));
  }

  function ensureDayOverride(dateKey) {
    if (!state.dayOverrides) state.dayOverrides = {};
    if (!Array.isArray(state.dayOverrides[dateKey])) {
      const tpl = getTemplateBlocksForDate(parseDateKey(dateKey));
      state.dayOverrides[dateKey] = tpl.map(b => ({ ...b }));
    }
    return state.dayOverrides[dateKey];
  }

  function renderScheduleModal() {
    document.querySelectorAll("#schedModeTabs button").forEach(b => {
      b.classList.toggle("active", b.dataset.schedTab === schedActiveTab);
    });
    document.getElementById("schedTabDay").classList.toggle("hidden", schedActiveTab !== "day");
    document.getElementById("schedTabRecurring").classList.toggle("hidden", schedActiveTab !== "recurring");
    document.getElementById("schedTabSprints")?.classList.toggle("hidden", schedActiveTab !== "sprints");
    document.getElementById("phaseOverrideSelect").value = state.schedule.phaseOverride || "auto";

    if (schedActiveTab === "day") {
      document.getElementById("schedDatePicker").value = schedSelectedDateKey;
  const dLbl = document.getElementById("deskSchedDateLabel");
  if (dLbl && window.StudioCore && typeof window.StudioCore.formatCalendarDateLabel === "function") {
    dLbl.textContent = window.StudioCore.formatCalendarDateLabel(schedSelectedDateKey);
  }
  const dTodayBtn = document.getElementById("btnSchedToday");
  if (dTodayBtn) dTodayBtn.classList.toggle("hidden", schedSelectedDateKey === toDateKey(new Date()));
      const isOverridden = Boolean(state.dayOverrides && Array.isArray(state.dayOverrides[schedSelectedDateKey]));
      const badge = document.getElementById("schedDayStatusBadge");
      badge.textContent = isOverridden ? "Custom Override Active" : "Using Recurring Template";
      badge.style.color = isOverridden ? "var(--amber-bright)" : "var(--accent-bright)";
      badge.style.borderColor = isOverridden ? "var(--amber-border)" : "var(--accent-border)";
      document.getElementById("btnSchedResetDay").classList.toggle("hidden", !isOverridden);

      if (typeof CalendarSync !== "undefined") CalendarSync.renderNotice();

      const now = new Date();
      const isToday = toDateKey(now) === schedSelectedDateKey;
      const minsNow = now.getHours() * 60 + now.getMinutes();
      const blocks = buildDayBlocks(parseDateKey(schedSelectedDateKey));
      const list = document.getElementById("schedDayList");

      renderDesktopDayTimeline(list, blocks, isToday, minsNow);
    } else if (schedActiveTab === "sprints") {
      const list = document.getElementById("schedSprintList");
      if (!list) return;
      const sprints = (Array.isArray(state.customSprints) ? state.customSprints : [])
        .slice()
        .sort((a, b) => String(a.startDate || "").localeCompare(String(b.startDate || "")));
      const todayKey = toDateKey(new Date());
      if (sprints.length === 0) {
        list.innerHTML = `<div class="empty-state">No custom sprints yet. Add one below (for example: <strong>Study</strong>, Jan 12 – Jan 18) to show it in your header badge.</div>`;
        return;
      }
      list.innerHTML = sprints.map(s => {
        const isActive = s.startDate <= todayKey && todayKey <= s.endDate;
        const isEditing = schedEditingBlockId === `sprint:${s.id}`;
        const label = formatSprintLabel(s.name);
        const rangeStr = formatSprintRangeShort(s.startDate, s.endDate);
        return `
          <div class="sched-row ${isActive ? "is-now" : ""}" data-sprint-id="${escapeHtml(s.id)}">
            <div class="sched-row-main">
              <div class="sched-row-info">
                <span class="sched-row-title">${escapeHtml(label)}</span>
                <span class="sprint-range-chip">${escapeHtml(rangeStr)}</span>
                ${isActive ? `<span class="sprint-active-tag">Active today</span>` : ""}
              </div>
              <div class="sched-nudge-group">
                <button type="button" class="btn-ghost btn-sm" data-spact="edit">${isEditing ? "Close" : "Edit"}</button>
                <button type="button" class="btn-ghost btn-danger btn-sm" data-spact="delete">×</button>
              </div>
            </div>
            ${isEditing ? `
              <div class="sched-edit-grid">
                <input type="text" data-spfield="name" value="${escapeHtml(s.name)}" placeholder="Sprint name">
                <input type="date" data-spfield="start" value="${escapeHtml(s.startDate)}">
                <input type="date" data-spfield="end" value="${escapeHtml(s.endDate)}">
                <button type="button" class="btn-accent btn-sm" data-spact="save-edit">Save</button>
              </div>
            ` : ""}
          </div>
        `;
      }).join("");
    } else {
      const list = document.getElementById("schedRecurringList");
      const blocks = (state.recurringBlocks || []).slice().sort((a, b) => a.startMin - b.startMin);
      list.innerHTML = blocks.map(b => {
        const isEditing = schedEditingBlockId === `rec:${b.id}`;
        const dows = Array.isArray(b.days) ? b.days : [0, 1, 2, 3, 4, 5, 6];
        return `
          <div class="sched-row ${b.enabled ? "" : "disabled"}" data-rec-block-id="${escapeHtml(b.id)}">
            <div class="sched-row-main">
              <div class="sched-row-info">
                <input type="checkbox" class="task-check" data-ract="toggle" ${b.enabled ? "checked" : ""} aria-label="Enable ${escapeHtml(b.title)}">
                <span class="sched-time-chip">${escapeHtml(formatRange(b.startMin, b.endMin))}</span>
                <span class="sched-row-title">${escapeHtml(b.title)}</span>
                <span class="tag">${escapeHtml(PHASE_LABELS[b.phase] || b.phase)}</span>
              </div>
              <div class="sched-nudge-group">
                <button type="button" class="btn-ghost btn-sm" data-ract="edit"Close" : "Edit"}" aria-label="${isEditing ? "Close" : "Edit"}">${isEditing ? "×" : D_PENCIL_SVG}</button>
                <button type="button" class="btn-ghost btn-danger btn-sm" data-ract="delete">×</button>
              </div>
            </div>
            <div class="dow-chips">
              ${DOW_LABELS.map((lbl, di) => `
                <button type="button" class="dow-chip ${dows.includes(di) ? "active" : ""}" data-ract="toggle-dow" data-dow="${di}">${lbl}</button>
              `).join("")}
            </div>
            ${isEditing ? `
              <div class="sched-edit-grid">
                <input type="text" data-rfield="title" value="${escapeHtml(b.title)}" placeholder="Title">
                <select data-rfield="phase">
                  <option value="all" ${b.phase === "all" ? "selected" : ""}>All Recurring</option>
                  <option value="dec2026" ${b.phase === "dec2026" ? "selected" : ""}>Dec 29–31</option>
                  <option value="winterBreak" ${b.phase === "winterBreak" ? "selected" : ""}>Winter Break</option>
                  <option value="spring2027" ${b.phase === "spring2027" ? "selected" : ""}>Spring 2027</option>
                </select>
                <input type="time" data-rfield="start" value="${minsToTimeInput(b.startMin)}">
                <input type="time" data-rfield="end" value="${minsToTimeInput(b.endMin)}">
                <button type="button" class="btn-accent btn-sm" data-ract="save-edit">Save</button>
              </div>
            ` : ""}
          </div>
        `;
      }).join("");
    }
  }

    function updateBubbleUI() {
    const wasBubble = document.body.classList.contains("bubble-mode");
    document.documentElement.classList.toggle("bubble-mode", bubbleModeActive);
    document.body.classList.toggle("bubble-mode", bubbleModeActive);
    if (bubbleModeActive && !wasBubble) {
      window.scrollTo(0, 0);
    }
    const bubbleBtn = document.getElementById("btnMinimizeBubble");
    if (bubbleBtn) {
      const bubbleLabel = bubbleModeActive ? "Open full dashboard" : "Minimize dashboard to floating corner bubble";
      bubbleBtn.setAttribute("aria-label", bubbleLabel);
      bubbleBtn.setAttribute("aria-pressed", bubbleModeActive ? "true" : "false");
    }
    const speech = document.getElementById("bubbleSpeech");
    speech.classList.toggle("hidden", !bubbleSpeechOpen);

    const reviewCount = state.prepQueue.filter(p => p.status === "ready_for_review").length;
    const revCount = state.prepQueue.filter(p => p.status === "needs_revision").length;
    const queuedCount = state.prepQueue.filter(p => p.status === "queued").length;
    const attentionCount = reviewCount + revCount;

    const badge = document.getElementById("bubbleBadge");
    badge.textContent = attentionCount;
    badge.classList.toggle("zero", attentionCount === 0);

    document.getElementById("bubbleTimeRange").textContent = lastBannerSnapshot.range;
    document.getElementById("bubbleBlockTitle").textContent = lastBannerSnapshot.title;
    document.getElementById("bubbleNudge").innerHTML = lastBannerSnapshot.nudge;

    const countParts = [];
    if (reviewCount > 0) countParts.push(`${reviewCount} ready for review`);
    if (revCount > 0) countParts.push(`${revCount} needs revision`);
    if (queuedCount > 0) countParts.push(`${queuedCount} queued`);
    document.getElementById("bubbleQueueCount").textContent =
      countParts.length > 0 ? countParts.join(" · ") : "All clear — 0 items waiting";

    const topItem =
      state.prepQueue.find(p => p.status === "ready_for_review") ||
      state.prepQueue.find(p => p.status === "needs_revision") ||
      state.prepQueue.find(p => p.status === "queued");
    const previewEl = document.getElementById("bubbleQueuePreview");
    previewEl.textContent = topItem ? `Top: ${topItem.title}` : "No pending check-ins right now.";
  }

  function enterBubbleMode(autoOpenSpeech) {
    bubbleModeActive = true;
    bubbleSpeechOpen = autoOpenSpeech !== false;
    updateBubbleUI();
  }

  function exitBubbleMode(scrollToQueue) {
    bubbleModeActive = false;
    bubbleSpeechOpen = false;
    updateBubbleUI();
    if (scrollToQueue) {
      const target = document.getElementById("prepSection");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        target.classList.remove("highlight-pulse");
        void target.offsetWidth;
        target.classList.add("highlight-pulse");
      }
    }
  }

  function renderBanner() {
    const now = new Date();
    const minsNow = now.getHours() * 60 + now.getMinutes();
    const phase = detectPhase(now);
    const blocks = buildDayBlocks(now).slice().sort((a, b) => a.start - b.start);

    const activeCandidates = blocks.filter(b => minsNow >= b.start && minsNow < b.end);
    const gcalActive = activeCandidates.filter(b => b.isGcal || b.source === "gcal");
    let active = null;
    if (gcalActive.length > 0) {
      // Live Google Calendar event wins over generic template placeholders like rb-day;
      // if multiple GCal events overlap, pick the shortest/most specific one.
      gcalActive.sort((a, b) => (a.end - a.start) - (b.end - b.start) || a.start - b.start);
      active = gcalActive[0];
    } else if (activeCandidates.length > 0) {
      active = activeCandidates[0];
    }
    if (!active) {
      const prevBlocks = blocks.filter(b => b.end <= minsNow);
      const nextBlocks = blocks.filter(b => b.start > minsNow);
      const prevEnd = prevBlocks.length ? prevBlocks[prevBlocks.length - 1].end : 0;
      const nextBlock = nextBlocks.length ? nextBlocks[0] : null;
      const nextStart = nextBlock ? nextBlock.start : 1440;
      active = {
        id: "buffer-gap",
        title: "Open / Buffer",
        start: prevEnd,
        end: nextStart,
        range: formatRange(prevEnd, nextStart),
        nudge: nextBlock
          ? `Short transition window before <strong>${escapeHtml(nextBlock.title)}</strong> (${escapeHtml(nextBlock.range)}).`
          : "Open buffer until tomorrow's morning routine."
      };
    }

    document.getElementById("liveClock").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/i, "");
    document.getElementById("liveDate").textContent = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" });

    const fillEl = document.getElementById("clockProgressFill");
    const clockWell = document.getElementById("focusHeroClock");
    const leftEl = document.getElementById("blockTimeLeft");
    if (active && typeof active.start === "number" && typeof active.end === "number" && active.end > active.start) {
      const totalMins = active.end - active.start;
      const elapsedMins = Math.max(0, Math.min(totalMins, minsNow + now.getSeconds() / 60 - active.start));
      const pct = Math.max(0, Math.min(100, (elapsedMins / totalMins) * 100));
      const remMins = Math.max(0, Math.ceil(active.end - (minsNow + now.getSeconds() / 60)));
      const remStr = remMins >= 60 ? `${Math.floor(remMins / 60)}h ${remMins % 60}m left` : `${remMins}m left`;
      if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
      if (leftEl) leftEl.textContent = remStr;
      // bak130: Drive 20-segment Machined LED block gauge
      const ledGauge = document.getElementById("clockLedGauge");
      if (ledGauge) {
        const lit = Math.max(1, Math.min(20, Math.round((pct / 100) * 20)));
        const segs = ledGauge.children;
        for (let i = 0; i < segs.length; i++) {
          const s = segs[i];
          if (i < lit) {
            s.className = i < 7 ? "led-seg is-blue" : (i < 13 ? "led-seg is-teal" : "led-seg is-amber");
          } else {
            s.className = "led-seg";
          }
        }
      }
      const fmtTick = (m) => {
        const hr24 = Math.floor(m / 60) % 24;
        const mn = Math.floor(m % 60);
        const ap = hr24 >= 12 ? "PM" : "AM";
        const hr12 = hr24 % 12 || 12;
        return mn === 0 ? `${hr12} ${ap}` : `${hr12}:${String(mn).padStart(2, "0")} ${ap}`;
      };
      const ls = document.getElementById("clockLedStart");
      const lc = document.getElementById("clockLedStatus");
      const le = document.getElementById("clockLedEnd");
      if (ls) ls.textContent = fmtTick(active.start);
      if (lc) lc.textContent = `${Math.round(pct)}% · ${remStr}`;
      if (le) le.textContent = fmtTick(active.end);
    } else {
      if (fillEl) fillEl.style.width = "0%";
      if (leftEl) leftEl.textContent = "Open";
      const ledGauge = document.getElementById("clockLedGauge");
      if (ledGauge) {
        const segs = ledGauge.children;
        for (let i = 0; i < segs.length; i++) segs[i].className = "led-seg";
      }
      const ls = document.getElementById("clockLedStart");
      const lc = document.getElementById("clockLedStatus");
      const le = document.getElementById("clockLedEnd");
      if (ls) ls.textContent = "--";
      if (lc) lc.textContent = "Open window";
      if (le) le.textContent = "--";
    }

    const activeSprint = state.schedule.phaseOverride === "auto" ? getActiveCustomSprint(now) : null;
    const badgeEl = document.getElementById("phaseBadge");
    if (activeSprint) {
      document.getElementById("phaseBadgeText").textContent = formatSprintLabel(activeSprint.name);
      } else {
      document.getElementById("phaseBadgeText").textContent =
        (state.schedule.phaseOverride !== "auto" ? "Preview: " : "") + getPhaseLabel(phase);
      }
    const isGcalActive = Boolean(active && (active.isGcal || active.source === "gcal"));
    const isOpenWindow = !isGcalActive && (active.id === "rb-day" || active.id === "buffer-gap");
    const remForNudge = (active && typeof active.end === "number" && typeof active.start === "number")
      ? Math.max(0, Math.ceil(active.end - (minsNow + now.getSeconds() / 60)))
      : 240;
    const effectiveNudgeHtml = isOpenWindow ? escapeHtml(getOpenWindowNudge(remForNudge)) : active.nudge;
    lastBannerSnapshot = { range: active.range, title: active.title, nudge: effectiveNudgeHtml };
    document.getElementById("blockTimeRange").textContent = active.range;
    document.getElementById("focusHeading").textContent = active.title;
    const nudgeEl = document.getElementById("focusNudge");
    if (nudgeEl) {
      nudgeEl.innerHTML = effectiveNudgeHtml;
      nudgeEl.classList.toggle("is-customizable", !isGcalActive);
      nudgeEl.setAttribute("role", isGcalActive ? "" : "button");
      nudgeEl.setAttribute("tabindex", isGcalActive ? "-1" : "0");
    }
    document.getElementById("bubbleAmbientTime").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    updateDayNightMark();
    updateBubbleUI();
    if (state.activeWidget === "schedule") renderMiniScheduleWidget();
    if (state.activeWidget === "backup") renderMiniBackupWidget();
    if (state.activeWidget === "boot") renderMiniBootWidget();

    const modeInfo = resolveDayMode(now);
    const isWorkDay = modeInfo.mode === "work";
    state.dayMode = modeInfo.mode;
    const modeToggleBtn = document.getElementById("modeToggleBtn");
    const modeToggleLabel = document.getElementById("modeToggleLabel");
    if (modeToggleBtn) {
      modeToggleBtn.classList.toggle("is-work", isWorkDay);
      modeToggleBtn.classList.toggle("is-off", !isWorkDay);
      modeToggleBtn.setAttribute("aria-pressed", String(isWorkDay));
      modeToggleBtn.dataset.modeSource = modeInfo.source;
    }
    if (modeToggleLabel) {
      modeToggleLabel.textContent = isWorkDay ? "Work Day" : "Off Day";
    }

    const upcoming = blocks
      .filter(b => b.start > minsNow && b.title !== active.title && !b.title.includes("Sleep"))
      .slice(0, 1);
    const strip = document.getElementById("nextUpStrip");
    if (upcoming.length > 0) {
      strip.innerHTML = upcoming
        .map(b => `<span>Next: <b>${escapeHtml(b.title)}</b> (${escapeHtml(b.range)})</span>`)
        .join("");
    } else {
      const morningBlock = (state.recurringBlocks || []).find(b => b.id === "rb-gym") || { title: "Gym & Morning Routine", startMin: 420, endMin: 525 };
      strip.innerHTML = `<span>Next: <b>${escapeHtml(morningBlock.title)}</b> (${escapeHtml(formatRange(morningBlock.startMin, morningBlock.endMin))})</span>`;
    }
  }

  /* ---------------- Focus Timer (Editable + Custom Presets) ---------------- */
  const TIMER_PRESETS_KEY = "studio_custom_timer_presets_v1";
  const BUILTIN_TIMER_PRESETS = [25 * 60, 45 * 60, 90 * 60];

  function loadCustomTimerPresets() {
    try {
      const raw = localStorage.getItem(TIMER_PRESETS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return Array.from(new Set(arr.filter(n => typeof n === "number" && n > 0 && n <= 36000 && !BUILTIN_TIMER_PRESETS.includes(n)))).sort((a, b) => a - b);
    } catch {
      return [];
    }
  }

  let customTimerPresets = loadCustomTimerPresets();

  function saveCustomTimerPresets() {
    try {
      localStorage.setItem(TIMER_PRESETS_KEY, JSON.stringify(customTimerPresets));
    } catch {
      // ignore storage quota errors
    }
  }

  function formatTimer(sec) {
    const total = Math.max(0, Math.floor(sec));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) {
      return h + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    }
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function formatPresetLabel(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0 && m === 0 && s === 0) return `${h}h`;
    if (h > 0 && s === 0) return `${h}h${m}m`;
    if (s === 0) return `${m}m`;
    if (m === 0 && h === 0) return `${s}s`;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function parseTimerInput(raw) {
    const str = String(raw || "").trim().toLowerCase();
    if (!str) return null;
    // H:MM:SS or MM:SS
    if (str.includes(":")) {
      const parts = str.split(":").map(p => p.trim());
      if (parts.some(p => !/^\d+$/.test(p))) return null;
      if (parts.length === 2) {
        const total = Number(parts[0]) * 60 + Number(parts[1]);
        return total > 0 && total <= 36000 ? total : null;
      }
      if (parts.length === 3) {
        const total = Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
        return total > 0 && total <= 36000 ? total : null;
      }
      return null;
    }
    // 1h15m, 1h, 45m, 90s
    const hmsMatch = str.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?\s*(?:(\d+)\s*s)?$/);
    if (hmsMatch && (hmsMatch[1] || hmsMatch[2] || hmsMatch[3])) {
      const total = (Number(hmsMatch[1] || 0) * 3600) + (Number(hmsMatch[2] || 0) * 60) + Number(hmsMatch[3] || 0);
      return total > 0 && total <= 36000 ? total : null;
    }
    // Bare minutes (e.g. "15" -> 15:00)
    if (/^\d+$/.test(str)) {
      const mins = Number(str);
      if (mins > 0 && mins <= 600) return mins * 60;
    }
    return null;
  }

  function renderTimerPresets() {
    const group = document.getElementById("timerPresetsGroup");
    if (!group) return;
    const allSecs = Array.from(new Set([...BUILTIN_TIMER_PRESETS, ...customTimerPresets])).sort((a, b) => a - b);
    group.innerHTML = "";

    allSecs.forEach(sec => {
      const isCustom = !BUILTIN_TIMER_PRESETS.includes(sec);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.secs = String(sec);
      if (isCustom) btn.classList.add("is-custom");
      if (timerDurationSec === sec) btn.classList.add("active");
      btn.textContent = formatPresetLabel(sec);
      if (isCustom) {
        const del = document.createElement("span");
        del.className = "preset-del-x";
        del.textContent = "×";
        del.setAttribute("role", "button");
        del.setAttribute("aria-label", `Remove ${formatPresetLabel(sec)} preset`);
        del.addEventListener("click", (e) => {
          e.stopPropagation();
          customTimerPresets = customTimerPresets.filter(p => p !== sec);
          saveCustomTimerPresets();
          renderTimerPresets();
        });
        btn.appendChild(del);
      }
      btn.addEventListener("click", () => setTimerDurationSec(sec));
      group.appendChild(btn);
    });
  }

  function renderTimer() {
    const disp = document.getElementById("timerDisplay");
    if (disp) disp.textContent = formatTimer(timerRemainingSec);
    const pct = timerDurationSec > 0 ? ((timerDurationSec - timerRemainingSec) / timerDurationSec) * 100 : 0;
    document.getElementById("timerBarFill").style.width = Math.max(0, Math.min(100, pct)) + "%";
    document.getElementById("timerStartBtn").textContent = timerRunning
      ? "Pause"
      : (timerRemainingSec < timerDurationSec && timerRemainingSec > 0 ? "Resume" : "Start Focus");
    const timerBox = document.querySelector('[data-widget-panel="timer"] .timer-box');
    if (timerBox) timerBox.classList.toggle("is-running", timerRunning);
    if (disp) disp.classList.toggle("is-running", timerRunning);
    const startBtn = document.getElementById("timerStartBtn");
    if (startBtn) startBtn.classList.toggle("is-running", timerRunning);
    const barFill = document.getElementById("timerBarFill");
    if (barFill) barFill.classList.toggle("is-running", timerRunning);
    document.getElementById("timerMuteBtn").textContent = state.chimeEnabled ? "Chime On" : "Muted";
  }

  function setTimerDurationSec(sec) {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    timerRunning = false;
    timerDurationSec = sec;
    timerRemainingSec = sec;
    document.querySelectorAll("#timerPresetsGroup button").forEach(btn => {
      btn.classList.toggle("active", Number(btn.dataset.secs) === sec);
    });
    renderTimer();
  }

  let _studioAudioCtx = null;

  function getOrCreateAudioCtx() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!_studioAudioCtx || _studioAudioCtx.state === "closed") {
      _studioAudioCtx = new AudioCtx();
    }
    return _studioAudioCtx;
  }

  function unlockAudio() {
    try {
      const ctx = getOrCreateAudioCtx();
      if (!ctx) return null;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      // Play a tiny silent tick to unlock iOS/mobile Safari inside user gesture
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.00001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.01);
      return ctx;
    } catch (err) {
      return null;
    }
  }

  async function playChime(isPreview = false) {
    if (!isPreview && typeof AudioEngine !== "undefined" && typeof MagneticRail !== "undefined" && MagneticRail.isPairedAudioTimer() && AudioEngine.settings.softChime) {
      AudioEngine.playSoftChime();
      return;
    }
    if (!isPreview && !state.chimeEnabled) return;
    try {
      const ctx = getOrCreateAudioCtx();
      if (!ctx) return;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      const now = ctx.currentTime + 0.02;
      const notes = isPreview ? [587.33, 880.0] : [523.25, 659.25, 783.99, 1046.5];
      const peak = isPreview ? 0.09 : 0.18;
      const step = isPreview ? 0.11 : 0.14;
      const dur = isPreview ? 0.36 : 0.68;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t0 = now + i * step;
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
      });
    } catch (err) {
      // ignore audio errors
    }
  }

  function setTimerPreset(mins) {
    setTimerDurationSec(mins * 60);
  }

  function toggleTimer() {
    if (timerRunning) {
      clearInterval(timerInterval);
      timerInterval = null;
      timerRunning = false;
      renderTimer();
      return;
    }
    unlockAudio();
    if (timerRemainingSec <= 0) timerRemainingSec = timerDurationSec;
    timerRunning = true;
    renderTimer();
    timerInterval = setInterval(() => {
      timerRemainingSec -= 1;
      if (timerRemainingSec <= 0) {
        timerRemainingSec = 0;
        clearInterval(timerInterval);
        timerInterval = null;
        timerRunning = false;
        playChime();
      }
      renderTimer();
    }, 1000);
  }

  function resetTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    timerRunning = false;
    timerRemainingSec = timerDurationSec;
    renderTimer();
  }

  /* ---------------- Goal Cards ---------------- */
  window.__studioGetGoals = function () { return state.goals; };
  window.__studioRecordDeletedId = function (id) {
    if (!id) return;
    if (typeof DriveSync !== "undefined" && DriveSync && typeof DriveSync.recordDeleted === "function") {
      DriveSync.recordDeleted(id);
      return;
    }
    if (!state.deletedIds || typeof state.deletedIds !== "object" || Array.isArray(state.deletedIds)) state.deletedIds = {};
    state.deletedIds[String(id)] = new Date().toISOString();
  };
  window.__studioSaveAndRenderGoals = function () { saveState(); renderGoals(); };
  function renderGoals() {
    const _fsOv = document.getElementById("tasksFullscreenOverlay");
    if (_fsOv && !_fsOv.classList.contains("hidden") && typeof window.renderTasksFullscreen === "function") setTimeout(() => window.renderTasksFullscreen(), 0);
    const grid = document.getElementById("goalsGrid");
    let totalTasks = 0;
    let totalDone = 0;

    grid.innerHTML = state.goals.map(goal => {
      const count = goal.tasks.length;
      const done = goal.tasks.filter(t => t.done).length;
      totalTasks += count;
      totalDone += done;
      const pct = count > 0 ? Math.round((done / count) * 100) : 0;

      let nextTask = goal.tasks.find(t => t.id === goal.pinnedTaskId && !t.done);
      if (!nextTask) nextTask = goal.tasks.find(t => !t.done);

      const tasksHtml = goal.tasks.map(task => {
        const isPinned = nextTask && nextTask.id === task.id;
        return `
          <li class="task-item ${task.done ? "done" : ""}" data-goal-id="${escapeHtml(goal.id)}" data-task-id="${escapeHtml(task.id)}">
            <input type="checkbox" class="task-check" ${task.done ? "checked" : ""} aria-label="Toggle task ${escapeHtml(task.text)}">
            <span class="task-label" data-action="edit-task">${escapeHtml(task.text)}${task.url && /^https?:\/\//i.test(String(task.url).trim()) ? ` <a class="task-source-link" href="${escapeHtml(String(task.url).trim())}" target="_blank" rel="noopener noreferrer">${escapeHtml(task.source || "Source")} ↗</a>` : (task.source ? ` <span class="task-source-link is-muted">${escapeHtml(task.source)}</span>` : "")}</span>
            <div class="task-actions">
              ${!task.done ? `<button type="button" class="icon-btn ${isPinned ? "pinned" : ""}" data-action="pin-task">★</button>` : ""}
              <button type="button" class="icon-btn" data-action="delete-task">×</button>
            </div>
          </li>
        `;
      }).join("");

      return `
        <article class="goal-card" style="--block-color:${escapeHtml(goal.accent || "#2D7DD2")}; border-top: 2px solid color-mix(in srgb, ${escapeHtml(goal.accent || "#2D7DD2")} 72%, transparent);" data-goal-id="${escapeHtml(goal.id)}">
          <div class="goal-card-head">
            <div>
              <div class="goal-title-row">
                <span class="goal-marker" style="background:${escapeHtml(goal.accent || "#2D7DD2")};"></span>
                <h3 class="goal-name">${escapeHtml(goal.title)}</h3>
              </div>
              <div class="goal-sub">${escapeHtml(goal.subtitle)}</div>
            </div>
            <span class="goal-head-actions"><button type="button" class="block-color-btn" data-color-kind="goal" data-color-target="${escapeHtml(goal.id)}" aria-label="Change goal color"></button><button type="button" class="btn-util" data-action="edit-goal">Edit</button></span>
          </div>

          <div>
            <div class="goal-progress-meta">
              <span>${done} / ${count} done</span>
              <span>${pct}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%;"></div>
            </div>
          </div>

          <div class="next-action-box">
            <span class="next-label">Next</span>
            <span class="next-text">${nextTask ? escapeHtml(nextTask.text) : (count > 0 ? "All tasks cleared for now." : "Add your first task below.")}</span>
          </div>

          <ul class="task-list">${tasksHtml}</ul>

          <form class="quick-add-form" data-goal-id="${escapeHtml(goal.id)}">
            <input type="text" placeholder="Quick-add task..." aria-label="Add task to ${escapeHtml(goal.title)}">
            <button type="submit" class="btn-sm">Add</button>
          </form>
        </article>
      `;
    }).join("");

    document.getElementById("overallProgressLabel").textContent = `${totalDone} / ${totalTasks} tasks done`;
    const topBanner = document.getElementById("topTaskBanner");
    const topText = document.getElementById("topTaskText");
    const topGoal = document.getElementById("topTaskGoal");
    if (topBanner && topText && topGoal) {
      let topEntry = null;
      for (const g of (state.goals || [])) {
        if (!Array.isArray(g.tasks)) continue;
        const t = g.tasks.find(x => x.id === g.pinnedTaskId && !x.done) || g.tasks.find(x => !x.done);
        if (t) { topEntry = { text: t.text, goal: g.title }; break; }
      }
      if (topEntry) {
        topText.textContent = topEntry.text;
        topGoal.textContent = topEntry.goal;
        topBanner.classList.remove("hidden");
      } else {
        topBanner.classList.add("hidden");
      }
    }
  }

  /* ---------------- Two-Way Agent Prep Queue ---------------- */
  function categoryTagClass(cat) {
    const c = String(cat || "").toLowerCase();
    if (c.includes("web")) return "tag-website";
    if (c.includes("email") || c.includes("pitch")) return "tag-email";
    if (c.includes("insta") || c.includes("social")) return "tag-instagram";
    if (c.includes("research")) return "tag-research";
    return "tag-admin";
  }

  function priorityTagClass(prio) {
    const p = normalizePriority(prio);
    if (p === "High") return "tag-priority-high";
    if (p === "Low") return "tag-priority-low";
    return "tag-priority-normal";
  }

  function renderPrepQueue() {
    const grid = document.getElementById("prepGrid");
    const allCount = state.prepQueue.length;
    const workingCount = state.prepQueue.filter(p => p.status === "queued" || p.status === "in_progress" || p.status === "needs_revision").length;
    const reviewCount = state.prepQueue.filter(p => p.status === "ready_for_review").length;
    const doneCount = state.prepQueue.filter(p => p.status === "done").length;

    document.getElementById("cntAll").textContent = allCount;
    document.getElementById("cntWorking").textContent = workingCount;
    document.getElementById("cntReview").textContent = reviewCount;
    document.getElementById("cntDone").textContent = doneCount;
    document.getElementById("prepSummaryLabel").textContent = `${workingCount} working · ${reviewCount} ready for review · ${doneCount} done`;
    updateBubbleUI();

    const items = state.prepQueue.filter(p => {
      if (prepFilter === "working") return p.status === "queued" || p.status === "in_progress" || p.status === "needs_revision";
      if (prepFilter === "ready_for_review") return p.status === "ready_for_review";
      if (prepFilter === "done") return p.status === "done";
      return true;
    });

    if (items.length === 0) {
      grid.innerHTML = `<div class="empty-state">No items in this view. Click <strong>+ Task for STUDIO</strong> to queue a handoff, or <strong>Import prep.json</strong> to load completed drafts.</div>`;
      return;
    }

    grid.innerHTML = items.map(item => {
      const statusMeta = STATUS_META[item.status] || STATUS_META.queued;
      const isDone = item.status === "done";
      const followUpOpen = openFollowUpId === item.id;

      const followUpsHtml = item.followUps && item.followUps.length > 0
        ? `
          <div class="followup-history">
            <div class="prep-block-label" style="color:#FFB100;margin-bottom:2px;">Follow-Up History (${item.followUps.length})</div>
            ${item.followUps.map(fu => `
              <div class="followup-item">
                <span class="followup-time">${escapeHtml(formatTimestamp(fu.createdAt))}</span>${escapeHtml(fu.text)}
              </div>
            `).join("")}
          </div>
        `
        : "";

      const followUpComposerHtml = followUpOpen
        ? `
          <div class="followup-box" data-followup-form="${escapeHtml(item.id)}">
            <div class="prep-block-label" style="color:#FFB100;margin-bottom:0;">Add Follow-Up Instructions</div>
            <textarea class="followup-textarea" placeholder="What should change, be added, or researched next?"></textarea>
            <div class="followup-box-actions">
              <select class="status-select followup-target-status" aria-label="Target status after follow-up">
                <option value="needs_revision" selected>Move to: Needs Revision</option>
                <option value="queued">Move to: Queued</option>
              </select>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn-sm btn-ghost" data-prep-action="cancel-followup">Cancel</button>
                <button type="button" class="btn-sm btn-accent" data-prep-action="submit-followup">Save Follow-Up</button>
              </div>
            </div>
          </div>
        `
        : "";

      return `
        <article class="prep-card status-${escapeHtml(item.status)}" data-prep-id="${escapeHtml(item.id)}">
          <div class="prep-meta-top">
            <div class="prep-badges">
              <span class="tag ${categoryTagClass(item.category)}">${escapeHtml(item.category)}</span>
              <span class="tag ${priorityTagClass(item.priority)}">${escapeHtml(item.priority)}</span>
              <span class="status-pill status-pill-${escapeHtml(item.status)}">${escapeHtml(statusMeta.label)}</span>
            </div>
            <select class="status-select" data-prep-action="change-status" aria-label="Change status for ${escapeHtml(item.title)}">
              <option value="queued" ${item.status === "queued" ? "selected" : ""}>Queued</option>
              <option value="in_progress" ${item.status === "in_progress" ? "selected" : ""}>In Progress</option>
              <option value="ready_for_review" ${item.status === "ready_for_review" ? "selected" : ""}>Ready for Review</option>
              <option value="needs_revision" ${item.status === "needs_revision" ? "selected" : ""}>Needs Revision</option>
              <option value="done" ${item.status === "done" ? "selected" : ""}>Done</option>
            </select>
          </div>

          <div>
            <h3 class="prep-title">${escapeHtml(item.title)}</h3>
            <div class="prep-timestamp">Updated ${escapeHtml(formatTimestamp(item.updatedAt))}</div>
          </div>

          ${item.instructions ? `
            <div>
              <div class="prep-block-label">Instructions / Brief</div>
              <div class="prep-instructions">${escapeHtml(item.instructions)}</div>
            </div>
          ` : ""}

          ${item.cue ? `<div class="prep-cue"><b>Your part:</b> ${escapeHtml(item.cue)}</div>` : ""}

          <div>
            <div class="prep-block-label">
              <span>Result / Draft Output</span>
              ${item.output ? `<button type="button" class="btn-ghost btn-sm" style="padding:1px 6px;font-size:10.5px;" data-prep-action="copy">Copy Output</button>` : ""}
            </div>
            <div class="prep-body ${item.output ? "" : "prep-body-empty"}">${item.output ? escapeHtml(item.output) : "No draft output yet. Hand off via \"Copy Active Queue for Chat\", or paste a result in Edit / prep.json."}</div>
          </div>

          ${followUpsHtml}
          ${followUpComposerHtml}

          <div class="prep-actions">
            ${!isDone
              ? `<button type="button" class="btn-accent btn-primary-action" data-prep-action="approve">Approve &amp; Done</button>`
              : `<button type="button" class="btn-sm" data-prep-action="reopen">Reopen</button>`
            }
            <button type="button" class="btn-sm btn-soft" data-prep-action="open-followup">Give Follow-Up Instructions</button>
            <button type="button" class="btn-ghost btn-sm" data-prep-action="edit">Edit</button>
            <button type="button" class="btn-ghost btn-danger btn-sm" data-prep-action="delete" style="margin-left:auto;">Delete</button>
          </div>
        </article>
      `;
    }).join("");
  }

  function buildChatBriefText() {
    const activeItems = state.prepQueue
      .filter(p => p.status === "queued" || p.status === "needs_revision")
      .slice()
      .sort((a, b) => {
        const pa = PRIORITY_ORDER[a.priority] ?? 1;
        const pb = PRIORITY_ORDER[b.priority] ?? 1;
        if (pa !== pb) return pa - pb;
        return (a.status === "needs_revision" ? -1 : 1) - (b.status === "needs_revision" ? -1 : 1);
      });

    if (activeItems.length === 0) return null;

    const nowStr = new Date().toLocaleString([], { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
    const lines = [
      `STUDIO HANDOFF BRIEF (${nowStr})`,
      `Please work through these ${activeItems.length} active task(s) from my startup board and return a prep.json array using the exact IDs below (setting status to "ready_for_review", filling "output", and updating "updatedAt"):`,
      ""
    ];

    activeItems.forEach((item, idx) => {
      const label = STATUS_META[item.status] ? STATUS_META[item.status].label : item.status;
      lines.push(`${idx + 1}. [${item.priority.toUpperCase()} | ${item.category} | ${label}] ${item.title}`);
      lines.push(`   ID: ${item.id}`);
      if (item.instructions) {
        lines.push(`   Instructions: ${item.instructions.replace(/\n/g, "\n   ")}`);
      }
      if (item.followUps && item.followUps.length > 0) {
        lines.push(`   Follow-Up Notes:`);
        item.followUps.forEach(fu => {
          lines.push(`   - (${formatTimestamp(fu.createdAt)}) ${fu.text}`);
        });
      }
      if (item.output && item.status === "needs_revision") {
        const snippet = item.output.length > 350 ? item.output.slice(0, 350) + "…" : item.output;
        lines.push(`   Current Draft (revise this): ${snippet.replace(/\n/g, " / ")}`);
      }
      lines.push("");
    });

    return lines.join("\n").trim();
  }

  /* ---------------- Modals ---------------- */
  function openModal(id) {
    document.getElementById(id).classList.add("open");
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove("open");
  }

  function openScheduleModal(tab) {
    schedActiveTab = tab || "day";
    schedSelectedDateKey = toDateKey(new Date());
    schedEditingBlockId = null;
    renderScheduleModal();
    openModal("scheduleModal");
  }

    function setPrepModalTab(tab) {
    prepModalTab = tab;
    document.querySelectorAll("#prepModalTabs button").forEach(b => {
      b.classList.toggle("active", b.dataset.prepTab === tab);
    });
    document.getElementById("prepTabSingle").classList.toggle("hidden", tab !== "single");
    document.getElementById("prepTabJson").classList.toggle("hidden", tab !== "json");
    document.getElementById("prepJsonError").classList.add("hidden");
  }

  function openPrepModal(itemToEdit, initialTab) {
    editingPrepId = itemToEdit ? itemToEdit.id : null;
    document.getElementById("prepModalTitle").textContent = itemToEdit ? "Edit Handoff Item" : (initialTab === "json" ? "Import prep.json" : "New Task for STUDIO");
    document.getElementById("prepModalTabs").classList.toggle("hidden", Boolean(itemToEdit));
    setPrepModalTab(itemToEdit ? "single" : (initialTab || "single"));

    document.getElementById("prepInputCategory").value = itemToEdit ? (itemToEdit.category || "Admin") : "Website";
    document.getElementById("prepInputPriority").value = itemToEdit ? (itemToEdit.priority || "Normal") : "Normal";
    document.getElementById("prepInputStatus").value = itemToEdit ? (itemToEdit.status || "queued") : "queued";
    document.getElementById("prepInputTitle").value = itemToEdit ? itemToEdit.title : "";
    document.getElementById("prepInputInstructions").value = itemToEdit ? (itemToEdit.instructions || "") : "";
    document.getElementById("prepInputCue").value = itemToEdit ? (itemToEdit.cue || "") : "";
    document.getElementById("prepInputOutput").value = itemToEdit ? (itemToEdit.output || "") : "";
    document.getElementById("prepJsonTextarea").value = "";
    document.getElementById("prepJsonFile").value = "";
    document.getElementById("prepJsonError").classList.add("hidden");
    openModal("prepModal");
  }

  /* ---------------- Event Wiring ---------------- */
  function bindEvents() {
    document.querySelectorAll("[data-close-modal]").forEach(btn => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.remove("open");
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop.open").forEach(m => m.classList.remove("open"));
      }
    });

    // Topbar
    document.getElementById("btnOpenScheduleQuick").addEventListener("click", openScheduleModal);
    function switchHelpHubTab(tab) {
      const target = tab === "boot" ? "boot" : "backup";
      document.querySelectorAll(".help-hub-tab").forEach((btn) => {
        const active = btn.dataset.helpTab === target;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      document.getElementById("helpPanelBackup")?.classList.toggle("hidden", target !== "backup");
      document.getElementById("helpPanelBoot")?.classList.toggle("hidden", target !== "boot");
    }
    function openHelpHubModal(tab = "backup") {
      document.getElementById("backupError").classList.add("hidden");
      document.getElementById("confirmResetRow").classList.add("hidden");
      const bfi = document.getElementById("backupFileInput");
      if (bfi) bfi.value = "";
      const chk = document.getElementById("chkStartAsBubble");
      if (chk) chk.checked = Boolean(state.startAsBubble);
      switchHelpHubTab(tab);
      openModal("backupModal");
    }
    document.querySelectorAll(".help-hub-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchHelpHubTab(btn.dataset.helpTab));
    });
    window.switchHelpHubTab = switchHelpHubTab;
    window.openHelpHubModal = openHelpHubModal;
    document.getElementById("btnHelpHub")?.addEventListener("click", () => openHelpHubModal("backup"));
    document.getElementById("chkStartAsBubble").addEventListener("change", (e) => {
      state.startAsBubble = e.target.checked;
      saveState();
    });
    document.getElementById("btnMinimizeBubble").addEventListener("click", () => {
      if (bubbleModeActive) {
        exitBubbleMode(false);
      } else {
        enterBubbleMode(true);
      }
    });
    document.getElementById("btnBubbleDismiss").addEventListener("click", () => {
      bubbleSpeechOpen = false;
      updateBubbleUI();
    });
    document.getElementById("btnBubbleOpenDash").addEventListener("click", () => exitBubbleMode(false));
    document.getElementById("btnBubbleCheckQueue").addEventListener("click", () => exitBubbleMode(true));

    // Clickable open-window nudge subtitle -> customize time-bucket messages (bak138)
    const openNudgeEditor = () => {
      const cfg = (state.openWindowNudges && typeof state.openWindowNudges === "object")
        ? { ...DEFAULT_OPEN_WINDOW_NUDGES, ...state.openWindowNudges }
        : { ...DEFAULT_OPEN_WINDOW_NUDGES };
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ""; };
      setVal("nudgeUnder30", cfg.under30);
      setVal("nudge30to120", cfg.from30to120);
      setVal("nudge120to240", cfg.from120to240);
      setVal("nudgeOver240", cfg.over240);
      openModal("openNudgeModal");
    };
    const focusNudgeEl = document.getElementById("focusNudge");
    if (focusNudgeEl) {
      focusNudgeEl.addEventListener("click", () => {
        if (!focusNudgeEl.classList.contains("is-customizable")) return;
        openNudgeEditor();
      });
      focusNudgeEl.addEventListener("keydown", (e) => {
        if (!focusNudgeEl.classList.contains("is-customizable")) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openNudgeEditor();
        }
      });
    }
    const openNudgeForm = document.getElementById("openNudgeForm");
    if (openNudgeForm) {
      openNudgeForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const getVal = (id, fb) => {
          const el = document.getElementById(id);
          const v = el ? el.value.trim() : "";
          return v || fb;
        };
        state.openWindowNudges = {
          under30: getVal("nudgeUnder30", DEFAULT_OPEN_WINDOW_NUDGES.under30),
          from30to120: getVal("nudge30to120", DEFAULT_OPEN_WINDOW_NUDGES.from30to120),
          from120to240: getVal("nudge120to240", DEFAULT_OPEN_WINDOW_NUDGES.from120to240),
          over240: getVal("nudgeOver240", DEFAULT_OPEN_WINDOW_NUDGES.over240)
        };
        saveState();
        renderBanner();
        closeModal("openNudgeModal");
      });
    }
    const btnResetOpenNudges = document.getElementById("btnResetOpenNudges");
    if (btnResetOpenNudges) {
      btnResetOpenNudges.addEventListener("click", () => {
        const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
        setVal("nudgeUnder30", DEFAULT_OPEN_WINDOW_NUDGES.under30);
        setVal("nudge30to120", DEFAULT_OPEN_WINDOW_NUDGES.from30to120);
        setVal("nudge120to240", DEFAULT_OPEN_WINDOW_NUDGES.from120to240);
        setVal("nudgeOver240", DEFAULT_OPEN_WINDOW_NUDGES.over240);
      });
    }

    // Single Work Day / Off Day toggle button (per-date manual override over GCal auto-detect)
    const modeToggleBtnEl = document.getElementById("modeToggleBtn");
    if (modeToggleBtnEl) {
      modeToggleBtnEl.addEventListener("click", () => {
        const todayKey = toDateKey(new Date());
        const current = resolveDayMode(new Date()).mode;
        const next = current === "work" ? "studio" : "work";
        if (!state.dayModeOverride || typeof state.dayModeOverride !== "object") {
          state.dayModeOverride = {};
        }
        state.dayModeOverride[todayKey] = next;
        state.dayMode = next;
        saveState();
        renderBanner();
      });
    }

    // Timer (microwave-style right-to-left HH:MM:SS keypad input + persisted custom presets)
    renderTimerPresets();
    const timerDisp = document.getElementById("timerDisplay");
    const timerInp = document.getElementById("timerDisplayInput");
    let microwaveDigits = "";
    let microwaveFreshEntry = false;

    const formatMicrowaveDigits = (digits) => {
      const padded = String(digits || "").replace(/\D/g, "").slice(-6).padStart(6, "0");
      return `${padded.slice(0, 2)}:${padded.slice(2, 4)}:${padded.slice(4, 6)}`;
    };

    const parseMicrowaveSeconds = (digits) => {
      const clean = String(digits || "").replace(/\D/g, "").slice(-6);
      if (!clean) return null;
      const padded = clean.padStart(6, "0");
      const hh = parseInt(padded.slice(0, 2), 10) || 0;
      const mm = parseInt(padded.slice(2, 4), 10) || 0;
      const ss = parseInt(padded.slice(4, 6), 10) || 0;
      const total = hh * 3600 + mm * 60 + ss;
      return total > 0 ? Math.min(total, 36000) : null;
    };

    const secsToMicrowaveDigits = (sec) => {
      const total = Math.max(0, Math.floor(sec));
      const hh = Math.floor(total / 3600);
      const mm = Math.floor((total % 3600) / 60);
      const ss = total % 60;
      return `${String(hh).padStart(2, "0")}${String(mm).padStart(2, "0")}${String(ss).padStart(2, "0")}`.replace(/^0+/, "");
    };

    const closeTimerEdit = (commit) => {
      if (!timerInp || timerInp.classList.contains("hidden")) return;
      if (commit) {
        const parsed = parseMicrowaveSeconds(microwaveDigits);
        if (parsed !== null) {
          setTimerDurationSec(parsed);
        }
      }
      microwaveDigits = "";
      microwaveFreshEntry = false;
      timerInp.classList.add("hidden");
      if (timerDisp) timerDisp.classList.remove("hidden");
    };

    if (timerDisp && timerInp) {
      timerDisp.addEventListener("click", () => {
        if (timerRunning) {
          showToast("Pause timer to edit duration.");
          return;
        }
        microwaveDigits = secsToMicrowaveDigits(timerRemainingSec);
        microwaveFreshEntry = true;
        timerInp.value = formatMicrowaveDigits(microwaveDigits);
        timerDisp.classList.add("hidden");
        timerInp.classList.remove("hidden");
        timerInp.focus();
        timerInp.select();
      });
      timerInp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          closeTimerEdit(true);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          closeTimerEdit(false);
          return;
        }
        if (e.key === "Backspace") {
          e.preventDefault();
          if (microwaveFreshEntry) {
            microwaveDigits = "";
            microwaveFreshEntry = false;
          } else {
            microwaveDigits = microwaveDigits.slice(0, -1);
          }
          timerInp.value = formatMicrowaveDigits(microwaveDigits);
          return;
        }
        if (/^\d$/.test(e.key)) {
          e.preventDefault();
          if (microwaveFreshEntry) {
            microwaveDigits = "";
            microwaveFreshEntry = false;
          }
          if (microwaveDigits.length < 6) {
            microwaveDigits += e.key;
            // strip excess leading zeros beyond empty
            microwaveDigits = microwaveDigits.replace(/^0+(?=\d)/, "");
          }
          timerInp.value = formatMicrowaveDigits(microwaveDigits);
          return;
        }
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          // Block non-digit characters cleanly (no colons/letters needed)
          e.preventDefault();
        }
      });
      timerInp.addEventListener("input", () => {
        // Fallback for mobile soft keyboards / paste events
        const raw = timerInp.value.replace(/\D/g, "");
        if (microwaveFreshEntry && raw.length > 0) {
          microwaveFreshEntry = false;
        }
        microwaveDigits = raw.slice(-6).replace(/^0+(?=\d)/, "");
        timerInp.value = formatMicrowaveDigits(microwaveDigits);
      });
      timerInp.addEventListener("paste", (e) => {
        e.preventDefault();
        const pasted = (e.clipboardData || window.clipboardData).getData("text") || "";
        const digits = pasted.replace(/\D/g, "").slice(-6);
        microwaveFreshEntry = false;
        microwaveDigits = digits.replace(/^0+(?=\d)/, "");
        timerInp.value = formatMicrowaveDigits(microwaveDigits);
      });
      timerInp.addEventListener("blur", () => closeTimerEdit(true));
    }
    const addPresetBtn = document.getElementById("btnAddTimerPreset");
    if (addPresetBtn) {
      addPresetBtn.addEventListener("click", () => {
        const sec = timerDurationSec;
        if (sec <= 0) return;
        if (BUILTIN_TIMER_PRESETS.includes(sec) || customTimerPresets.includes(sec)) {
          showToast(`${formatPresetLabel(sec)} preset already saved.`);
          return;
        }
        customTimerPresets.push(sec);
        customTimerPresets.sort((a, b) => a - b);
        saveCustomTimerPresets();
        renderTimerPresets();
      });
    }
    document.getElementById("timerStartBtn").addEventListener("click", () => {
      closeTimerEdit(true);
      toggleTimer();
    });
    document.getElementById("timerResetBtn").addEventListener("click", resetTimer);
    document.getElementById("timerMuteBtn").addEventListener("click", () => {
      state.chimeEnabled = !state.chimeEnabled;
      saveState();
      renderTimer();
      if (state.chimeEnabled) {
        unlockAudio();
        playChime(true);
      }
    });

    // Clear accidental text selection when interacting with sliders or drag handles
    document.addEventListener("dragstart", (e) => {
      if (e.target && e.target.closest && e.target.closest('[draggable="true"], .segmented, .timer-presets')) {
        window.getSelection?.()?.removeAllRanges?.();
      }
    });

    // Uncheck all tasks (two-click safety)
    const uncheckBtn = document.getElementById("btnResetCompleted");
    uncheckBtn.addEventListener("click", () => {
      if (!pendingUncheckReset) {
        pendingUncheckReset = true;
        uncheckBtn.textContent = "Confirm Uncheck All";
        uncheckBtn.classList.add("btn-danger");
        setTimeout(() => {
          pendingUncheckReset = false;
          uncheckBtn.textContent = "Uncheck All?";
          uncheckBtn.classList.remove("btn-danger");
        }, 3500);
        return;
      }
      pendingUncheckReset = false;
      uncheckBtn.textContent = "Uncheck All?";
      uncheckBtn.classList.remove("btn-danger");
      state.goals.forEach(g => g.tasks.forEach(t => { t.done = false; }));
      saveState();
      renderGoals();
    });

    // Goal cards delegation
    const goalsGrid = document.getElementById("goalsGrid");
    goalsGrid.addEventListener("change", (e) => {
      if (!e.target.classList.contains("task-check")) return;
      const li = e.target.closest(".task-item");
      const goal = state.goals.find(g => g.id === li.dataset.goalId);
      if (!goal) return;
      const task = goal.tasks.find(t => t.id === li.dataset.taskId);
      if (!task) return;
      task.done = e.target.checked;
      task.updatedAt = new Date().toISOString();
      goal.updatedAt = task.updatedAt;
      saveState();
      renderGoals();
    });

    goalsGrid.addEventListener("click", (e) => {
      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;
      const action = actionEl.dataset.action;

      if (action === "edit-goal") {
        const card = actionEl.closest(".goal-card");
        const goal = state.goals.find(g => g.id === card.dataset.goalId);
        if (!goal) return;
        editingGoalId = goal.id;
        document.getElementById("goalEditTitle").value = goal.title;
        document.getElementById("goalEditTarget").value = goal.subtitle;
        openModal("goalMetaModal");
        return;
      }

      const li = actionEl.closest(".task-item");
      if (!li) return;
      const goal = state.goals.find(g => g.id === li.dataset.goalId);
      if (!goal) return;
      const task = goal.tasks.find(t => t.id === li.dataset.taskId);
      if (!task) return;

      if (action === "pin-task") {
        goal.pinnedTaskId = task.id;
        saveState();
        renderGoals();
      } else if (action === "delete-task") {
        if (typeof DriveSync !== "undefined") DriveSync.recordDeleted(task.id);
        goal.tasks = goal.tasks.filter(t => t.id !== task.id);
        if (goal.pinnedTaskId === task.id) goal.pinnedTaskId = null;
        saveState();
        renderGoals();
      } else if (action === "edit-task") {
        if (li.querySelector(".inline-edit-input")) return;
        const input = document.createElement("input");
        input.type = "text";
        input.className = "inline-edit-input";
        input.value = task.text;
        input.style.cssText = "flex:1;min-width:0;background:var(--bg-input);border:1px solid var(--accent-border);color:var(--text);font-size:12.5px;padding:2px 6px;border-radius:4px;";
        actionEl.replaceWith(input);
        input.focus();
        input.select();

        let committed = false;
        const commit = () => {
          if (committed) return;
          committed = true;
          const val = input.value.trim();
          if (val) task.text = val;
          saveState();
          renderGoals();
        };
        input.addEventListener("blur", commit);
        input.addEventListener("keydown", (ke) => {
          if (ke.key === "Enter") {
            ke.preventDefault();
            commit();
          } else if (ke.key === "Escape") {
            committed = true;
            renderGoals();
          }
        });
      }
    });

    goalsGrid.addEventListener("submit", (e) => {
      if (!e.target.classList.contains("quick-add-form")) return;
      e.preventDefault();
      const input = e.target.querySelector("input");
      const val = input.value.trim();
      if (!val) return;
      const goal = state.goals.find(g => g.id === e.target.dataset.goalId);
      if (!goal) return;
      goal.tasks.push({ id: uid("t"), text: val, done: false });
      saveState();
      renderGoals();
    });

    document.getElementById("btnSaveGoalMeta").addEventListener("click", () => {
      const goal = state.goals.find(g => g.id === editingGoalId);
      if (!goal) return;
      const t = document.getElementById("goalEditTitle").value.trim();
      const s = document.getElementById("goalEditTarget").value.trim();
      if (t) goal.title = t;
      goal.subtitle = s;
      saveState();
      renderGoals();
      closeModal("goalMetaModal");
    });

    // Dynamic Dock, Request App, Select Mode & Swappable Widget Slot listeners
    bindDockAndWidgetEvents();

    // Interactive Schedule / Calendar Modal handlers
    document.querySelectorAll("#schedModeTabs button").forEach(btn => {
      btn.addEventListener("click", () => {
        schedActiveTab = btn.dataset.schedTab;
        schedEditingBlockId = null;
        renderScheduleModal();
      });
    });

    document.getElementById("schedDatePicker").addEventListener("change", (e) => {
      if (!e.target.value) return;
      schedSelectedDateKey = e.target.value;
      schedEditingBlockId = null;
      renderScheduleModal();
    });

    function shiftSelectedDate(deltaDays) {
      const d = parseDateKey(schedSelectedDateKey);
      d.setDate(d.getDate() + deltaDays);
      schedSelectedDateKey = toDateKey(d);
      schedEditingBlockId = null;
      renderScheduleModal();
    }

    document.getElementById("btnSchedPrevDay").addEventListener("click", () => shiftSelectedDate(-1));
  document.getElementById("deskSchedDatePillWrap")?.addEventListener("click", () => { const p = document.getElementById("schedDatePicker"); if (p && typeof p.showPicker === "function") { try { p.showPicker(); } catch {} } });
    document.getElementById("btnSchedNextDay").addEventListener("click", () => shiftSelectedDate(1));
    document.getElementById("btnSchedToday").addEventListener("click", () => {
      schedSelectedDateKey = toDateKey(new Date());
      schedEditingBlockId = null;
      renderScheduleModal();
    });
    document.getElementById("btnSchedTomorrow")?.addEventListener("click", () => {
      const t = new Date();
      t.setDate(t.getDate() + 1);
      schedSelectedDateKey = toDateKey(t);
      schedEditingBlockId = null;
      renderScheduleModal();
    });

    document.getElementById("btnSchedResetDay").addEventListener("click", () => {
      if (state.dayOverrides && state.dayOverrides[schedSelectedDateKey]) {
        delete state.dayOverrides[schedSelectedDateKey];
        saveState();
        renderBanner();
        renderScheduleModal();
      }
    });

    let addOneOffCalTarget = "local";
    document.querySelectorAll("#addOneOffTarget button").forEach(btn => {
      btn.addEventListener("click", () => {
        addOneOffCalTarget = btn.dataset.calTarget === "gcal" ? "gcal" : "local";
        document.querySelectorAll("#addOneOffTarget button").forEach(b => {
          b.classList.toggle("active", b.dataset.calTarget === addOneOffCalTarget);
        });
      });
    });

    document.getElementById("btnSchedCalRefresh")?.addEventListener("click", async () => {
      if (typeof DriveSync === "undefined" || !DriveSync.hasValidToken()) {
        showToast("Sign in via Drive Sync first to refresh Google Calendar.");
        return;
      }
      await CalendarSync.pullFromCalendar(DriveSync, true);
    });

    function materializeGcalBlockInOverride(dateKey, blockId, gcalId) {
      const arr = ensureDayOverride(dateKey);
      let blk = arr.find(b => b.id === blockId || (gcalId && b.gcalEventId === gcalId));
      if (!blk && gcalId && typeof CalendarSync !== "undefined") {
        const ev = CalendarSync.findEvent(dateKey, gcalId);
        if (ev) {
          blk = {
            id: blockId || `gcal-${gcalId}`,
            gcalEventId: gcalId,
            calendarId: ev.calendarId || STUDIO_CONFIG.calendarId || "primary",
            htmlLink: ev.htmlLink || "",
            source: "gcal",
            title: ev.title,
            startMin: ev.startMin,
            endMin: ev.endMin,
            nudge: ev.description
              ? `<strong>Google Calendar:</strong> ${escapeHtml(ev.description.slice(0, 140))}`
              : "<strong>Google Calendar:</strong> synced scheduled event."
          };
          arr.push(blk);
        }
      }
      return { arr, blk };
    }

    document.getElementById("btnAddOneOff").addEventListener("click", async () => {
      const title = document.getElementById("addOneOffTitle").value.trim();
      const sMin = timeInputToMins(document.getElementById("addOneOffStart").value);
      const eMin = timeInputToMins(document.getElementById("addOneOffEnd").value);
      if (!title) { showToast("Enter a block title."); return; }
      if (eMin <= sMin) { showToast("End time must be after start time."); return; }
      const dateKey = schedSelectedDateKey;
      const arr = ensureDayOverride(dateKey);
      const newBlk = {
        id: uid("day"),
        title,
        startMin: sMin,
        endMin: eMin,
        nudge: addOneOffCalTarget === "gcal"
          ? "<strong>Google Calendar:</strong> synced scheduled event."
          : "<strong>One-off block:</strong> get it done cleanly."
      };
      arr.push(newBlk);
      document.getElementById("addOneOffTitle").value = "";
      saveState();
      renderBanner();
      renderScheduleModal();

      if (addOneOffCalTarget === "gcal") {
        if (!DriveSync.hasValidToken()) {
          showToast(`Saved "${title}" locally (sign in to add it to Google Calendar).`);
          return;
        }
        try {
          const created = await CalendarSync.createEvent({ dateKey, title, startMin: sMin, endMin: eMin });
          if (created && created.id) {
            newBlk.gcalEventId = created.id;
            newBlk.calendarId = created.calendarId || STUDIO_CONFIG.calendarId || "primary";
            newBlk.htmlLink = created.htmlLink || "";
            newBlk.source = "gcal";
            CalendarSync.upsertCachedEvent(dateKey, {
              gcalEventId: created.id,
              calendarId: newBlk.calendarId,
              title,
              startMin: sMin,
              endMin: eMin,
              htmlLink: newBlk.htmlLink,
              description: ""
            });
            saveState();
            renderBanner();
            renderScheduleModal();
          }
        } catch (err) {
          showToast(`Saved in STUDIO only — Calendar error: ${err.message}`);
        }
      } else {
      }
    });

    document.getElementById("schedDayList").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-sact]");
      if (!btn) return;
      const row = btn.closest(".sched-row");
      const blockId = row.dataset.dayBlockId;
      const rowGcalId = row.dataset.gcalId || "";
      const rowCalId = row.dataset.calendarId || "";
      const act = btn.dataset.sact;
      const dateKey = schedSelectedDateKey;

      if (act === "nudge") {
        const delta = Number(btn.dataset.delta) || 0;
        const { blk } = materializeGcalBlockInOverride(dateKey, blockId, rowGcalId);
        if (!blk) return;
        const dur = Math.max(15, blk.endMin - blk.startMin);
        blk.startMin = Math.min(1440 - 15, blk.startMin + delta);
        blk.endMin = Math.min(1440, blk.startMin + dur);
        if (blk.gcalEventId) {
          CalendarSync.upsertCachedEvent(dateKey, {
            gcalEventId: blk.gcalEventId,
            calendarId: blk.calendarId || rowCalId || STUDIO_CONFIG.calendarId || "primary",
            title: blk.title,
            startMin: blk.startMin,
            endMin: blk.endMin,
            htmlLink: blk.htmlLink || "",
            description: ""
          });
        }
        saveState();
        renderBanner();
        renderScheduleModal();
        if (blk.gcalEventId && DriveSync.hasValidToken()) {
          try {
            await CalendarSync.updateEvent({
              gcalEventId: blk.gcalEventId,
              calendarId: blk.calendarId || rowCalId,
              dateKey,
              title: blk.title,
              startMin: blk.startMin,
              endMin: blk.endMin
            });
          } catch (err) {
            showToast(`Shifted locally — Calendar sync failed: ${err.message}`);
          }
        }
      } else if (act === "edit") {
        const key = `day:${blockId}`;
        schedEditingBlockId = schedEditingBlockId === key ? null : key;
        renderScheduleModal();
      } else if (act === "save-edit") {
        const { blk } = materializeGcalBlockInOverride(dateKey, blockId, rowGcalId);
        if (!blk) return;
        const t = row.querySelector('[data-sfield="title"]').value.trim();
        const s = timeInputToMins(row.querySelector('[data-sfield="start"]').value);
        const en = timeInputToMins(row.querySelector('[data-sfield="end"]').value);
        const syncSel = row.querySelector('[data-sfield="syncTarget"]');
        const nextTarget = syncSel ? syncSel.value : (blk.gcalEventId ? "gcal" : "local");
        if (!t || en <= s) { showToast("Enter a valid title and end time after start."); return; }

        const prevGcalId = blk.gcalEventId || rowGcalId;
        const prevCalId = blk.calendarId || rowCalId || STUDIO_CONFIG.calendarId || "primary";

        if (prevGcalId && nextTarget === "local" && btn.dataset.confirmDetach !== "1") {
          btn.dataset.confirmDetach = "1";
          btn.textContent = "Confirm Remove from GCal";
          btn.classList.add("btn-danger");
          showToast("Click again to remove from Google Calendar (keeps block in STUDIO only).");
          setTimeout(() => {
            if (btn.isConnected && btn.dataset.confirmDetach === "1") {
              btn.dataset.confirmDetach = "";
              btn.textContent = "Save";
              btn.classList.remove("btn-danger");
            }
          }, 4000);
          return;
        }

        blk.title = t;
        blk.startMin = s;
        blk.endMin = en;
        schedEditingBlockId = null;

        if (prevGcalId && nextTarget === "local") {
          btn.dataset.confirmDetach = "";
          btn.textContent = "Save";
          btn.classList.remove("btn-danger");
          try {
            if (DriveSync.hasValidToken()) {
              await CalendarSync.deleteEvent(prevGcalId, prevCalId);
            }
          } catch (err) {
            showToast(`Calendar delete error: ${err.message}`);
          }
          CalendarSync.removeCachedEvent(dateKey, prevGcalId);
          delete blk.gcalEventId;
          delete blk.calendarId;
          delete blk.htmlLink;
          blk.source = "local";
          saveState();
          renderBanner();
          renderScheduleModal();
          return;
        }

        if (!prevGcalId && nextTarget === "gcal") {
          saveState();
          renderBanner();
          renderScheduleModal();
          if (!DriveSync.hasValidToken()) {
            showToast("Saved locally — sign in to add to Google Calendar.");
            return;
          }
          try {
            const created = await CalendarSync.createEvent({ dateKey, title: t, startMin: s, endMin: en });
            if (created && created.id) {
              blk.gcalEventId = created.id;
              blk.calendarId = created.calendarId || STUDIO_CONFIG.calendarId || "primary";
              blk.htmlLink = created.htmlLink || "";
              blk.source = "gcal";
              CalendarSync.upsertCachedEvent(dateKey, {
                gcalEventId: created.id,
                calendarId: blk.calendarId,
                title: t,
                startMin: s,
                endMin: en,
                htmlLink: blk.htmlLink,
                description: ""
              });
              saveState();
              renderBanner();
              renderScheduleModal();
            }
          } catch (err) {
            showToast(`Saved locally — Calendar error: ${err.message}`);
          }
          return;
        }

        if (prevGcalId && nextTarget === "gcal") {
          CalendarSync.upsertCachedEvent(dateKey, {
            gcalEventId: prevGcalId,
            calendarId: prevCalId,
            title: t,
            startMin: s,
            endMin: en,
            htmlLink: blk.htmlLink || "",
            description: ""
          });
          saveState();
          renderBanner();
          renderScheduleModal();
          if (DriveSync.hasValidToken()) {
            try {
              await CalendarSync.updateEvent({
                gcalEventId: prevGcalId,
                calendarId: prevCalId,
                dateKey,
                title: t,
                startMin: s,
                endMin: en
              });
            } catch (err) {
              showToast(`Updated locally — Calendar error: ${err.message}`);
            }
          } else {
            showToast("Updated locally (sign in to sync to Calendar).");
          }
          return;
        }

        saveState();
        renderBanner();
        renderScheduleModal();
      } else if (act === "delete") {
        const arr = ensureDayOverride(dateKey);
        const target = arr.find(b => b.id === blockId);
        const gcalId = (target && target.gcalEventId) || rowGcalId;
        const calId = (target && target.calendarId) || rowCalId || STUDIO_CONFIG.calendarId || "primary";
        if (typeof DriveSync !== "undefined") DriveSync.recordDeleted(blockId);
        state.dayOverrides[dateKey] = arr.filter(b => b.id !== blockId && (!gcalId || b.gcalEventId !== gcalId));
        if (gcalId) CalendarSync.removeCachedEvent(dateKey, gcalId);
        saveState();
        renderBanner();
        renderScheduleModal();
        if (gcalId && DriveSync.hasValidToken()) {
          try {
            await CalendarSync.deleteEvent(gcalId, calId);
          } catch (err) {
            showToast(`Removed locally — Calendar delete error: ${err.message}`);
          }
        } else {
        }
      }
    });

    // Recurring Templates handlers
    document.getElementById("phaseOverrideSelect").addEventListener("change", (e) => {
      state.schedule.phaseOverride = e.target.value;
      saveState();
      renderBanner();
    });

    document.getElementById("btnAddRecurring").addEventListener("click", () => {
      const title = document.getElementById("addRecTitle").value.trim();
      const phase = document.getElementById("addRecPhase").value;
      const sMin = timeInputToMins(document.getElementById("addRecStart").value);
      const eMin = timeInputToMins(document.getElementById("addRecEnd").value);
      if (!title || eMin <= sMin) { showToast("Enter a title and end time after start."); return; }
      state.recurringBlocks.push({
        id: uid("rb"),
        title,
        phase,
        startMin: sMin,
        endMin: eMin,
        days: [0, 1, 2, 3, 4, 5, 6],
        enabled: true,
        nudge: "<strong>Get to work:</strong> focus on this recurring block."
      });
      document.getElementById("addRecTitle").value = "";
      saveState();
      renderBanner();
      renderScheduleModal();
    });

    document.getElementById("schedRecurringList").addEventListener("change", (e) => {
      if (e.target.dataset.ract !== "toggle") return;
      const row = e.target.closest(".sched-row");
      const blk = state.recurringBlocks.find(b => b.id === row.dataset.recBlockId);
      if (!blk) return;
      blk.enabled = e.target.checked;
      saveState();
      renderBanner();
      renderScheduleModal();
    });

    document.getElementById("schedRecurringList").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ract]");
      if (!btn || btn.tagName === "INPUT") return;
      const row = btn.closest(".sched-row");
      const blk = state.recurringBlocks.find(b => b.id === row.dataset.recBlockId);
      if (!blk) return;
      const act = btn.dataset.ract;

      if (act === "toggle-dow") {
        const dow = Number(btn.dataset.dow);
        if (!Array.isArray(blk.days)) blk.days = [0, 1, 2, 3, 4, 5, 6];
        if (blk.days.includes(dow)) blk.days = blk.days.filter(d => d !== dow);
        else blk.days.push(dow);
        saveState();
        renderBanner();
        renderScheduleModal();
      } else if (act === "edit") {
        const key = `rec:${blk.id}`;
        schedEditingBlockId = schedEditingBlockId === key ? null : key;
        renderScheduleModal();
      } else if (act === "save-edit") {
        const t = row.querySelector('[data-rfield="title"]').value.trim();
        const ph = row.querySelector('[data-rfield="phase"]').value;
        const s = timeInputToMins(row.querySelector('[data-rfield="start"]').value);
        const en = timeInputToMins(row.querySelector('[data-rfield="end"]').value);
        if (!t || en <= s) { showToast("Enter a valid title and end time after start."); return; }
        blk.title = t;
        blk.phase = ph;
        blk.startMin = s;
        blk.endMin = en;
        schedEditingBlockId = null;
        saveState();
        renderBanner();
        renderScheduleModal();
      } else if (act === "delete") {
        state.recurringBlocks = state.recurringBlocks.filter(b => b.id !== blk.id);
        saveState();
        renderBanner();
        renderScheduleModal();
      }
    });

    // Clicking header Sprint badge opens Schedule modal straight to Sprints tab
    const openSprintsTab = () => {
      schedActiveTab = "sprints";
      schedEditingBlockId = null;
      renderScheduleModal();
      openModal("scheduleModal");
    };
    const phaseBadgeEl = document.getElementById("phaseBadge");
    if (phaseBadgeEl) {
      phaseBadgeEl.addEventListener("click", openSprintsTab);
      phaseBadgeEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openSprintsTab();
        }
      });
    }

    // Named Sprints handlers
    const sprintStartEl = document.getElementById("addSprintStart");
    const sprintEndEl = document.getElementById("addSprintEnd");
    if (sprintStartEl && !sprintStartEl.value) sprintStartEl.value = toDateKey(new Date());
    if (sprintEndEl && !sprintEndEl.value) {
      const d7 = new Date();
      d7.setDate(d7.getDate() + 6);
      sprintEndEl.value = toDateKey(d7);
    }

    document.getElementById("btnAddSprint")?.addEventListener("click", () => {
      const name = (document.getElementById("addSprintName")?.value || "").trim();
      const startDate = document.getElementById("addSprintStart")?.value || "";
      const endDate = document.getElementById("addSprintEnd")?.value || "";
      if (!name) { showToast("Enter a sprint name."); return; }
      if (!startDate || !endDate || endDate < startDate) { showToast("Pick a valid start and end date."); return; }
      if (!Array.isArray(state.customSprints)) state.customSprints = [];
      const nowIso = new Date().toISOString();
      state.customSprints.push({ id: uid("sp"), name, startDate, endDate, createdAt: nowIso, updatedAt: nowIso });
      document.getElementById("addSprintName").value = "";
      saveState();
      renderBanner();
      renderScheduleModal();
    });

    document.getElementById("schedSprintList")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-spact]");
      if (!btn) return;
      const row = btn.closest(".sched-row");
      const id = row?.dataset.sprintId;
      if (!id || !Array.isArray(state.customSprints)) return;
      const sp = state.customSprints.find(x => x.id === id);
      const act = btn.dataset.spact;
      if (act === "edit") {
        const key = `sprint:${id}`;
        schedEditingBlockId = schedEditingBlockId === key ? null : key;
        renderScheduleModal();
      } else if (act === "save-edit" && sp) {
        const name = (row.querySelector('[data-spfield="name"]')?.value || "").trim();
        const startDate = row.querySelector('[data-spfield="start"]')?.value || "";
        const endDate = row.querySelector('[data-spfield="end"]')?.value || "";
        if (!name || !startDate || !endDate || endDate < startDate) {
          showToast("Enter a valid sprint name and date range.");
          return;
        }
        sp.name = name;
        sp.startDate = startDate;
        sp.endDate = endDate;
        sp.updatedAt = new Date().toISOString();
        schedEditingBlockId = null;
        saveState();
        renderBanner();
        renderScheduleModal();
      } else if (act === "delete") {
        if (typeof DriveSync !== "undefined") DriveSync.recordDeleted(id);
        state.customSprints = state.customSprints.filter(x => x.id !== id);
        if (schedEditingBlockId === `sprint:${id}`) schedEditingBlockId = null;
        saveState();
        renderBanner();
        renderScheduleModal();
      }
    });

    const resetSchedBtn = document.getElementById("btnResetSchedule");
    resetSchedBtn.addEventListener("click", () => {
      if (!pendingResetDefaults) {
        pendingResetDefaults = true;
        resetSchedBtn.textContent = "Confirm Reset Defaults";
        setTimeout(() => {
          pendingResetDefaults = false;
          resetSchedBtn.textContent = "Reset Defaults";
        }, 3500);
        return;
      }
      pendingResetDefaults = false;
      resetSchedBtn.textContent = "Reset Defaults";
      state.schedule = { ...DEFAULT_SCHEDULE };
      state.recurringBlocks = makeDefaultRecurringBlocks();
      state.dayOverrides = {};
      saveState();
      renderBanner();
      renderScheduleModal();
    });

        // Prep Queue Toolbar Buttons
    document.getElementById("btnAddTaskForAssistant").addEventListener("click", () => openPrepModal(null, "single"));
    document.getElementById("btnImportPrepJson").addEventListener("click", () => openPrepModal(null, "json"));
    document.getElementById("btnCopyQueueForChat").addEventListener("click", () => {
      const brief = buildChatBriefText();
      if (!brief) {
        showToast("No Queued or Needs Revision tasks to copy.");
        return;
      }
      copyText(brief, "Active queue brief copied — paste into Gemini chat.");
    });

    document.querySelectorAll("[data-prep-filter]").forEach(btn => {
      btn.addEventListener("click", () => {
        prepFilter = btn.dataset.prepFilter;
        document.querySelectorAll("[data-prep-filter]").forEach(b => {
          b.classList.toggle("active", b.dataset.prepFilter === prepFilter);
        });
        renderPrepQueue();
      });
    });

    document.querySelectorAll("#prepModalTabs button").forEach(btn => {
      btn.addEventListener("click", () => setPrepModalTab(btn.dataset.prepTab));
    });

    document.getElementById("prepJsonFile").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        document.getElementById("prepJsonTextarea").value = String(reader.result || "");
        document.getElementById("prepJsonError").classList.add("hidden");
      };
      reader.readAsText(file);
    });

    document.getElementById("btnSavePrep").addEventListener("click", () => {
      if (prepModalTab === "single") {
        const title = document.getElementById("prepInputTitle").value.trim();
        if (!title) {
          showToast("Please add a title.");
          return;
        }
        const category = document.getElementById("prepInputCategory").value;
        const priority = document.getElementById("prepInputPriority").value;
        const status = normalizeStatus(document.getElementById("prepInputStatus").value);
        const instructions = document.getElementById("prepInputInstructions").value.trim();
        const cue = document.getElementById("prepInputCue").value.trim();
        const output = document.getElementById("prepInputOutput").value.trim();
        const nowIso = new Date().toISOString();

        if (editingPrepId) {
          const item = state.prepQueue.find(p => p.id === editingPrepId);
          if (item) {
            item.category = category;
            item.priority = priority;
            item.status = status;
            item.title = title;
            item.instructions = instructions;
            item.cue = cue;
            item.output = output;
            item.updatedAt = nowIso;
          }
        } else {
          state.prepQueue.unshift({
            id: uid("prep"),
            title,
            category,
            priority,
            status,
            instructions,
            cue,
            output,
            followUps: [],
            updatedAt: nowIso
          });
        }
        saveState();
        renderPrepQueue();
        closeModal("prepModal");
      } else {
        const errBox = document.getElementById("prepJsonError");
        errBox.classList.add("hidden");
        const raw = document.getElementById("prepJsonTextarea").value.trim();
        if (!raw) {
          errBox.textContent = "Paste JSON text or choose a prep.json file first.";
          errBox.classList.remove("hidden");
          return;
        }
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch (err) {
          errBox.textContent = "Invalid JSON: " + err.message;
          errBox.classList.remove("hidden");
          return;
        }
        const arr = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.assistantQueue) ? parsed.assistantQueue : (parsed && Array.isArray(parsed.prepQueue) ? parsed.prepQueue : (parsed && Array.isArray(parsed.items) ? parsed.items : [parsed])));
        const normalized = arr.map(normalizePrepRecord).filter(Boolean);
        if (normalized.length === 0) {
          errBox.textContent = "No valid items found. Each object needs at least a \"title\".";
          errBox.classList.remove("hidden");
          return;
        }
        const mode = document.querySelector('input[name="prepImportMode"]:checked').value;
        if (mode === "replace") {
          state.prepQueue = normalized;
        } else {
          let updated = 0;
          let added = 0;
          normalized.forEach(incoming => {
            const idx = state.prepQueue.findIndex(existing => existing.id === incoming.id);
            if (idx !== -1) {
              const existing = state.prepQueue[idx];
              state.prepQueue[idx] = {
                ...existing,
                ...incoming,
                instructions: incoming.instructions || existing.instructions,
                cue: incoming.cue || existing.cue,
                followUps: incoming.followUps && incoming.followUps.length > 0 ? incoming.followUps : existing.followUps,
                updatedAt: incoming.updatedAt || new Date().toISOString()
              };
              updated++;
            } else {
              state.prepQueue.unshift(incoming);
              added++;
            }
          });
        }
        saveState();
        renderPrepQueue();
        closeModal("prepModal");
      }
    });

    // Prep card delegation (status dropdown, approve, follow-up loop, copy, edit, delete)
    const prepGrid = document.getElementById("prepGrid");
    prepGrid.addEventListener("change", (e) => {
      if (e.target.dataset.prepAction !== "change-status") return;
      const card = e.target.closest(".prep-card");
      const item = state.prepQueue.find(p => p.id === card.dataset.prepId);
      if (!item) return;
      item.status = normalizeStatus(e.target.value);
      item.updatedAt = new Date().toISOString();
      saveState();
      renderPrepQueue();
    });

    prepGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-prep-action]");
      if (!btn || btn.tagName === "SELECT") return;
      const card = btn.closest(".prep-card");
      const item = state.prepQueue.find(p => p.id === card.dataset.prepId);
      if (!item) return;
      const action = btn.dataset.prepAction;

      if (action === "copy") {
        copyText(item.output, `Copied "${item.title}"`);
      } else if (action === "approve") {
        item.status = "done";
        item.updatedAt = new Date().toISOString();
        if (openFollowUpId === item.id) openFollowUpId = null;
        saveState();
        renderPrepQueue();
      } else if (action === "reopen") {
        item.status = "queued";
        item.updatedAt = new Date().toISOString();
        saveState();
        renderPrepQueue();
      } else if (action === "open-followup") {
        openFollowUpId = openFollowUpId === item.id ? null : item.id;
        renderPrepQueue();
        if (openFollowUpId === item.id) {
          const ta = prepGrid.querySelector(`[data-followup-form="${CSS.escape(item.id)}"] .followup-textarea`);
          if (ta) ta.focus();
        }
      } else if (action === "cancel-followup") {
        openFollowUpId = null;
        renderPrepQueue();
      } else if (action === "submit-followup") {
        const box = card.querySelector(".followup-box");
        const note = box.querySelector(".followup-textarea").value.trim();
        const targetStatus = box.querySelector(".followup-target-status").value;
        if (!note) {
          showToast("Write a short follow-up note first.");
          return;
        }
        if (!Array.isArray(item.followUps)) item.followUps = [];
        item.followUps.push({ id: uid("fu"), text: note, createdAt: new Date().toISOString() });
        item.status = normalizeStatus(targetStatus);
        item.updatedAt = new Date().toISOString();
        openFollowUpId = null;
        saveState();
        renderPrepQueue();
      } else if (action === "edit") {
        openPrepModal(item, "single");
      } else if (action === "delete") {
        if (typeof DriveSync !== "undefined") DriveSync.recordDeleted(item.id);
        state.prepQueue = state.prepQueue.filter(p => p.id !== item.id);
        if (openFollowUpId === item.id) openFollowUpId = null;
        saveState();
        renderPrepQueue();
      }
    });

    // Setup schema copy
    document.getElementById("btnCopySchema").addEventListener("click", () => {
      copyText(document.getElementById("schemaCodeBlock").textContent, "prep.json schema copied.");
    });

    // Backup Export / Import / Hard Reset
    document.getElementById("btnExportBackup").addEventListener("click", () => {
      const payload = JSON.stringify(state, null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `studio-dashboard-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });

    document.getElementById("btnCopyBackup").addEventListener("click", () => {
      copyText(JSON.stringify(state, null, 2), "Full backup JSON copied.");
    });

    document.getElementById("backupFileInput").addEventListener("change", (e) => {
      const errBox = document.getElementById("backupError");
      errBox.classList.add("hidden");
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          if (!parsed || !Array.isArray(parsed.goals) || !Array.isArray(parsed.prepQueue)) {
            throw new Error("Missing goals or prepQueue arrays.");
          }
          parsed.schedule = { ...DEFAULT_SCHEDULE, ...(parsed.schedule || {}) };
          parsed.prepQueue = parsed.prepQueue.map(normalizePrepRecord).filter(Boolean);
          state = parsed;
          saveState();
          renderBanner();
          renderGoals();
          renderPrepQueue();
          renderTimer();
          closeModal("backupModal");
        } catch (err) {
          errBox.textContent = "Could not restore backup: " + err.message;
          errBox.classList.remove("hidden");
        }
      };
      reader.readAsText(file);
    });

    document.getElementById("btnHardReset").addEventListener("click", () => {
      document.getElementById("confirmResetRow").classList.remove("hidden");
    });
    document.getElementById("btnCancelHardReset").addEventListener("click", () => {
      document.getElementById("confirmResetRow").classList.add("hidden");
    });
    document.getElementById("btnConfirmHardReset").addEventListener("click", () => {
      state = makeDefaultState();
      openFollowUpId = null;
      saveState();
      renderBanner();
      renderGoals();
      renderPrepQueue();
      resetTimer();
      closeModal("backupModal");
    });
  }

  /* ---------------- Comic PDF Converter (Ported Core Logic) ---------------- */
  const CONV_PRESETS = {
    email: { label: "Email (<10 MB)", maxDim: 1600, quality: 72 },
    web:   { label: "Web / Discord",  maxDim: 1920, quality: 82 },
    print: { label: "Print (300 DPI)", maxDim: 3300, quality: 95 }
  };

  const convState = {
    sheets: [], // { id, type: 'single' | 'spread', pages: [{ id, name, size, width, height, url, rotation, filter }] }
    nextId: 1,
    dragIndex: null,
    isExporting: false,
    preset: "web",
    maxDim: 1920,
    rtl: false,
    pendingClear: false
  };

  function convFormatBytes(bytes) {
    if (!bytes || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2) + " " + units[i];
  }

  function convShowError(msg) {
    const el = document.getElementById("convErrorBanner");
    if (!msg) {
      el.classList.add("hidden");
      return;
    }
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function convFilterClass(filter) {
    if (filter === "grayscale") return "filter-grayscale";
    if (filter === "bw") return "filter-bw";
    if (filter === "3color") return "filter-3color";
    if (filter === "4color") return "filter-4color";
    return "";
  }

  function convLoadImg(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not decode image"));
      img.src = url;
    });
  }

  function convApplyPreset(key) {
    const p = CONV_PRESETS[key];
    if (!p) return;
    convState.preset = key;
    convState.maxDim = p.maxDim;
    document.getElementById("convQuality").value = p.quality;
    document.getElementById("convQualityVal").textContent = `${(p.quality / 100).toFixed(2)} (${p.quality}%)`;
    document.getElementById("convPresetBadge").textContent = p.label;
    document.querySelectorAll(".conv-preset-btn").forEach(btn => {
      btn.classList.toggle("btn-soft", btn.dataset.preset === key);
    });
    convUpdateSummary();
  }

  function convNaturalSort() {
    convState.sheets.sort((a, b) =>
      a.pages[0].name.localeCompare(b.pages[0].name, undefined, { numeric: true, sensitivity: "base" })
    );
    renderConverter();
  }

  function convUpdateSummary() {
    const sheetCount = convState.sheets.length;
    const totalImgs = convState.sheets.reduce((sum, s) => sum + s.pages.length, 0);
    const quality = parseInt(document.getElementById("convQuality").value, 10) / 100;
    const rawBytes = convState.sheets.reduce((sum, s) => sum + s.pages.reduce((ps, p) => ps + (p.size || 0), 0), 0);
    const estBytes = rawBytes * (0.3 + quality * 0.65);

    document.getElementById("convSizeEstimate").textContent = `Est. ~${convFormatBytes(estBytes)}`;
    document.getElementById("convSummaryText").textContent =
      `${sheetCount} ${sheetCount === 1 ? "sheet" : "sheets"} (${totalImgs} ${totalImgs === 1 ? "img" : "imgs"})`;
    document.getElementById("btnConvGenerate").disabled = sheetCount === 0 || convState.isExporting;
  }

  function convMoveSheetTo(fromIdx, targetOneBased) {
    const clamped = Math.max(1, Math.min(convState.sheets.length, targetOneBased)) - 1;
    if (clamped === fromIdx) { renderConverter(); return; }
    const [moved] = convState.sheets.splice(fromIdx, 1);
    convState.sheets.splice(clamped, 0, moved);
    renderConverter();
  }

  function convLinkSheetTo(fromIdx, targetOneBased) {
    const targetIdx = Math.max(1, Math.min(convState.sheets.length, targetOneBased)) - 1;
    if (targetIdx === fromIdx) { renderConverter(); return; }
    const source = convState.sheets[fromIdx];
    const target = convState.sheets[targetIdx];
    if (source.type !== "single" || target.type !== "single") {
      showToast("Both pages must be single (unlinked) to lock into a spread.");
      renderConverter();
      return;
    }
    target.type = "spread";
    target.pages.push(source.pages[0]);
    convState.sheets.splice(fromIdx, 1);
    renderConverter();
  }

  async function convReplacePage(pageObj, file) {
    if (!file || (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp)$/i.test(file.name))) {
      showToast("Drop a valid JPEG, PNG, or WebP image to replace.");
      return;
    }
    const newUrl = URL.createObjectURL(file);
    try {
      const img = await convLoadImg(newUrl);
      if (pageObj.url && pageObj.url.startsWith("blob:")) URL.revokeObjectURL(pageObj.url);
      pageObj.url = newUrl;
      pageObj.name = file.name;
      pageObj.size = file.size;
      pageObj.width = img.naturalWidth;
      pageObj.height = img.naturalHeight;
      renderConverter();
    } catch {
      URL.revokeObjectURL(newUrl);
      showToast("Could not decode dropped image.");
    }
  }

  async function convHandleFiles(fileList) {
    convShowError("");
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const validExts = /\.(jpe?g|png|webp)$/i;
    const rejected = [];
    const added = [];

    for (const file of files) {
      const isImg = file.type.startsWith("image/") && /(jpeg|jpg|png|webp)/i.test(file.type);
      if (!isImg && !validExts.test(file.name)) { rejected.push(file.name); continue; }
      const url = URL.createObjectURL(file);
      try {
        const img = await convLoadImg(url);
        added.push({
          id: convState.nextId++,
          type: "single",
          pages: [{
            id: convState.nextId++,
            name: file.name,
            size: file.size,
            width: img.naturalWidth,
            height: img.naturalHeight,
            url,
            rotation: 0,
            filter: "original"
          }]
        });
      } catch {
        URL.revokeObjectURL(url);
        rejected.push(file.name);
      }
    }

    if (added.length) {
      convState.sheets.push(...added);
      convNaturalSort();
    }
    if (rejected.length) {
      convShowError(`Skipped unsupported file(s): ${rejected.join(", ")}. Use JPEG, PNG, or WebP.`);
    }
  }

  function renderConverter() {
    convUpdateSummary();
    const grid = document.getElementById("convSheetGrid");
    const rtlBtn = document.getElementById("convRtlBtn");
    rtlBtn.textContent = convState.rtl ? "Manga RTL: ON" : "Manga RTL: OFF";
    rtlBtn.classList.toggle("btn-soft", convState.rtl);
    rtlBtn.setAttribute("aria-pressed", String(convState.rtl));

    grid.innerHTML = "";
    if (convState.sheets.length === 0) {
      grid.innerHTML = `<div class="conv-empty">No pages loaded yet. Drop JPEG, PNG, or WebP comic pages above—or click <strong>Load Project</strong> to open a saved .monkeyaround.json file.</div>`;
      return;
    }

    convState.sheets.forEach((sheet, idx) => {
      const isSpread = sheet.type === "spread";
      const displayPages = (isSpread && convState.rtl) ? [sheet.pages[1], sheet.pages[0]] : sheet.pages;
      const filterVal = sheet.pages[0].filter || "original";

      const card = document.createElement("div");
      card.className = `conv-sheet-card ${isSpread ? "is-spread" : ""}`;
      card.draggable = true;
      card.dataset.sheetIdx = idx;

      const slotsHtml = displayPages.map((p, pi) => {
        const realPageIdx = (isSpread && convState.rtl) ? (1 - pi) : pi;
        return `
          <div class="conv-preview-slot" data-drop-page-idx="${realPageIdx}" style="${isSpread && pi === 0 ? "border-right:1px solid var(--border-strong);padding-right:4px;" : ""}">
            <img src="${p.url}" alt="${escapeHtml(p.name)}" class="${convFilterClass(p.filter)}" style="transform:rotate(${p.rotation || 0}deg);" loading="lazy">
            <div class="conv-replace-overlay hidden">Drop to replace</div>
          </div>
        `;
      }).join("");

      const joinedNames = sheet.pages.map(p => p.name).join(" + ");
      const totalBytes = sheet.pages.reduce((s, p) => s + (p.size || 0), 0);

      card.innerHTML = `
        <div class="conv-sheet-head">
          <span class="conv-sheet-num">${isSpread ? `SPREAD ${idx + 1} · ${convState.rtl ? "RTL" : "LTR"}` : `PAGE ${idx + 1}`}</span>
          <span>${sheet.pages[0].width || 0}×${sheet.pages[0].height || 0} · ${convFormatBytes(totalBytes)}</span>
        </div>

        <div class="conv-preview-wrap">${slotsHtml}</div>

        <div class="conv-filename">${escapeHtml(joinedNames)}</div>

        <div class="conv-card-row">
          <div style="display:flex; align-items:center; gap:4px;">
            <button type="button" class="btn-sm" data-cact="up" ${idx === 0 ? "disabled" : ""}>&lt;</button>
            <input type="number" class="conv-jump-input" data-cact="jump" min="1" max="${convState.sheets.length}" value="${idx + 1}" aria-label="Page position">
            <button type="button" class="btn-sm" data-cact="down" ${idx === convState.sheets.length - 1 ? "disabled" : ""}>&gt;</button>
          </div>
          <div style="display:flex; align-items:center; gap:4px;">
            <button type="button" class="btn-sm" data-cact="rotate">↻</button>
            <select class="conv-select conv-select-sm" data-cact="filter">
              <option value="original" ${filterVal === "original" ? "selected" : ""}>Original</option>
              <option value="grayscale" ${filterVal === "grayscale" ? "selected" : ""}>Gray</option>
              <option value="bw" ${filterVal === "bw" ? "selected" : ""}>B&amp;W Ink</option>
              <option value="3color" ${filterVal === "3color" ? "selected" : ""}>3-Color</option>
              <option value="4color" ${filterVal === "4color" ? "selected" : ""}>4-Color</option>
            </select>
            <button type="button" class="btn-ghost btn-danger btn-sm" data-cact="remove">×</button>
          </div>
        </div>

        <div class="conv-link-row" data-role="link-wrap">
          ${!isSpread
            ? `<button type="button" class="btn-sm btn-soft" data-cact="open-link">Lock Spread</button>`
            : `<button type="button" class="btn-sm" data-cact="swap">Swap L/R</button>
               <button type="button" class="btn-sm btn-soft" data-cact="unlink">Unlock</button>`
          }
        </div>
      `;

      // Events
      card.querySelector('[data-cact="remove"]').addEventListener("click", (e) => {
        e.stopPropagation();
        sheet.pages.forEach(p => { if (p.url && p.url.startsWith("blob:")) URL.revokeObjectURL(p.url); });
        convState.sheets.splice(idx, 1);
        renderConverter();
      });

      card.querySelector('[data-cact="rotate"]').addEventListener("click", (e) => {
        e.stopPropagation();
        sheet.pages.forEach(p => { p.rotation = ((p.rotation || 0) + 90) % 360; });
        renderConverter();
      });

      card.querySelector('[data-cact="filter"]').addEventListener("change", (e) => {
        e.stopPropagation();
        sheet.pages.forEach(p => { p.filter = e.target.value; });
        renderConverter();
      });

      card.querySelector('[data-cact="up"]').addEventListener("click", (e) => {
        e.stopPropagation();
        if (idx > 0) convMoveSheetTo(idx, idx);
      });
      card.querySelector('[data-cact="down"]').addEventListener("click", (e) => {
        e.stopPropagation();
        if (idx < convState.sheets.length - 1) convMoveSheetTo(idx, idx + 2);
      });

      const jumpInput = card.querySelector('[data-cact="jump"]');
      const commitJump = () => {
        const val = parseInt(jumpInput.value, 10);
        if (isNaN(val)) { jumpInput.value = idx + 1; return; }
        convMoveSheetTo(idx, val);
      };
      jumpInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); commitJump(); }
        else if (e.key === "Escape") { jumpInput.value = idx + 1; jumpInput.blur(); }
      });
      jumpInput.addEventListener("blur", commitJump);

      const openLinkBtn = card.querySelector('[data-cact="open-link"]');
      if (openLinkBtn) {
        openLinkBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const wrap = card.querySelector('[data-role="link-wrap"]');
          wrap.innerHTML = `
            <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);">Pair w/ #</span>
            <input type="number" min="1" max="${convState.sheets.length}" placeholder="#" class="conv-jump-input" data-role="link-input">
          `;
          const inp = wrap.querySelector('[data-role="link-input"]');
          inp.focus();
          const commitLink = () => {
            const targetNum = parseInt(inp.value, 10);
            if (isNaN(targetNum)) { renderConverter(); return; }
            convLinkSheetTo(idx, targetNum);
          };
          inp.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") { ev.preventDefault(); commitLink(); }
            else if (ev.key === "Escape") { renderConverter(); }
          });
          inp.addEventListener("blur", commitLink);
        });
      }

      const swapBtn = card.querySelector('[data-cact="swap"]');
      if (swapBtn) {
        swapBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          sheet.pages.reverse();
          renderConverter();
        });
      }

      const unlinkBtn = card.querySelector('[data-cact="unlink"]');
      if (unlinkBtn) {
        unlinkBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const [p1, p2] = sheet.pages;
          convState.sheets.splice(idx, 1,
            { id: convState.nextId++, type: "single", pages: [p1] },
            { id: convState.nextId++, type: "single", pages: [p2] }
          );
          renderConverter();
        });
      }

      // Drag reorder & drag-to-replace
      card.addEventListener("dragstart", (e) => {
        convState.dragIndex = idx;
        e.dataTransfer.effectAllowed = "move";
        card.style.opacity = "0.5";
      });
      card.addEventListener("dragend", () => {
        convState.dragIndex = null;
        card.style.opacity = "";
        grid.querySelectorAll(".drag-over, .replace-over").forEach(el => el.classList.remove("drag-over", "replace-over"));
        grid.querySelectorAll(".conv-replace-overlay").forEach(el => el.classList.add("hidden"));
      });
      card.addEventListener("dragover", (e) => {
        e.preventDefault();
        const isFileDrag = e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");
        if (isFileDrag) {
          card.classList.add("replace-over");
          const slot = e.target.closest("[data-drop-page-idx]");
          card.querySelectorAll(".conv-replace-overlay").forEach(el => el.classList.add("hidden"));
          if (slot) slot.querySelector(".conv-replace-overlay").classList.remove("hidden");
        } else if (convState.dragIndex !== null && convState.dragIndex !== idx) {
          card.classList.add("drag-over");
        }
      });
      card.addEventListener("dragleave", (e) => {
        if (!card.contains(e.relatedTarget)) {
          card.classList.remove("drag-over", "replace-over");
          card.querySelectorAll(".conv-replace-overlay").forEach(el => el.classList.add("hidden"));
        }
      });
      card.addEventListener("drop", (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove("drag-over", "replace-over");
        card.querySelectorAll(".conv-replace-overlay").forEach(el => el.classList.add("hidden"));

        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const slot = e.target.closest("[data-drop-page-idx]");
          const pageIdx = slot ? parseInt(slot.dataset.dropPageIdx, 10) : 0;
          convReplacePage(sheet.pages[pageIdx], e.dataTransfer.files[0]);
          return;
        }
        if (convState.dragIndex !== null && convState.dragIndex !== idx) {
          const [moved] = convState.sheets.splice(convState.dragIndex, 1);
          convState.sheets.splice(idx, 0, moved);
          convState.dragIndex = null;
          renderConverter();
        }
      });

      grid.appendChild(card);
    });
  }

  function convApplyPixelFilter(ctx, width, height, filter) {
    if (!filter || filter === "original") return;
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      let lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (filter === "bw") lum = lum >= 135 ? 255 : 0;
      else if (filter === "3color") lum = lum < 85 ? 0 : (lum < 170 ? 128 : 255);
      else if (filter === "4color") lum = lum < 64 ? 0 : (lum < 128 ? 85 : (lum < 192 ? 170 : 255));
      d[i] = d[i + 1] = d[i + 2] = lum;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  async function convRenderSingleCanvas(page, maxDim) {
    const img = await convLoadImg(page.url);
    const rot = ((page.rotation || 0) % 360 + 360) % 360;
    const swapped = (rot === 90 || rot === 270);
    const srcW = swapped ? img.naturalHeight : img.naturalWidth;
    const srcH = swapped ? img.naturalWidth : img.naturalHeight;

    let scale = 1;
    if (maxDim && Math.max(srcW, srcH) > maxDim) scale = maxDim / Math.max(srcW, srcH);
    const outW = Math.max(1, Math.round(srcW * scale));
    const outH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, outW, outH);

    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((rot * Math.PI) / 180);
    const drawW = swapped ? outH : outW;
    const drawH = swapped ? outW : outH;
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    convApplyPixelFilter(ctx, outW, outH, page.filter);
    return canvas;
  }

  function convStampPageNumber(ctx, w, h, sheetIndex) {
    if (!document.getElementById("convStampNums").checked) return;
    const skipCover = document.getElementById("convSkipCover").checked;
    const displayNum = sheetIndex + 1 - (skipCover ? 1 : 0);
    if (skipCover && sheetIndex === 0) return;
    if (displayNum <= 0) return;

    const pos = document.getElementById("convNumPos").value;
    const sizeKey = document.getElementById("convNumSize").value;
    const base = Math.min(w, h);
    const fontSize = Math.max(14, Math.round(base * (sizeKey === "small" ? 0.022 : sizeKey === "large" ? 0.042 : 0.031)));
    const margin = Math.max(16, Math.round(base * 0.03));

    const isEven = (displayNum % 2 === 0);
    let x = w / 2, align = "center";
    const y = pos.startsWith("top") ? margin + fontSize : h - margin;

    if (pos.endsWith("left")) { x = margin; align = "left"; }
    else if (pos.endsWith("right")) { x = w - margin; align = "right"; }
    else if (pos.endsWith("outer")) {
      const putLeft = convState.rtl ? !isEven : isEven;
      x = putLeft ? margin : w - margin;
      align = putLeft ? "left" : "right";
    }

    const label = `${displayNum}`;
    ctx.save();
    ctx.font = `700 ${fontSize}px ui-monospace, Menlo, Consolas, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    const metrics = ctx.measureText(label);
    const padX = Math.round(fontSize * 0.45);
    const padY = Math.round(fontSize * 0.25);
    const boxX = align === "center" ? x - metrics.width / 2 - padX : align === "right" ? x - metrics.width - padX : x - padX;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(boxX, y - fontSize + 2, metrics.width + padX * 2, fontSize + padY);
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.08));
    ctx.strokeRect(boxX, y - fontSize + 2, metrics.width + padX * 2, fontSize + padY);
    ctx.fillStyle = "#000000";
    ctx.fillText(label, x, y);
    ctx.restore();
  }

  async function convRenderSheetToJpeg(sheet, sheetIndex, quality, maxDim) {
    let finalCanvas;
    if (sheet.type === "spread") {
      const ordered = convState.rtl ? [sheet.pages[1], sheet.pages[0]] : sheet.pages;
      const leftC = await convRenderSingleCanvas(ordered[0], maxDim);
      const rightC = await convRenderSingleCanvas(ordered[1], maxDim);
      const h = Math.max(leftC.height, rightC.height);
      const lw = Math.round(leftC.width * (h / leftC.height));
      const rw = Math.round(rightC.width * (h / rightC.height));
      finalCanvas = document.createElement("canvas");
      finalCanvas.width = lw + rw;
      finalCanvas.height = h;
      const ctx = finalCanvas.getContext("2d");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, finalCanvas.width, h);
      ctx.drawImage(leftC, 0, 0, lw, h);
      ctx.drawImage(rightC, lw, 0, rw, h);
      convStampPageNumber(ctx, finalCanvas.width, h, sheetIndex);
    } else {
      finalCanvas = await convRenderSingleCanvas(sheet.pages[0], maxDim);
      convStampPageNumber(finalCanvas.getContext("2d"), finalCanvas.width, finalCanvas.height, sheetIndex);
    }
    return {
      dataUrl: finalCanvas.toDataURL("image/jpeg", quality),
      width: finalCanvas.width,
      height: finalCanvas.height
    };
  }

  function convTriggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function convUrlToDataUrl(url) {
    if (url.startsWith("data:")) return url;
    const res = await fetch(url);
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  }

  function bindConverterEvents() {
    document.getElementById("btnPdfConverter")?.addEventListener("click", () => {
      renderConverter();
      openModal("pdfConverterModal");
    });

    const dropzone = document.getElementById("convDropzone");
    const fileInput = document.getElementById("convFileInput");
    document.getElementById("btnConvAddFiles").addEventListener("click", (e) => {
      e.stopPropagation();
      fileInput.click();
    });
    dropzone.addEventListener("click", () => fileInput.click());
    dropzone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); }
    });
    fileInput.addEventListener("change", (e) => {
      convHandleFiles(e.target.files);
      e.target.value = "";
    });
    ["dragenter", "dragover"].forEach(evt => dropzone.addEventListener(evt, (e) => {
      e.preventDefault(); dropzone.classList.add("dragover");
    }));
    ["dragleave", "drop"].forEach(evt => dropzone.addEventListener(evt, (e) => {
      e.preventDefault(); dropzone.classList.remove("dragover");
    }));
    dropzone.addEventListener("drop", (e) => convHandleFiles(e.dataTransfer.files));

    // Presets & quality
    document.querySelectorAll(".conv-preset-btn").forEach(btn => {
      btn.addEventListener("click", () => convApplyPreset(btn.dataset.preset));
    });
    document.getElementById("convQuality").addEventListener("input", () => {
      const q = parseInt(document.getElementById("convQuality").value, 10);
      document.getElementById("convQualityVal").textContent = `${(q / 100).toFixed(2)} (${q}%)`;
      convState.preset = "custom";
      document.getElementById("convPresetBadge").textContent = "Custom";
      document.querySelectorAll(".conv-preset-btn").forEach(b => b.classList.remove("btn-soft"));
      convUpdateSummary();
    });

    document.getElementById("convRtlBtn").addEventListener("click", () => {
      convState.rtl = !convState.rtl;
      renderConverter();
    });

    document.getElementById("convGlobalFilter").addEventListener("change", (e) => {
      const val = e.target.value;
      if (!val) return;
      convState.sheets.forEach(s => s.pages.forEach(p => { p.filter = val; }));
      e.target.value = "";
      renderConverter();
    });

    document.getElementById("btnConvSort").addEventListener("click", () => {
      convNaturalSort();
    });

    document.getElementById("btnConvReverse").addEventListener("click", () => {
      convState.sheets.reverse();
      renderConverter();
    });

    const clearBtn = document.getElementById("btnConvClearAll");
    clearBtn.addEventListener("click", () => {
      if (convState.sheets.length === 0) return;
      if (!convState.pendingClear) {
        convState.pendingClear = true;
        clearBtn.textContent = "Confirm Clear";
        setTimeout(() => { convState.pendingClear = false; clearBtn.textContent = "Clear"; }, 3000);
        return;
      }
      convState.pendingClear = false;
      clearBtn.textContent = "Clear";
      convState.sheets.forEach(s => s.pages.forEach(p => { if (p.url && p.url.startsWith("blob:")) URL.revokeObjectURL(p.url); }));
      convState.sheets = [];
      convShowError("");
      renderConverter();
    });

    document.getElementById("convStampNums").addEventListener("change", (e) => {
      document.getElementById("convStampOpts").classList.toggle("disabled", !e.target.checked);
    });

    document.getElementById("convExportFormat").addEventListener("change", (e) => {
      const map = {
        pdf: "Generate & Download PDF",
        cbz: "Export Comic Archive (.CBZ)",
        zip: "Export Processed Images (.ZIP)"
      };
      document.getElementById("btnConvGenerate").textContent = map[e.target.value] || "Export";
    });

    // Save / Load .monkeyaround.json compatible project
    document.getElementById("btnConvSaveProj").addEventListener("click", async () => {
      if (!convState.sheets.length) {
        showToast("Add some pages before saving a project.");
        return;
      }
      try {
        const serializedSheets = [];
        for (const s of convState.sheets) {
          const serializedPages = [];
          for (const p of s.pages) {
            serializedPages.push({
              name: p.name, size: p.size || 0, width: p.width || 0, height: p.height || 0,
              rotation: p.rotation || 0, filter: p.filter || "original",
              dataUrl: await convUrlToDataUrl(p.url)
            });
          }
          serializedSheets.push({ type: s.type, pages: serializedPages });
        }
        const baseName = (document.getElementById("convFilename").value || "comic-issue").trim().replace(/\.(pdf|cbz|zip|html|json)$/i, "");
        const payload = {
          version: 1,
          settings: {
            preset: convState.preset,
            maxDim: convState.maxDim,
            quality: parseInt(document.getElementById("convQuality").value, 10),
            rtl: convState.rtl,
            pageSize: document.getElementById("convPageSize").value,
            autoMatchOrient: document.getElementById("convAutoOrient").checked,
            filename: baseName,
            exportFormat: document.getElementById("convExportFormat").value,
            stampPageNums: document.getElementById("convStampNums").checked,
            pageNumPos: document.getElementById("convNumPos").value,
            pageNumSize: document.getElementById("convNumSize").value,
            skipCoverPage: document.getElementById("convSkipCover").checked
          },
          sheets: serializedSheets
        };
        convTriggerDownload(new Blob([JSON.stringify(payload)], { type: "application/json" }), `${baseName}.monkeyaround.json`);
      } catch (err) {
        convShowError(`Failed to save project: ${err.message}`);
      }
    });

    const projInput = document.getElementById("convProjFileInput");
    document.getElementById("btnConvLoadProj").addEventListener("click", () => projInput.click());
    projInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (!data || !Array.isArray(data.sheets)) throw new Error("Invalid project file (missing sheets).");

        convState.sheets.forEach(s => s.pages.forEach(p => { if (p.url && p.url.startsWith("blob:")) URL.revokeObjectURL(p.url); }));

        if (data.settings) {
          const st = data.settings;
          if (st.preset && CONV_PRESETS[st.preset]) convApplyPreset(st.preset);
          if (st.quality) {
            document.getElementById("convQuality").value = st.quality;
            document.getElementById("convQualityVal").textContent = `${(st.quality / 100).toFixed(2)} (${st.quality}%)`;
          }
          convState.rtl = Boolean(st.rtl);
          if (st.pageSize) document.getElementById("convPageSize").value = st.pageSize;
          if (typeof st.autoMatchOrient === "boolean") document.getElementById("convAutoOrient").checked = st.autoMatchOrient;
          if (st.filename) document.getElementById("convFilename").value = st.filename;
          if (st.exportFormat && ["pdf", "cbz", "zip"].includes(st.exportFormat)) {
            const ef = document.getElementById("convExportFormat");
            ef.value = st.exportFormat;
            ef.dispatchEvent(new Event("change"));
          }
          if (typeof st.stampPageNums === "boolean") {
            const sn = document.getElementById("convStampNums");
            sn.checked = st.stampPageNums;
            sn.dispatchEvent(new Event("change"));
          }
          if (st.pageNumPos) document.getElementById("convNumPos").value = st.pageNumPos;
          if (st.pageNumSize) document.getElementById("convNumSize").value = st.pageNumSize;
          if (typeof st.skipCoverPage === "boolean") document.getElementById("convSkipCover").checked = st.skipCoverPage;
        }

        convState.sheets = data.sheets.map(s => ({
          id: convState.nextId++,
          type: s.type === "spread" ? "spread" : "single",
          pages: (s.pages || []).map(p => ({
            id: convState.nextId++,
            name: p.name || "page.jpg",
            size: p.size || 0,
            width: p.width || 0,
            height: p.height || 0,
            rotation: p.rotation || 0,
            filter: p.filter || "original",
            url: p.dataUrl
          }))
        }));

        convShowError("");
        renderConverter();
      } catch (err) {
        convShowError(`Failed to load project: ${err.message}`);
      }
      e.target.value = "";
    });

    // Generate & Download PDF / CBZ / ZIP
    document.getElementById("btnConvGenerate").addEventListener("click", async () => {
      if (!convState.sheets.length || convState.isExporting) return;
      const format = document.getElementById("convExportFormat").value;
      const baseName = (document.getElementById("convFilename").value || "comic-issue").trim().replace(/\.(pdf|cbz|zip|html)$/i, "");
      const quality = parseInt(document.getElementById("convQuality").value, 10) / 100;
      const maxDim = convState.preset === "custom" ? null : convState.maxDim;
      const total = convState.sheets.length;

      const progWrap = document.getElementById("convProgressWrap");
      const progLabel = document.getElementById("convProgressLabel");
      const progPct = document.getElementById("convProgressPct");
      const progBar = document.getElementById("convProgressBar");
      const genBtn = document.getElementById("btnConvGenerate");

      convShowError("");
      convState.isExporting = true;
      genBtn.disabled = true;
      progWrap.classList.remove("hidden");

      try {
        const processed = [];
        for (let i = 0; i < total; i++) {
          const pct = Math.round((i / total) * 90);
          progLabel.textContent = `Rendering sheet ${i + 1} of ${total}...`;
          progBar.style.width = `${pct}%`;
          progPct.textContent = `${pct}%`;
          await new Promise(r => setTimeout(r, 10));
          processed.push(await convRenderSheetToJpeg(convState.sheets[i], i, quality, maxDim));
        }

        progLabel.textContent = `Packaging ${format.toUpperCase()}...`;
        progBar.style.width = "95%";
        progPct.textContent = "95%";

        if (format === "pdf") {
          if (!window.jspdf || !window.jspdf.jsPDF) {
            throw new Error("jsPDF library did not load (check internet connection or try again online).");
          }
          const { jsPDF } = window.jspdf;
          const mode = document.getElementById("convPageSize").value;
          const autoOrient = document.getElementById("convAutoOrient").checked;
          let doc = null;

          processed.forEach((p, i) => {
            const orient = autoOrient ? (p.width >= p.height ? "landscape" : "portrait") : "portrait";
            if (mode === "match") {
              if (i === 0) doc = new jsPDF({ orientation: orient, unit: "px", format: [p.width, p.height], compress: true });
              else doc.addPage([p.width, p.height], orient);
              doc.addImage(p.dataUrl, "JPEG", 0, 0, p.width, p.height, undefined, "FAST");
            } else {
              let pw = 8.5, ph = 11;
              if (mode === "tabloid") { pw = 11; ph = 17; }
              else if (mode === "a4") { pw = 8.27; ph = 11.69; }
              if (orient === "landscape") [pw, ph] = [ph, pw];
              if (i === 0) doc = new jsPDF({ orientation: orient, unit: "in", format: [pw, ph], compress: true });
              else doc.addPage([pw, ph], orient);
              const imgRatio = p.width / p.height;
              const pageRatio = pw / ph;
              const drawW = imgRatio > pageRatio ? pw : ph * imgRatio;
              const drawH = imgRatio > pageRatio ? pw / imgRatio : ph;
              doc.addImage(p.dataUrl, "JPEG", (pw - drawW) / 2, (ph - drawH) / 2, drawW, drawH, undefined, "FAST");
            }
          });
          doc.save(`${baseName}.pdf`);
        } else {
          if (!window.JSZip) {
            throw new Error("JSZip library did not load (check internet connection or try again online).");
          }
          const zip = new JSZip();
          processed.forEach((p, i) => {
            const num = String(i + 1).padStart(3, "0");
            zip.file(`page_${num}.jpg`, p.dataUrl.split(",")[1], { base64: true });
          });
          const blob = await zip.generateAsync({ type: "blob" });
          convTriggerDownload(blob, `${baseName}.${format}`);
        }

        progBar.style.width = "100%";
        progPct.textContent = "100%";
      } catch (err) {
        convShowError(`Export failed: ${err.message || "Unknown error"}`);
      } finally {
        convState.isExporting = false;
        genBtn.disabled = convState.sheets.length === 0;
        setTimeout(() => progWrap.classList.add("hidden"), 1500);
      }
    });
  }

  /* ---------------- Apps & Tools Dock + Swappable Active Widget Slot ---------------- */
  const DEFAULT_APP_CATEGORIES = ["Productivity", "Creative", "Admin"];
  const BUILTIN_TOOL_DOM_IDS = {
    schedule: "toolSchedule",
    timer: "toolTimer",
    pdf: "toolPdfConverter",
    boot: "toolStartupBoot",
    backup: "toolBackupPrep",
    drop: "toolDrop"
  };
  const WIDGET_META = {
    timer:    { label: "Focus Timer", expandLabel: "", expandAction: null },
    schedule: { label: "Today's Schedule", expandLabel: "Expand ↗", expandAction: () => openScheduleModal("day") },
    pdf:      { label: "PDF Converter", expandLabel: "Expand ↗", expandAction: () => { renderConverter(); openModal("pdfConverterModal"); } },
    boot:     { label: "Startup & Boot", expandLabel: "Guide ↗", expandAction: () => { document.getElementById("chkStartAsBubble").checked = Boolean(state.startAsBubble); openHelpHubModal("boot"); } },
    backup:   { label: "Data Backup", expandLabel: "Manage ↗", expandAction: () => { document.getElementById("backupError").classList.add("hidden"); document.getElementById("confirmResetRow").classList.add("hidden"); document.getElementById("backupFileInput").value = ""; openHelpHubModal("backup"); } },
    drop:     { label: "Drop", expandLabel: "Open ↗", expandAction: () => { if (typeof DropSync !== "undefined") DropSync.open(); } },
    audio:    { label: "Audio", expandLabel: "", expandAction: null },
    clip:     { label: "Clip", expandLabel: "", expandAction: null },
    sticky:   { label: "Sticky", expandLabel: "Editor ↗", expandAction: () => { if (window.WhiteboardSheet && typeof window.WhiteboardSheet.open === "function") window.WhiteboardSheet.open(); } }
  };

  let appSelectMode = false;
  let selectedAppIds = new Set();
  let draggedAppId = null;

  function makeDefaultAppTiles() {
    return [
      { id: "schedule", name: "Schedule / Calendar", category: "Productivity", widgetId: "schedule", builtin: true, prominent: true, requested: false, hidden: false, desc: "Check and adjust today's schedule blocks", url: "", notes: "" },
      { id: "timer",    name: "Focus Timer",         category: "Productivity", widgetId: "timer",    builtin: true, prominent: true, requested: false, hidden: false, desc: "Live 25 / 45 / 90 min focus countdown", url: "", notes: "" },
      { id: "pdf",      name: "PDF Converter",       category: "Creative",     widgetId: "pdf",      builtin: true, prominent: true, requested: false, hidden: false, desc: "Comic images to PDF, CBZ, or ZIP", url: "", notes: "" },
      { id: "boot",     name: "Startup & Boot",      category: "Admin",        widgetId: "boot",     builtin: true, prominent: false, requested: false, hidden: false, desc: "Bubble mode and OS auto-launch guide", url: "", notes: "" },
      { id: "backup",   name: "Data Backup / Prep JSON", category: "Admin",    widgetId: "backup",   builtin: true, prominent: false, requested: false, hidden: false, desc: "Export or restore dashboard JSON backup", url: "", notes: "" },
      { id: "drop",     name: "Drop",                    category: "Productivity", widgetId: "drop", builtin: true, prominent: true,  requested: false, hidden: false, desc: "Two-way file drop via Google Drive", url: "", notes: "" },
      { id: "audio",    name: "Audio",                   category: "Productivity", widgetId: "audio", builtin: true, prominent: true, requested: false, hidden: false, desc: "Zero-stream brown noise, rain & warm hum mixer", url: "", notes: "" },
      { id: "clip",     name: "Clip",                    category: "Creative",     widgetId: "clip",  builtin: true, prominent: true, requested: false, hidden: false, desc: "Clipboard snippets & auto hex palette builder", url: "", notes: "" },
      { id: "sticky",   name: "Sticky",                  category: "Productivity", widgetId: "sticky", builtin: true, prominent: true, requested: false, hidden: false, desc: "Dockable sticky & Polaroid composer", url: "", notes: "" }
    ];
  }

  function getAppCategories() {
    const seen = new Set(DEFAULT_APP_CATEGORIES);
    const list = [...DEFAULT_APP_CATEGORIES];
    (state.appTiles || []).forEach(t => {
      if (t.hidden) return;
      const cat = (t.category || "Admin").trim();
      if (cat && !seen.has(cat)) {
        seen.add(cat);
        list.push(cat);
      }
    });
    return list;
  }

  function setActiveWidget(widgetId) {
    if (!WIDGET_META[widgetId]) return;
    if (typeof MagneticRail !== "undefined" && typeof MagneticRail.setSlotApp === "function") {
      MagneticRail.setSlotApp(1, widgetId, true);
      return;
    }
    state.activeWidget = widgetId;
    saveState();
    renderActiveWidgetSlot();
    renderToolsDock();
  }

  function renderActiveWidgetSlot() {
    const slot = document.getElementById("activeWidgetSlot");
    if (!slot) return;
    const isCleared = (typeof DeskLayout !== "undefined" && DeskLayout.data && DeskLayout.data.slot1AppId === "__empty__");
    const wid = (!isCleared && WIDGET_META[state.activeWidget]) ? state.activeWidget : (isCleared ? "empty" : "timer");
    slot.dataset.activeWidget = wid;
    const clearBtn = document.getElementById("btnClearSlot1");
    const nameEl = document.getElementById("slotWidgetName");
    const expandBtn = document.getElementById("slotExpandBtn");
    if (wid === "empty") {
      if (nameEl) nameEl.textContent = "Open slot";
      if (expandBtn) expandBtn.classList.add("hidden");
      if (clearBtn) clearBtn.classList.add("hidden");
      slot.classList.add("is-slot-empty");
    } else {
      slot.classList.remove("is-slot-empty");
      const meta = WIDGET_META[wid];
      if (nameEl) nameEl.textContent = meta.label;
      if (expandBtn) {
        if (meta.expandAction) {
          expandBtn.textContent = meta.expandLabel;
          expandBtn.classList.remove("hidden");
        } else {
          expandBtn.classList.add("hidden");
        }
      }
      if (clearBtn) clearBtn.classList.remove("hidden");
    }
    slot.querySelectorAll("[data-widget-panel]").forEach(panel => {
      const hide = panel.dataset.widgetPanel !== wid;
      panel.classList.toggle("hidden", hide);
      if (hide && ["audio", "clip", "sticky"].includes(panel.dataset.widgetPanel)) panel.innerHTML = "";
    });
    if (wid === "schedule") renderMiniScheduleWidget();
    if (wid === "pdf") renderMiniPdfWidget();
    if (wid === "boot") renderMiniBootWidget();
    if (wid === "backup") renderMiniBackupWidget();
    if (wid === "drop" && typeof DropSync !== "undefined") DropSync.render();
    if (wid === "timer") renderTimer();
    if (wid === "audio" && typeof AudioEngine !== "undefined") AudioEngine.renderInto(document.getElementById("slot1AudioPanel"));
    if (wid === "clip" && typeof ClipPaletteStore !== "undefined") ClipPaletteStore.renderInto(document.getElementById("slot1ClipPanel"));
    if (wid === "sticky" && typeof StickyComposer !== "undefined") StickyComposer.renderInto(document.getElementById("slot1StickyPanel"));
  }

  function renderMiniScheduleWidget() {
    const list = document.getElementById("miniSchedList");
    if (!list) return;
    const now = new Date();
    const todayKey = toDateKey(now);
    const minsNow = now.getHours() * 60 + now.getMinutes();
    const blocks = buildDayBlocks(now).filter(b => !b.title.includes("Sleep"));
    let activeIdx = blocks.findIndex(b => minsNow >= b.startMin && minsNow < b.endMin);
    if (activeIdx === -1) activeIdx = blocks.findIndex(b => b.startMin > minsNow);
    if (activeIdx === -1) activeIdx = 0;
    const visible = blocks.slice(activeIdx, activeIdx + 2);
    if (visible.length === 0) {
      list.innerHTML = `<div class="mini-stat-line">No upcoming blocks today.</div>`;
    } else {
      list.innerHTML = visible.map(b => {
        const isNow = minsNow >= b.startMin && minsNow < b.endMin;
        return `<div class="mini-sched-row ${isNow ? "is-now" : ""}">
          <div class="mini-sched-info">
            <span class="mini-sched-title">${escapeHtml(b.title)}</span>
            <span class="mini-sched-time">${escapeHtml(b.range)}</span>
          </div>
          <div class="mini-sched-nudges">
            <button type="button" data-mini-nudge="${escapeHtml(b.id)}" data-delta="15">+15m</button>
            <button type="button" data-mini-nudge="${escapeHtml(b.id)}" data-delta="30">+30m</button>
            <button type="button" data-mini-nudge="${escapeHtml(b.id)}" data-delta="60">+1h</button>
          </div>
        </div>`;
      }).join("");
    }
    const isOverridden = Boolean(state.dayOverrides && Array.isArray(state.dayOverrides[todayKey]));
    document.getElementById("miniSchedMeta").textContent = isOverridden ? "Custom override active" : "Template schedule";
  }

  function renderMiniPdfWidget() {
    const el = document.getElementById("miniPdfCount");
    if (!el) return;
    const count = (typeof convState !== "undefined" && Array.isArray(convState.sheets)) ? convState.sheets.length : 0;
    el.textContent = count > 0
      ? `${count} page${count === 1 ? "" : "s"} queued · PDF / CBZ / ZIP`
      : "0 pages queued · Click to add images";
  }

  function renderMiniBootWidget() {
    const chk = document.getElementById("miniStartAsBubbleChk");
    const status = document.getElementById("miniBootStatus");
    if (chk) chk.checked = Boolean(state.startAsBubble);
    if (status) {
      const counts = getPrepCounts();
      status.innerHTML = counts.review > 0
        ? `<strong>${counts.review}</strong> ready for review`
        : "Launch mode: " + (state.startAsBubble ? "<strong>Bubble</strong>" : "Full Dashboard");
    }
  }

  function renderMiniBackupWidget() {
    const stats = document.getElementById("miniBackupStats");
    const last = document.getElementById("miniBackupLast");
    if (stats) {
      const c = getPrepCounts();
      stats.innerHTML = `Queue: <strong>${c.working}</strong> working · <strong>${c.review}</strong> review · <strong>${c.done}</strong> done`;
    }
    if (last) {
      last.textContent = state.lastBackupAt ? `Last backup: ${state.lastBackupAt}` : "Last backup: not yet exported";
    }
  }

  function launchAppTile(tile) {
    if (!tile) return;
    if (tile.widgetId === "schedule") {
      openScheduleModal("day");
      return;
    }
    if (tile.widgetId === "timer") {
      setActiveWidget("timer");
      toggleTimer();
      return;
    }
    if (tile.widgetId === "pdf") {
      renderConverter();
      openModal("pdfConverterModal");
      return;
    }
    if (tile.widgetId === "boot") {
      document.getElementById("chkStartAsBubble").checked = Boolean(state.startAsBubble);
      openHelpHubModal("boot");
      return;
    }
    if (tile.widgetId === "drop") {
      if (typeof DropSync !== "undefined") DropSync.open();
      return;
    }
    if (tile.widgetId === "backup") {
      document.getElementById("backupError").classList.add("hidden");
      document.getElementById("confirmResetRow").classList.add("hidden");
      document.getElementById("backupFileInput").value = "";
      openHelpHubModal("backup");
      return;
    }
    if (tile.url) {
      window.open(tile.url, "_blank", "noopener,noreferrer");
      return;
    }
    openEditAppModal(tile.id);
  }

  function renderToolsDock() {
    const grid = document.getElementById("toolsDockGrid");
    if (!grid) return;
    const cats = getAppCategories();
    const tiles = state.appTiles || [];
    const hiddenCount = tiles.filter(t => t.hidden).length;

    const restoreBtn = document.getElementById("btnRestoreHiddenApps");
    if (restoreBtn) {
      restoreBtn.classList.toggle("hidden", hiddenCount === 0);
      restoreBtn.textContent = `Restore (${hiddenCount})`;
    }

    const selectBtn = document.getElementById("btnToggleAppSelect");
    if (selectBtn) {
      selectBtn.classList.toggle("is-active", appSelectMode);
      selectBtn.setAttribute("aria-pressed", String(appSelectMode));
      selectBtn.textContent = appSelectMode ? "Selecting..." : "Select";
    }

    const selectBar = document.getElementById("dockSelectBar");
    if (selectBar) {
      selectBar.classList.toggle("hidden", !appSelectMode);
      const count = selectedAppIds.size;
      document.getElementById("dockSelectCount").textContent = `${count} selected`;
      document.getElementById("btnEditSelectedApp").disabled = count !== 1;
      document.getElementById("btnDeleteSelectedApps").disabled = count === 0;
    }

    grid.innerHTML = cats.map(cat => {
      const catTiles = tiles.filter(t => !t.hidden && (t.category || "Admin") === cat);
      const tilesHtml = catTiles.length === 0
        ? `<span class="dock-empty-cat">Drop app here</span>`
        : catTiles.map(t => {
            const isSelected = selectedAppIds.has(t.id);
            const _slot1Id = (typeof DeskLayout !== "undefined" && DeskLayout.data && DeskLayout.data.slot1AppId !== "__empty__") ? (DeskLayout.data.slot1AppId || state.activeWidget) : "";
            const _slot2Id = (typeof DeskLayout !== "undefined" && DeskLayout.data) ? (DeskLayout.data.slot2AppId || "") : "";
            const _appKey = t.widgetId || t.id;
            const isInSlot = Boolean((_slot1Id && (_slot1Id === _appKey || _slot1Id === t.id)) || (_slot2Id && (_slot2Id === _appKey || _slot2Id === t.id)));
            const isPinnedRail = Boolean(typeof DeskLayout !== "undefined" && DeskLayout.data && Array.isArray(DeskLayout.data.pinnedRailAppIds) && (DeskLayout.data.pinnedRailAppIds.includes(t.id) || (t.widgetId && DeskLayout.data.pinnedRailAppIds.includes(t.widgetId))));
            const domId = BUILTIN_TOOL_DOM_IDS[t.id] ? ` id="${BUILTIN_TOOL_DOM_IDS[t.id]}"` : "";
            const cls = [
              "tool-tile-wrap",
              t.prominent ? "is-primary-tile" : "is-util-tile",
              isInSlot ? "is-in-slot" : "",
              isPinnedRail ? "is-pinned-rail" : "",
              t.requested ? "is-requested" : "",
              isSelected ? "is-selected" : ""
            ].filter(Boolean).join(" ");
            const selectDot = appSelectMode
              ? `<span class="tile-select-dot" aria-hidden="true">${isSelected ? "✓" : ""}</span>`
              : `<span class="tool-dot"></span>`;
            const reqBadge = t.requested ? `<span class="tile-req-badge">Requested</span>` : "";
            const _dropCount = (t.id === "drop" && typeof DropSync !== "undefined") ? DropSync.visibleFiles().length : 0;
            const dropBadge = _dropCount > 0 ? `<span class="drop-wait-badge">${_dropCount}</span>` : "";
            const pinBtn = (!appSelectMode)
              ? `<span class="tool-drag-grip${isPinnedRail ? " is-pinned-rail-dot" : ""}" aria-hidden="true" data-drag-handle="${escapeHtml(t.id)}">⋮⋮</span>`
              : "";
            const swapBtn = "";
            const tileColor = t.color || (state.categoryColors && state.categoryColors[cat]) || "#2D7DD2";
            return `<div class="${cls}" style="--block-color:${escapeHtml(tileColor)};" draggable="${appSelectMode ? "false" : "true"}" data-app-id="${escapeHtml(t.id)}" data-widget-id="${escapeHtml(t.widgetId || "")}">
              ${pinBtn}<button type="button" class="tool-tile"${domId} data-launch-app="${escapeHtml(t.id)}">${selectDot}${escapeHtml(t.name)}${dropBadge}${reqBadge}</button>${swapBtn}
            </div>`;
          }).join("");

      const catColor = (state.categoryColors && state.categoryColors[cat]) || "#2D7DD2";
      return `<div class="tool-group" style="--block-color:${escapeHtml(catColor)};" data-app-category="${escapeHtml(cat)}">
        <div class="cat-head-row">
          <div class="tool-group-label">${escapeHtml(cat)}</div>
          <button type="button" class="block-color-btn" data-color-kind="category" data-color-target="${escapeHtml(cat)}" aria-label="Change ${escapeHtml(cat)} color"></button>
        </div>
        <div class="tool-tiles">${tilesHtml}</div>
      </div>`;
    }).join("");

    // Keep datalist synced for Edit App modal
    const dl = document.getElementById("editAppCategoryList");
    if (dl) {
      dl.innerHTML = cats.map(c => `<option value="${escapeHtml(c)}">`).join("");
    }
    const sel = document.getElementById("reqAppCategorySelect");
    if (sel) {
      const prevVal = sel.value;
      sel.innerHTML = cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")
        + `<option value="__custom__">+ Custom category</option>`;
      if ([...sel.options].some(o => o.value === prevVal)) sel.value = prevVal;
    }
  }

  function clearDragHighlights() {
    document.querySelectorAll(".drag-insert-before, .drag-insert-after, .is-cat-drag-over, .is-dragging").forEach(el => {
      el.classList.remove("drag-insert-before", "drag-insert-after", "is-cat-drag-over", "is-dragging");
    });
    const slot = document.getElementById("activeWidgetSlot");
    if (slot) slot.classList.remove("is-drag-ready", "is-drag-over");
  }

  function moveAppTile(dragId, targetId, insertAfter, targetCategory) {
    if (!dragId) return;
    const tiles = state.appTiles;
    const fromIdx = tiles.findIndex(t => t.id === dragId);
    if (fromIdx === -1) return;
    const [moving] = tiles.splice(fromIdx, 1);
    moving.category = targetCategory || moving.category;
    if (targetId) {
      const toIdx = tiles.findIndex(t => t.id === targetId);
      if (toIdx !== -1) {
        tiles.splice(insertAfter ? toIdx + 1 : toIdx, 0, moving);
      } else {
        tiles.push(moving);
      }
    } else {
      tiles.push(moving);
    }
    saveState();
    renderToolsDock();
  }

  function openEditAppModal(appId) {
    const tile = (state.appTiles || []).find(t => t.id === appId);
    if (!tile) return;
    document.getElementById("editAppId").value = tile.id;
    document.getElementById("editAppName").value = tile.name || "";
    document.getElementById("editAppCategory").value = tile.category || "Admin";
    document.getElementById("editAppDesc").value = tile.desc || "";
    document.getElementById("editAppUrl").value = tile.url || "";
    document.getElementById("editAppNotes").value = tile.notes || "";
    document.getElementById("editAppProminent").checked = Boolean(tile.prominent);
    document.getElementById("editAppRequested").checked = Boolean(tile.requested);
    const curColor = tile.color || (state.categoryColors && state.categoryColors[tile.category]) || "#2D7DD2";
    document.getElementById("editAppColor").value = curColor;
    renderEditAppSwatches(curColor);
    openModal("appEditModal");
  }

  function bindDockAndWidgetEvents() {
    initColorPaletteControls();
    const grid = document.getElementById("toolsDockGrid");
    const slot = document.getElementById("activeWidgetSlot");

    // Click delegation on dock tiles & swap buttons
    grid.addEventListener("click", (e) => {
      const pinBtn = e.target.closest("[data-pin-rail]");
      if (pinBtn) {
        e.stopPropagation();
        if (typeof MagneticRail !== "undefined") MagneticRail.togglePinApp(pinBtn.dataset.pinRail);
        return;
      }
      const swapAppBtn = e.target.closest("[data-swap-app]");
      if (swapAppBtn) {
        e.stopPropagation();
        if (typeof MagneticRail !== "undefined") {
          MagneticRail.loadIntoTargetSlot(swapAppBtn.dataset.swapApp);
          closeModal("appsDrawerModal");
        }
        return;
      }
      const swapBtn = e.target.closest("[data-swap-widget]");
      if (swapBtn) {
        e.stopPropagation();
        if (typeof MagneticRail !== "undefined") {
          MagneticRail.loadIntoTargetSlot(swapBtn.dataset.swapWidget);
          closeModal("appsDrawerModal");
        } else {
          setActiveWidget(swapBtn.dataset.swapWidget);
        }
        return;
      }
      const btn = e.target.closest("[data-launch-app]");
      if (!btn) return;
      const appId = btn.dataset.launchApp;
      if (appSelectMode) {
        if (selectedAppIds.has(appId)) selectedAppIds.delete(appId);
        else selectedAppIds.add(appId);
        renderToolsDock();
        return;
      }
      const tile = (state.appTiles || []).find(t => t.id === appId);
      const appsModal = document.getElementById("appsDrawerModal");
      if (appsModal && appsModal.classList.contains("open") && typeof MagneticRail !== "undefined") {
        MagneticRail.loadIntoTargetSlot(appId);
        closeModal("appsDrawerModal");
        return;
      }
      launchAppTile(tile);
    });

    // HTML5 Drag & Drop: reorder within category, move between categories, swap into top slot
    grid.addEventListener("dragstart", (e) => {
      const wrap = e.target.closest(".tool-tile-wrap");
      if (!wrap || appSelectMode) return;
      draggedAppId = wrap.dataset.appId;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", draggedAppId);
      e.dataTransfer.setData("application/x-studio-app-id", draggedAppId);
      if (wrap.dataset.widgetId) {
        e.dataTransfer.setData("application/x-studio-widget", wrap.dataset.widgetId);
      }
      if (typeof MagneticRail !== "undefined") {
        MagneticRail._dragAppFromDrawer = draggedAppId;
      }
      wrap.classList.add("is-dragging");
      requestAnimationFrame(() => {
        if (!draggedAppId) return;
        document.body.classList.add("is-dragging-from-apps-drawer");
        const railEl = document.getElementById("magneticRailTrack");
        if (railEl) railEl.classList.add("is-drag-ready");
        const s1El = document.getElementById("activeWidgetSlot");
        const s2El = document.getElementById("secondaryWidgetSlot");
        if (s1El) s1El.classList.add("is-drag-ready");
        if (s2El) s2El.classList.add("is-drag-ready");
      });
      if (wrap.dataset.widgetId && slot) slot.classList.add("is-drag-ready");
    });

    grid.addEventListener("dragend", () => {
      draggedAppId = null;
      if (typeof MagneticRail !== "undefined") {
        MagneticRail._dragAppFromDrawer = null;
      }
      document.body.classList.remove("is-dragging-from-apps-drawer");
      const railEl = document.getElementById("magneticRailTrack");
      if (railEl) railEl.classList.remove("is-drag-ready", "is-drag-over");
      const s1El = document.getElementById("activeWidgetSlot");
      const s2El = document.getElementById("secondaryWidgetSlot");
      if (s1El) s1El.classList.remove("is-drag-ready", "is-drag-over");
      if (s2El) s2El.classList.remove("is-drag-ready", "is-drag-over");
      clearDragHighlights();
    });

    grid.addEventListener("dragover", (e) => {
      if (!draggedAppId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      const wrap = e.target.closest(".tool-tile-wrap");
      const group = e.target.closest(".tool-group");
      document.querySelectorAll(".drag-insert-before, .drag-insert-after, .is-cat-drag-over").forEach(el => {
        el.classList.remove("drag-insert-before", "drag-insert-after", "is-cat-drag-over");
      });
      if (wrap && wrap.dataset.appId !== draggedAppId) {
        const rect = wrap.getBoundingClientRect();
        const after = e.clientX > rect.left + rect.width / 2;
        wrap.classList.add(after ? "drag-insert-after" : "drag-insert-before");
      } else if (group) {
        group.classList.add("is-cat-drag-over");
      }
    });

    grid.addEventListener("drop", (e) => {
      if (!draggedAppId) return;
      e.preventDefault();
      const wrap = e.target.closest(".tool-tile-wrap");
      const group = e.target.closest(".tool-group");
      if (wrap && wrap.dataset.appId !== draggedAppId) {
        const rect = wrap.getBoundingClientRect();
        const after = e.clientX > rect.left + rect.width / 2;
        const targetTile = (state.appTiles || []).find(t => t.id === wrap.dataset.appId);
        if (targetTile) {
          moveAppTile(draggedAppId, targetTile.id, after, targetTile.category);
        }
      } else if (group) {
        const targetCat = group.dataset.appCategory;
        moveAppTile(draggedAppId, null, true, targetCat);
      }
      draggedAppId = null;
      clearDragHighlights();
    });

    // Active Widget Slot Drop Zone
    slot.addEventListener("dragover", (e) => {
      if (!draggedAppId) return;
      const tile = (state.appTiles || []).find(t => t.id === draggedAppId);
      if (!tile || !tile.widgetId || !WIDGET_META[tile.widgetId]) return;
      e.preventDefault();
      slot.classList.add("is-drag-over");
    });
    slot.addEventListener("dragleave", (e) => {
      if (!slot.contains(e.relatedTarget)) {
        slot.classList.remove("is-drag-over");
      }
    });
    slot.addEventListener("drop", (e) => {
      if (!draggedAppId) return;
      const tile = (state.appTiles || []).find(t => t.id === draggedAppId);
      if (tile && tile.widgetId && WIDGET_META[tile.widgetId]) {
        e.preventDefault();
        setActiveWidget(tile.widgetId);
      }
      draggedAppId = null;
      clearDragHighlights();
    });

    // Slot Expand button
    document.getElementById("slotExpandBtn").addEventListener("click", () => {
      const meta = WIDGET_META[state.activeWidget];
      if (meta && meta.expandAction) meta.expandAction();
    });

    // Mini Schedule widget nudges
    document.getElementById("miniSchedList").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mini-nudge]");
      if (!btn) return;
      const blockId = btn.dataset.miniNudge;
      const delta = Number(btn.dataset.delta || 15);
      const todayKey = toDateKey(new Date());
      const blocks = ensureDayOverride(todayKey);
      const blk = blocks.find(b => b.id === blockId);
      if (!blk) return;
      blk.startMin = Math.min(1410, blk.startMin + delta);
      blk.endMin = Math.min(1440, blk.endMin + delta);
      saveState();
      renderBanner();
      renderMiniScheduleWidget();
    });
    document.getElementById("miniOpenSchedBtn").addEventListener("click", () => openScheduleModal("day"));

    // Mini PDF drop zone
    const miniPdfDrop = document.getElementById("miniPdfDrop");
    const miniPdfInput = document.getElementById("miniPdfInput");
    miniPdfDrop.addEventListener("click", () => miniPdfInput.click());
    miniPdfDrop.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); miniPdfInput.click(); }
    });
    miniPdfInput.addEventListener("change", async (e) => {
      if (e.target.files && e.target.files.length) {
        await convHandleFiles(e.target.files);
        renderMiniPdfWidget();
        miniPdfInput.value = "";
      }
    });
    miniPdfDrop.addEventListener("dragover", (e) => {
      if (draggedAppId) return;
      e.preventDefault();
      miniPdfDrop.classList.add("is-over");
    });
    miniPdfDrop.addEventListener("dragleave", () => miniPdfDrop.classList.remove("is-over"));
    miniPdfDrop.addEventListener("drop", async (e) => {
      if (draggedAppId) return;
      e.preventDefault();
      miniPdfDrop.classList.remove("is-over");
      if (e.dataTransfer.files && e.dataTransfer.files.length) {
        await convHandleFiles(e.dataTransfer.files);
        renderMiniPdfWidget();
      }
    });
    document.getElementById("miniOpenPdfBtn").addEventListener("click", () => {
      renderConverter();
      openModal("pdfConverterModal");
    });

    // Mini Boot widget controls
    document.getElementById("miniStartAsBubbleChk").addEventListener("change", (e) => {
      state.startAsBubble = e.target.checked;
      document.getElementById("chkStartAsBubble").checked = state.startAsBubble;
      saveState();
      renderMiniBootWidget();
    });
    document.getElementById("miniMinimizeBtn").addEventListener("click", () => enterBubbleMode(true));
    document.getElementById("miniOpenSetupBtn").addEventListener("click", () => {
      document.getElementById("chkStartAsBubble").checked = Boolean(state.startAsBubble);
      openHelpHubModal("boot");
    });

    // Mini Backup widget controls
    document.getElementById("miniExportBackupBtn").addEventListener("click", () => {
      document.getElementById("btnExportBackup").click();
    });
    document.getElementById("miniImportPrepBtn").addEventListener("click", () => openPrepModal(null, "json"));
    document.getElementById("miniOpenBackupBtn").addEventListener("click", () => {
      document.getElementById("backupError").classList.add("hidden");
      document.getElementById("confirmResetRow").classList.add("hidden");
      document.getElementById("backupFileInput").value = "";
      openHelpHubModal("backup");
    });

    // Select Mode buttons
    document.getElementById("btnToggleAppSelect").addEventListener("click", () => {
      appSelectMode = !appSelectMode;
      if (!appSelectMode) selectedAppIds.clear();
      renderToolsDock();
    });
    document.getElementById("btnDoneAppSelect").addEventListener("click", () => {
      appSelectMode = false;
      selectedAppIds.clear();
      renderToolsDock();
    });
    document.getElementById("btnEditSelectedApp").addEventListener("click", () => {
      if (selectedAppIds.size !== 1) return;
      const [id] = selectedAppIds;
      openEditAppModal(id);
    });
    document.getElementById("btnDeleteSelectedApps").addEventListener("click", () => {
      if (selectedAppIds.size === 0) return;
      const ids = Array.from(selectedAppIds);
      let hiddenBuiltins = 0;
      let removedCustom = 0;
      state.appTiles = state.appTiles.filter(t => {
        if (!ids.includes(t.id)) return true;
        if (t.builtin) {
          t.hidden = true;
          hiddenBuiltins++;
          return true;
        }
        removedCustom++;
        return false;
      });
      selectedAppIds.clear();
      saveState();
      renderToolsDock();
      const parts = [];
      if (removedCustom) parts.push(`removed ${removedCustom}`);
      if (hiddenBuiltins) parts.push(`hid ${hiddenBuiltins} built-in`);
    });
    document.getElementById("btnRestoreHiddenApps").addEventListener("click", () => {
      (state.appTiles || []).forEach(t => { if (t.hidden) t.hidden = false; });
      saveState();
      renderToolsDock();
    });

    // Edit App Form Submit
    document.getElementById("appEditForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("editAppId").value;
      const tile = (state.appTiles || []).find(t => t.id === id);
      if (!tile) return;
      tile.name = document.getElementById("editAppName").value.trim() || tile.name;
      tile.category = document.getElementById("editAppCategory").value.trim() || "Admin";
      tile.desc = document.getElementById("editAppDesc").value.trim();
      tile.url = document.getElementById("editAppUrl").value.trim();
      tile.notes = document.getElementById("editAppNotes").value.trim();
      tile.prominent = document.getElementById("editAppProminent").checked;
      tile.requested = document.getElementById("editAppRequested").checked;
      tile.color = document.getElementById("editAppColor").value || "#2D7DD2";
      saveState();
      renderToolsDock();
      closeModal("appEditModal");
    });

    // Request a New App bar (collapsed behind + Request toggle in Apps & Tools header)
    const reqForm = document.getElementById("requestAppForm");
    const reqToggleBtn = document.getElementById("btnToggleRequestApp");
    if (reqToggleBtn && reqForm) {
      reqToggleBtn.addEventListener("click", () => {
        const willOpen = reqForm.classList.contains("hidden");
        reqForm.classList.toggle("hidden", !willOpen);
        reqToggleBtn.setAttribute("aria-expanded", String(willOpen));
        reqToggleBtn.classList.toggle("active", willOpen);
        if (willOpen) {
          document.getElementById("reqAppNameInput")?.focus();
        }
      });
    }
    const catSel = document.getElementById("reqAppCategorySelect");
    const customCatInp = document.getElementById("reqAppCustomCatInput");
    catSel.addEventListener("change", () => {
      const isCustom = catSel.value === "__custom__";
      customCatInp.classList.toggle("hidden", !isCustom);
      if (isCustom) customCatInp.focus();
    });
    document.getElementById("requestAppForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("reqAppNameInput").value.trim();
      if (!name) return;
      const cat = catSel.value === "__custom__"
        ? (customCatInp.value.trim() || "Custom")
        : catSel.value;
      const queueToo = document.getElementById("reqAppQueueChk").checked;
      const newTile = {
        id: uid("app"),
        name,
        category: cat,
        widgetId: null,
        builtin: false,
        prominent: false,
        requested: true,
        hidden: false,
        desc: `Requested in ${cat}`,
        url: "",
        notes: ""
      };
      state.appTiles.push(newTile);
      if (queueToo) {
        state.prepQueue.unshift({
          id: uid("prep"),
          title: `App Request: ${name}`,
          category: ["Website", "Email", "Research", "Instagram", "Admin"].includes(cat) ? cat : "Admin",
          priority: "normal",
          status: "queued",
          notes: `Requested a new "${name}" tile under the ${cat} category in STUDIO Apps & Tools.`,
          userAction: "Review draft or spec once ready.",
          output: "",
          followUps: [],
          updatedAt: new Date().toISOString()
        });
        renderPrepQueue();
      }
      saveState();
      renderToolsDock();
      document.getElementById("reqAppNameInput").value = "";
      if (reqForm) reqForm.classList.add("hidden");
      if (reqToggleBtn) { reqToggleBtn.setAttribute("aria-expanded", "false"); reqToggleBtn.classList.remove("active"); }
      customCatInp.value = "";
      customCatInp.classList.add("hidden");
      catSel.value = cat;
    });
  }

  /* ---------------- Trello-Style Studio Block Palette ---------------- */
  const STUDIO_PALETTE = [
    { name: "Blue",    hex: "#2D7DD2" },
    { name: "Yellow",  hex: "#FFB100" },
    { name: "Slate",   hex: "#2D7DD2" },
    { name: "Coral",   hex: "#FFB100" },
    { name: "Violet",  hex: "#2D7DD2" },
    { name: "Teal",    hex: "#34D1BF" },
    { name: "Neutral", hex: "#2D7DD2" }
  ];
  let activeColorTarget = null;

  function renderEditAppSwatches(selectedHex) {
    const row = document.getElementById("editAppSwatches");
    if (!row) return;
    row.innerHTML = STUDIO_PALETTE.map(c =>
      `<button type="button" class="swatch-btn ${c.hex.toLowerCase() === (selectedHex || "").toLowerCase() ? "is-active" : ""}" style="background:${c.hex};" data-edit-swatch="${c.hex}" aria-label="${c.name}"></button>`
    ).join("");
  }

  function applyBlockColor(kind, targetId, hex) {
    const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#2D7DD2";
    if (kind === "category") {
      if (!state.categoryColors) state.categoryColors = {};
      state.categoryColors[targetId] = clean;
      saveState();
      renderToolsDock();
    } else if (kind === "goal") {
      const g = (state.goals || []).find(item => item.id === targetId);
      if (g) {
        g.accent = clean;
        saveState();
        renderGoals();
      }
    } else if (kind === "app") {
      const t = (state.appTiles || []).find(item => item.id === targetId);
      if (t) {
        t.color = clean;
        saveState();
        renderToolsDock();
      }
    }
  }

  function openColorPopover(anchorEl, kind, targetId) {
    const pop = document.getElementById("colorPopover");
    const swatches = document.getElementById("colorPopoverSwatches");
    const wheelInp = document.getElementById("colorPopoverWheel");
    const wheelChip = document.getElementById("colorPopoverWheelChip");
    const hexInp = document.getElementById("colorPopoverHex");
    activeColorTarget = { kind, id: targetId };

    let cur = "#2D7DD2";
    let label = "Block Color";
    if (kind === "category") {
      cur = (state.categoryColors && state.categoryColors[targetId]) || "#2D7DD2";
      label = `${targetId} color`;
    } else if (kind === "goal") {
      const g = (state.goals || []).find(item => item.id === targetId);
      cur = (g && g.accent) || "#2D7DD2";
      label = "Goal card color";
    }
    document.getElementById("colorPopoverLabel").textContent = label;
    const safeCur = /^#[0-9a-fA-F]{6}$/.test(cur) ? cur.toUpperCase() : "#2D7DD2";
    if (wheelInp) wheelInp.value = safeCur;
    if (wheelChip) wheelChip.style.background = safeCur;
    if (hexInp) hexInp.value = safeCur.slice(1);
    swatches.innerHTML = STUDIO_PALETTE.map(c =>
      `<button type="button" class="swatch-btn ${c.hex.toLowerCase() === cur.toLowerCase() ? "is-active" : ""}" style="background:${c.hex};" data-pop-swatch="${c.hex}" aria-label="${c.name}"></button>`
    ).join("");

    const rect = anchorEl.getBoundingClientRect();
    pop.classList.remove("hidden");
    const popW = pop.offsetWidth || 236;
    const popH = pop.offsetHeight || 168;
    const left = Math.max(10, Math.min(window.innerWidth - popW - 10, rect.left - popW + rect.width));
    const top = Math.max(10, Math.min(window.innerHeight - popH - 10, rect.bottom + 8));
    pop.style.left = left + "px";
    pop.style.top = top + "px";
  }

  function initColorPaletteControls() {
    const editSwatches = document.getElementById("editAppSwatches");
    if (editSwatches) {
      editSwatches.addEventListener("click", (e) => {
        const b = e.target.closest("[data-edit-swatch]");
        if (!b) return;
        const hex = b.dataset.editSwatch;
        document.getElementById("editAppColor").value = hex;
        renderEditAppSwatches(hex);
      });
    }

    document.addEventListener("click", (e) => {
      const dot = e.target.closest("[data-color-kind]");
      if (dot) {
        e.stopPropagation();
        openColorPopover(dot, dot.dataset.colorKind, dot.dataset.colorTarget);
        return;
      }
      const pop = document.getElementById("colorPopover");
      if (!pop || pop.classList.contains("hidden")) return;
      const swatch = e.target.closest("[data-pop-swatch]");
      if (swatch && activeColorTarget) {
        applyBlockColor(activeColorTarget.kind, activeColorTarget.id, swatch.dataset.popSwatch);
        pop.classList.add("hidden");
        return;
      }
      if (!pop.contains(e.target)) {
        pop.classList.add("hidden");
      }
    });

    const wheelInp = document.getElementById("colorPopoverWheel");
    const wheelChip = document.getElementById("colorPopoverWheelChip");
    const hexInp = document.getElementById("colorPopoverHex");
    const resetBtn = document.getElementById("colorPopoverReset");

    const normalizeHex = (raw) => {
      let s = String(raw || "").trim().replace(/^#+/, "");
      if (/^[0-9a-fA-F]{3}$/.test(s)) {
        s = s.split("").map(ch => ch + ch).join("");
      }
      if (/^[0-9a-fA-F]{6}$/.test(s)) {
        return "#" + s.toUpperCase();
      }
      return null;
    };

    const syncPopoverControls = (hex, updateHexText = true) => {
      if (wheelInp) wheelInp.value = hex;
      if (wheelChip) wheelChip.style.background = hex;
      if (updateHexText && hexInp) hexInp.value = hex.slice(1);
      document.querySelectorAll("#colorPopoverSwatches [data-pop-swatch]").forEach(btn => {
        btn.classList.toggle("is-active", btn.dataset.popSwatch.toLowerCase() === hex.toLowerCase());
      });
    };

    if (wheelInp) {
      const handleWheel = () => {
        if (!activeColorTarget) return;
        const hex = wheelInp.value.toUpperCase();
        syncPopoverControls(hex, true);
        applyBlockColor(activeColorTarget.kind, activeColorTarget.id, hex);
      };
      wheelInp.addEventListener("input", handleWheel);
      wheelInp.addEventListener("change", handleWheel);
    }

    if (hexInp) {
      hexInp.addEventListener("input", () => {
        if (!activeColorTarget) return;
        const parsed = normalizeHex(hexInp.value);
        if (parsed) {
          syncPopoverControls(parsed, false);
          applyBlockColor(activeColorTarget.kind, activeColorTarget.id, parsed);
        }
      });
      const commitHex = () => {
        if (!activeColorTarget) return;
        const parsed = normalizeHex(hexInp.value);
        if (parsed) {
          syncPopoverControls(parsed, true);
          applyBlockColor(activeColorTarget.kind, activeColorTarget.id, parsed);
        }
      };
      hexInp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commitHex();
          document.getElementById("colorPopover")?.classList.add("hidden");
        } else if (e.key === "Escape") {
          document.getElementById("colorPopover")?.classList.add("hidden");
        }
      });
      hexInp.addEventListener("blur", commitHex);
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        if (!activeColorTarget) return;
        const def = "#2D7DD2";
        syncPopoverControls(def, true);
        applyBlockColor(activeColorTarget.kind, activeColorTarget.id, def);
        document.getElementById("colorPopover")?.classList.add("hidden");
      });
    }
  }

  /* =====================================================================
   * DriveSync — Two-way GIS + Drive v3 REST API sync (drive.file scope)
   * Shares schemaVersion: 1 STUDIO Sync/prep.json with STUDIO Quick.
   * ===================================================================== */
  const DriveSync = {
    accessToken: null,
    tokenExpiresAt: 0,
    tokenClient: null,
    gisLoaded: false,
    pushTimer: null,
    pollTimer: null,
    busy: false,
    silentRefreshInFlight: false,
    lastSyncAttemptMs: 0,
    listenersBound: false,
    meta: { clientId: "", fileId: "", folderId: "", fileUrl: "", lastSyncedAt: "", accessToken: "", tokenExpiresAt: 0, driveWasConnected: false },
    hasValidToken() {
      return Boolean(this.accessToken && this.tokenExpiresAt > Date.now());
    },
    saveToken(token, expiresInSec) {
      const buf = STUDIO_CONFIG.tokenExpiryBufferMs || 60000;
      const ttlMs = Math.max(0, (Number(expiresInSec) || 3600) * 1000 - buf);
      this.accessToken = token;
      this.tokenExpiresAt = Date.now() + ttlMs;
      this.meta.accessToken = token;
      this.meta.tokenExpiresAt = this.tokenExpiresAt;
      this.meta.driveWasConnected = true;
      this.saveMeta();
    },
    clearToken(resetConnected = false) {
      this.accessToken = null;
      this.tokenExpiresAt = 0;
      this.meta.accessToken = "";
      this.meta.tokenExpiresAt = 0;
      if (resetConnected) this.meta.driveWasConnected = false;
      this.saveMeta();
    },
    restoreCachedToken() {
      if (this.meta.accessToken && Number(this.meta.tokenExpiresAt) > Date.now()) {
        this.accessToken = this.meta.accessToken;
        this.tokenExpiresAt = Number(this.meta.tokenExpiresAt);
        return true;
      }
      if (this.meta.accessToken || this.meta.tokenExpiresAt) {
        this.clearToken(false);
      }
      return false;
    },
    loadMeta() {
      try {
        const raw = localStorage.getItem(STUDIO_CONFIG.syncMetaKey);
        if (raw) this.meta = { ...this.meta, ...JSON.parse(raw) };
      } catch (e) {}
      if (!this.meta.clientId && STUDIO_CONFIG.googleClientId) this.meta.clientId = STUDIO_CONFIG.googleClientId;
      if (!this.meta.fileId && STUDIO_CONFIG.driveFileId) this.meta.fileId = STUDIO_CONFIG.driveFileId;
      if (!this.meta.folderId && STUDIO_CONFIG.driveFolderId) this.meta.folderId = STUDIO_CONFIG.driveFolderId;
    },
    saveMeta() {
      try { localStorage.setItem(STUDIO_CONFIG.syncMetaKey, JSON.stringify(this.meta)); } catch (e) {}
    },
    effectiveClientId() {
      return (this.meta.clientId || STUDIO_CONFIG.googleClientId || "").trim();
    },
    isHttpsLike() {
      const p = window.location.protocol;
      const h = window.location.hostname;
      return p === "https:" || h === "localhost" || h === "127.0.0.1";
    },
    setStatus(mode, label, detailMsg, tone) {
      const pill = document.getElementById("syncStatusPill");
      const txt = document.getElementById("syncStatusText");
      if (pill && txt) {
        pill.classList.remove("is-synced", "is-syncing", "is-error");
        if (mode === "synced") pill.classList.add("is-synced");
        else if (mode === "syncing") pill.classList.add("is-syncing");
        else if (mode === "error") pill.classList.add("is-error");
        txt.textContent = label;
        const stateKey = `${mode || ""}|${label || ""}`;
        if (!pill.dataset.orbitBound) {
          pill.dataset.orbitBound = "1";
          pill.addEventListener("animationend", (e) => {
            if (e.animationName === "studioSyncDotOrbit") pill.classList.remove("is-orbiting");
          });
        }
        if (this._lastOrbitKey && this._lastOrbitKey !== stateKey) {
          pill.classList.remove("is-orbiting");
          void pill.offsetWidth;
          pill.classList.add("is-orbiting");
        }
        this._lastOrbitKey = stateKey;
      }
      const msgEl = document.getElementById("driveStatusMsg");
      if (msgEl && detailMsg !== undefined) {
        msgEl.textContent = detailMsg;
        msgEl.classList.remove("is-error", "is-ok");
        if (tone === "error") msgEl.classList.add("is-error");
        if (tone === "ok") msgEl.classList.add("is-ok");
      }
      const connected = this.hasValidToken();
      const bConn = document.getElementById("btnDriveConnect");
      const bNow = document.getElementById("btnDriveSyncNow");
      const bDisc = document.getElementById("btnDriveDisconnect");
      if (bConn) bConn.textContent = connected ? "Reconnect" : "Connect Drive";
      if (bNow) bNow.classList.toggle("hidden", !connected);
      if (bDisc) bDisc.classList.toggle("hidden", !connected);
    },
    loadGis() {
      if (this.gisLoaded && window.google && window.google.accounts && window.google.accounts.oauth2) {
        return Promise.resolve();
      }
      return new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-studio-gis="1"]');
        if (existing) {
          existing.addEventListener("load", () => { this.gisLoaded = true; resolve(); }, { once: true });
          existing.addEventListener("error", () => reject(new Error("Could not load Google Sign-In script (offline?).")), { once: true });
          return;
        }
        const s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client";
        s.async = true;
        s.defer = true;
        s.dataset.studioGis = "1";
        s.onload = () => { this.gisLoaded = true; resolve(); };
        s.onerror = () => reject(new Error("Could not load Google Sign-In script (offline?)."));
        document.head.appendChild(s);
      });
    },
    async connect() {
      if (!STUDIO_CONFIG.features.driveAutoSync) return;
      if (!this.isHttpsLike()) {
        this.setStatus("error", "Needs HTTPS", "Google OAuth requires https:// (e.g. GitHub Pages) or http://localhost — not raw file://. Use manual Backup/Import offline.", "error");
        return;
      }
      const inp = document.getElementById("driveClientIdInput");
      if (inp && inp.value.trim()) {
        this.meta.clientId = inp.value.trim();
        this.saveMeta();
      }
      const clientId = this.effectiveClientId();
      if (!clientId) {
        this.setStatus("error", "Client ID", "Paste your Google Cloud Web OAuth Client ID above to connect.", "error");
        if (inp) inp.focus();
        return;
      }
      this.setStatus("syncing", "Connecting…", "Loading Google Sign-In…");
      try {
        await this.loadGis();
      } catch (err) {
        this.setStatus("error", "Offline", err.message, "error");
        return;
      }
      this.tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/calendar.events",
        callback: async (resp) => {
          if (resp && resp.error) {
            this.setStatus("error", "Sign in", `Sign-in failed or cancelled (${resp.error}).`, "error");
            return;
          }
          this.saveToken(resp.access_token, resp.expires_in);
          this.setStatus("syncing", "Syncing…", "Connected! Syncing with STUDIO Sync/prep.json…");
          await this.syncNow();
        }
      });
      this.tokenClient.requestAccessToken({ prompt: this.hasValidToken() ? "" : "consent" });
    },
    async trySilentRefresh() {
      if (!STUDIO_CONFIG.features.driveAutoSync || !this.isHttpsLike()) return;
      if (!this.meta.driveWasConnected || this.hasValidToken() || this.silentRefreshInFlight) return;
      const clientId = this.effectiveClientId();
      if (!clientId) return;
      this.silentRefreshInFlight = true;
      try {
        await this.loadGis();
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/calendar.events",
          callback: async (resp) => {
            this.silentRefreshInFlight = false;
            if (!resp || resp.error || !resp.access_token) {
              this.clearToken(false);
              this.setStatus("offline", "Sign in", "Click Connect Drive to resume auto-sync.");
              return;
            }
            this.saveToken(resp.access_token, resp.expires_in);
            await this.syncNow();
          },
          error_callback: () => {
            this.silentRefreshInFlight = false;
          }
        });
        client.requestAccessToken({ prompt: "" });
      } catch (e) {
        this.silentRefreshInFlight = false;
      }
    },
    bindAutoSyncListeners() {
      if (this.listenersBound) return;
      this.listenersBound = true;
      const triggerFocusSync = () => {
        if (document.visibilityState !== "visible") return;
        const throttle = STUDIO_CONFIG.focusSyncThrottleMs || 5000;
        if (Date.now() - this.lastSyncAttemptMs < throttle) return;
        if (this.hasValidToken()) {
          this.syncNow();
        } else if (this.meta.driveWasConnected) {
          this.trySilentRefresh();
        }
      };
      document.addEventListener("visibilitychange", triggerFocusSync);
      window.addEventListener("focus", triggerFocusSync);
      const intervalMs = STUDIO_CONFIG.autoPullIntervalMs || 30000;
      DesktopTicker.add(() => {
        if (this.busy) return;
        if (this.hasValidToken()) {
          this.syncNow();
        } else if (this.meta.driveWasConnected) {
          this.trySilentRefresh();
        }
      });
      DesktopTicker.start(intervalMs);
    },
    disconnect() {
      if (this.accessToken && window.google && window.google.accounts && window.google.accounts.oauth2) {
        try { window.google.accounts.oauth2.revoke(this.accessToken, () => {}); } catch (e) {}
      }
      this.clearToken(true);
      clearTimeout(this.pushTimer);
      this.setStatus("offline", "Offline", "Disconnected. Data stays saved locally in this browser.");
    },
    async driveFetch(url, opts = {}) {
      return fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${this.accessToken}` } });
    },
    async findOrCreateFolder() {
      if (this.meta && this.meta.folderId) return this.meta.folderId;
      const q = encodeURIComponent(`mimeType='application/vnd.google-apps.folder' and name='${STUDIO_CONFIG.driveFolderName.replace(/'/g, "\'")}' and trashed=false`);
      const res = await this.driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)&pageSize=10`);
      if (res.ok) {
        const data = await res.json();
        if (data.files && data.files[0]) return data.files[0].id;
      }
      const createRes = await this.driveFetch("https://www.googleapis.com/drive/v3/files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: STUDIO_CONFIG.driveFolderName, mimeType: "application/vnd.google-apps.folder" })
      });
      if (!createRes.ok) throw new Error("Could not create STUDIO Sync folder.");
      return (await createRes.json()).id;
    },
    async createPrepFile(folderId, payload) {
      const boundary = "-------studioDesktopBoundary" + Date.now();
      const metadata = { name: STUDIO_CONFIG.driveFileName, mimeType: "application/json", parents: folderId ? [folderId] : undefined };
      const body =
        `--${boundary}
Content-Type: application/json; charset=UTF-8

` +
        JSON.stringify(metadata) +
        `
--${boundary}
Content-Type: application/json

` +
        JSON.stringify(payload, null, 2) +
        `
--${boundary}--`;
      const res = await this.driveFetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", {
        method: "POST",
        headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
        body
      });
      if (!res.ok) throw new Error("Could not create prep.json in Drive.");
      return res.json();
    },
    tombstoneMaxAgeMs: 30 * 24 * 60 * 60 * 1000,
    tombstoneMaxCount: 250,
    recordDeleted(id) {
      if (!id) return;
      if (!state.deletedIds || typeof state.deletedIds !== "object") state.deletedIds = {};
      state.deletedIds[String(id)] = new Date().toISOString();
    },
    pruneDeletedIds(rawMap) {
      const out = {};
      if (!rawMap || typeof rawMap !== "object") return out;
      const cutoff = Date.now() - this.tombstoneMaxAgeMs;
      const valid = [];
      Object.keys(rawMap).forEach(id => {
        const ts = Date.parse(rawMap[id] || 0) || 0;
        if (ts > cutoff) valid.push([id, ts]);
      });
      valid.sort((a, b) => b[1] - a[1]);
      valid.slice(0, this.tombstoneMaxCount).forEach(([id, ts]) => {
        out[id] = new Date(ts).toISOString();
      });
      return out;
    },
    mergeDeletedIds(localMap, remoteMap) {
      const merged = {};
      [remoteMap, localMap].forEach(src => {
        if (!src || typeof src !== "object") return;
        Object.keys(src).forEach(id => {
          const ts = Date.parse(src[id] || 0) || 0;
          const prev = merged[id] ? (Date.parse(merged[id]) || 0) : 0;
          if (ts > prev) merged[id] = new Date(ts).toISOString();
        });
      });
      return this.pruneDeletedIds(merged);
    },
    isTombstoned(item, deletedIds) {
      if (!item || !item.id || !deletedIds) return false;
      const delIso = deletedIds[item.id];
      if (!delIso) return false;
      const delTs = Date.parse(delIso) || 0;
      const updTs = Date.parse(item.updatedAt || 0) || 0;
      return updTs <= delTs;
    },
    mergePrepQueue(localArr, remoteArr, deletedIds = {}) {
      const map = new Map();
      (remoteArr || []).map(normalizePrepRecord).filter(Boolean).forEach(item => {
        if (!this.isTombstoned(item, deletedIds)) map.set(item.id, item);
      });
      (localArr || []).map(normalizePrepRecord).filter(Boolean).forEach(item => {
        if (this.isTombstoned(item, deletedIds)) return;
        const prev = map.get(item.id);
        if (!prev) {
          map.set(item.id, item);
        } else {
          const lt = Date.parse(item.updatedAt || 0) || 0;
          const rt = Date.parse(prev.updatedAt || 0) || 0;
          if (lt >= rt) map.set(item.id, item);
        }
      });
      return Array.from(map.values()).sort((a, b) => (Date.parse(b.updatedAt || 0) || 0) - (Date.parse(a.updatedAt || 0) || 0));
    },
    mergeUserTasksIntoGoals(remoteUserTasks) {
      if (!Array.isArray(remoteUserTasks) || remoteUserTasks.length === 0) return;
      let inbox = state.goals.find(g => g.id === "goal-quick-inbox");
      const allKnownIds = new Set();
      state.goals.forEach(g => (g.tasks || []).forEach(t => allKnownIds.add(t.id)));
      remoteUserTasks.forEach(rt => {
        if (!rt || !rt.title) return;
        const tid = String(rt.id || uid("me"));
        if (this.isTombstoned({ id: tid, updatedAt: rt.updatedAt }, state.deletedIds)) return;
        const title = String(rt.title).trim();
        if (!title) return;
        const rtTs = Date.parse(rt.updatedAt || 0) || 0;
        if (allKnownIds.has(tid)) {
          for (const g of state.goals) {
            const match = (g.tasks || []).find(t => t.id === tid);
            if (match) {
              const ltTs = Date.parse(match.updatedAt || 0) || 0;
              if (rtTs >= ltTs) {
                match.text = title.slice(0, 200);
                if (typeof rt.done === "boolean") match.done = rt.done;
                if (rt.source) match.source = String(rt.source).slice(0, 80);
                if (rt.url && /^https?:\/\//i.test(String(rt.url).trim())) match.url = String(rt.url).trim();
                if (rt.updatedAt) match.updatedAt = String(rt.updatedAt);
              }
              break;
            }
          }
          return;
        }
        if (!inbox) {
          inbox = { id: "goal-quick-inbox", title: "My Tasks", subtitle: "Quick capture · synced", accent: "#34D1BF", pinnedTaskId: null, updatedAt: new Date().toISOString(), tasks: [] };
          state.goals.push(inbox);
        }
        inbox.tasks.unshift({ id: tid, text: title.slice(0, 200), done: Boolean(rt.done), ...(rt.source ? { source: String(rt.source).slice(0, 80) } : {}), ...(rt.url && /^https?:\/\//i.test(String(rt.url).trim()) ? { url: String(rt.url).trim() } : {}), updatedAt: String(rt.updatedAt || new Date().toISOString()) });
        allKnownIds.add(tid);
      });
    },
    mergeScheduleOverrides(localObj, remoteObj) {
      const out = { ...(localObj || {}) };
      Object.keys(remoteObj || {}).forEach(dateKey => {
        const rArr = Array.isArray(remoteObj[dateKey]) ? remoteObj[dateKey] : [];
        if (rArr.length === 0) return;
        const lArr = Array.isArray(out[dateKey]) ? out[dateKey] : [];
        const byId = new Map();
        lArr.forEach(item => { if (item && item.id) byId.set(item.id, { ...item }); });
        rArr.forEach(item => {
          if (!item || !item.id) return;
          const prev = byId.get(item.id);
          if (!prev) {
            byId.set(item.id, { ...item });
          } else {
            const rt = Date.parse(item.updatedAt || 0) || 0;
            const lt = Date.parse(prev.updatedAt || 0) || 0;
            if (rt >= lt) byId.set(item.id, { ...item });
          }
        });
        out[dateKey] = Array.from(byId.values())
          .filter(x => !x.deleted && !this.isTombstoned(x, state.deletedIds))
          .sort((a, b) => (a.startMin || 0) - (b.startMin || 0));
      });
      return out;
    },
    buildCanonicalPayload() {
      const inbox = state.goals.find(g => g.id === "goal-quick-inbox");
      const userTasks = inbox
        ? (inbox.tasks || []).filter(t => t && !this.isTombstoned(t, state.deletedIds)).map(t => ({ id: t.id, title: t.text, done: Boolean(t.done), ...(t.source ? { source: String(t.source) } : {}), ...(t.url ? { url: String(t.url) } : {}), updatedAt: String(t.updatedAt || inbox.updatedAt || new Date().toISOString()) }))
        : [];
      return {
        schemaVersion: STUDIO_CONFIG.schemaVersion,
        updatedAt: new Date().toISOString(),
        assistantQueue: (state.prepQueue || []).map(normalizePrepRecord).filter(Boolean),
        userTasks,
        goals: (state.goals || []).map(g => {
          const tsNow = String(g.updatedAt || new Date().toISOString());
          const normTasks = (Array.isArray(g.tasks) ? g.tasks : [])
            .filter(t => t && t.id && !this.isTombstoned(t, state.deletedIds))
            .map(t => ({
              id: String(t.id),
              text: String(t.text || "").slice(0, 200),
              done: Boolean(t.done),
              updatedAt: String(t.updatedAt || tsNow)
            }));
          return {
            id: String(g.id),
            title: String(g.title || "Untitled Module"),
            subtitle: String(g.subtitle || ""),
            accent: g.accent ? String(g.accent) : "#2D7DD2",
            pinnedTaskId: g.pinnedTaskId || null,
            updatedAt: tsNow,
            doneCount: normTasks.filter(t => t.done).length,
            totalCount: normTasks.length,
            tasks: normTasks
          };
        }),
        notes: "",
        scheduleOverrides: (state.dayOverrides && typeof state.dayOverrides === "object") ? state.dayOverrides : {},
        customSprints: Array.isArray(state.customSprints) ? state.customSprints : [],
        openWindowNudges: (state.openWindowNudges && typeof state.openWindowNudges === "object") ? { ...DEFAULT_OPEN_WINDOW_NUDGES, ...state.openWindowNudges } : { ...DEFAULT_OPEN_WINDOW_NUDGES },
        whiteboard: (typeof WhiteboardSheet !== "undefined" && WhiteboardSheet.getPayload()) || undefined,
        keptStickies: (typeof WhiteboardSheet !== "undefined" && WhiteboardSheet.getKeptPayload()) || [],
        // bak88: unified cross-device pin list + last-write-wins timestamp + backward-compat mirrors
        pinnedStickyIds: (typeof WhiteboardSheet !== "undefined" && typeof WhiteboardSheet.getUnifiedPinnedIds === "function") ? WhiteboardSheet.getUnifiedPinnedIds() : [],
        pinsUpdatedAt: (typeof WhiteboardSheet !== "undefined" && Number(WhiteboardSheet.pinsUpdatedAt)) ? Number(WhiteboardSheet.pinsUpdatedAt) : 0,
        dashboardPinnedIds: (typeof WhiteboardSheet !== "undefined" && typeof WhiteboardSheet.getUnifiedPinnedIds === "function") ? WhiteboardSheet.getUnifiedPinnedIds() : [],
        headerPinnedIds: (typeof WhiteboardSheet !== "undefined" && typeof WhiteboardSheet.getUnifiedPinnedIds === "function") ? WhiteboardSheet.getUnifiedPinnedIds() : [],
        bubblePinnedIds: (typeof WhiteboardSheet !== "undefined" && typeof WhiteboardSheet.getUnifiedPinnedIds === "function") ? WhiteboardSheet.getUnifiedPinnedIds() : [],
        pinnedStickies: (typeof PinnedStickies !== "undefined" && PinnedStickies.getPayload()) || [],
        privateFeedUrl: (typeof NewsTicker !== "undefined" && typeof NewsTicker.getPrivateFeedUrl === "function") ? NewsTicker.getPrivateFeedUrl() : "",
        privateFeedUrlUpdatedAt: (typeof NewsTicker !== "undefined" && typeof NewsTicker.getPrivateFeedUrlUpdatedAt === "function") ? NewsTicker.getPrivateFeedUrlUpdatedAt() : "",
        deskLayout: (typeof DeskLayout !== "undefined" && typeof DeskLayout.getPayload === "function") ? DeskLayout.getPayload() : undefined,
        deletedIds: this.pruneDeletedIds(state.deletedIds)
      };
    },
    async syncNow() {
      if (!this.hasValidToken()) {
        if (this.meta.driveWasConnected) this.trySilentRefresh();
        return;
      }
      if (this.busy) return;
      if (this.pushTimer) { clearTimeout(this.pushTimer); this.pushTimer = null; }
      this.busy = true;
      this.lastSyncAttemptMs = Date.now();
      this.setStatus("syncing", "Syncing…", "Pulling & merging STUDIO Sync/prep.json…");
      try {
        let fileId = "";
        let remoteParsed = null;
        // bak130: Always discover the most recently modified prep.json dynamically
        // so duplicate STUDIO Sync folders never pin devices to different files.
        const qPrep = encodeURIComponent(`name='${STUDIO_CONFIG.driveFileName.replace(/'/g, "\'")}' and trashed=false`);
        const findRes = await this.driveFetch(`https://www.googleapis.com/drive/v3/files?q=${qPrep}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime,webViewLink,parents)&pageSize=10`);
        if (findRes.status === 401) {
          this.clearToken(false);
          this.setStatus("error", "Sign in", "Session expired — click Connect Drive to re-authorize.", "error");
          return;
        }
        if (findRes.ok) {
          const data = await findRes.json();
          if (data.files && data.files[0]) {
            const chosen = data.files[0];
            fileId = chosen.id;
            this.meta.fileId = chosen.id;
            this.meta.fileUrl = chosen.webViewLink || this.meta.fileUrl;
            if (Array.isArray(chosen.parents) && chosen.parents[0]) {
              this.meta.folderId = chosen.parents[0];
            }
          }
        }
        if (!fileId && this.meta.fileId) fileId = this.meta.fileId;
        if (fileId) {
          const getRes = await this.driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`);
          if (getRes.ok) {
            const text = await getRes.text();
            if (text.trim()) remoteParsed = JSON.parse(text);
          } else if (getRes.status === 403 || getRes.status === 404) {
            fileId = "";
            this.meta.fileId = "";
          } else if (getRes.status === 401) {
            this.clearToken(false);
            this.setStatus("error", "Sign in", "Session expired — click Connect Drive to re-authorize.", "error");
            return;
          }
        }
        if (remoteParsed) {
          const remoteDeleted = (!Array.isArray(remoteParsed) && remoteParsed.deletedIds && typeof remoteParsed.deletedIds === "object")
            ? remoteParsed.deletedIds
            : {};
          state.deletedIds = this.mergeDeletedIds(state.deletedIds, remoteDeleted);
          const remoteQueue = Array.isArray(remoteParsed)
            ? remoteParsed
            : (Array.isArray(remoteParsed.assistantQueue) ? remoteParsed.assistantQueue : (Array.isArray(remoteParsed.prepQueue) ? remoteParsed.prepQueue : []));
          state.prepQueue = this.mergePrepQueue(state.prepQueue, remoteQueue, state.deletedIds);
          if (!Array.isArray(remoteParsed) && Array.isArray(remoteParsed.goals) && typeof StudioCore !== "undefined" && typeof StudioCore.mergeGoals === "function") {
            state.goals = StudioCore.mergeGoals(state.goals, remoteParsed.goals, state.deletedIds);
          }
          if (!Array.isArray(remoteParsed) && Array.isArray(remoteParsed.userTasks)) {
            this.mergeUserTasksIntoGoals(remoteParsed.userTasks);
          }
          if (!Array.isArray(remoteParsed) && remoteParsed.openWindowNudges && typeof remoteParsed.openWindowNudges === "object") {
            state.openWindowNudges = { ...DEFAULT_OPEN_WINDOW_NUDGES, ...remoteParsed.openWindowNudges };
          }
          if (!Array.isArray(remoteParsed) && remoteParsed.whiteboard && typeof WhiteboardSheet !== "undefined") {
            WhiteboardSheet.mergeRemote(remoteParsed.whiteboard);
          }
          if (!Array.isArray(remoteParsed) && Array.isArray(remoteParsed.keptStickies) && typeof WhiteboardSheet !== "undefined") {
            WhiteboardSheet.mergeRemoteKept(remoteParsed.keptStickies, state.deletedIds);
          }
          // bak88: unified cross-device pin sync (last-write-wins by pinsUpdatedAt)
          if (!Array.isArray(remoteParsed) && typeof WhiteboardSheet !== "undefined" && typeof WhiteboardSheet.mergeRemotePins === "function") {
            const remotePinList = Array.isArray(remoteParsed.pinnedStickyIds)
              ? remoteParsed.pinnedStickyIds
              : (Array.isArray(remoteParsed.dashboardPinnedIds)
                  ? remoteParsed.dashboardPinnedIds
                  : (Array.isArray(remoteParsed.headerPinnedIds)
                      ? remoteParsed.headerPinnedIds
                      : (Array.isArray(remoteParsed.bubblePinnedIds) ? remoteParsed.bubblePinnedIds : null)));
            const remotePinsTs = Number(remoteParsed.pinsUpdatedAt) > 0 ? Number(remoteParsed.pinsUpdatedAt) : 0;
            if (Array.isArray(remotePinList)) {
              WhiteboardSheet.mergeRemotePins(remotePinList, remotePinsTs, state.deletedIds);
            }
          }
          if (!Array.isArray(remoteParsed) && Array.isArray(remoteParsed.pinnedStickies) && typeof PinnedStickies !== "undefined") {
            PinnedStickies.mergeRemote(remoteParsed.pinnedStickies, state.deletedIds);
          }
          if (!Array.isArray(remoteParsed) && remoteParsed.deskLayout && typeof DeskLayout !== "undefined" && typeof DeskLayout.mergeRemote === "function") {
            DeskLayout.mergeRemote(remoteParsed.deskLayout);
          }
          if (typeof WhiteboardSheet !== "undefined") {
            WhiteboardSheet.renderButton();
            if (typeof WhiteboardSheet.renderHeaderStickies === "function") WhiteboardSheet.renderHeaderStickies();
            if (typeof WhiteboardSheet.renderBubbleStickies === "function") WhiteboardSheet.renderBubbleStickies();
            if (typeof WhiteboardSheet.renderKeptRow === "function") WhiteboardSheet.renderKeptRow();
            if (WhiteboardSheet.isOpen()) WhiteboardSheet.syncModalUI();
          }
          if (!Array.isArray(remoteParsed) && typeof NewsTicker !== "undefined" && typeof NewsTicker.mergeRemotePrivateFeedUrl === "function") {
            NewsTicker.mergeRemotePrivateFeedUrl(remoteParsed.privateFeedUrl, remoteParsed.privateFeedUrlUpdatedAt);
          }
          if (!Array.isArray(remoteParsed) && Array.isArray(remoteParsed.customSprints)) {
            const spMap = new Map();
            remoteParsed.customSprints.forEach(s => {
              if (s && s.id && !this.isTombstoned(s, state.deletedIds)) spMap.set(s.id, { ...s });
            });
            (Array.isArray(state.customSprints) ? state.customSprints : []).forEach(s => {
              if (!s || !s.id || this.isTombstoned(s, state.deletedIds)) return;
              const prev = spMap.get(s.id);
              if (!prev || (Date.parse(s.updatedAt || s.createdAt || 0) || 0) >= (Date.parse(prev.updatedAt || prev.createdAt || 0) || 0)) {
                spMap.set(s.id, { ...s });
              }
            });
            state.customSprints = Array.from(spMap.values());
            renderBanner();
          }
          if (!Array.isArray(remoteParsed) && remoteParsed.scheduleOverrides && typeof remoteParsed.scheduleOverrides === "object") {
            state.dayOverrides = this.mergeScheduleOverrides(state.dayOverrides, remoteParsed.scheduleOverrides);
            renderBanner();
          }
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
          renderPrepQueue();
          renderGoals();
          updateBubbleUI();
        }
        const payload = this.buildCanonicalPayload();
        if (!fileId) {
          const folderId = await this.findOrCreateFolder();
          const created = await this.createPrepFile(folderId, payload);
          fileId = created.id;
          this.meta.folderId = folderId;
          this.meta.fileUrl = created.webViewLink || "";
        } else {
          const patchRes = await this.driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,webViewLink`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload, null, 2)
          });
          if (patchRes.status === 401) {
            this.clearToken(false);
            this.setStatus("error", "Sign in", "Session expired — click Connect Drive to re-authorize.", "error");
            return;
          }
          if (!patchRes.ok) throw new Error(`Upload failed (${patchRes.status})`);
          const updated = await patchRes.json();
          if (updated.webViewLink) this.meta.fileUrl = updated.webViewLink;
        }
        this.meta.fileId = fileId;
        this.meta.lastSyncedAt = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        this.saveMeta();
        if (this.meta.fileUrl) {
          const link = document.getElementById("driveFolderLinkDesktop");
          if (link) link.href = this.meta.fileUrl;
        }
        if (STUDIO_CONFIG.features.newsTicker && typeof NewsTicker !== "undefined") {
          await NewsTicker.pullFromDrive(this);
        }
        if (STUDIO_CONFIG.calendarAutoSync && typeof CalendarSync !== "undefined") {
          try {
            await CalendarSync.pullFromCalendar(this, false);
          } catch (calErr) {
            // Never fail Drive sync if Calendar API or scope isn't ready
          }
        }
        if (typeof DropSync !== "undefined") {
          try { await DropSync.listFiles(this, false); } catch (_) {}
        }
        this.setStatus("synced", "Synced", `Synced with prep.json at ${this.meta.lastSyncedAt}.`, "ok");
      } catch (err) {
        this.setStatus("error", "Sync err", err.message || "Could not sync with Drive.", "error");
      } finally {
        this.busy = false;
      }
    },
    schedulePush() {
      if (!STUDIO_CONFIG.features.driveAutoSync || !this.hasValidToken()) return;
      clearTimeout(this.pushTimer);
      this.setStatus("syncing", "Syncing…");
      this.pushTimer = setTimeout(() => { this.syncNow(); }, STUDIO_CONFIG.autoPushDebounceMs);
    },
    initUI() {
      this.loadMeta();
      const card = document.getElementById("driveSyncCard");
      const pill = document.getElementById("syncStatusPill");
      if (card) card.classList.toggle("hidden", !STUDIO_CONFIG.features.driveAutoSync);
      if (pill) pill.classList.toggle("hidden", !STUDIO_CONFIG.features.driveAutoSync);
      const inp = document.getElementById("driveClientIdInput");
      if (inp && this.meta.clientId) inp.value = this.meta.clientId;
      if (inp) {
        inp.addEventListener("change", () => {
          this.meta.clientId = inp.value.trim();
          this.saveMeta();
        });
      }
      const restored = this.restoreCachedToken();
      this.bindAutoSyncListeners();
      if (!this.isHttpsLike()) {
        this.setStatus("offline", "Offline", "Local file mode (file://). Host on HTTPS or http://localhost for Drive auto-sync.");
      } else if (!this.effectiveClientId()) {
        this.setStatus("offline", "Sign in", "Paste your Google Cloud Web OAuth Client ID above to enable auto-sync.");
      } else if (restored) {
        this.setStatus("syncing", "Syncing…", "Resuming Google Drive session…");
        this.syncNow();
      } else {
        this.setStatus("offline", "Sign in", "Click Connect Drive to auto-sync STUDIO Sync/prep.json.");
        if (this.meta.driveWasConnected) this.trySilentRefresh();
      }
      document.getElementById("btnDriveConnect")?.addEventListener("click", () => this.connect());
      document.getElementById("btnDriveSyncNow")?.addEventListener("click", () => this.syncNow());
      document.getElementById("btnDriveDisconnect")?.addEventListener("click", () => this.disconnect());
      pill?.addEventListener("click", () => {
        document.getElementById("backupError").classList.add("hidden");
        document.getElementById("confirmResetRow").classList.add("hidden");
        document.getElementById("backupFileInput").value = "";
        openHelpHubModal("backup");
      });
    }
  };

  /* =====================================================================
   * CalendarSync — Two-way Google Calendar v3 REST API sync
   * Shares the unified OAuth token from DriveSync (calendar.events scope).
   * ===================================================================== */
  const CalendarSync = {
    status: "idle",
    statusMessage: "Sign in to sync two-way with Google Calendar.",
    cache: { updatedAt: "", eventsByDate: {} },
    loadCache() {
      try {
        const raw = localStorage.getItem(STUDIO_CONFIG.calendarCacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object" && parsed.eventsByDate) {
            this.cache = parsed;
          }
        }
      } catch (e) {}
    },
    saveCache() {
      try {
        localStorage.setItem(STUDIO_CONFIG.calendarCacheKey, JSON.stringify(this.cache));
      } catch (e) {}
    },
    getCalendarId() {
      return STUDIO_CONFIG.calendarId || "primary";
    },
    getEventsForDate(dateKey) {
      if (!this.cache || !this.cache.eventsByDate) return [];
      const arr = this.cache.eventsByDate[dateKey];
      return Array.isArray(arr) ? arr : [];
    },
    findEvent(dateKey, gcalEventId) {
      return this.getEventsForDate(dateKey).find(e => e.gcalEventId === gcalEventId) || null;
    },
    upsertCachedEvent(dateKey, ev) {
      if (!ev || !ev.gcalEventId) return;
      if (!this.cache.eventsByDate) this.cache.eventsByDate = {};
      const list = Array.isArray(this.cache.eventsByDate[dateKey]) ? this.cache.eventsByDate[dateKey].slice() : [];
      const idx = list.findIndex(item => item.gcalEventId === ev.gcalEventId);
      if (idx >= 0) list[idx] = { ...list[idx], ...ev };
      else list.push(ev);
      list.sort((a, b) => a.startMin - b.startMin);
      this.cache.eventsByDate[dateKey] = list;
      this.saveCache();
    },
    removeCachedEvent(dateKey, gcalEventId) {
      if (!this.cache.eventsByDate || !Array.isArray(this.cache.eventsByDate[dateKey])) return;
      this.cache.eventsByDate[dateKey] = this.cache.eventsByDate[dateKey].filter(e => e.gcalEventId !== gcalEventId);
      this.saveCache();
    },
    toLocalRfc3339(dateKey, mins) {
      const d = parseDateKey(dateKey);
      const clamped = Math.max(0, Math.min(1440, Math.round(mins)));
      const hrs = Math.floor(clamped / 60);
      const rem = clamped % 60;
      if (clamped === 1440) {
        d.setDate(d.getDate() + 1);
        d.setHours(0, 0, 0, 0);
      } else {
        d.setHours(hrs, rem, 0, 0);
      }
      const pad = n => String(n).padStart(2, "0");
      const tzOffset = -d.getTimezoneOffset();
      const sign = tzOffset >= 0 ? "+" : "-";
      const absOff = Math.abs(tzOffset);
      const offStr = `${sign}${pad(Math.floor(absOff / 60))}:${pad(absOff % 60)}`;
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${offStr}`;
    },
    normalizeEvent(ev, calId) {
      if (!ev || ev.status === "cancelled" || !ev.id) return null;
      if (!ev.start || !ev.start.dateTime || !ev.end || !ev.end.dateTime) return null; // skip all-day events for minute timeline
      const startDt = new Date(ev.start.dateTime);
      const endDt = new Date(ev.end.dateTime);
      if (isNaN(startDt.getTime()) || isNaN(endDt.getTime())) return null;
      const dateKey = toDateKey(startDt);
      const startMin = startDt.getHours() * 60 + startDt.getMinutes();
      let endMin = endDt.getHours() * 60 + endDt.getMinutes();
      if (toDateKey(endDt) !== dateKey || endMin <= startMin) {
        endMin = Math.min(1440, Math.max(startMin + 15, toDateKey(endDt) !== dateKey ? 1440 : endMin));
      }
      return {
        gcalEventId: ev.id,
        calendarId: calId,
        dateKey,
        title: (ev.summary || "Untitled Event").trim(),
        description: (ev.description || "").trim(),
        htmlLink: ev.htmlLink || "",
        startMin,
        endMin
      };
    },
    renderNotice() {
      const box = document.getElementById("schedCalSyncNotice");
      const dot = document.getElementById("schedCalSyncDot");
      const txt = document.getElementById("schedCalSyncText");
      if (!box || !dot || !txt) return;
      box.classList.remove("is-synced", "is-warn");
      dot.classList.remove("is-ok", "is-warn");
      if (this.status === "synced") {
        box.classList.add("is-synced");
        dot.classList.add("is-ok");
      } else if (this.status === "scope_missing" || this.status === "api_disabled" || this.status === "error") {
        box.classList.add("is-warn");
        dot.classList.add("is-warn");
      }
      txt.textContent = this.statusMessage;
    },
    async pullFromCalendar(driveSync, showFeedback = false) {
      if (!STUDIO_CONFIG.calendarAutoSync || !driveSync || !driveSync.hasValidToken()) return;
      const calId = this.getCalendarId();
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + (STUDIO_CONFIG.calendarDaysAhead || 14));
      end.setHours(23, 59, 59, 999);

      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`
        + `?singleEvents=true&orderBy=startTime&maxResults=250`
        + `&timeMin=${encodeURIComponent(start.toISOString())}`
        + `&timeMax=${encodeURIComponent(end.toISOString())}`;

      try {
        const res = await driveSync.driveFetch(url);
        if (!res.ok) {
          let errText = "";
          let errReason = "";
          let errStatus = "";
          try {
            const j = await res.json();
            if (j && j.error) {
              errText = j.error.message || "";
              errStatus = j.error.status || "";
              errReason = (Array.isArray(j.error.errors) && j.error.errors[0] && j.error.errors[0].reason) ? j.error.errors[0].reason : "";
            }
          } catch (e) {}
          const codeTag = errReason || errStatus || `HTTP ${res.status}`;
          if (res.status === 403 && (/insufficient/i.test(errReason) || /scope|insufficient/i.test(errText))) {
            this.status = "scope_missing";
            this.statusMessage = `Calendar scope missing (${codeTag}) — click Reconnect in Drive Sync.`;
          } else if (res.status === 403 && (/accessNotConfigured|SERVICE_DISABLED/i.test(errReason + " " + errStatus) || /not been used|disabled/i.test(errText))) {
            this.status = "api_disabled";
            this.statusMessage = `Google Calendar API disabled on this Cloud project (${codeTag}). Enable it in Cloud Console (Drive sync still works).`;
          } else if (res.status === 401) {
            this.status = "scope_missing";
            this.statusMessage = `Session expired (${codeTag}) — re-sign in via Drive Sync.`;
          } else {
            this.status = "error";
            const detail = errText ? ` — ${errText.slice(0, 120)}` : "";
            this.statusMessage = `Calendar error (${codeTag})${detail}`;
          }
          this.renderNotice();
          if (showFeedback) showToast(this.statusMessage);
          return;
        }
        const data = await res.json();
        const grouped = {};
        (data.items || []).forEach(raw => {
          const norm = this.normalizeEvent(raw, calId);
          if (!norm) return;
          if (!grouped[norm.dateKey]) grouped[norm.dateKey] = [];
          grouped[norm.dateKey].push(norm);
        });
        Object.keys(grouped).forEach(k => grouped[k].sort((a, b) => a.startMin - b.startMin));
        this.cache = { updatedAt: new Date().toISOString(), eventsByDate: grouped };
        this.saveCache();
        const timeStr = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        this.status = "synced";
        this.statusMessage = `Google Calendar synced (${timeStr}) · next ${STUDIO_CONFIG.calendarDaysAhead || 14} days`;
        this.renderNotice();
        renderBanner();
        const schedModal = document.getElementById("scheduleModal");
        if (schedModal && schedModal.classList.contains("open")) renderScheduleModal();
      } catch (err) {
        this.status = "error";
        this.statusMessage = "Calendar offline — showing cached events.";
        this.renderNotice();
        if (showFeedback) showToast(this.statusMessage);
      }
    },
    async createEvent({ dateKey, title, startMin, endMin, description = "" }) {
      const calId = this.getCalendarId();
      const body = {
        summary: title,
        description,
        start: { dateTime: this.toLocalRfc3339(dateKey, startMin) },
        end: { dateTime: this.toLocalRfc3339(dateKey, endMin) }
      };
      const res = await DriveSync.driveFetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j && j.error && j.error.message) || `HTTP ${res.status}`);
      }
      const created = await res.json();
      return { id: created.id, htmlLink: created.htmlLink || "", calendarId: calId };
    },
    async updateEvent({ gcalEventId, calendarId, dateKey, title, startMin, endMin }) {
      const calId = calendarId || this.getCalendarId();
      const body = {
        summary: title,
        start: { dateTime: this.toLocalRfc3339(dateKey, startMin) },
        end: { dateTime: this.toLocalRfc3339(dateKey, endMin) }
      };
      const res = await DriveSync.driveFetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events/${encodeURIComponent(gcalEventId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        }
      );
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j && j.error && j.error.message) || `HTTP ${res.status}`);
      }
      return res.json();
    },
    async deleteEvent(gcalEventId, calendarId) {
      const calId = calendarId || this.getCalendarId();
      const res = await DriveSync.driveFetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events/${encodeURIComponent(gcalEventId)}`,
        { method: "DELETE" }
      );
      if (res.ok || res.status === 404 || res.status === 410) return true;
      const j = await res.json().catch(() => ({}));
      throw new Error((j && j.error && j.error.message) || `HTTP ${res.status}`);
    }
  };
  CalendarSync.loadCache();

  /* =====================================================================
   * NewsTicker — Cookie Clicker / Plague Inc–style marquee feed
   * Reads STUDIO Sync/news.json from Drive, caches in localStorage.
   * ===================================================================== */
  const NewsTicker = {
    dismissed: false,
    headlines: [],
    activeItem: null,
    starterHeadlines() {
      return [
        { id: "n1", tag: "STUDIO",   text: "Welcome to your STUDIO ticker — connect Drive or import news.json anytime to update headlines.", detail: "Headlines live inside STUDIO Sync/news.json on Google Drive. Any overnight sync or phone drop updates this marquee automatically.", url: STUDIO_CONFIG.syncFolderUrl },
        { id: "n2", tag: "TREND",    text: "Short process reels & carousel breakdowns are outperforming polished final posts for indie illustrators.", detail: "Try pairing rough thumbnail sketches with the finished panel or sculpture shot in a 3-slide carousel for higher saves and reach.", url: "" },
        { id: "n3", tag: "INBOX",    text: "3 draft replies & site copy items waiting in your STUDIO Sign Offs for quick review.", detail: "Click any item in the left column to approve, leave a follow-up note, or copy your active queue straight into chat.", url: "" },
        { id: "n4", tag: "DEADLINE", text: "Ruined Place concept art sprint runs through Dec 31 — Winter Break Emerald block starts Jan 1.", detail: "Use the Schedule / Calendar modal or mini-widget to nudge tonight's block if plans shift.", url: "" }
      ];
    },
    tagClass(tag) {
      const t = String(tag || "STUDIO").trim().toLowerCase();
      if (["trend", "inbox", "client", "deadline", "idea", "tip"].includes(t)) return "tag-" + t;
      return "";
    },
    loadCache() {
      try {
        const raw = localStorage.getItem(STUDIO_CONFIG.newsCacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          const list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.headlines) ? parsed.headlines : []);
          if (list.length > 0) {
            this.headlines = list.filter(h => h && h.text);
            return;
          }
        }
      } catch (e) {}
      this.headlines = this.starterHeadlines();
    },
    saveCache(list) {
      this.headlines = list;
      try {
        localStorage.setItem(STUDIO_CONFIG.newsCacheKey, JSON.stringify({
          schemaVersion: 1,
          updatedAt: new Date().toISOString(),
          headlines: list
        }));
      } catch (e) {}
    },
    render() {
      const bar = document.getElementById("newsTickerBar");
      const restore = document.getElementById("btnRestoreTicker");
      if (!bar) return;
      const enabled = Boolean(STUDIO_CONFIG.features.newsTicker);
      const showTicker = enabled && !this.dismissed;
      bar.classList.toggle("hidden", !showTicker);
      document.body.classList.toggle("has-fixed-ticker", showTicker);
      if (restore) restore.classList.toggle("hidden", !enabled || !this.dismissed);
      if (!showTicker) return;

      const track = document.getElementById("newsTickerTrack");
      if (!track) return;
      const items = (this.headlines && this.headlines.length > 0) ? this.headlines : this.starterHeadlines();
      const singleHtml = items.map((h, i) => {
        const tag = String(h.tag || "STUDIO").toUpperCase();
        return `<button type="button" class="ticker-item" data-news-idx="${i}">
          <span class="ticker-tag ${this.tagClass(tag)}">${escapeHtml(tag)}</span>
          <span>${escapeHtml(h.text)}</span>
        </button><span class="ticker-sep" aria-hidden="true">•</span>`;
      }).join("");
      // Duplicate once for seamless infinite CSS scroll loop
      track.innerHTML = singleHtml + singleHtml;
    },
    openPopover(anchorEl, item) {
      const pop = document.getElementById("tickerPopover");
      if (!pop || !item) return;
      this.activeItem = item;
      const tag = String(item.tag || "STUDIO").toUpperCase();
      const tagEl = document.getElementById("tickerPopTag");
      tagEl.textContent = tag;
      tagEl.className = "ticker-tag " + this.tagClass(tag);
      document.getElementById("tickerPopTitle").textContent = item.text || "";
      document.getElementById("tickerPopDetail").textContent = item.detail || "No extra context attached. Send it to STUDIO to research or act on it.";
      const linkEl = document.getElementById("tickerPopLink");
      if (item.url && /^https?:\/\//i.test(String(item.url).trim())) {
        linkEl.href = String(item.url).trim();
        linkEl.classList.remove("hidden");
      } else {
        linkEl.removeAttribute("href");
        linkEl.classList.add("hidden");
      }
      const rect = anchorEl.getBoundingClientRect();
      pop.classList.remove("hidden");
      const saveBtn = document.getElementById("btnTickerSaveToTasks");
      if (saveBtn) {
        const already = this.isSavedToMyTasks(item);
        saveBtn.textContent = already ? "Saved ✓" : "Save to My Tasks";
        saveBtn.classList.toggle("is-saved", already);
        saveBtn.disabled = already;
      }
      const popW = pop.offsetWidth || 340;
      const left = Math.max(12, Math.min(window.innerWidth - popW - 12, rect.left));
      pop.style.left = left + "px";
      pop.style.top = Math.min(window.innerHeight - 180, rect.bottom + 8) + "px";
    },
    _deriveSource(item) {
      if (!item) return "";
      if (item.source && String(item.source).trim()) return String(item.source).trim();
      const rawUrl = typeof item.url === "string" ? item.url.trim() : "";
      if (rawUrl && /^https?:\/\//i.test(rawUrl)) {
        try { return new URL(rawUrl).hostname.replace(/^www\./i, ""); } catch {}
      }
      return String(item.tag || "").trim();
    },
    isSavedToMyTasks(item) {
      if (!item) return false;
      const inbox = (state.goals || []).find(g => g.id === "goal-quick-inbox");
      if (!inbox || !Array.isArray(inbox.tasks)) return false;
      const txt = String(item.text || item.title || "").trim().toLowerCase();
      const url = typeof item.url === "string" ? item.url.trim() : "";
      return inbox.tasks.some(t => t && ((url && t.url === url) || (txt && String(t.text || "").trim().toLowerCase() === txt)));
    },
    saveToMyTasks(item) {
      if (!item) return false;
      if (this.isSavedToMyTasks(item)) return true;
      const text = String(item.text || item.title || "").trim().slice(0, 200);
      if (!text) return false;
      const url = (typeof item.url === "string" && /^https?:\/\//i.test(item.url.trim())) ? item.url.trim() : "";
      const source = this._deriveSource(item).slice(0, 80);
      let inbox = state.goals.find(g => g.id === "goal-quick-inbox");
      const now = new Date().toISOString();
      if (!inbox) {
        inbox = { id: "goal-quick-inbox", title: "My Tasks", subtitle: "Quick capture · synced", accent: "#34D1BF", pinnedTaskId: null, updatedAt: now, tasks: [] };
        state.goals.unshift(inbox);
      }
      inbox.tasks.unshift({ id: uid("me"), text, done: false, ...(source ? { source } : {}), ...(url ? { url } : {}), updatedAt: now });
      inbox.updatedAt = now;
      if (typeof saveState === "function") saveState();
      if (typeof renderGoals === "function") renderGoals();
      if (typeof DriveSync !== "undefined" && typeof DriveSync.schedulePush === "function") DriveSync.schedulePush();
      return true;
    },
    getPrivateFeedUrl() {
      try { return String(localStorage.getItem(STUDIO_CONFIG.privateFeedUrlKey) || "").trim(); } catch { return ""; }
    },
    getPrivateFeedUrlUpdatedAt() {
      try { return String(localStorage.getItem(STUDIO_CONFIG.privateFeedUrlUpdatedKey) || "").trim(); } catch { return ""; }
    },
    setPrivateFeedUrl(url, isoOverride = null, shouldPush = true) {
      const clean = String(url || "").trim();
      const iso = isoOverride || new Date().toISOString();
      try {
        if (clean) localStorage.setItem(STUDIO_CONFIG.privateFeedUrlKey, clean);
        else localStorage.removeItem(STUDIO_CONFIG.privateFeedUrlKey);
        localStorage.setItem(STUDIO_CONFIG.privateFeedUrlUpdatedKey, iso);
      } catch {}
      if (typeof state === "object" && state) {
        state.privateFeedUrl = clean;
        state.privateFeedUrlUpdatedAt = iso;
      }
      const inp = document.getElementById("privateFeedUrlInput");
      if (inp && inp.value !== clean) inp.value = clean;
      if (shouldPush && typeof DriveSync !== "undefined" && typeof DriveSync.schedulePush === "function") {
        DriveSync.schedulePush();
      }
    },
    mergeRemotePrivateFeedUrl(remoteUrl, remoteUpdatedAt) {
      if (typeof remoteUrl !== "string" && !remoteUpdatedAt) return false;
      const rTs = Date.parse(remoteUpdatedAt || "") || 0;
      const lTs = Date.parse(this.getPrivateFeedUrlUpdatedAt() || "") || 0;
      if (rTs > lTs) {
        const clean = String(remoteUrl || "").trim();
        this.setPrivateFeedUrl(clean, String(remoteUpdatedAt), false);
        if (clean) this.pullPrivateFeed().catch(() => {});
        else this.render();
        return true;
      }
      return false;
    },
    async pullPrivateFeed() {
      const url = this.getPrivateFeedUrl();
      if (!url || !/^https?:\/\//i.test(url)) return false;
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return false;
        const parsed = JSON.parse(await res.text());
        const list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.headlines) ? parsed.headlines : []);
        const valid = list.filter(h => h && (h.text || h.title));
        if (valid.length > 0) {
          this.saveCache(valid.map((h, i) => ({
            id: h.id || `pf-${i}`,
            tag: String(h.tag || "NEWS").toUpperCase(),
            text: String(h.text || h.title || "").trim(),
            detail: String(h.detail || h.summary || h.text || h.title || "").trim(),
            url: typeof h.url === "string" ? h.url.trim() : ""
          })));
          this.render();
          this._lastFetchMs = Date.now();
          return true;
        }
      } catch (e) {}
      return false;
    },
    async pullFromDrive(drive) {
      // 1. Try Private Feed URL first (works even without Drive OAuth)
      if (await this.pullPrivateFeed()) return true;
      // 2. Fallback to Drive news.json if connected
      if (!drive || typeof drive.driveFetch !== "function") return false;
      try {
        let fileId = STUDIO_CONFIG.newsFileId;
        const q = encodeURIComponent(`name='${STUDIO_CONFIG.newsFileName.replace(/'/g, "\'")}' and trashed=false`);
        const listRes = await drive.driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)&pageSize=3`);
        if (listRes.ok) {
          const data = await listRes.json();
          if (data.files && data.files[0]) fileId = data.files[0].id;
        }
        if (!fileId) return false;
        const mediaRes = await drive.driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`);
        if (!mediaRes.ok) return false;
        const parsed = JSON.parse(await mediaRes.text());
        const list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.headlines) ? parsed.headlines : []);
        if (list.length > 0) {
          this.saveCache(list.filter(h => h && h.text));
          this.render();
          this._lastFetchMs = Date.now();
          return true;
        }
      } catch (e) {
        // Fail silently and keep cached/starter headlines
      }
      return false;
    },
    init() {
      this._lastFetchMs = 0;
      this.loadCache();
      this.render();
      const pfInput = document.getElementById("privateFeedUrlInput");
      if (pfInput) pfInput.value = this.getPrivateFeedUrl();
      document.getElementById("btnTogglePrivateFeedUrl")?.addEventListener("click", (e) => {
        if (!pfInput) return;
        const show = pfInput.type === "password";
        pfInput.type = show ? "text" : "password";
        e.currentTarget.textContent = show ? "Hide" : "Show";
      });
      document.getElementById("btnSavePrivateFeedUrl")?.addEventListener("click", async () => {
        const val = pfInput ? pfInput.value.trim() : "";
        this.setPrivateFeedUrl(val);
        if (!val) {
          return;
        }
        const ok = await this.pullPrivateFeed();
        if (!ok && typeof showToast === "function") showToast("Saved URL (could not fetch feed yet).");
      });
      const maybeRefreshFeed = () => {
        if (Date.now() - (this._lastFetchMs || 0) < 15000) return;
        this.pullPrivateFeed().catch(() => {});
      };
      window.addEventListener("focus", maybeRefreshFeed);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) maybeRefreshFeed(); });
      setTimeout(() => { this.pullPrivateFeed().catch(() => {}); }, 0);

      const track = document.getElementById("newsTickerTrack");
      if (track) {
        track.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-news-idx]");
          if (!btn) return;
          const idx = Number(btn.dataset.newsIdx);
          const item = this.headlines[idx];
          if (item) this.openPopover(btn, item);
        });
      }
      document.getElementById("desktopFeedBadge")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const items = (this.headlines && this.headlines.length > 0) ? this.headlines : this.starterHeadlines();
        if (window.StudioCore?.openFeedModal) window.StudioCore.openFeedModal(items);
      });
      document.getElementById("btnDismissTicker")?.addEventListener("click", () => {
        this.dismissed = true;
        document.getElementById("tickerPopover")?.classList.add("hidden");
        this.render();
      });
      document.getElementById("btnRestoreTicker")?.addEventListener("click", () => {
        this.dismissed = false;
        this.render();
      });
      document.getElementById("btnCloseTickerPop")?.addEventListener("click", () => {
        document.getElementById("tickerPopover")?.classList.add("hidden");
      });
      document.addEventListener("click", (e) => {
        const pop = document.getElementById("tickerPopover");
        if (!pop || pop.classList.contains("hidden")) return;
        if (!pop.contains(e.target) && !e.target.closest(".ticker-item")) {
          pop.classList.add("hidden");
        }
      });
      if (window.StudioCore?.setFeedSaveHandlers) {
        window.StudioCore.setFeedSaveHandlers({
          isSaved: (it) => this.isSavedToMyTasks(it),
          onSave: (it) => this.saveToMyTasks(it)
        });
      }
      document.getElementById("btnTickerSaveToTasks")?.addEventListener("click", () => {
        if (!this.activeItem) return;
        const ok = this.saveToMyTasks(this.activeItem);
        if (ok) {
          const b = document.getElementById("btnTickerSaveToTasks");
          if (b) { b.textContent = "Saved ✓"; b.classList.add("is-saved"); b.disabled = true; }
        }
      });
      document.getElementById("btnTickerSendToQueue")?.addEventListener("click", () => {
        if (!this.activeItem) return;
        const tag = String(this.activeItem.tag || "Research").toUpperCase();
        const cat = tag === "INBOX" ? "Email" : (tag === "CLIENT" ? "Website" : "Research");
        state.prepQueue.unshift({
          id: uid("prep"),
          title: `[${tag}] ${this.activeItem.text}`.slice(0, 120),
          category: cat,
          priority: tag === "DEADLINE" ? "high" : "normal",
          status: "queued",
          instructions: [this.activeItem.detail || "", this.activeItem.url ? `Source: ${this.activeItem.url}` : ""].filter(Boolean).join("\n"),
          cue: "Review output once ready.",
          output: "",
          followUps: [],
          updatedAt: new Date().toISOString()
        });
        saveState();
        renderPrepQueue();
        document.getElementById("tickerPopover")?.classList.add("hidden");
      });
      document.getElementById("newsFileInput")?.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || ""));
            const list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.headlines) ? parsed.headlines : []);
            const valid = list.filter(h => h && h.text);
            if (valid.length === 0) throw new Error("No headlines found.");
            this.saveCache(valid);
            this.dismissed = false;
            this.render();
          } catch (err) {
            showToast("Invalid news.json file.");
          }
          e.target.value = "";
        };
        reader.readAsText(file);
      });
    }
  };

  const THEME_OVERRIDE_KEY = "studio_theme_override_v1";
  let _lastThemeSignature = null;
  let _themeToggleBound = false;
  let _sunFlipTimer = 0;

  function getNaturalThemeMode() {
    if (window.StudioCore && typeof window.StudioCore.isNightNow === "function") {
      return window.StudioCore.isNightNow() ? "night" : "day";
    }
    const hr = new Date().getHours();
    return (hr >= 6 && hr < 19) ? "day" : "night";
  }

  function scheduleNextSunFlip() {
    if (_sunFlipTimer) { clearTimeout(_sunFlipTimer); _sunFlipTimer = 0; }
    if (!window.StudioCore || typeof window.StudioCore.getNextSunBoundaryMs !== "function") return;
    const now = Date.now();
    const nextMs = window.StudioCore.getNextSunBoundaryMs(now);
    const delay = Math.max(1000, Math.min(24 * 3600 * 1000, nextMs - now + 1500));
    _sunFlipTimer = setTimeout(() => {
      const mark = document.getElementById("brandDayNightMark");
      const prevMode = document.documentElement.dataset.theme === "day" ? "day" : "night";
      const nextNatural = getNaturalThemeMode();
      const applyFlip = () => updateDayNightMark(true);
      if (document.visibilityState === "visible" && prevMode !== nextNatural && mark && window.StudioCore && typeof window.StudioCore.toggleThemeWithWave === "function") {
        window.StudioCore.toggleThemeWithWave(mark, applyFlip);
      } else {
        applyFlip();
      }
      scheduleNextSunFlip();
    }, delay);
  }

  function readThemeOverride() {
    try {
      const raw = localStorage.getItem(THEME_OVERRIDE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || (parsed.mode !== "day" && parsed.mode !== "night") || (parsed.naturalAtSet !== "day" && parsed.naturalAtSet !== "night")) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function bindThemeToggleButton() {
    if (_themeToggleBound) return;
    const mark = document.getElementById("brandDayNightMark");
    if (!mark) return;
    _themeToggleBound = true;
    mark.addEventListener("click", () => {
      const natural = getNaturalThemeMode();
      const current = document.documentElement.dataset.theme === "day" ? "day" : "night";
      const nextMode = current === "day" ? "night" : "day";
      const expiresAt = (window.StudioCore && typeof window.StudioCore.getNextSunBoundaryMs === "function")
        ? window.StudioCore.getNextSunBoundaryMs()
        : 0;
      try {
        localStorage.setItem(THEME_OVERRIDE_KEY, JSON.stringify({
          mode: nextMode,
          naturalAtSet: natural,
          expiresAt
        }));
      } catch {}
      if (window.StudioCore && typeof window.StudioCore.toggleThemeWithWave === "function") {
        window.StudioCore.toggleThemeWithWave(mark, () => updateDayNightMark(true));
      } else {
        updateDayNightMark(true);
      }
      scheduleNextSunFlip();
    });
  }

  function updateDayNightMark(force = false) {
    bindThemeToggleButton();
    const natural = getNaturalThemeMode();
    let override = readThemeOverride();
    const overrideExpired = override && (
      (Number.isFinite(Number(override.expiresAt)) && Number(override.expiresAt) > 0 && Date.now() >= Number(override.expiresAt)) ||
      override.naturalAtSet !== natural
    );
    if (overrideExpired) {
      override = null;
      try { localStorage.removeItem(THEME_OVERRIDE_KEY); } catch {}
    }
    const mode = override ? override.mode : natural;
    const isManual = Boolean(override);
    const sig = `${mode}:${isManual ? "manual" : "auto"}`;
    if (!force && _lastThemeSignature === sig) return;
    _lastThemeSignature = sig;

    const isDay = mode === "day";
    document.documentElement.dataset.theme = mode;
    const label = `${isDay ? "Day" : "Night"} (${isManual ? "manual" : "auto"}) · Click to switch`;

    const mark = document.getElementById("brandDayNightMark");
    if (mark) {
      mark.classList.toggle("is-day", isDay);
      mark.classList.toggle("is-night", !isDay);
      mark.setAttribute("aria-label", label);
      mark.setAttribute("aria-pressed", isDay ? "true" : "false");
      mark.innerHTML = isDay ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2" fill="currentColor"></circle><line x1="12" y1="2.5" x2="12" y2="5"></line><line x1="12" y1="19" x2="12" y2="21.5"></line><line x1="4.9" y1="4.9" x2="6.7" y2="6.7"></line><line x1="17.3" y1="17.3" x2="19.1" y2="19.1"></line><line x1="2.5" y1="12" x2="5" y2="12"></line><line x1="19" y1="12" x2="21.5" y2="12"></line><line x1="4.9" y1="19.1" x2="6.7" y2="17.3"></line><line x1="17.3" y1="6.7" x2="19.1" y2="4.9"></line></svg>` : `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
    }

  }

  const DropSync = {
    PARENT_FOLDER_ID: "1W34mA-Gw1a1m96wTU5gM6vqwXeVvAfJZ",
    FOLDER_NAME: "STUDIO Drop",
    dropFolderId: null,
    files: [],
    uploading: false,
    formatSize(bytes) {
      const n = Number(bytes) || 0;
      if (n < 1024) return n + " B";
      if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
      return (n / 1048576).toFixed(1) + " MB";
    },
    isVisibleFile(f) {
      if (!f || !f.id) return false;
      if (f.size !== undefined && f.size !== null && f.size !== "" && Number(f.size) === 0) return false;
      return true;
    },
    visibleFiles() {
      return (Array.isArray(this.files) ? this.files : []).filter(f => this.isVisibleFile(f));
    },
    async _extractDriveError(res, fallback) {
      let detail = "";
      try {
        const txt = await res.text();
        if (txt) {
          try {
            const j = JSON.parse(txt);
            detail = (j && j.error && j.error.message) ? j.error.message : txt.slice(0, 140);
          } catch {
            detail = txt.slice(0, 140);
          }
        }
      } catch {}
      return detail ? `${fallback} (${res.status}): ${detail}` : `${fallback} (${res.status})`;
    },
    async _snapshotFiles(fileList) {
      const list = Array.from(fileList || []);
      const snaps = [];
      for (const f of list) {
        if (!f) continue;
        if (f.bytes instanceof ArrayBuffer) {
          snaps.push({
            name: f.name || "file",
            mimeType: f.mimeType || f.type || "application/octet-stream",
            bytes: f.bytes
          });
          continue;
        }
        const bytes = await f.arrayBuffer();
        snaps.push({
          name: f.name || "file",
          mimeType: f.type || "application/octet-stream",
          bytes
        });
      }
      return snaps;
    },
    async findDropFolder(driveSync) {
      if (this.dropFolderId) return this.dropFolderId;
      const queries = [
        `appProperties has { key='studioDropFolder' and value='1' } and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
        `appProperties has { key='studioDrop' and value='1' } and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
        `name = '${this.FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
      ];
      let lastErr = null;
      for (const rawQ of queries) {
        try {
          const res = await driveSync.driveFetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(rawQ)}&fields=files(id,name)&pageSize=5`);
          if (res.ok) {
            const d = await res.json();
            if (d.files && d.files.length) {
              this.dropFolderId = d.files[0].id;
              return this.dropFolderId;
            }
          } else if (res.status === 401) {
            throw new Error("Drop folder lookup failed (401): Google Drive session expired — please reconnect.");
          }
        } catch (err) {
          if (err && String(err.message || "").includes("(401)")) throw err;
          lastErr = err;
        }
      }
      if (lastErr) {
        throw new Error(`Drop folder lookup failed: ${lastErr.message || lastErr}`);
      }
      return null;
    },
    async findOrCreateDropFolder(driveSync) {
      const existing = await this.findDropFolder(driveSync);
      if (existing) return existing;
      const parentId = (driveSync.meta && driveSync.meta.folderId) || this.PARENT_FOLDER_ID;
      let res = null;
      try {
        if (parentId) {
          res = await driveSync.driveFetch("https://www.googleapis.com/drive/v3/files?fields=id,name", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: this.FOLDER_NAME,
              mimeType: "application/vnd.google-apps.folder",
              parents: [parentId],
              appProperties: { studioDrop: "1", studioDropFolder: "1" }
            })
          });
        }
        if (!res || (!res.ok && (res.status === 403 || res.status === 404 || !parentId))) {
          res = await driveSync.driveFetch("https://www.googleapis.com/drive/v3/files?fields=id,name", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: this.FOLDER_NAME,
              mimeType: "application/vnd.google-apps.folder",
              appProperties: { studioDrop: "1", studioDropFolder: "1" }
            })
          });
        }
      } catch (err) {
        throw new Error(`Create Drop folder failed: ${err && err.message ? err.message : err}`);
      }
      if (!res.ok) throw new Error(await this._extractDriveError(res, "Create Drop folder failed"));
      const created = await res.json();
      if (!created || !created.id) throw new Error("Create Drop folder failed: Drive did not return a folder ID.");
      this.dropFolderId = created.id;
      return this.dropFolderId;
    },
    async listFiles(driveSync, createIfMissing = false) {
      if (!driveSync || !driveSync.hasValidToken()) {
        this.files = [];
        this.render();
        return;
      }
      const folderId = createIfMissing ? await this.findOrCreateDropFolder(driveSync) : await this.findDropFolder(driveSync);
      if (!folderId) {
        this.files = [];
        this.render();
        return;
      }
      const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
      const res = await driveSync.driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,size,mimeType,createdTime,appProperties)&orderBy=createdTime%20desc&pageSize=30`);
      if (res.status === 401 || !res.ok) return;
      const data = await res.json();
      this.files = (Array.isArray(data.files) ? data.files : []).filter(f => this.isVisibleFile(f));
      this.render();
    },
    async uploadFiles(driveSync, fileInput) {
      // Accept either pre-snapshotted {name, mimeType, bytes} objects or a FileList/Array
      let snaps = [];
      try {
        snaps = await this._snapshotFiles(fileInput);
      } catch (err) {
        showToast(`Read file failed: ${err && err.message ? err.message : err}`);
        return;
      }
      if (!snaps.length) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        showToast("You're offline — reconnect to upload to STUDIO Drop.");
        this.render();
        return;
      }
      if (!driveSync || !driveSync.hasValidToken()) {
        showToast("Sign in to Google Drive (token missing or expired).");
        this.render();
        return;
      }
      this.uploading = true;
      this.render();
      let uploadedCount = 0;
      const errors = [];
      try {
        let folderId = await this.findOrCreateDropFolder(driveSync);
        for (const snap of snaps) {
          let stubId = null;
          try {
            // Step 2: Create metadata stub with JSON POST
            const createMeta = (targetFolderId) => driveSync.driveFetch("https://www.googleapis.com/drive/v3/files?fields=id,name,size,mimeType,createdTime,appProperties", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: snap.name,
                mimeType: snap.mimeType,
                parents: [targetFolderId],
                appProperties: { studioDrop: "1", uploadedFrom: "desktop" }
              })
            });
            let metaRes;
            try {
              metaRes = await createMeta(folderId);
            } catch (err) {
              throw new Error(`Create metadata failed for ${snap.name}: ${err && err.message ? err.message : err}`);
            }
            if (metaRes.status === 404) {
              this.dropFolderId = null;
              folderId = await this.findOrCreateDropFolder(driveSync);
              metaRes = await createMeta(folderId);
            }
            if (!metaRes.ok) {
              throw new Error(await this._extractDriveError(metaRes, `Create metadata failed for ${snap.name}`));
            }
            const metaData = await metaRes.json();
            if (!metaData || !metaData.id) {
              throw new Error(`Create metadata failed for ${snap.name}: missing file ID`);
            }
            stubId = metaData.id;

            // Step 3: Upload raw ArrayBuffer bytes with PATCH ?uploadType=media
            let mediaRes;
            try {
              mediaRes = await driveSync.driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(stubId)}?uploadType=media&fields=id,name,size,mimeType,createdTime,appProperties`, {
                method: "PATCH",
                headers: { "Content-Type": snap.mimeType },
                body: snap.bytes
              });
            } catch (err) {
              throw new Error(`Upload media failed for ${snap.name}: ${err && err.message ? err.message : err}`);
            }
            if (!mediaRes.ok) {
              throw new Error(await this._extractDriveError(mediaRes, `Upload media failed for ${snap.name}`));
            }
            const uploaded = await mediaRes.json();
            if (this.isVisibleFile(uploaded)) this.files.unshift(uploaded);
            uploadedCount++;
          } catch (fileErr) {
            if (stubId) {
              // Clean up 0-byte orphan stub if Step 3 failed
              try {
                await driveSync.driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(stubId)}`, { method: "DELETE" });
              } catch {}
            }
            errors.push(fileErr && fileErr.message ? fileErr.message : String(fileErr));
          }
        }
        if (uploadedCount === 0) {
          showToast(errors[0] || "Upload failed: 0 files uploaded.");
        } else if (errors.length) {
          showToast(`Sent ${uploadedCount} of ${snaps.length} files — ${errors[0]}`);
        } else {
        }
      } catch (err) {
        showToast(err && err.message ? err.message : "Could not upload file.");
      } finally {
        this.uploading = false;
        this.render();
      }
    },
    async downloadAndDelete(driveSync, fileId, fileName) {
      if (!driveSync.hasValidToken()) {
        showToast("Sign in to Google Drive first.");
        return;
      }
      try {
        const res = await driveSync.driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`);
        if (!res.ok) throw new Error(`Download failed (${res.status})`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName || "download";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        await driveSync.driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, { method: "DELETE" });
        this.files = this.files.filter(f => f.id !== fileId);
        this.render();
      } catch (err) {
        showToast(err.message || "Could not download file.");
      }
    },
    async deleteFile(driveSync, fileId) {
      const targetId = String(fileId || "").trim();
      if (!targetId || !driveSync || !driveSync.hasValidToken()) return;
      try {
        const res = await driveSync.driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(targetId)}`, { method: "DELETE" });
        if (!res.ok && res.status !== 404) throw new Error(`Delete failed (${res.status})`);
        this.files = this.files.filter(f => String(f && f.id || "") !== targetId);
        this.render();
      } catch (err) {
        showToast(err && err.message ? err.message : "Could not remove file.");
      }
    },
    renderListInto(el, connected) {
      if (!el) return;
      if (!connected) {
        el.innerHTML = `<div class="studio-drop-empty">Sign in to Google Drive to send &amp; receive files.</div>`;
        return;
      }
      const shownFiles = this.visibleFiles();
      if (!shownFiles.length) {
        el.innerHTML = `<div class="studio-drop-empty">No waiting files</div>`;
        return;
      }
      el.innerHTML = shownFiles.map(f => {
        const safeName = escapeHtml(f.name || "file");
        const safeId = escapeHtml(f.id || "");
        return `<div class="studio-drop-row">
          <div class="studio-drop-meta">
            <div class="studio-drop-name">${safeName}</div>
            <div class="studio-drop-size">${this.formatSize(f.size)}</div>
          </div>
          <button type="button" class="studio-drop-dl" data-drop-dl="${safeId}" data-drop-name="${safeName}">Download</button>
          <button type="button" class="studio-drop-rm" data-drop-rm="${safeId}" aria-label="Remove ${safeName}">×</button>
        </div>`;
      }).join("");
    },
    render() {
      const connected = typeof DriveSync !== "undefined" && DriveSync.hasValidToken();
      const note = document.getElementById("desktopDropAuthNote");
      if (note) note.classList.toggle("hidden", connected);
      const hasWaiting = this.visibleFiles().length > 0;
      ["desktopDropzoneBtn", "miniDropzoneBtn"].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
          btn.classList.toggle("is-uploading", this.uploading);
          btn.classList.toggle("has-files", hasWaiting);
        }
      });
      ["desktopDropzonePlus", "miniDropzonePlus"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = this.uploading ? "…" : "+";
      });
      this.renderListInto(document.getElementById("desktopDropFileList"), connected);
      this.renderListInto(document.getElementById("miniDropFileList"), connected);
      renderToolsDock();
    },
    open() {
      this.render();
      openModal("dropModal");
      if (typeof DriveSync !== "undefined" && DriveSync.hasValidToken()) {
        this.listFiles(DriveSync, false).catch(() => {});
      }
    },
    bindDropzone(dzId, inp) {
      const dz = document.getElementById(dzId);
      if (!dz || !inp) return;
      dz.addEventListener("click", () => { if (!this.uploading) inp.click(); });
      dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("is-dragover"); });
      dz.addEventListener("dragleave", () => dz.classList.remove("is-dragover"));
      dz.addEventListener("drop", (e) => {
        e.preventDefault();
        dz.classList.remove("is-dragover");
        const dropped = (e.dataTransfer && e.dataTransfer.files) ? Array.from(e.dataTransfer.files) : [];
        if (dropped.length) this.uploadFiles(DriveSync, dropped);
      });
    },
    bindList(listId) {
      document.getElementById(listId)?.addEventListener("click", (e) => {
        const dl = e.target.closest("[data-drop-dl]");
        if (dl) {
          this.downloadAndDelete(DriveSync, dl.dataset.dropDl, dl.dataset.dropName);
          return;
        }
        const rm = e.target.closest("[data-drop-rm]");
        if (rm) {
          this.deleteFile(DriveSync, rm.dataset.dropRm);
        }
      });
    },
    init() {
      const inp = document.getElementById("desktopDropFileInput");
      if (inp) {
        inp.addEventListener("change", async () => {
          let snaps = [];
          try {
            snaps = await this._snapshotFiles(inp.files);
          } catch (err) {
            showToast(`Read file failed: ${err && err.message ? err.message : err}`);
          } finally {
            inp.value = "";
          }
          if (snaps.length) this.uploadFiles(DriveSync, snaps);
        });
      }
      this.bindDropzone("desktopDropzoneBtn", inp);
      this.bindDropzone("miniDropzoneBtn", inp);
      this.bindList("desktopDropFileList");
      this.bindList("miniDropFileList");
      this.render();
    }
  };

  const D_PENCIL_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>`;
  let _dRenderedTimelineBlocks = [];
  let _dBlockEditState = null;
  let _dBeTarget = "local";
  let _dBeScope = "day";
  let _dBeColor = "";

  function dLayoutOverlapColumns(items) {
    const sorted = items.slice().sort((a, b) => (a.startMin - b.startMin) || ((b.endMin - b.startMin) - (a.endMin - a.startMin)));
    const placed = [];
    let cluster = [];
    let clusterEnd = -1;
    const flush = () => {
      if (!cluster.length) return;
      const colEnds = [];
      cluster.forEach(ev => {
        let col = colEnds.findIndex(end => end <= ev.startMin);
        if (col === -1) { col = colEnds.length; colEnds.push(ev.endMin); }
        else colEnds[col] = ev.endMin;
        ev._col = col;
      });
      const total = Math.max(1, colEnds.length);
      cluster.forEach(ev => { ev._cols = total; placed.push(ev); });
      cluster = [];
      clusterEnd = -1;
    };
    sorted.forEach(raw => {
      const ev = { ...raw, startMin: Math.max(0, raw.startMin || 0), endMin: Math.min(1440, Math.max((raw.startMin || 0) + 15, raw.endMin || ((raw.startMin || 0) + 60))) };
      if (cluster.length && ev.startMin >= clusterEnd) flush();
      cluster.push(ev);
      clusterEnd = Math.max(clusterEnd, ev.endMin);
    });
    flush();
    return placed;
  }

  function renderDesktopDayTimeline(container, blocks, isToday, minsNow) {
    const pxPerMin = 52 / 60;
    const fmtHr = (h) => h === 0 ? "12 AM" : (h < 12 ? `${h} AM` : (h === 12 ? "12 PM" : `${h - 12} PM`));
    let hoursHtml = "";
    for (let h = 0; h < 24; h++) {
      hoursHtml += `<div class="d-tl-hour-row" style="top:${h * 52}px;">
        <div class="d-tl-hour-label">${fmtHr(h)}</div>
        <div class="d-tl-hour-slot" data-dtl-hour="${h}"></div>
      </div>`;
    }
    const items = dLayoutOverlapColumns(blocks);
    _dRenderedTimelineBlocks = items;
    const eventsHtml = items.map(b => {
      const top = b.startMin * pxPerMin;
      const height = Math.max(24, (b.endMin - b.startMin) * pxPerMin - 2);
      const colW = 100 / b._cols;
      const leftPct = b._col * colW;
      const customStyle = b.color
        ? `border-left-color:${escapeHtml(b.color)};border-color:${escapeHtml(b.color)}88;background:${escapeHtml(b.color)}2b;`
        : "";
      return `<div class="d-tl-block ${b.isGcal ? "is-gcal" : "is-studio"}" style="top:${top}px;height:${height}px;left:${leftPct}%;width:calc(${colW}% - 3px);${customStyle}" data-dtl-id="${escapeHtml(b.id)}">
        <div class="d-tl-block-title">${escapeHtml(b.title)}</div>
        ${height >= 36 ? `<div class="d-tl-block-time">${escapeHtml(b.range || formatRange(b.startMin, b.endMin))}</div>` : ""}
        <button type="button" class="d-tl-block-edit" data-dtl-edit="${escapeHtml(b.id)}" aria-label="Edit block">${D_PENCIL_SVG}</button>
      </div>`;
    }).join("");
    const nowLine = isToday ? `<div class="d-tl-now-line" style="top:${minsNow * pxPerMin}px;"></div>` : "";
    container.innerHTML = `${hoursHtml}<div class="d-tl-events-layer">${eventsHtml}</div>${nowLine}`;
    const scroller = document.getElementById("desktopTlScroll");
    if (scroller && !scroller.dataset.autoScrolled) {
      scroller.dataset.autoScrolled = "1";
      const targetHr = isToday ? Math.max(0, new Date().getHours() - 1) : 7;
      setTimeout(() => { scroller.scrollTop = targetHr * 52; }, 20);
    }
  }

  function syncDesktopBlockEditorUI() {
    document.querySelectorAll("#dBeTargetToggle button").forEach(b => b.classList.toggle("active", b.dataset.dbeTarget === _dBeTarget));
    document.querySelectorAll("#dBeScopeWrap button").forEach(b => b.classList.toggle("active", b.dataset.dbeScope === _dBeScope));
    document.querySelectorAll("#dBeSwatches button").forEach(b => b.classList.toggle("active", (b.dataset.dbeColor || "") === _dBeColor));
    const ci = document.getElementById("dBeColorCustom");
    if (ci && _dBeColor) ci.value = _dBeColor;
  }

  function openDesktopBlockEditor(opts) {
    _dBlockEditState = opts || { mode: "new", startMin: 540, endMin: 600 };
    const st = _dBlockEditState;
    const isRec = Boolean((state.recurringBlocks || []).some(rb => rb.id === st.id));
    st.isRec = isRec;
    document.getElementById("dBeTitleHead").textContent = st.mode === "new" ? "Add Block" : "Edit Block";
    document.getElementById("dBeTitle").value = st.title || "";
    document.getElementById("dBeStart").value = minsToTimeInput(st.startMin ?? 540);
    document.getElementById("dBeEnd").value = minsToTimeInput(st.endMin ?? 600);
    _dBeTarget = st.isGcal ? "gcal" : "local";
    _dBeScope = "day";
    _dBeColor = st.color || "";
    document.getElementById("dBeScopeWrap")?.classList.toggle("hidden", !isRec || st.mode === "new");
    document.getElementById("btnDBeDelete")?.classList.toggle("hidden", st.mode === "new");
    syncDesktopBlockEditorUI();
    openModal("desktopBlockEditModal");
  }

  function initDesktopTimelineEditor() {
    document.getElementById("btnDesktopTlQuickAdd")?.addEventListener("click", () => {
      const h = new Date().getHours();
      openDesktopBlockEditor({ mode: "new", startMin: h * 60, endMin: Math.min(1440, (h + 1) * 60) });
    });
    document.getElementById("schedDayList")?.addEventListener("click", (e) => {
      const slot = e.target.closest("[data-dtl-hour]");
      if (slot) {
        const h = Number(slot.dataset.dtlHour) || 9;
        openDesktopBlockEditor({ mode: "new", startMin: h * 60, endMin: Math.min(1440, (h + 1) * 60) });
        return;
      }
      const blk = e.target.closest("[data-dtl-edit], [data-dtl-id]");
      if (blk) {
        const id = blk.dataset.dtlEdit || blk.dataset.dtlId;
        const ev = _dRenderedTimelineBlocks.find(x => x.id === id);
        if (ev) openDesktopBlockEditor({ ...ev, mode: "edit" });
      }
    });
    document.querySelectorAll("#dBeTargetToggle button").forEach(b => b.addEventListener("click", () => { _dBeTarget = b.dataset.dbeTarget; syncDesktopBlockEditorUI(); }));
    document.querySelectorAll("#dBeScopeWrap button").forEach(b => b.addEventListener("click", () => { _dBeScope = b.dataset.dbeScope; syncDesktopBlockEditorUI(); }));
    document.querySelectorAll("#dBeSwatches button").forEach(b => b.addEventListener("click", () => { _dBeColor = b.dataset.dbeColor || ""; syncDesktopBlockEditorUI(); }));
    document.getElementById("dBeColorCustom")?.addEventListener("input", (e) => { _dBeColor = e.target.value; syncDesktopBlockEditorUI(); });
    document.getElementById("btnDBeSave")?.addEventListener("click", async () => {
      const title = document.getElementById("dBeTitle").value.trim();
      const sMin = timeInputToMins(document.getElementById("dBeStart").value);
      const eMin = timeInputToMins(document.getElementById("dBeEnd").value);
      if (!title || eMin <= sMin) { showToast("Enter a title and valid time range."); return; }
      const st = _dBlockEditState || { mode: "new" };
      if (st.isRec && _dBeScope === "all") {
        const rb = (state.recurringBlocks || []).find(x => x.id === st.id);
        if (rb) { rb.title = title; rb.startMin = sMin; rb.endMin = eMin; rb.color = _dBeColor; }
      } else {
        if (!state.dayOverrides) state.dayOverrides = {};
        if (!Array.isArray(state.dayOverrides[schedSelectedDateKey])) {
          state.dayOverrides[schedSelectedDateKey] = buildDayBlocks(parseDateKey(schedSelectedDateKey)).filter(b => !b.isGcal).map(b => ({ ...b }));
        }
        const arr = state.dayOverrides[schedSelectedDateKey];
        if (st.mode === "new") {
          let gcalEventId = "";
          let calendarId = "";
          let htmlLink = "";
          if (_dBeTarget === "gcal" && typeof CalendarSync !== "undefined" && DriveSync.hasValidToken()) {
            try {
              const created = await CalendarSync.createEvent({ dateKey: schedSelectedDateKey, title, startMin: sMin, endMin: eMin });
              if (created && created.id) {
                gcalEventId = created.id;
                calendarId = created.calendarId || STUDIO_CONFIG.calendarId || "primary";
                htmlLink = created.htmlLink || "";
                if (typeof CalendarSync.upsertCachedEvent === "function") {
                  CalendarSync.upsertCachedEvent(schedSelectedDateKey, { gcalEventId, calendarId, title, startMin: sMin, endMin: eMin, htmlLink, description: "" });
                }
              }
            } catch (_) {}
          }
          arr.push({ id: uid("ov"), title, startMin: sMin, endMin: eMin, color: _dBeColor, gcalEventId, calendarId, htmlLink, source: gcalEventId ? "gcal" : "local" });
        } else {
          const gcalId = st.gcalEventId || "";
          const calId = st.calendarId || STUDIO_CONFIG.calendarId || "primary";
          const existing = arr.find(x => x.id === st.id || (gcalId && x.gcalEventId === gcalId));
          if (existing) {
            existing.title = title;
            existing.startMin = sMin;
            existing.endMin = eMin;
            existing.color = _dBeColor;
            if (gcalId) {
              existing.gcalEventId = gcalId;
              existing.calendarId = calId;
              existing.source = "gcal";
            }
          } else {
            arr.push({ id: st.id || uid("ov"), title, startMin: sMin, endMin: eMin, color: _dBeColor, gcalEventId: gcalId, calendarId: gcalId ? calId : "", htmlLink: st.htmlLink || "", source: gcalId ? "gcal" : "local" });
          }
          if (gcalId && typeof CalendarSync !== "undefined" && DriveSync.hasValidToken()) {
            try {
              await CalendarSync.updateEvent({ gcalEventId: gcalId, calendarId: calId, dateKey: schedSelectedDateKey, title, startMin: sMin, endMin: eMin });
              if (typeof CalendarSync.upsertCachedEvent === "function") {
                CalendarSync.upsertCachedEvent(schedSelectedDateKey, { gcalEventId: gcalId, calendarId: calId, title, startMin: sMin, endMin: eMin, htmlLink: st.htmlLink || "", description: "" });
              }
            } catch (_) {}
          }
        }
      }
      saveState();
      closeModal("desktopBlockEditModal");
      renderBanner();
      renderScheduleModal();
    });
    document.getElementById("btnDBeDelete")?.addEventListener("click", async () => {
      const st = _dBlockEditState;
      if (!st) return;
      if (st.isRec && _dBeScope === "all") {
        state.recurringBlocks = (state.recurringBlocks || []).filter(x => x.id !== st.id);
      } else {
        if (!state.dayOverrides) state.dayOverrides = {};
        if (!Array.isArray(state.dayOverrides[schedSelectedDateKey])) {
          state.dayOverrides[schedSelectedDateKey] = buildDayBlocks(parseDateKey(schedSelectedDateKey)).filter(b => !b.isGcal).map(b => ({ ...b }));
        }
        state.dayOverrides[schedSelectedDateKey] = state.dayOverrides[schedSelectedDateKey].filter(x => x.id !== st.id);
        if (st.gcalEventId && typeof CalendarSync !== "undefined" && DriveSync.hasValidToken()) {
          try { await CalendarSync.deleteEvent(st.gcalEventId, st.calendarId); } catch (_) {}
        }
      }
      saveState();
      closeModal("desktopBlockEditModal");
      renderBanner();
      renderScheduleModal();
    });
  }

    /* ---------------- Boot ---------------- */
  function init() {
    const params = new URLSearchParams(window.location.search);
    const forceBubble = params.get("mode") === "bubble";
    renderBanner();
    renderGoals();
    renderPrepQueue();
    renderTimer();
    renderToolsDock();
    renderActiveWidgetSlot();
    bindEvents();
    bindConverterEvents();
    DriveSync.initUI();
    const headerLogoSpinBtn = document.getElementById("headerLogoSpinBtn");
    if (headerLogoSpinBtn) {
      const logoImg = headerLogoSpinBtn.querySelector(".header-ring-logo");
      if (logoImg) {
        headerLogoSpinBtn.addEventListener("click", () => {
          if (logoImg.classList.contains("is-spinning")) return;
          logoImg.classList.add("is-spinning");
        });
        logoImg.addEventListener("animationend", () => {
          logoImg.classList.remove("is-spinning");
        });
      }
    }
  /* =====================================================================
   * WhiteboardSheet — Synced single-slot 168-char sticky note + hover dock
   * ===================================================================== */
  const WhiteboardSheet = {
    STORAGE_KEY: "studio_whiteboard_v1",
    KEPT_STORAGE_KEY: "studio_kept_stickies_v1",
    HEADER_PIN_KEY: "studio_header_pinned_ids_v1",
    BUBBLE_PIN_KEY: "studio_bubble_pinned_ids_v1",
    PINS_TS_KEY: "studio_pins_updated_at_v1",
    DAY_MS: 24 * 60 * 60 * 1000,
    WARN_MS: 60 * 60 * 1000,
    data: { text: "", createdAt: 0, expiresAt: 0, keep: false, durationHours: 2, updatedAt: 0 },
    keptStickies: [],
    headerPinnedIds: [],
    bubblePinnedIds: [],
    pinsUpdatedAt: 0,
    _swapCandidateId: null,
    _swapTarget: null,
    _summaryInFlight: {},
    activeKeptId: null,
    _saveTimer: null,
    _isDirty: false,
    _lastInputMs: 0,
    isActivelyEditing() {
      const ta = document.getElementById("wbTextarea");
      const focused = Boolean(this.isOpen() && ta && document.activeElement === ta);
      const recent = (Date.now() - (this._lastInputMs || 0)) < 5000;
      return Boolean(this.isOpen() && (this._isDirty || focused || recent));
    },
    _dockTimer: null,
    parseTs(v) {
      if (typeof v === "number" && Number.isFinite(v)) return v > 0 ? v : 0;
      if (typeof v === "string" && v.trim()) {
        const n = Number(v);
        if (Number.isFinite(n) && n > 0) return n;
        const p = Date.parse(v);
        if (Number.isFinite(p) && p > 0) return p;
      }
      return 0;
    },
    inferDurationHours(p, createdAt, expiresAt) {
      const raw = Number(p && p.durationHours);
      if ([2, 12, 24].includes(raw)) return raw;
      if (createdAt > 0 && expiresAt > createdAt) {
        const hrs = (expiresAt - createdAt) / 3600000;
        if (hrs <= 4) return 2;
        if (hrs <= 16) return 12;
      }
      return 24;
    },
    normalize(obj) {
      const p = (obj && typeof obj === "object") ? obj : {};
      const createdAt = this.parseTs(p.createdAt);
      const expiresAt = this.parseTs(p.expiresAt);
      const photo = (window.StudioCore && typeof window.StudioCore.sanitizeStickyPhoto === "function")
        ? window.StudioCore.sanitizeStickyPhoto(p.photo || p.imageData)
        : (typeof p.photo === "string" && p.photo.startsWith("data:image/") ? p.photo : "");
      const maxChars = 168;
      const out = {
        text: typeof p.text === "string" ? p.text.slice(0, maxChars) : "",
        createdAt,
        expiresAt,
        keep: Boolean(p.keep),
        durationHours: this.inferDurationHours(p, createdAt, expiresAt),
        updatedAt: this.parseTs(p.updatedAt)
      };
      if (photo) out.photo = photo;
      return out;
    },
    genKeptId() {
      return "ks_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    },
    toastMsg(msg) {
      if (typeof showToast === "function") showToast(msg);
    },
    recordTombstone(id) {
      if (!id) return;
      if (typeof DriveSync !== "undefined" && typeof DriveSync.recordDeleted === "function") {
        DriveSync.recordDeleted(id);
      } else if (typeof state === "object" && state) {
        if (!state.deletedIds || typeof state.deletedIds !== "object") state.deletedIds = {};
        state.deletedIds[String(id)] = new Date().toISOString();
      }
    },
    load() {
      try {
        const raw = localStorage.getItem(this.STORAGE_KEY);
        if (raw) this.data = this.normalize(JSON.parse(raw));
      } catch {}
      try {
        const rawKept = localStorage.getItem(this.KEPT_STORAGE_KEY);
        if (rawKept && window.StudioCore && typeof window.StudioCore.normalizeKeptStickies === "function") {
          const parsedKept = JSON.parse(rawKept);
          const prunedInfo = (typeof window.StudioCore.pruneExpiredStickies === "function")
            ? window.StudioCore.pruneExpiredStickies(parsedKept)
            : { active: parsedKept, expiredIds: [] };
          this.keptStickies = window.StudioCore.normalizeKeptStickies(prunedInfo.active);
          if (prunedInfo.expiredIds.length) {
            prunedInfo.expiredIds.forEach(id => this.recordTombstone(id));
            try { localStorage.setItem(this.KEPT_STORAGE_KEY, JSON.stringify(this.keptStickies)); } catch {}
          }
        }
      } catch {}
      // bak75: Migrate legacy single timed/draft whiteboard note into unified keptStickies array
      const legacyText = String((this.data && this.data.text) || "").trim();
      const legacyExp = this.parseTs(this.data && this.data.expiresAt);
      const legacyExpired = Boolean(this.data && !this.data.keep && legacyExp > 0 && Date.now() >= legacyExp);
      try {
        const rawPinsTs = Number(localStorage.getItem(this.PINS_TS_KEY) || 0);
        if (Number.isFinite(rawPinsTs) && rawPinsTs > 0) this.pinsUpdatedAt = rawPinsTs;
      } catch {}
      try {
        const rawHP = localStorage.getItem(this.HEADER_PIN_KEY);
        if (rawHP && window.StudioCore && typeof window.StudioCore.normalizePinnedIds === "function") {
          this.headerPinnedIds = window.StudioCore.normalizePinnedIds(JSON.parse(rawHP), this.keptStickies, window.StudioCore.MAX_PINNED_STICKIES || 3);
        }
      } catch {}
      try {
        const rawBP = localStorage.getItem(this.BUBBLE_PIN_KEY);
        if (rawBP && window.StudioCore && typeof window.StudioCore.normalizePinnedIds === "function") {
          this.bubblePinnedIds = window.StudioCore.normalizePinnedIds(JSON.parse(rawBP), this.keptStickies, window.StudioCore.MAX_PINNED_STICKIES || 3);
        }
      } catch {}
      const cap = (window.StudioCore && (window.StudioCore.MAX_SAVED_STICKIES || window.StudioCore.MAX_KEPT_STICKIES)) || 256;
      if (legacyText && !legacyExpired && Array.isArray(this.keptStickies) && this.keptStickies.length < cap) {
        const alreadyExists = this.keptStickies.some(k => String(k.text || "").trim() === legacyText);
        if (!alreadyExists) {
          const now = Date.now();
          const cAt = this.parseTs(this.data.createdAt) || now;
          const uAt = this.parseTs(this.data.updatedAt) || cAt;
          const isKeep = Boolean(this.data.keep);
          const dur = [2, 12, 24].includes(Number(this.data.durationHours)) ? Number(this.data.durationHours) : 2;
          const expAt = isKeep ? 0 : (legacyExp > now ? legacyExp : now + dur * 3600000);
          const migId = this.genKeptId();
          this.keptStickies.unshift({
            id: migId,
            text: this.data.text.slice(0, 168),
            createdAt: cAt,
            updatedAt: uAt,
            keep: isKeep,
            durationHours: dur,
            expiresAt: expAt,
          });
          this.activeKeptId = migId;
          this.data.expiresAt = expAt;
          this.persist(false);
        }
      }
      this.checkExpiry(true);
    },
    persist(scheduleSync = true) {
      try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.data)); } catch {}
      const maxPin = (window.StudioCore && window.StudioCore.MAX_PINNED_STICKIES) || 3;
      if (window.StudioCore && typeof window.StudioCore.normalizePinnedIds === "function") {
        this.headerPinnedIds = window.StudioCore.normalizePinnedIds(this.headerPinnedIds, this.keptStickies, maxPin);
        this.bubblePinnedIds = window.StudioCore.normalizePinnedIds(this.bubblePinnedIds, this.keptStickies, maxPin);
      }
      try { localStorage.setItem(this.KEPT_STORAGE_KEY, JSON.stringify(this.keptStickies || [])); } catch (e) { if (typeof UI !== "undefined" && UI.toast) UI.toast("Storage full — delete an old voice or photo sticky."); }
      try { localStorage.setItem(this.HEADER_PIN_KEY, JSON.stringify(this.headerPinnedIds || [])); } catch {}
      try { localStorage.setItem(this.BUBBLE_PIN_KEY, JSON.stringify(this.bubblePinnedIds || [])); } catch {}
      try { localStorage.setItem(this.PINS_TS_KEY, String(Number(this.pinsUpdatedAt) || 0)); } catch {}
      if (typeof state === "object" && state) {
        const unified = Array.isArray(this.headerPinnedIds) ? this.headerPinnedIds.slice() : [];
        state.whiteboard = { ...this.data };
        state.keptStickies = Array.isArray(this.keptStickies) ? this.keptStickies.map(k => ({ ...k })) : [];
        state.pinnedStickyIds = unified;
        state.pinsUpdatedAt = Number(this.pinsUpdatedAt) || 0;
        state.headerPinnedIds = Array.isArray(this.headerPinnedIds) ? this.headerPinnedIds.slice() : [];
        state.bubblePinnedIds = Array.isArray(this.bubblePinnedIds) ? this.bubblePinnedIds.slice() : [];
      }
      if (scheduleSync && typeof DriveSync !== "undefined" && typeof DriveSync.schedulePush === "function") {
        DriveSync.schedulePush();
      }
    },
    getPayload() {
      const d = this.normalize(this.data);
      if (!d.updatedAt) return null;
      return d;
    },
    getKeptPayload() {
      return (window.StudioCore && typeof window.StudioCore.normalizeKeptStickies === "function")
        ? window.StudioCore.normalizeKeptStickies(this.keptStickies)
        : [];
    },
    mergeRemoteKept(remoteArr, deletedIds) {
      if (!window.StudioCore || typeof window.StudioCore.mergeKeptStickies !== "function") return false;
      const merged = window.StudioCore.mergeKeptStickies(this.keptStickies, remoteArr, deletedIds);
      const prunedInfo = (typeof window.StudioCore.pruneExpiredStickies === "function")
        ? window.StudioCore.pruneExpiredStickies(merged)
        : { active: merged, expiredIds: [] };
      if (prunedInfo.expiredIds.length) {
        prunedInfo.expiredIds.forEach(id => this.recordTombstone(id));
      }
      const nextList = prunedInfo.active;
      const changed = JSON.stringify(nextList) !== JSON.stringify(this.keptStickies) || prunedInfo.expiredIds.length > 0;
      this.keptStickies = nextList;
      // Prune pins whose sticky was actually deleted or expired (never drop on transient empty list)
      {
        const activeIds = new Set(this.keptStickies.map(k => k && k.id).filter(Boolean));
        const delMap = (deletedIds && typeof deletedIds === "object") ? deletedIds : {};
        const expSet = new Set(prunedInfo.expiredIds || []);
        const keepFn = (pid) => !delMap[pid] && !expSet.has(pid) && (activeIds.size === 0 || activeIds.has(pid));
        const nextH = (this.headerPinnedIds || []).filter(keepFn);
        const nextB = (this.bubblePinnedIds || []).filter(keepFn);
        if (JSON.stringify(nextH) !== JSON.stringify(this.headerPinnedIds) || JSON.stringify(nextB) !== JSON.stringify(this.bubblePinnedIds)) {
          this.headerPinnedIds = nextH;
          this.bubblePinnedIds = nextB;
          this.persist(false);
        }
      }
      if (this.activeKeptId && !this.isActivelyEditing() && !this.keptStickies.some(k => k.id === this.activeKeptId)) {
        this.activeKeptId = null;
        this.data = { text: "", createdAt: 0, expiresAt: 0, keep: false, durationHours: 2, updatedAt: 0 };
      }
      if (changed) {
        this.persist(false);
        this.renderKeptRow();
        if (this.isOpen()) this.syncModalUI(false);
      }
      return changed;
    },
    getUnifiedPinnedIds() {
      const maxPin = (window.StudioCore && window.StudioCore.MAX_PINNED_STICKIES) || 3;
      return Array.isArray(this.headerPinnedIds) ? this.headerPinnedIds.slice(0, maxPin) : [];
    },
    mergeRemotePins(remoteIds, remoteUpdatedAt, deletedIds) {
      if (!Array.isArray(remoteIds)) return false;
      const remoteTs = Number(remoteUpdatedAt) > 0 ? Number(remoteUpdatedAt) : 0;
      const localTs = Number(this.pinsUpdatedAt) > 0 ? Number(this.pinsUpdatedAt) : 0;
      // Last-write-wins: never overwrite local pins with an older or timestamp-less remote pull
      if (remoteTs <= localTs) return false;
      const maxPin = (window.StudioCore && window.StudioCore.MAX_PINNED_STICKIES) || 3;
      const delMap = (deletedIds && typeof deletedIds === "object") ? deletedIds : {};
      const cleaned = remoteIds.map(id => String(id || "").trim()).filter(id => id && !delMap[id]);
      const norm = window.StudioCore && typeof window.StudioCore.normalizePinnedIds === "function"
        ? window.StudioCore.normalizePinnedIds
        : (a) => (Array.isArray(a) ? a.slice(0, maxPin) : []);
      const next = norm(cleaned, this.keptStickies, maxPin);
      const changed = (
        JSON.stringify(next) !== JSON.stringify(this.headerPinnedIds) ||
        JSON.stringify(next) !== JSON.stringify(this.bubblePinnedIds) ||
        remoteTs !== localTs
      );
      this.headerPinnedIds = next.slice();
      this.bubblePinnedIds = next.slice();
      this.pinsUpdatedAt = remoteTs;
      if (changed) {
        this.persist(false);
        this.renderHeaderStickies();
        this.renderBubbleStickies();
        if (this.isOpen()) this.syncModalUI(false);
      }
      return changed;
    },
    getPinnedItems(ids) {
      if (!Array.isArray(ids) || !Array.isArray(this.keptStickies)) return [];
      const byId = new Map(this.keptStickies.map(k => [k.id, k]));
      return ids.map(id => byId.get(id)).filter(Boolean).slice(0, (window.StudioCore && window.StudioCore.MAX_PINNED_STICKIES) || 3);
    },
    reorderStickies(orderedIds) {
      if (!Array.isArray(orderedIds) || !orderedIds.length) return;
      if (window.StudioCore && typeof window.StudioCore.reorderStickiesByIds === "function") {
        this.keptStickies = window.StudioCore.reorderStickiesByIds(this.keptStickies, orderedIds);
        this.persist(true);
        this.renderKeptRow();
        this.renderHeaderStickies();
        this.renderBubbleStickies();
      }
    },
    requestSummary(id, text) {
      const clean = String(text || "").trim();
      if (!id || !clean) return;
      const target = this.keptStickies.find(k => k.id === id);
      if (target && window.StudioCore && typeof window.StudioCore.buildLocalStickySummary === "function") {
        target.summary = window.StudioCore.buildLocalStickySummary(clean);
      }
      const feedUrl = (typeof NewsTicker !== "undefined" && typeof NewsTicker.getPrivateFeedUrl === "function")
        ? String(NewsTicker.getPrivateFeedUrl() || "").trim()
        : "";
      if (!feedUrl || this._summaryInFlight[id] === clean) return;
      this._summaryInFlight[id] = clean;
      fetch(feedUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ mode: "summarize", text: clean.slice(0, 168) })
      }).then(r => r.ok ? r.json() : null).then(res => {
        if (!res || !res.summary) return;
        const t = this.keptStickies.find(k => k.id === id);
        if (!t || String(t.text || "").trim() !== clean) return;
        t.summary = String(res.summary).trim().slice(0, 48);
        this.persist(false);
        this.renderKeptRow();
        this.renderHeaderStickies();
        this.renderBubbleStickies();
      }).catch(() => {}).finally(() => {
        if (this._summaryInFlight[id] === clean) delete this._summaryInFlight[id];
      });
    },
    cancelSwapMode() {
      this._swapCandidateId = null;
      this._swapTarget = null;
      const banner = document.getElementById("deskSwapBanner");
      if (banner) banner.classList.add("hidden");
      this.renderHeaderStickies();
      this.renderBubbleStickies();
    },
    _resolveMatchingKeptId(rawText) {
      if (this.activeKeptId && Array.isArray(this.keptStickies) && this.keptStickies.some(k => k.id === this.activeKeptId)) {
        return this.activeKeptId;
      }
      const clean = String(rawText !== undefined ? rawText : ((this.data && this.data.text) || "")).trim();
      if (!clean || !Array.isArray(this.keptStickies) || !this.keptStickies.length) return null;
      const cTs = this.data ? this.parseTs(this.data.createdAt) : 0;
      if (cTs > 0) {
        const byCreated = this.keptStickies.find(k => k && this.parseTs(k.createdAt) === cTs && String(k.text || "").trim() === clean);
        if (byCreated && byCreated.id) return byCreated.id;
      }
      const byExact = this.keptStickies.filter(k => k && String(k.text || "").trim() === clean);
      if (byExact.length === 1 && byExact[0].id) return byExact[0].id;
      return null;
    },
    _ensureActiveStickyId() {
      const ta = document.getElementById("wbTextarea");
      const raw = ta ? String(ta.value || "").slice(0, this.getMaxChars()) : String(this.data.text || "").slice(0, this.getMaxChars());
      const matched = this._resolveMatchingKeptId(raw);
      if (matched) {
        this.activeKeptId = matched;
        return matched;
      }
      if (!raw.trim() && !this.hasPhoto()) return null;
      this.saveNote(raw, this.data.keep);
      return this.activeKeptId;
    },
    togglePinHeader() {
      const id = this._ensureActiveStickyId();
      if (!id) {
        if (typeof showToast === "function") showToast("Write a sticky first to pin it.");
        return;
      }
      const maxPin = (window.StudioCore && window.StudioCore.MAX_PINNED_STICKIES) || 3;
      const idx = this.headerPinnedIds.indexOf(id);
      if (idx >= 0) {
        this.headerPinnedIds.splice(idx, 1);
        this.bubblePinnedIds = this.headerPinnedIds.slice();
        this.pinsUpdatedAt = Date.now();
        this.persist(true);
        this.renderHeaderStickies();
        this.renderBubbleStickies();
        this.syncModalUI(false);
        window.StudioCore?.pulseEl?.(document.getElementById("wbPinHeaderBtn"));
        return;
      }
      if (this.headerPinnedIds.length < maxPin) {
        this.headerPinnedIds.push(id);
        this.bubblePinnedIds = this.headerPinnedIds.slice();
        this.pinsUpdatedAt = Date.now();
        this.persist(true);
        this.renderHeaderStickies();
        this.renderBubbleStickies();
        this.syncModalUI(false);
        window.StudioCore?.pulseEl?.(document.getElementById("wbPinHeaderBtn"));
        return;
      }
      this._swapCandidateId = id;
      this._swapTarget = "header";
      this.close();
      const banner = document.getElementById("deskSwapBanner");
      if (banner) banner.classList.remove("hidden");
      this.renderHeaderStickies();
    },
    togglePinBubble() {
      const id = this._ensureActiveStickyId();
      if (!id) {
        if (typeof showToast === "function") showToast("Write a sticky first to pin it.");
        return;
      }
      const maxPin = (window.StudioCore && window.StudioCore.MAX_PINNED_STICKIES) || 3;
      const idx = this.bubblePinnedIds.indexOf(id);
      if (idx >= 0) {
        this.bubblePinnedIds.splice(idx, 1);
        this.headerPinnedIds = this.bubblePinnedIds.slice();
        this.pinsUpdatedAt = Date.now();
        this.persist(true);
        this.renderHeaderStickies();
        this.renderBubbleStickies();
        this.syncModalUI(false);
        window.StudioCore?.pulseEl?.(document.getElementById("wbPinBubbleBtn"));
        return;
      }
      if (this.bubblePinnedIds.length < maxPin) {
        this.bubblePinnedIds.push(id);
        this.headerPinnedIds = this.bubblePinnedIds.slice();
        this.pinsUpdatedAt = Date.now();
        this.persist(true);
        this.renderHeaderStickies();
        this.renderBubbleStickies();
        this.syncModalUI(false);
        window.StudioCore?.pulseEl?.(document.getElementById("wbPinBubbleBtn"));
        return;
      }
      this.bubblePinnedIds.shift();
      this.bubblePinnedIds.push(id);
      this.headerPinnedIds = this.bubblePinnedIds.slice();
      this.pinsUpdatedAt = Date.now();
      this.persist(true);
      this.renderHeaderStickies();
      this.renderBubbleStickies();
      this.syncModalUI(false);
      window.StudioCore?.pulseEl?.(document.getElementById("wbPinBubbleBtn"));
    },
    renderHeaderStickies() {
      const host = document.getElementById("desktopHeaderStickies");
      if (!host || !window.StudioCore || typeof window.StudioCore.renderKeptStickiesRow !== "function") return;
      const pinned = this.getPinnedItems(this.headerPinnedIds);
      const isSwapping = Boolean(this._swapCandidateId && this._swapTarget === "header");
      host.classList.toggle("hidden", pinned.length === 0);
      if (!pinned.length) {
        host.innerHTML = "";
        if (typeof MagneticRail !== "undefined" && typeof MagneticRail.render === "function") {
          MagneticRail.render();
        }
        return;
      }
      window.StudioCore.renderKeptStickiesRow(host, pinned, this.activeKeptId, (item, btnEl) => {
        if (isSwapping && this._swapCandidateId) {
          const dropId = item.id;
          const nextId = this._swapCandidateId;
          const finishSwap = () => {
            const idx = this.headerPinnedIds.indexOf(dropId);
            if (idx >= 0) this.headerPinnedIds[idx] = nextId;
            else this.headerPinnedIds = [...this.headerPinnedIds.filter(x => x !== dropId), nextId].slice(0, 3);
            this.bubblePinnedIds = this.headerPinnedIds.slice();
            this.pinsUpdatedAt = Date.now();
            this._swapCandidateId = null;
            this._swapTarget = null;
            const banner = document.getElementById("deskSwapBanner");
            if (banner) banner.classList.add("hidden");
            this.persist(true);
            this.renderHeaderStickies();
            this.renderBubbleStickies();
          };
          if (btnEl && typeof window.StudioCore.animateStickyFallOff === "function") {
            window.StudioCore.animateStickyFallOff(btnEl, finishSwap);
          } else {
            finishSwap();
          }
          return;
        }
        this.loadKeptSticky(item);
        this.open();
      }, {
        maxCap: 3,
        isDesktop: true,
        showNewButton: false,
        isSwapping,
        onReorder: (orderedIds) => {
          this.headerPinnedIds = orderedIds.slice(0, 3);
          this.bubblePinnedIds = this.headerPinnedIds.slice();
          this.pinsUpdatedAt = Date.now();
          this.persist(true);
          this.renderHeaderStickies();
          this.renderBubbleStickies();
        }
      });
      if (typeof MagneticRail !== "undefined" && typeof MagneticRail.render === "function") {
        MagneticRail.render();
      }
    },
    renderBubbleStickies() {
      const host = document.getElementById("bubbleStickyStack");
      if (!host || !window.StudioCore || typeof window.StudioCore.renderKeptStickiesRow !== "function") return;
      const pinned = this.getPinnedItems(this.bubblePinnedIds);
      host.classList.toggle("hidden", pinned.length === 0);
      if (!pinned.length) {
        host.innerHTML = "";
        return;
      }
      window.StudioCore.renderKeptStickiesRow(host, pinned, null, (item) => {
        this.loadKeptSticky(item);
        this.open();
      }, {
        maxCap: 3,
        isDesktop: true,
        showNewButton: false
      });
    },
    renderKeptRow() {
      this.pruneExpiredStickies(true);
      this.renderHeaderStickies();
      this.renderBubbleStickies();
      const row = document.getElementById("wbKeptRow");
      if (!row || !window.StudioCore || typeof window.StudioCore.renderKeptStickiesRow !== "function") return;
      const ta = document.getElementById("wbTextarea");
      const hasDraftText = Boolean((ta && String(ta.value || "").trim().length > 0) || this.hasText());
      const showNew = Boolean(this.activeKeptId || hasDraftText);
      const maxSaved = (window.StudioCore && window.StudioCore.MAX_SAVED_STICKIES) || 256;
      window.StudioCore.renderKeptStickiesRow(row, this.keptStickies, this.activeKeptId, (item) => {
        this.loadKeptSticky(item);
      }, {
        maxCap: maxSaved,
        isDesktop: true,
        showNewButton: showNew,
        onNew: () => this.startNewSticky(),
        onReorder: (orderedIds) => this.reorderStickies(orderedIds),
        onPinOut: (item, dropPos) => {
          if (typeof PinnedStickies !== "undefined" && typeof PinnedStickies.addDuplicate === "function") {
            PinnedStickies.addDuplicate(item, dropPos);
          }
        }
      });
    },
    startNewSticky() {
      if (this._saveTimer) { clearTimeout(this._saveTimer); this._saveTimer = null; }
      const ta = document.getElementById("wbTextarea");
      if (ta && this._isDirty) {
        const curText = String(ta.value || "").slice(0, this.getMaxChars());
        if (this.activeKeptId || curText.trim().length > 0 || this.hasPhoto()) {
          this.saveNote(curText, this.data.keep);
        }
      }
      const dur = [2, 12, 24].includes(Number(this.data.durationHours)) ? Number(this.data.durationHours) : 2;
      this.activeKeptId = null;
      this._isDirty = false;
      this._lastInputMs = 0;
      this.data = { text: "", createdAt: 0, expiresAt: 0, keep: false, durationHours: dur, updatedAt: Date.now() };
      if (ta) { ta.maxLength = 168; ta.value = ""; }
      this.renderKeptRow();
      this.renderButton();
      this.syncModalUI(true);
      if (ta) {
        try { ta.focus(); } catch {}
      }
    },
    loadKeptSticky(item) {
      if (!item || !item.id) return;
      if (this._saveTimer) { clearTimeout(this._saveTimer); this._saveTimer = null; }
      const ta = document.getElementById("wbTextarea");
      if (ta && this._isDirty && item.id !== this.activeKeptId) {
        const curText = String(ta.value || "").slice(0, 168);
        this.saveNote(curText, this.data.keep);
      }
      const latest = this.keptStickies.find(k => k.id === item.id) || item;
      this.activeKeptId = latest.id;
      this._isDirty = false;
      this._lastInputMs = 0;
      const itemExp = this.parseTs(latest.expiresAt);
      const itemKeep = latest.keep === undefined ? !(itemExp > 0) : Boolean(latest.keep);
      const dur = [2, 12, 24].includes(Number(latest.durationHours)) ? Number(latest.durationHours) : 24;
      const latestPhoto = (window.StudioCore && typeof window.StudioCore.sanitizeStickyPhoto === "function")
        ? window.StudioCore.sanitizeStickyPhoto(latest.photo)
        : (typeof latest.photo === "string" && latest.photo.startsWith("data:image/") ? latest.photo : "");
      this.data = {
        text: String(latest.text || "").slice(0, latestPhoto ? 28 : 168),
        createdAt: latest.createdAt || latest.updatedAt || Date.now(),
        expiresAt: itemKeep ? 0 : itemExp,
        keep: itemKeep,
        durationHours: dur,
        updatedAt: latest.updatedAt || Date.now()
      };
      this.stopAudioPlayback();
      if (latestPhoto) this.data.photo = latestPhoto;
      const latestAudio = (window.StudioCore && typeof window.StudioCore.sanitizeStickyAudio === "function")
        ? window.StudioCore.sanitizeStickyAudio(latest.audio)
        : (typeof latest.audio === "string" && latest.audio.startsWith("data:audio/") ? latest.audio : "");
      if (latestAudio) {
        this.data.audio = latestAudio;
        this.data.audioDuration = Number(latest.audioDuration) || 0;
        if (Array.isArray(latest.waveform)) this.data.waveform = latest.waveform.slice();
      }
      if (ta) {
        ta.maxLength = latestPhoto ? 28 : 168;
        ta.value = this.data.text;
      }
      this.renderKeptRow();
      this.renderButton();
      this.syncModalUI(true);
    },
    mergeRemote(remote) {
      if (!remote || typeof remote !== "object") return false;
      // Never clobber in-progress user typing during background syncNow() pulls
      if (this.isActivelyEditing()) {
        this.renderButton();
        if (this.isOpen()) this.syncModalUI(false);
        return false;
      }
      const r = this.normalize(remote);
      const lUpd = this.parseTs(this.data.updatedAt);
      if (r.updatedAt > lUpd) {
        this.data = r;
        const expired = this.checkExpiry(false);
        this.persist(expired);
        this.renderButton();
        if (this.isOpen()) this.syncModalUI(true);
        return true;
      }
      return false;
    },
    hasText() {
      return Boolean(this.data && typeof this.data.text === "string" && this.data.text.trim().length > 0);
    },
    getPhoto() {
      const raw = (this.data && this.data.photo) || "";
      if (!raw) return "";
      if (window.StudioCore && typeof window.StudioCore.sanitizeStickyPhoto === "function") {
        return window.StudioCore.sanitizeStickyPhoto(raw);
      }
      return (typeof raw === "string" && raw.startsWith("data:image/")) ? raw : "";
    },
    hasPhoto() {
      return Boolean(this.getPhoto());
    },
    getMaxChars() {
      return 168;
    },
    hasContent() {
      return Boolean(this.hasText() || this.hasPhoto() || this.hasAudio());
    },
    getAudio() {
      const raw = this.data && this.data.audio;
      if (window.StudioCore && typeof window.StudioCore.sanitizeStickyAudio === "function") {
        return window.StudioCore.sanitizeStickyAudio(raw);
      }
      return (typeof raw === "string" && raw.startsWith("data:audio/")) ? raw : "";
    },
    hasAudio() {
      return Boolean(this.getAudio());
    },
    getAudioDuration() {
      const d = Number(this.data && this.data.audioDuration);
      const maxS = (window.StudioCore && window.StudioCore.MAX_VOICE_SECONDS) || 7;
      return Number.isFinite(d) ? Math.max(0, Math.min(maxS, Math.round(d * 10) / 10)) : 0;
    },
    getWaveform() {
      const bars = (window.StudioCore && window.StudioCore.VOICE_WAVEFORM_BARS) || 24;
      if (window.StudioCore && typeof window.StudioCore.normalizeStickyWaveform === "function") {
        return window.StudioCore.normalizeStickyWaveform(this.data && this.data.waveform, bars);
      }
      return Array.isArray(this.data && this.data.waveform) ? this.data.waveform : [];
    },
    stopAudioPlayback() {
      if (this._audioEl) {
        try { this._audioEl.pause(); this._audioEl.currentTime = 0; } catch {}
      }
      this._audioPlaying = false;
      this._audioProgress = 0;
      const playBtn = document.getElementById("wbAudioPlayBtn");
      if (playBtn) {
        playBtn.querySelector(".studio-wb-icon-play")?.classList.remove("hidden");
        playBtn.querySelector(".studio-wb-icon-pause")?.classList.add("hidden");
        playBtn.setAttribute("aria-label", "Play voice note");
      }
      const waveEl = document.getElementById("wbAudioWave");
      if (waveEl) {
        waveEl.querySelectorAll(".studio-wb-audio-bar").forEach((b) => b.classList.remove("is-played"));
      }
    },
    updateAudioWaveProgress(ratio) {
      const waveEl = document.getElementById("wbAudioWave");
      if (!waveEl) return;
      const bars = waveEl.querySelectorAll(".studio-wb-audio-bar");
      const activeCount = Math.round(Math.max(0, Math.min(1, ratio)) * bars.length);
      bars.forEach((b, i) => b.classList.toggle("is-played", i < activeCount));
    },
    renderAudioPlayer() {
      const wrap = document.getElementById("wbAudioWrap");
      const waveEl = document.getElementById("wbAudioWave");
      const durEl = document.getElementById("wbAudioDur");
      const curAudio = this.getAudio();
      if (!wrap) return;
      wrap.classList.toggle("hidden", !curAudio);
      if (!curAudio) {
        this.stopAudioPlayback();
        return;
      }
      const dur = this.getAudioDuration();
      if (durEl) {
        const fmt = (window.StudioCore && typeof window.StudioCore.formatVoiceDuration === "function")
          ? window.StudioCore.formatVoiceDuration(dur)
          : `0:${String(Math.round(dur)).padStart(2, "0")}`;
        durEl.textContent = fmt;
      }
      const barCount = (window.StudioCore && window.StudioCore.VOICE_WAVEFORM_BARS) || 24;
      let peaks = this.getWaveform();
      if (!peaks.length && window.StudioCore && typeof window.StudioCore.buildFallbackWaveform === "function") {
        peaks = window.StudioCore.buildFallbackWaveform(this.activeKeptId || curAudio.slice(-16), barCount);
      }
      const sig = `${curAudio.length}:${peaks.join(",")}`;
      if (waveEl && waveEl.getAttribute("data-sig") !== sig) {
        waveEl.setAttribute("data-sig", sig);
        waveEl.innerHTML = "";
        const list = peaks.length ? peaks : new Array(barCount).fill(0.35);
        list.forEach((v) => {
          const bar = document.createElement("span");
          bar.className = "studio-wb-audio-bar";
          const pct = Math.round(Math.max(0.15, Math.min(1.0, Number(v) || 0.25)) * 100);
          bar.style.height = `${pct}%`;
          waveEl.appendChild(bar);
        });
      }
      this.updateAudioWaveProgress(this._audioPlaying ? (this._audioProgress || 0) : 0);
    },
    toggleAudioPlayback() {
      const curAudio = this.getAudio();
      if (!curAudio) return;
      if (this._audioPlaying && this._audioEl) {
        this.stopAudioPlayback();
        return;
      }
      this.stopAudioPlayback();
      const el = new Audio(curAudio);
      this._audioEl = el;
      this._audioPlaying = true;
      this._audioProgress = 0;
      const playBtn = document.getElementById("wbAudioPlayBtn");
      if (playBtn) {
        playBtn.querySelector(".studio-wb-icon-play")?.classList.add("hidden");
        playBtn.querySelector(".studio-wb-icon-pause")?.classList.remove("hidden");
        playBtn.setAttribute("aria-label", "Pause voice note");
      }
      el.addEventListener("timeupdate", () => {
        if (this._audioEl !== el) return;
        const d = (Number.isFinite(el.duration) && el.duration > 0) ? el.duration : (this.getAudioDuration() || 1);
        const ratio = Math.max(0, Math.min(1, el.currentTime / d));
        this._audioProgress = ratio;
        this.updateAudioWaveProgress(ratio);
      });
      el.addEventListener("ended", () => {
        if (this._audioEl !== el) return;
        this.stopAudioPlayback();
      });
      el.addEventListener("error", () => {
        if (this._audioEl !== el) return;
        this.stopAudioPlayback();
      });
      try {
        const p = el.play();
        if (p && typeof p.catch === "function") p.catch(() => this.stopAudioPlayback());
      } catch {
        this.stopAudioPlayback();
      }
    },
    attachAudio(dataUrl, durationSec, waveform) {
      const clean = (window.StudioCore && typeof window.StudioCore.sanitizeStickyAudio === "function")
        ? window.StudioCore.sanitizeStickyAudio(dataUrl)
        : (typeof dataUrl === "string" && dataUrl.startsWith("data:audio/") ? dataUrl : "");
      if (!clean) return;
      const maxS = (window.StudioCore && window.StudioCore.MAX_VOICE_SECONDS) || 7;
      const dur = Math.round(Math.max(0.2, Math.min(maxS, Number(durationSec) || 0)) * 10) / 10;
      const bars = (window.StudioCore && window.StudioCore.VOICE_WAVEFORM_BARS) || 24;
      let wf = (window.StudioCore && typeof window.StudioCore.normalizeStickyWaveform === "function")
        ? window.StudioCore.normalizeStickyWaveform(waveform, bars)
        : (Array.isArray(waveform) ? waveform : []);
      if (!wf.length && window.StudioCore && typeof window.StudioCore.buildFallbackWaveform === "function") {
        wf = window.StudioCore.buildFallbackWaveform(clean.slice(-24), bars);
      }
      if (!this.data || typeof this.data !== "object") {
        this.data = { text: "", createdAt: 0, expiresAt: 0, keep: false, durationHours: 2, updatedAt: Date.now() };
      }
      this.data.audio = clean;
      this.data.audioDuration = dur;
      this.data.waveform = wf;
      this.data.updatedAt = Date.now();
      const ta = document.getElementById("wbTextarea");
      const curText = ta ? String(ta.value || "") : String(this.data.text || "");
      this.saveNote(curText, this.data.keep);
      this.syncModalUI(false);
    },
    removeAudio() {
      this.stopAudioPlayback();
      if (!this.data || typeof this.data !== "object") return;
      delete this.data.audio;
      delete this.data.audioDuration;
      delete this.data.waveform;
      this.data.updatedAt = Date.now();
      const ta = document.getElementById("wbTextarea");
      const curText = ta ? String(ta.value || "") : String(this.data.text || "");
      const curPhoto = this.getPhoto();
      if (this.activeKeptId) {
        const existing = this.keptStickies.find(k => k.id === this.activeKeptId);
        if (existing) {
          delete existing.audio;
          delete existing.audioDuration;
          delete existing.waveform;
          existing.updatedAt = this.data.updatedAt;
          if (!curText.trim() && !curPhoto) {
            this.keptStickies = this.keptStickies.filter(k => k.id !== this.activeKeptId);
            this.recordTombstone(this.activeKeptId);
            this.activeKeptId = null;
          }
        }
      }
      this._isDirty = false;
      this.persist(true);
      this.renderKeptRow();
      this.renderButton();
      this.syncModalUI(false);
    },
    attachPhoto(dataUrl) {
      const clean = (window.StudioCore && typeof window.StudioCore.sanitizeStickyPhoto === "function")
        ? window.StudioCore.sanitizeStickyPhoto(dataUrl)
        : (typeof dataUrl === "string" && dataUrl.startsWith("data:image/") ? dataUrl : "");
      if (!clean) return;
      const ta = document.getElementById("wbTextarea");
      const raw = ta ? String(ta.value || "") : String((this.data && this.data.text) || "");
      const truncated = raw.slice(0, 168);
      if (!this.data || typeof this.data !== "object") {
        this.data = { text: "", createdAt: 0, expiresAt: 0, keep: false, durationHours: 2, updatedAt: Date.now() };
      }
      this.data.photo = clean;
      this.data.text = truncated;
      this.data.updatedAt = Date.now();
      if (ta) {
        ta.maxLength = 168;
        ta.value = truncated;
      }
      this._isDirty = true;
      this.saveNote(truncated, this.data.keep, clean);
      this.syncModalUI(true);
    },
    removePhoto() {
      if (!this.data || typeof this.data !== "object") return;
      delete this.data.photo;
      this.data.updatedAt = Date.now();
      const ta = document.getElementById("wbTextarea");
      const curText = ta ? String(ta.value || "").slice(0, 168) : String(this.data.text || "").slice(0, 168);
      if (ta) ta.maxLength = 168;
      if (this.activeKeptId) {
        const existing = this.keptStickies.find(k => k.id === this.activeKeptId);
        if (existing) {
          delete existing.photo;
          existing.text = curText;
          existing.updatedAt = this.data.updatedAt;
          if (!curText.trim()) {
            this.keptStickies = this.keptStickies.filter(k => k.id !== this.activeKeptId);
            this.recordTombstone(this.activeKeptId);
            this.activeKeptId = null;
          }
        }
      }
      this._isDirty = false;
      this.persist(true);
      this.renderKeptRow();
      this.renderButton();
      this.syncModalUI(true);
    },
    pruneExpiredStickies(doPersist = true) {
      if (!Array.isArray(this.keptStickies) || !this.keptStickies.length) return false;
      if (!window.StudioCore || typeof window.StudioCore.pruneExpiredStickies !== "function") return false;
      const { active, expiredIds } = window.StudioCore.pruneExpiredStickies(this.keptStickies);
      if (!expiredIds.length) return false;
      expiredIds.forEach(id => this.recordTombstone(id));
      this.keptStickies = active;
      if (this.activeKeptId && expiredIds.includes(this.activeKeptId)) {
        const dur = [2, 12, 24].includes(Number(this.data.durationHours)) ? Number(this.data.durationHours) : 2;
        this.activeKeptId = null;
        this._isDirty = false;
        this.data = { text: "", createdAt: 0, expiresAt: 0, keep: false, durationHours: dur, updatedAt: Date.now() };
        const ta = document.getElementById("wbTextarea");
        if (ta) ta.value = "";
      }
      if (doPersist) this.persist(true);
      return true;
    },
    checkExpiry(doPersist = true) {
      const prunedAny = this.pruneExpiredStickies(doPersist);
      const ta = document.getElementById("wbTextarea");
      if (this.isOpen() && (this._isDirty || (ta && document.activeElement === ta && ta.value.trim().length > 0))) {
        return prunedAny;
      }
      const exp = this.parseTs(this.data.expiresAt);
      if (this.hasContent() && !this.data.keep && exp > 0 && Date.now() >= exp) {
        this.data = { text: "", createdAt: 0, expiresAt: 0, keep: false, updatedAt: Date.now() };
        if (doPersist) this.persist(true);
        return true;
      }
      return prunedAny;
    },
    formatRemaining(ms) {
      if (ms <= 0) return "Expired";
      const totalMin = Math.ceil(ms / 60000);
      const hrs = Math.floor(totalMin / 60);
      const mins = totalMin % 60;
      if (hrs > 0) return `${hrs}h ${mins}m left`;
      return `${Math.max(1, mins)}m left`;
    },
    renderButton() {
      this.checkExpiry(true);
      const btn = document.getElementById("desktopWhiteboardBtn");
      const dock = document.getElementById("cornerFabDock");
      if (!btn) return;
      const active = this.hasContent();
      btn.classList.remove("is-filled", "is-warning");
      let isWarning = false;
      if (!active) {
        btn.innerHTML = '<img src="./studio-sticky.svg?v=130" class="studio-sticky-img" width="20" height="20" alt="" aria-hidden="true">';
        btn.setAttribute("aria-label", "Sticky empty. Click to add a note.");
      } else if (!this.data.keep && this.data.expiresAt > 0 && (this.data.expiresAt - Date.now()) > 0 && (this.data.expiresAt - Date.now()) <= this.WARN_MS) {
        isWarning = true;
        const rem = this.data.expiresAt - Date.now();
        btn.textContent = "!";
        btn.classList.add("is-warning");
        btn.setAttribute("aria-label", `Sticky expiring soon: ${this.formatRemaining(rem)}`);
      } else {
        btn.textContent = "";
        btn.classList.add("is-filled");
        btn.setAttribute("aria-label", this.data.keep ? "Sticky note kept. Click to view." : "Sticky note active. Click to view.");
      }
      if (dock) dock.classList.toggle("has-wb-warning", isWarning);
    },
    syncModalUI(allowOverwriteTextarea = false) {
      const ta = document.getElementById("wbTextarea");
      const cnt = document.getElementById("wbCharCount");
      const cd = document.getElementById("wbCountdown");
      const b2 = document.getElementById("wbMode2h");
      const b12 = document.getElementById("wbMode12h");
      const b24 = document.getElementById("wbMode24h");
      const bKeep = document.getElementById("wbModeKeep");
      const curPhoto = this.getPhoto();
      const maxChars = 168;
      if (ta && ta.maxLength !== maxChars) ta.maxLength = maxChars;
      const canWriteTa = Boolean(ta && (allowOverwriteTextarea || !this.isActivelyEditing()));
      if (canWriteTa && ta.value !== this.data.text) ta.value = this.data.text;
      if (ta && ta.value.length > maxChars) ta.value = ta.value.slice(0, maxChars);
      const len = (ta ? ta.value : String(this.data.text || "").slice(0, maxChars)).length;
      const nextCnt = `${len}/${maxChars}`;
      if (cnt && cnt.textContent !== nextCnt) cnt.textContent = nextCnt;
      const pWrap = document.getElementById("wbPhotoWrap");
      const pImg = document.getElementById("wbPhotoImg");
      const wbCard = document.querySelector(".go-wb-modal, .wb-modal-card");
      if (wbCard) wbCard.classList.toggle("has-photo", Boolean(curPhoto));
      if (ta) ta.classList.toggle("is-photo-caption", Boolean(curPhoto));
      if (pWrap) pWrap.classList.toggle("hidden", !curPhoto);
      const pCap = document.getElementById("wbPhotoCaption");
      if (pImg) {
        if (curPhoto) {
          if (pImg.getAttribute("src") !== curPhoto) pImg.src = curPhoto;
          if (window.StudioCore && typeof window.StudioCore.applyPhotoCropStyle === "function") {
            window.StudioCore.applyPhotoCropStyle(pImg, this.data && this.data.photoCrop);
          }
          if (pCap) {
            const sumTxt = (this.data && this.data.photoSummary && this.data.photoSummary.trim())
              ? this.data.photoSummary.trim()
              : ((this.data && this.data.summary && this.data.summary.trim())
                ? this.data.summary.trim()
                : ((window.StudioCore && typeof window.StudioCore.buildLocalStickySummary === "function")
                  ? window.StudioCore.buildLocalStickySummary(ta ? ta.value : (this.data && this.data.text) || "")
                  : ""));
            pCap.textContent = sumTxt;
          }
        } else {
          pImg.removeAttribute("src");
          if (pCap) pCap.textContent = "";
        }
      }
      if (typeof this.renderAudioPlayer === "function") this.renderAudioPlayer();
      const dur = [2, 12, 24].includes(Number(this.data.durationHours)) ? Number(this.data.durationHours) : 2;
      if (b2) b2.classList.toggle("is-active", !this.data.keep && dur === 2);
      if (b12) b12.classList.toggle("is-active", !this.data.keep && dur === 12);
      if (b24) b24.classList.toggle("is-active", !this.data.keep && dur === 24);
      if (bKeep) {
        const tfGroup = document.getElementById("wbTimeframeGroup");
        if (tfGroup) tfGroup.classList.remove("is-max-full");
        bKeep.classList.remove("is-hidden-full");
        bKeep.hidden = false;
        bKeep.disabled = false;
        bKeep.setAttribute("aria-hidden", "false");
        bKeep.classList.toggle("is-active", Boolean(this.data.keep));
      }
      const pinHdrBtn = document.getElementById("wbPinHeaderBtn");
      if (pinHdrBtn) {
        const isPinH = Boolean(this.activeKeptId && this.headerPinnedIds.includes(this.activeKeptId));
        pinHdrBtn.classList.toggle("is-pinned", isPinH);
        pinHdrBtn.setAttribute("aria-pressed", isPinH ? "true" : "false");
      }
      const pinBblBtn = document.getElementById("wbPinBubbleBtn");
      if (pinBblBtn) {
        const isPinB = Boolean(this.activeKeptId && this.bubblePinnedIds.includes(this.activeKeptId));
        pinBblBtn.classList.toggle("is-pinned", isPinB);
        pinBblBtn.setAttribute("aria-pressed", isPinB ? "true" : "false");
      }
      if (cd) {
        const nextCd = this.data.keep
          ? "Kept"
          : (this.hasContent() && this.data.expiresAt > 0 ? this.formatRemaining(this.data.expiresAt - Date.now()) : `Auto-clears in ${dur}h`);
        if (cd.textContent !== nextCd) cd.textContent = nextCd;
      }
      const tsEl = document.getElementById("wbTimestamps");
      if (tsEl && window.StudioCore && typeof window.StudioCore.formatStickyTimestamps === "function") {
        const showTs = Boolean(this.hasContent() && (this.data.createdAt > 0 || this.data.updatedAt > 0));
        const tsText = showTs ? window.StudioCore.formatStickyTimestamps(this.data.createdAt, this.data.updatedAt) : "";
        tsEl.classList.toggle("hidden", !tsText);
        if (tsEl.textContent !== tsText) tsEl.textContent = tsText;
      }
      const clrBtn = document.getElementById("wbClearBtn");
      if (clrBtn) clrBtn.classList.toggle("is-empty-hidden", !this.hasContent() && !this.activeKeptId);
    },
    setTimeframe(mode) {
      const ta = document.getElementById("wbTextarea");
      const curPhoto = this.getPhoto();
      const curAudio = this.getAudio();
      const curAudioDur = curAudio ? this.getAudioDuration() : 0;
      const curWave = curAudio ? this.getWaveform() : [];
      const attachMedia = (obj) => {
        if (curPhoto) {
          obj.photo = curPhoto;
          if (this.data && this.data.photoCrop) obj.photoCrop = this.data.photoCrop;
          if (this.data && this.data.photoSummary) obj.photoSummary = this.data.photoSummary;
        } else {
          delete obj.photo; delete obj.photoCrop; delete obj.photoSummary;
        }
        if (curAudio) {
          obj.audio = curAudio;
          obj.audioDuration = curAudioDur;
          if (curWave.length) obj.waveform = curWave.slice();
        } else {
          delete obj.audio;
          delete obj.audioDuration;
          delete obj.waveform;
        }
        return obj;
      };
      const rawText = ta ? String(ta.value || "").slice(0, 168) : String(this.data.text || "").slice(0, 168);
      const now = Date.now();
      const hasContent = rawText.trim().length > 0 || Boolean(curPhoto) || Boolean(curAudio);
      const dur = [2, 12, 24].includes(Number(this.data.durationHours)) ? Number(this.data.durationHours) : 2;
      const maxKept = (window.StudioCore && (window.StudioCore.MAX_SAVED_STICKIES || window.StudioCore.MAX_KEPT_STICKIES)) || 256;
      if (mode === "keep") {
        if (!hasContent) {
          this.activeKeptId = null;
          this.data = { text: "", createdAt: 0, expiresAt: 0, keep: true, durationHours: dur, updatedAt: now };
        } else if (this.activeKeptId) {
          const existing = this.keptStickies.find(k => k.id === this.activeKeptId);
          const createdAt = (existing && existing.createdAt) || this.data.createdAt || now;
          if (existing) {
            existing.text = rawText;
            existing.keep = true;
            existing.expiresAt = 0;
            existing.durationHours = dur;
            existing.updatedAt = now;
            if (curPhoto) existing.photo = curPhoto; else delete existing.photo;
            if (typeof curAudio !== "undefined") {
              if (curAudio) { existing.audio = curAudio; existing.audioDuration = curAudioDur; if (curWave.length) existing.waveform = curWave; }
              else { delete existing.audio; delete existing.audioDuration; delete existing.waveform; }
            }
          } else {
            this.keptStickies.unshift(attachMedia({ id: this.activeKeptId, text: rawText, createdAt, updatedAt: now, keep: true, durationHours: dur, expiresAt: 0 }));
          }
          if (window.StudioCore && typeof window.StudioCore.normalizeKeptStickies === "function") {
            this.keptStickies = window.StudioCore.normalizeKeptStickies(this.keptStickies);
          }
          this.data = attachMedia({ text: rawText, createdAt, expiresAt: 0, keep: true, durationHours: dur, updatedAt: now });
        } else {
          if (this.keptStickies.length >= maxKept) {
            this.toastMsg(`${maxKept} stickies max — tap one to edit or delete.`);
            this.renderKeptRow();
            return;
          }
          const newId = this.genKeptId();
          const createdAt = this.data.createdAt || now;
          this.keptStickies.unshift(attachMedia({ id: newId, text: rawText, createdAt, updatedAt: now, keep: true, durationHours: dur, expiresAt: 0 }));
          if (window.StudioCore && typeof window.StudioCore.normalizeKeptStickies === "function") {
            this.keptStickies = window.StudioCore.normalizeKeptStickies(this.keptStickies);
          }
          // Save to wall and clear the editor to a fresh blank sticky without closing the modal
          this.activeKeptId = null;
          this._isDirty = false;
          this._lastInputMs = 0;
          this.data = { text: "", createdAt: 0, expiresAt: 0, keep: false, durationHours: dur, updatedAt: now };
          if (ta) ta.value = "";
          this.persist(true);
          this.renderKeptRow();
          this.renderButton();
          this.syncModalUI(true);
          return;
        }
      } else {
        const hours = [2, 12, 24].includes(Number(mode)) ? Number(mode) : 24;
        const expiresAt = now + hours * 3600000;
        if (!hasContent) {
          this.data = { text: "", createdAt: 0, expiresAt: 0, keep: false, durationHours: hours, updatedAt: now };
        } else if (this.activeKeptId) {
          const existing = this.keptStickies.find(k => k.id === this.activeKeptId);
          const createdAt = (existing && existing.createdAt) || this.data.createdAt || now;
          if (existing) {
            existing.text = rawText;
            existing.keep = false;
            existing.durationHours = hours;
            existing.expiresAt = expiresAt;
            existing.updatedAt = now;
            if (curPhoto) existing.photo = curPhoto; else delete existing.photo;
            if (typeof curAudio !== "undefined") {
              if (curAudio) { existing.audio = curAudio; existing.audioDuration = curAudioDur; if (curWave.length) existing.waveform = curWave; }
              else { delete existing.audio; delete existing.audioDuration; delete existing.waveform; }
            }
          } else {
            this.keptStickies.unshift(attachMedia({ id: this.activeKeptId, text: rawText, createdAt, updatedAt: now, keep: false, durationHours: hours, expiresAt }));
          }
          if (window.StudioCore && typeof window.StudioCore.normalizeKeptStickies === "function") {
            this.keptStickies = window.StudioCore.normalizeKeptStickies(this.keptStickies);
          }
          this.data = attachMedia({ text: rawText, createdAt, expiresAt, keep: false, durationHours: hours, updatedAt: now });
        } else {
          const createdAt = this.data.createdAt || now;
          if (this.keptStickies.length < maxKept) {
            const newId = this.genKeptId();
            this.keptStickies.unshift(attachMedia({ id: newId, text: rawText, createdAt, updatedAt: now, keep: false, durationHours: hours, expiresAt }));
            if (window.StudioCore && typeof window.StudioCore.normalizeKeptStickies === "function") {
              this.keptStickies = window.StudioCore.normalizeKeptStickies(this.keptStickies);
            }
            this.activeKeptId = newId;
          } else {
            this.toastMsg(`${maxKept} stickies max — tap one to edit or delete.`);
          }
          this.data = attachMedia({ text: rawText, createdAt, expiresAt, keep: false, durationHours: hours, updatedAt: now });
        }
      }
      this.persist(true);
      this._isDirty = false;
      this.renderKeptRow();
      this.renderButton();
      this.syncModalUI(false);
    },
    saveNote(rawText, keepFlag, photoArg) {
      const curPhoto = photoArg !== undefined
        ? ((window.StudioCore && typeof window.StudioCore.sanitizeStickyPhoto === "function") ? window.StudioCore.sanitizeStickyPhoto(photoArg) : String(photoArg || ""))
        : this.getPhoto();
      const maxChars = 168;
      const text = String(rawText || "").slice(0, maxChars);
      const now = Date.now();
      const curAudio = this.getAudio();
      const curAudioDur = curAudio ? this.getAudioDuration() : 0;
      const curWave = curAudio ? this.getWaveform() : [];
      const attachMedia = (obj) => {
        if (curPhoto) {
          obj.photo = curPhoto;
          if (this.data && this.data.photoCrop) obj.photoCrop = this.data.photoCrop;
          if (this.data && this.data.photoSummary) obj.photoSummary = this.data.photoSummary;
        } else {
          delete obj.photo; delete obj.photoCrop; delete obj.photoSummary;
        }
        if (curAudio) {
          obj.audio = curAudio;
          obj.audioDuration = curAudioDur;
          if (curWave.length) obj.waveform = curWave.slice();
        } else {
          delete obj.audio;
          delete obj.audioDuration;
          delete obj.waveform;
        }
        return obj;
      };
      const hasContent = text.trim().length > 0 || Boolean(curPhoto) || Boolean(curAudio);
      const nextKeep = typeof keepFlag === "boolean" ? keepFlag : this.data.keep;
      const dur = [2, 12, 24].includes(Number(this.data.durationHours)) ? Number(this.data.durationHours) : 2;
      const maxKept = (window.StudioCore && (window.StudioCore.MAX_SAVED_STICKIES || window.StudioCore.MAX_KEPT_STICKIES)) || 256;
      if (!this.activeKeptId && hasContent && typeof this._resolveMatchingKeptId === "function") {
        const matched = this._resolveMatchingKeptId(text);
        if (matched) this.activeKeptId = matched;
      }
      if (this.activeKeptId) {
        const existing = this.keptStickies.find(k => k.id === this.activeKeptId);
        const createdAt = (existing && existing.createdAt) || this.data.createdAt || now;
        const itemKeep = existing ? Boolean(existing.keep) : nextKeep;
        const itemDur = existing && [2, 12, 24].includes(Number(existing.durationHours)) ? Number(existing.durationHours) : dur;
        const itemExp = itemKeep ? 0 : ((existing && existing.expiresAt > now) ? existing.expiresAt : (this.data.expiresAt > now ? this.data.expiresAt : now + itemDur * 3600000));
        if (hasContent) {
          if (existing) {
            existing.text = text;
            existing.updatedAt = now;
            existing.keep = itemKeep;
            existing.durationHours = itemDur;
            existing.expiresAt = itemExp;
            if (curPhoto) existing.photo = curPhoto; else delete existing.photo;
            if (typeof curAudio !== "undefined") {
              if (curAudio) { existing.audio = curAudio; existing.audioDuration = curAudioDur; if (curWave.length) existing.waveform = curWave; }
              else { delete existing.audio; delete existing.audioDuration; delete existing.waveform; }
            }
          } else {
            this.keptStickies.unshift(attachMedia({ id: this.activeKeptId, text, createdAt, updatedAt: now, keep: itemKeep, durationHours: itemDur, expiresAt: itemExp }));
          }
          if (window.StudioCore && typeof window.StudioCore.normalizeKeptStickies === "function") {
            this.keptStickies = window.StudioCore.normalizeKeptStickies(this.keptStickies);
          }
        }
        this.data = attachMedia({ text, createdAt, expiresAt: itemExp, keep: itemKeep, durationHours: itemDur, updatedAt: now });
      } else if (!hasContent) {
        this.data = { text: "", createdAt: 0, expiresAt: 0, keep: nextKeep, durationHours: dur, updatedAt: now };
      } else {
        const isFresh = !this.hasText();
        const createdAt = isFresh || !this.data.createdAt ? now : this.data.createdAt;
        const expiresAt = nextKeep ? 0 : ((isFresh || !this.data.expiresAt || this.data.expiresAt <= now) ? now + dur * 3600000 : this.data.expiresAt);
        if (this.keptStickies.length < maxKept) {
          const newId = this.genKeptId();
          this.keptStickies.unshift(attachMedia({ id: newId, text, createdAt, updatedAt: now, keep: nextKeep, durationHours: dur, expiresAt }));
          if (window.StudioCore && typeof window.StudioCore.normalizeKeptStickies === "function") {
            this.keptStickies = window.StudioCore.normalizeKeptStickies(this.keptStickies);
          }
          this.activeKeptId = newId;
        }
        this.data = attachMedia({ text, createdAt, expiresAt, keep: nextKeep, durationHours: dur, updatedAt: now });
      }
      this.persist(true);
      const taNow = document.getElementById("wbTextarea");
      if (!taNow || String(taNow.value || "").slice(0, this.getMaxChars()) === this.data.text) {
        this._isDirty = false;
      }
      this.renderKeptRow();
      this.renderButton();
      this.syncModalUI(false);
    },
    _rec: null,
    _listening: false,
    _dictBase: "",
    _dictStartMs: 0,
    _dictHadSpeech: false,
    _mediaStream: null,
    _audioCtx: null,
    _analyser: null,
    _mediaRecorder: null,
    _recChunks: [],
    _recMimeType: "audio/webm",
    _recStartedAt: 0,
    _recSamples: [],
    _recAutoStopTimer: null,
    _recTickTimer: null,
    _audioEl: null,
    _audioPlaying: false,
    _audioProgress: 0,
    _rafId: null,
    _waveBuf: null,
    _waveFrame: 0,
    _speechPulse: 0,
    _speechActive: false,
    _waveSession: 0,
    _disableMicProbe: false,
    _aiBusy: false,
    _aiSeq: 0,
    _inputRev: 0,
    _savedCountdownText: "",
    getAiEndpoint() {
      try {
        const u = String((typeof NewsTicker !== "undefined" && typeof NewsTicker.getPrivateFeedUrl === "function") ? NewsTicker.getPrivateFeedUrl() : localStorage.getItem("studio_private_feed_url_v1") || "").trim();
        return /^https?:\/\//i.test(u) ? u : "";
      } catch {
        return "";
      }
    },
    setAiStatus(label) {
      const cd = document.getElementById("wbCountdown");
      if (!cd) return;
      if (label) {
        if (!this._aiBusy) this._savedCountdownText = cd.textContent || "";
        this._aiBusy = true;
        if (cd.textContent !== label) cd.textContent = label;
      } else {
        this._aiBusy = false;
        if (this._savedCountdownText && cd.textContent !== this._savedCountdownText) {
          cd.textContent = this._savedCountdownText;
        }
        this._savedCountdownText = "";
        if (typeof this.syncModalUI === "function") this.syncModalUI();
      }
    },
    blobToBase64(blob) {
      return window.StudioCore.blobToBase64(blob);
    },
    async runAiPolish(rawText, inputStamp) {
      const endpoint = this.getAiEndpoint();
      if (!endpoint || !String(rawText || "").trim()) return;
      const seq = ++this._aiSeq;
      this.setAiStatus("Polishing\u2026");
      try {
        const out = await window.StudioCore.postStudioAi(endpoint, { mode: "polish", text: window.StudioCore.clampText(rawText, 168), maxChars: 168 });
        if (this._aiSeq !== seq || (this._inputRev || 0) !== inputStamp) return;
        if (!out.ok) {
          if (!out.skipped) if (typeof showToast === "function") showToast(`STUDIO polish unavailable (${out.error}) \u2014 kept live note.`);
          return;
        }
        const nextText = out.text;
        const ta = document.getElementById("wbTextarea");
        if (ta) ta.value = nextText;
        this._isDirty = true;
        this._lastInputMs = Date.now(); this._inputRev = (this._inputRev || 0) + 1;
        if (this.data && typeof this.data === "object") this.data.updatedAt = this._lastInputMs;
        const cnt = document.getElementById("wbCharCount");
        const nextCnt = `${nextText.length}/168`;
        if (cnt && cnt.textContent !== nextCnt) cnt.textContent = nextCnt;
        if (this._saveTimer) clearTimeout(this._saveTimer);
        this.saveNote(nextText);
      } finally {
        if (this._aiSeq === seq) this.setAiStatus("");
      }
    },
    async runAiTranscribe(blob, mimeType, baseText, inputStamp) {
      const endpoint = this.getAiEndpoint();
      if (!endpoint || !blob) return;
      const seq = ++this._aiSeq;
      this.setAiStatus("Transcribing\u2026");
      try {
        const audioBase64 = await window.StudioCore.blobToBase64(blob);
        if (this._aiSeq !== seq || (this._inputRev || 0) !== inputStamp) return;
        const out = await window.StudioCore.postStudioAi(endpoint, { mode: "transcribe", audioBase64, mimeType, maxChars: 168 });
        if (this._aiSeq !== seq || (this._inputRev || 0) !== inputStamp) return;
        if (!out.ok) {
          if (!out.skipped) if (typeof showToast === "function") showToast(`STUDIO transcription unavailable (${out.error}) \u2014 kept live note.`);
          return;
        }
        const nextText = window.StudioCore.clampText((baseText || "") + out.text, 160);
        const ta = document.getElementById("wbTextarea");
        if (ta) ta.value = nextText;
        this._isDirty = true;
        this._lastInputMs = Date.now(); this._inputRev = (this._inputRev || 0) + 1;
        if (this.data && typeof this.data === "object") this.data.updatedAt = this._lastInputMs;
        const cnt = document.getElementById("wbCharCount");
        const nextCnt = `${nextText.length}/168`;
        if (cnt && cnt.textContent !== nextCnt) cnt.textContent = nextCnt;
        if (this._saveTimer) clearTimeout(this._saveTimer);
        this.saveNote(nextText);
      } catch (err) {
        if (this._aiSeq === seq) { if (typeof showToast === "function") showToast(`STUDIO transcription unavailable (${window.StudioCore.cleanErrorMessage(err, "read error")}) \u2014 kept live note.`); }
      } finally {
        if (this._aiSeq === seq) this.setAiStatus("");
      }
    },
    setMicUI(on) {
      this._listening = Boolean(on);
      const mic = document.getElementById("wbMicBtn");
      if (!mic) return;
      mic.classList.toggle("is-listening", this._listening);
      const row = document.getElementById("wbActionRow");
      if (row) row.classList.toggle("is-listening", this._listening);
      mic.setAttribute("aria-label", this._listening ? "Stop recording" : "Record voice note (7s max)");
      if (!this._listening) {
        const tm = document.getElementById("wbRecTimer");
        if (tm) {
          const maxS = (window.StudioCore && window.StudioCore.MAX_VOICE_SECONDS) || 7;
          tm.textContent = `0:00 / 0:0${maxS}`;
        }
      }
    },
    releaseMicStream() {
      if (this._mediaStream) {
        try { this._mediaStream.getTracks().forEach((t) => { try { t.stop(); } catch {} }); } catch {}
        this._mediaStream = null;
      }
      this._analyser = null;
      if (this._audioCtx) {
        try { Promise.resolve(this._audioCtx.close()).catch(() => {}); } catch {}
        this._audioCtx = null;
      }
    },
    startWaveform() {
      this.stopWaveform();
      const session = ++this._waveSession;
      const BAR_MAX = 64;
      this._waveBuf = new Array(BAR_MAX).fill(0.08);
      this._recSlotLevels = new Array((window.StudioCore && window.StudioCore.VOICE_WAVEFORM_BARS) || 24).fill(0);
      this._waveFrame = 0;
      this._speechPulse = 0.14;
      this._speechActive = false;

      const draw = () => {
        if (!this._listening || this._waveSession !== session) return;
        this._waveFrame += 1;

        let level = 0;
        if (this._analyser) {
          const data = new Uint8Array(this._analyser.fftSize);
          this._analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          let peak = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sumSq += v * v;
            const av = Math.abs(v);
            if (av > peak) peak = av;
          }
          const rms = Math.sqrt(sumSq / data.length);
          level = Math.min(1, Math.max(0.07, rms * 3.4 + peak * 0.45));
        } else {
          const t = this._waveFrame * 0.18;
          const decay = this._speechActive ? 0.96 : 0.90;
          const floor = this._speechActive ? 0.24 : 0.08;
          this._speechPulse = Math.max(floor, this._speechPulse * decay);
          const wave = this._speechActive
            ? (0.14 * Math.abs(Math.sin(t)) + 0.18 * Math.abs(Math.sin(t * 1.9 + 0.7)) + 0.12 * Math.abs(Math.sin(t * 3.1 + 1.4)))
            : (0.04 * Math.abs(Math.sin(t * 0.7)) + 0.02 * Math.abs(Math.sin(t * 1.3 + 0.5)));
          level = Math.min(1, Math.max(0.07, this._speechPulse * 0.78 + wave));
        }

        // bak130: Left-to-right 24-slot yellow (#FFB100) waveform written over grey dots (maps 0..7s)
        const SLOTS = (window.StudioCore && window.StudioCore.VOICE_WAVEFORM_BARS) || 24;
        const maxS = (window.StudioCore && window.StudioCore.MAX_VOICE_SECONDS) || 7;
        const startMs = this._recStartedAt || this._dictStartMs || Date.now();
        const elapsed = Math.max(0, Date.now() - startMs);
        const progress = Math.min(1, elapsed / (maxS * 1000));
        const activeIdx = Math.min(SLOTS - 1, Math.floor(progress * SLOTS));
        if (!Array.isArray(this._recSlotLevels) || this._recSlotLevels.length !== SLOTS) {
          this._recSlotLevels = new Array(SLOTS).fill(0);
        }
        const prevSlot = this._recSlotLevels[activeIdx] || 0;
        this._recSlotLevels[activeIdx] = Math.max(prevSlot, Math.min(1, Math.max(0.16, level)));
        for (let k = 0; k < activeIdx; k++) {
          if (!this._recSlotLevels[k]) this._recSlotLevels[k] = 0.16;
        }
        this._recSamples = this._recSlotLevels.slice(0, activeIdx + 1).map((v) => v || 0.16);

        const canvas = document.getElementById("wbWaveCanvas");
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          if (rect.width > 8 && rect.height > 8) {
            const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));
            const targetW = Math.round(rect.width * dpr);
            const targetH = Math.round(rect.height * dpr);
            if (canvas.width !== targetW || canvas.height !== targetH) {
              canvas.width = targetW;
              canvas.height = targetH;
            }
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              const w = rect.width;
              const h = rect.height;
              ctx.clearRect(0, 0, w, h);

              const isDay = document.documentElement.getAttribute("data-theme") !== "night";
              const dotColor = isDay ? "rgba(7, 7, 7, 0.22)" : "rgba(239, 239, 239, 0.24)";
              const padX = 4;
              const usableW = Math.max(24, w - padX * 2);
              const step = usableW / Math.max(1, SLOTS - 1);
              const barW = Math.max(2, Math.min(3.5, step * 0.48));
              const dotR = Math.max(1.5, Math.min(2.1, barW * 0.65));
              const maxBarH = Math.max(12, h - 4);
              const minBarH = 5;
              const cy = h / 2;

              for (let i = 0; i < SLOTS; i++) {
                const cx = padX + i * step;
                if (i <= activeIdx) {
                  const amp = this._recSlotLevels[i] || 0.16;
                  const bh = Math.max(minBarH, Math.min(maxBarH, Math.round(amp * maxBarH)));
                  const x = cx - barW / 2;
                  const y = cy - bh / 2;
                  const r = barW / 2;
                  ctx.fillStyle = "#FFB100";
                  if (typeof ctx.roundRect === "function") {
                    ctx.beginPath();
                    ctx.roundRect(x, y, barW, bh, r);
                    ctx.fill();
                  } else {
                    ctx.beginPath();
                    ctx.moveTo(x + r, y);
                    ctx.lineTo(x + barW - r, y);
                    ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
                    ctx.lineTo(x + barW, y + bh - r);
                    ctx.quadraticCurveTo(x + barW, y + bh, x + barW - r, y + bh);
                    ctx.lineTo(x + r, y + bh);
                    ctx.quadraticCurveTo(x, y + bh, x, y + bh - r);
                    ctx.lineTo(x, y + r);
                    ctx.quadraticCurveTo(x, y, x + r, y);
                    ctx.closePath();
                    ctx.fill();
                  }
                } else {
                  ctx.fillStyle = dotColor;
                  ctx.beginPath();
                  ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
                  ctx.fill();
                }
              }
            }
          }
        }
        this._rafId = requestAnimationFrame(draw);
      };

      this._rafId = requestAnimationFrame(draw);

      const isMobileAudio = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
      if (isMobileAudio || this._disableMicProbe) return;

      if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") {
        try {
          Promise.resolve(navigator.mediaDevices.getUserMedia({ audio: true }))
            .then((stream) => {
              if (!stream) return;
              if (!this._listening || this._waveSession !== session || this._disableMicProbe) {
                try { stream.getTracks().forEach((t) => { try { t.stop(); } catch {} }); } catch {}
                return;
              }
              this._mediaStream = stream;
              const AC = window.AudioContext || window.webkitAudioContext;
              if (AC) {
                const ctx = new AC();
                this._audioCtx = ctx;
                if (ctx.state === "suspended" && typeof ctx.resume === "function") {
                  try { Promise.resolve(ctx.resume()).catch(() => {}); } catch {}
                }
                const src = ctx.createMediaStreamSource(stream);
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 256;
                analyser.smoothingTimeConstant = 0.55;
                src.connect(analyser);
                this._analyser = analyser;
              }
              if (typeof MediaRecorder !== "undefined" && this._listening && this._waveSession === session) {
                try {
                  let mime = "";
                  if (typeof MediaRecorder.isTypeSupported === "function") {
                    if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) mime = "audio/webm;codecs=opus";
                    else if (MediaRecorder.isTypeSupported("audio/webm")) mime = "audio/webm";
                    else if (MediaRecorder.isTypeSupported("audio/mp4")) mime = "audio/mp4";
                  }
                  const mrOpts = { audioBitsPerSecond: 24000 };
                  if (mime) mrOpts.mimeType = mime;
                  let mr;
                  try { mr = new MediaRecorder(stream, mrOpts); } catch { mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
                  const chunks = [];
                  this._recChunks = chunks;
                  this._recMimeType = mr.mimeType || mime || "audio/webm";
                  this._recStartedAt = Date.now();
                  this._recSamples = [];
                  mr.ondataavailable = (ev) => {
                    if (ev && ev.data && ev.data.size > 0) chunks.push(ev.data);
                  };
                  try { mr.start(250); } catch { mr.start(); }
                  this._mediaRecorder = mr;
                } catch {
                  this._mediaRecorder = null;
                  this._recChunks = [];
                }
              }
            })
            .catch(() => {});
        } catch {}
      }
    },
    stopWaveform() {
      this._waveSession += 1;
      this._speechActive = false;
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      this.releaseMicStream();
      const canvas = document.getElementById("wbWaveCanvas");
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    },
    stopDictation(runAi = true) {
      const wasListening = this._listening || Boolean(this._rec) || Boolean(this._mediaRecorder);
      const hadSpeech = Boolean(this._dictHadSpeech);
      const baseText = this._dictBase || "";
      const ta = document.getElementById("wbTextarea");
      const fullText = ta ? String(ta.value || "") : "";
      const inputStamp = this._inputRev || 0;

      const rec = this._rec;
      this._rec = null;
      if (rec) {
        try {
          rec.onresult = null;
          rec.onerror = null;
          rec.onend = null;
          rec.onaudiostart = null;
          rec.onsoundstart = null;
          rec.onspeechstart = null;
          rec.onspeechend = null;
          rec.onsoundend = null;
          rec.stop();
        } catch {}
      }

      if (this._recAutoStopTimer) { clearTimeout(this._recAutoStopTimer); this._recAutoStopTimer = null; }
      if (this._recTickTimer) { clearInterval(this._recTickTimer); this._recTickTimer = null; }
      const mr = this._mediaRecorder;
      const chunks = this._recChunks || [];
      const mimeType = this._recMimeType || "audio/webm";
      const recStartedAt = this._recStartedAt || 0;
      const recSamples = Array.isArray(this._recSamples) ? this._recSamples.slice() : [];
      this._mediaRecorder = null;
      this._recChunks = [];
      this._recStartedAt = 0;
      this._recSamples = [];
      this._dictHadSpeech = false;

      if (!runAi) {
        this._aiSeq += 1;
        this._aiBusy = false;
      }

      this.setMicUI(false);

      if (mr && mr.state !== "inactive" && typeof mr.stop === "function") {
        let settled = false;
        const finishStop = () => {
          if (settled) return;
          settled = true;
          this.stopWaveform();
          const maxS = (window.StudioCore && window.StudioCore.MAX_VOICE_SECONDS) || 7;
          const durSec = recStartedAt ? Math.min(maxS, Math.max(0.3, (Date.now() - recStartedAt) / 1000)) : 0;
          const blobType = mr.mimeType || mimeType || "audio/webm";
          const blob = chunks.length > 0 ? new Blob(chunks, { type: blobType }) : null;
          if (blob && blob.size > 0) {
            const reader = new FileReader();
            const targetKeptId = this.activeKeptId;
            reader.onloadend = () => {
              const dataUrl = typeof reader.result === "string" ? reader.result : "";
              if (!dataUrl) return;
              if (targetKeptId && !this.activeKeptId) this.activeKeptId = targetKeptId;
              this.attachAudio(dataUrl, durSec, recSamples);
            };
            try { reader.readAsDataURL(blob); } catch {}
          }
          if (!runAi || !wasListening) return;
          const endpoint = this.getAiEndpoint();
          if (!endpoint) return;
          if (blob && blob.size > 1024) {
            this.runAiTranscribe(blob, blobType, baseText, inputStamp);
          } else if (hadSpeech && fullText.trim()) {
            this.runAiPolish(fullText, inputStamp);
          }
        };
        try {
          mr.onstop = finishStop;
          if (typeof mr.requestData === "function") { try { mr.requestData(); } catch {} }
          mr.stop();
          setTimeout(finishStop, 450);
        } catch {
          finishStop();
        }
        return;
      }

      this.stopWaveform();
      if (runAi && wasListening && hadSpeech && fullText.trim()) {
        const endpoint = this.getAiEndpoint();
        if (endpoint) this.runAiPolish(fullText, inputStamp);
      }
    },
    toggleDictation() {
      if (this._listening) {
        this.stopDictation(true);
        return;
      }
      this.stopAudioPlayback();
      const maxS = (window.StudioCore && window.StudioCore.MAX_VOICE_SECONDS) || 7;
      if (this._recAutoStopTimer) clearTimeout(this._recAutoStopTimer);
      if (this._recTickTimer) clearInterval(this._recTickTimer);
      const startMs = Date.now();
      this._recStartedAt = startMs;
      this._recSamples = [];
      this._recAutoStopTimer = setTimeout(() => { if (this._listening) this.stopDictation(true); }, maxS * 1000);
      this._recTickTimer = setInterval(() => {
        if (!this._listening) return;
        const sec = Math.min(maxS, Math.floor((Date.now() - startMs) / 1000));
        const tm = document.getElementById("wbRecTimer");
        if (tm) tm.textContent = `0:${String(sec).padStart(2, "0")} / 0:0${maxS}`;
        const cd = document.getElementById("wbCountdown");
        if (cd) cd.textContent = `Recording 0:${String(sec).padStart(2, "0")} / 0:0${maxS}`;
        if (this._analyser && typeof this._analyser.getByteTimeDomainData === "function") {
          const buf = new Uint8Array(this._analyser.fftSize || 128);
          this._analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) { const d = (buf[i] - 128) / 128; sum += d * d; }
          const rms = Math.sqrt(sum / buf.length);
          /* bak130: _recSamples synced from 24-slot L->R canvas progress */
        }
      }, 180);
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        this._dictStartMs = Date.now();
        this.setMicUI(true);
        this.startWaveform();
        return;
      }
      const ta = document.getElementById("wbTextarea");
      const existing = ta ? String(ta.value || "") : "";
      this._dictBase = existing.length > 0 && !/\s$/.test(existing) ? existing + " " : existing;
      this._dictHadSpeech = false;
      try {
        const rec = new SR();
        rec.lang = navigator.language || "en-US";
        rec.continuous = true;
        rec.interimResults = true;
        rec.onaudiostart = () => { this._speechPulse = Math.max(this._speechPulse, 0.28); };
        rec.onsoundstart = () => { this._speechActive = true; this._speechPulse = Math.max(this._speechPulse, 0.56); };
        rec.onspeechstart = () => { this._speechActive = true; this._speechPulse = Math.max(this._speechPulse, 0.78); };
        rec.onspeechend = () => { this._speechActive = false; };
        rec.onsoundend = () => { this._speechActive = false; };
        rec.onresult = (event) => {
          this._speechActive = true;
          this._speechPulse = 0.92;
          let transcript = "";
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (res && res[0] && res[0].transcript) transcript += res[0].transcript;
          }
          if (transcript.trim()) this._dictHadSpeech = true;
          const combined = (this._dictBase + transcript).slice(0, 168);
          if (ta) ta.value = combined;
          this._isDirty = true;
          this._lastInputMs = Date.now(); this._inputRev = (this._inputRev || 0) + 1;
          if (this.data && typeof this.data === "object") this.data.updatedAt = this._lastInputMs;
          const cnt = document.getElementById("wbCharCount");
          const nextCnt = `${combined.length}/168`;
          if (cnt && cnt.textContent !== nextCnt) cnt.textContent = nextCnt;
          if (this._saveTimer) clearTimeout(this._saveTimer);
          this._saveTimer = setTimeout(() => { this.saveNote(combined); }, 350);
        };
        rec.onerror = (err) => {
          const code = err && err.error ? String(err.error) : "";
          if (code === "no-speech") return;
          if (code === "audio-capture" || code === "aborted" || code === "not-allowed") {
            if (this._mediaStream) {
              this._disableMicProbe = true;
              this.releaseMicStream();
            }
          }
          if (code === "not-allowed" || code === "service-not-allowed") {
            if (typeof showToast === "function") showToast("Microphone access blocked.");
          } else if (code === "audio-capture") {
            if (typeof showToast === "function") showToast("Microphone unavailable.");
          } else if (code === "network") {
            if (typeof showToast === "function") showToast("Dictation network error.");
          }
          this.stopDictation(false);
        };
        rec.onend = () => {
          this._rec = null;
          if (this._mediaRecorder && this._mediaRecorder.state !== "inactive") {
            return;
          }
          if (this._listening) {
            this.stopDictation(true);
            return;
          }
          this.setMicUI(false);
          this.stopWaveform();
        };
        this._rec = rec;
        this._dictStartMs = Date.now();
        this.setMicUI(true);
        rec.start();
        this.startWaveform();
      } catch {
        this.stopDictation(false);
        if (typeof showToast === "function") showToast("Voice dictation couldn't start.");
      }
    },
    clear() {
      this.stopAudioPlayback();
      this.stopDictation(false);
      if (this._saveTimer) { clearTimeout(this._saveTimer); this._saveTimer = null; }
      this._isDirty = false;
      this._lastInputMs = 0;
      if (this.activeKeptId) {
        const oldId = this.activeKeptId;
        this.keptStickies = this.keptStickies.filter(k => k.id !== oldId);
        const wasPinned = this.headerPinnedIds.includes(oldId) || this.bubblePinnedIds.includes(oldId);
        this.headerPinnedIds = this.headerPinnedIds.filter(x => x !== oldId);
        this.bubblePinnedIds = this.bubblePinnedIds.filter(x => x !== oldId);
        if (wasPinned) this.pinsUpdatedAt = Date.now();
        this.recordTombstone(oldId);
        this.activeKeptId = null;
      }
      this.data = { text: "", createdAt: 0, expiresAt: 0, keep: false, updatedAt: Date.now() };
      const ta = document.getElementById("wbTextarea");
      if (ta) ta.value = "";
      this.persist(true);
      this.renderKeptRow();
      this.renderButton();
      this.syncModalUI(true);
    },
    isOpen() {
      const bd = document.getElementById("whiteboardModalBackdrop");
      return Boolean(bd && !bd.classList.contains("hidden"));
    },
    open() {
      this._isDirty = false;
      this.checkExpiry(true);
      if (!this.activeKeptId && typeof this._resolveMatchingKeptId === "function") {
        const matched = this._resolveMatchingKeptId(this.data && this.data.text);
        if (matched) this.activeKeptId = matched;
      }
      this.renderKeptRow();
      this.syncModalUI(true);
      const bd = document.getElementById("whiteboardModalBackdrop");
      if (bd) bd.classList.remove("hidden");
      this.renderButton();
    },
    close() {
      this.stopDictation();
      if (this._saveTimer) { clearTimeout(this._saveTimer); this._saveTimer = null; }
      const ta = document.getElementById("wbTextarea");
      if (ta) {
        const cur = String(ta.value || "").slice(0, this.getMaxChars());
        if (this._isDirty || cur !== String(this.data.text || "")) {
          this.saveNote(cur, this.data.keep);
        }
        this._isDirty = false;
      }
      const bd = document.getElementById("whiteboardModalBackdrop");
      if (bd) bd.classList.add("hidden");
      this.renderButton();
    },
    init() {
      this.load();
      this.renderButton();
      this.renderHeaderStickies();
      this.renderBubbleStickies();
      const dock = document.getElementById("cornerFabDock");
      if (dock) {
        dock.addEventListener("pointerenter", () => {
          if (this._dockTimer) { clearTimeout(this._dockTimer); this._dockTimer = null; }
          dock.classList.add("is-expanded");
        });
        dock.addEventListener("pointerleave", () => {
          if (this._dockTimer) clearTimeout(this._dockTimer);
          this._dockTimer = setTimeout(() => { dock.classList.remove("is-expanded"); }, 180);
        });
      }
      document.getElementById("desktopWhiteboardBtn")?.addEventListener("click", () => this.open());
      document.getElementById("whiteboardModalBackdrop")?.addEventListener("click", (e) => {
        const tgt = e.target;
        if (tgt === e.currentTarget || (tgt && typeof tgt.closest === "function" && !tgt.closest(".go-wb-modal, .wb-modal-card, .studio-wb-pin-floating, #wbKeptRow"))) {
          this.close();
        }
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && this.isOpen()) this.close();
      });
      const ta = document.getElementById("wbTextarea");
      if (ta) {
        ta.addEventListener("input", () => {
          this._isDirty = true;
          this._lastInputMs = Date.now(); this._inputRev = (this._inputRev || 0) + 1;
          if (this.data && typeof this.data === "object") {
            this.data.updatedAt = this._lastInputMs;
          }
          const cnt = document.getElementById("wbCharCount");
          const _maxC = this.getMaxChars();
          if (ta.value.length > _maxC) ta.value = ta.value.slice(0, _maxC);
          if (cnt) cnt.textContent = `${ta.value.length}/${_maxC}`;
          if (this._saveTimer) clearTimeout(this._saveTimer);
          this._saveTimer = setTimeout(() => { this.saveNote(ta.value); }, 350);
        });
      }
      document.getElementById("wbMode2h")?.addEventListener("click", () => this.setTimeframe(2));
      document.getElementById("wbMode12h")?.addEventListener("click", () => this.setTimeframe(12));
      document.getElementById("wbMode24h")?.addEventListener("click", () => this.setTimeframe(24));
      document.getElementById("wbModeKeep")?.addEventListener("click", () => this.setTimeframe("keep"));
      document.getElementById("wbClearBtn")?.addEventListener("click", () => this.clear());
      document.getElementById("wbPinHeaderBtn")?.addEventListener("click", () => this.togglePinHeader());
      document.getElementById("wbPinBubbleBtn")?.addEventListener("click", () => this.togglePinBubble());
      document.getElementById("deskSwapCancelBtn")?.addEventListener("click", () => this.cancelSwapMode());
      document.getElementById("wbMicBtn")?.addEventListener("click", (e) => { e.stopPropagation(); this.toggleDictation(); });
      document.getElementById("wbPhotoBtn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const inp = document.getElementById("wbPhotoInput");
        if (inp) { inp.value = ""; inp.click(); }
      });
      document.getElementById("wbPhotoInput")?.addEventListener("change", async (e) => {
        const file = e.target && e.target.files && e.target.files[0];
        if (!file) return;
        try {
          if (window.StudioCore && typeof window.StudioCore.compressStickyPhoto === "function") {
            const dataUrl = await window.StudioCore.compressStickyPhoto(file, 640, 0.72);
            if (dataUrl) this.attachPhoto(dataUrl);
          }
        } catch (err) {
          this.toastMsg("Could not attach photo.");
        }
      });
      document.getElementById("wbPhotoImg")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const src = this.getPhoto();
        if (!src || !window.StudioCore || typeof window.StudioCore.openPhotoCropModal !== "function") return;
        window.StudioCore.openPhotoCropModal(src, this.data && this.data.photoCrop, (crop) => {
          this.data.photoCrop = crop;
          this.data.updatedAt = Date.now();
          if (this.activeKeptId) {
            const item = this.keptStickies.find((k) => k.id === this.activeKeptId);
            if (item) { item.photoCrop = crop; item.updatedAt = this.data.updatedAt; }
          }
          this.persist(true);
          this.renderKeptRow();
          this.syncModalUI(false);
        });
      });
      document.getElementById("wbPhotoRemoveBtn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        this.removePhoto();
      });
      document.getElementById("wbAudioPlayBtn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleAudioPlayback();
      });
      document.getElementById("wbAudioRemoveBtn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        this.removeAudio();
      });
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          this.renderButton();
          if (this.isOpen()) this.syncModalUI();
        }
      });
      DesktopTicker.add(() => {
        this.renderButton();
        if (this.isOpen()) this.syncModalUI();
      });
    }
  };
  WhiteboardSheet.init();
  window.WhiteboardSheet = WhiteboardSheet;

  /* =====================================================================
   * PinnedStickies — Desktop-only tear-off duplicate wall stickies
   * Positioned with page coordinates (position: absolute) so they scroll
   * naturally with the document while remaining movable and inline-editable.
   * ===================================================================== */
  const PinnedStickies = {
    STORAGE_KEY: "studio_pinned_stickies_v1",
    items: [],
    _saveTimers: {},
    parseTs(v) {
      if (typeof v === "number" && Number.isFinite(v)) return v > 0 ? v : 0;
      if (typeof v === "string" && v.trim()) {
        const n = Number(v);
        if (Number.isFinite(n) && n > 0) return n;
        const p = Date.parse(v);
        if (Number.isFinite(p) && p > 0) return p;
      }
      return 0;
    },
    normalize(arr) {
      if (!Array.isArray(arr)) return [];
      const map = new Map();
      arr.forEach((raw) => {
        if (!raw || typeof raw !== "object") return;
        const id = String(raw.id || "").trim();
        if (!id) return;
        const text = String(raw.text == null ? "" : raw.text).slice(0, 168);
        const x = Number.isFinite(Number(raw.x)) ? Math.max(8, Math.round(Number(raw.x))) : 36;
        const y = Number.isFinite(Number(raw.y)) ? Math.max(8, Math.round(Number(raw.y))) : 120;
        const rotate = Number.isFinite(Number(raw.rotate)) ? Number(raw.rotate) : -0.8;
        const updatedAt = this.parseTs(raw.updatedAt) || Date.now();
        const prev = map.get(id);
        if (!prev || updatedAt >= prev.updatedAt) {
          map.set(id, { id, text, x, y, rotate, updatedAt });
        }
      });
      return Array.from(map.values());
    },
    load() {
      try {
        const raw = localStorage.getItem(this.STORAGE_KEY);
        if (raw) this.items = this.normalize(JSON.parse(raw));
      } catch {}
    },
    persist(scheduleSync = true) {
      try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.items)); } catch {}
      if (typeof state === "object" && state) state.pinnedStickies = this.items.map(i => ({ ...i }));
      if (scheduleSync && typeof DriveSync !== "undefined" && typeof DriveSync.schedulePush === "function") {
        DriveSync.schedulePush();
      }
    },
    getPayload() {
      return this.normalize(this.items);
    },
    mergeRemote(remoteArr, deletedIds) {
      const del = (deletedIds && typeof deletedIds === "object") ? deletedIds : {};
      const isDel = (item) => {
        const dIso = del[item.id];
        if (!dIso) return false;
        const dTs = this.parseTs(dIso);
        return dTs > 0 && item.updatedAt <= dTs;
      };
      const map = new Map();
      this.normalize(remoteArr).forEach((item) => {
        if (!isDel(item)) map.set(item.id, item);
      });
      this.normalize(this.items).forEach((item) => {
        if (isDel(item)) return;
        const prev = map.get(item.id);
        if (!prev || item.updatedAt >= prev.updatedAt) map.set(item.id, item);
      });
      const merged = Array.from(map.values());
      const changed = JSON.stringify(merged) !== JSON.stringify(this.items);
      this.items = merged;
      if (changed) {
        this.persist(false);
        this.render();
      }
      return changed;
    },
    addDuplicate(sourceItem, dropPos) {
      if (!sourceItem) return null;
      const now = Date.now();
      const id = "ps_" + now.toString(36) + "_" + Math.random().toString(36).slice(2, 6);
      const stagger = (this.items.length % 6) * 26;
      const x = (dropPos && Number.isFinite(dropPos.x)) ? Math.max(8, Math.round(dropPos.x)) : Math.round((window.scrollX || 0) + 34 + stagger);
      const y = (dropPos && Number.isFinite(dropPos.y)) ? Math.max(8, Math.round(dropPos.y)) : Math.round((window.scrollY || 0) + 116 + stagger);
      const tilts = [-1.4, 0.9, -0.7, 1.2, -1.0, 0.6];
      const rotate = tilts[this.items.length % tilts.length];
      const newNote = {
        id,
        text: String(sourceItem.text || "").slice(0, 168),
        x,
        y,
        rotate,
        updatedAt: now,
      };
      this.items.push(newNote);
      this.persist(true);
      this.render();
      return newNote;
    },
    remove(id) {
      if (!id) return;
      if (this._saveTimers[id]) { clearTimeout(this._saveTimers[id]); delete this._saveTimers[id]; }
      this.items = this.items.filter(i => i.id !== id);
      if (typeof DriveSync !== "undefined" && typeof DriveSync.recordDeleted === "function") {
        DriveSync.recordDeleted(id);
      } else if (typeof state === "object" && state) {
        if (!state.deletedIds || typeof state.deletedIds !== "object") state.deletedIds = {};
        state.deletedIds[String(id)] = new Date().toISOString();
      }
      this.persist(true);
      this.render();
    },
    render() {
      const layer = document.getElementById("studioPinnedLayer");
      if (!layer) return;
      layer.innerHTML = "";
      this.items.forEach((item) => {
        const el = document.createElement("div");
        el.className = "studio-pinned-note";
        el.setAttribute("data-pinned-id", item.id);
        el.style.left = item.x + "px";
        el.style.top = item.y + "px";
        el.style.setProperty("--pin-rot", item.rotate + "deg");

        const handle = document.createElement("div");
        handle.className = "studio-pinned-handle";
        const grip = document.createElement("span");
        grip.className = "studio-pinned-grip";
        grip.setAttribute("aria-hidden", "true");
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "studio-pinned-close";
        closeBtn.setAttribute("aria-label", "Remove pinned sticky");
        closeBtn.textContent = "×";
        closeBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
        closeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.remove(item.id);
        });
        handle.appendChild(grip);
        handle.appendChild(closeBtn);

        const ta = document.createElement("textarea");
        ta.className = "studio-pinned-text";
        ta.maxLength = 168;
        ta.placeholder = "Pinned note...";
        ta.setAttribute("aria-label", "Pinned sticky note text");
        ta.value = item.text;
        ta.addEventListener("input", () => {
          item.text = String(ta.value || "").slice(0, 168);
          item.updatedAt = Date.now();
          if (this._saveTimers[item.id]) clearTimeout(this._saveTimers[item.id]);
          this._saveTimers[item.id] = setTimeout(() => {
            this.persist(true);
            delete this._saveTimers[item.id];
          }, 300);
        });

        // Smooth movable drag on the top handle
        handle.addEventListener("pointerdown", (e) => {
          if (e.button !== 0 && e.pointerType === "mouse") return;
          e.preventDefault();
          const startX = e.clientX;
          const startY = e.clientY;
          const origX = item.x;
          const origY = item.y;
          el.classList.add("is-dragging");
          const onMove = (ev) => {
            item.x = Math.max(8, Math.round(origX + (ev.clientX - startX)));
            item.y = Math.max(8, Math.round(origY + (ev.clientY - startY)));
            el.style.left = item.x + "px";
            el.style.top = item.y + "px";
          };
          const onUp = () => {
            window.removeEventListener("pointermove", onMove, true);
            window.removeEventListener("pointerup", onUp, true);
            window.removeEventListener("pointercancel", onUp, true);
            el.classList.remove("is-dragging");
            item.updatedAt = Date.now();
            this.persist(true);
          };
          window.addEventListener("pointermove", onMove, true);
          window.addEventListener("pointerup", onUp, true);
          window.addEventListener("pointercancel", onUp, true);
        });

        el.appendChild(handle);
        el.appendChild(ta);
        layer.appendChild(el);
      });
    },
    init() {
      this.load();
      this.render();
    }
  };
  PinnedStickies.init();

    DropSync.init();
    initDesktopTimelineEditor();
    NewsTicker.init();
    if (forceBubble || state.startAsBubble) {
      enterBubbleMode(true);
    }
    setInterval(renderBanner, 1000);
  }

  /* ---------------- Apple-Style Sliding Capsule Thumb Sync ---------------- */
  function initSlidingSegmentedControls() {
    const groups = document.querySelectorAll(".segmented");
    const syncGroup = (group) => {
      if (!group) return;
      let slider = group.querySelector(":scope > .seg-slider");
      if (!slider) {
        slider = document.createElement("span");
        slider.className = "seg-slider";
        slider.setAttribute("aria-hidden", "true");
        group.insertBefore(slider, group.firstChild);
      }
      const active = group.querySelector(":scope > button.active");
      if (!active || group.offsetParent === null) {
        slider.classList.remove("is-ready");
        return;
      }
      const left = active.offsetLeft;
      const width = active.offsetWidth;
      const height = active.offsetHeight;
      slider.style.width = `${width}px`;
      slider.style.height = `${height}px`;
      slider.style.top = `${active.offsetTop}px`;
      slider.style.transform = `translateX(${left}px)`;
      slider.classList.add("is-ready");
    };

    const syncAll = () => groups.forEach(syncGroup);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => requestAnimationFrame(syncAll)) : null;

    groups.forEach(group => {
      syncGroup(group);
      const mo = new MutationObserver(() => requestAnimationFrame(() => syncGroup(group)));
      mo.observe(group, { attributes: true, subtree: true, characterData: true, childList: true, attributeFilter: ["class"] });
      group.addEventListener("click", () => requestAnimationFrame(() => syncGroup(group)));
      if (ro) ro.observe(group);
    });

    window.addEventListener("resize", syncAll);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => requestAnimationFrame(syncAll));
    }
    const modalMo = new MutationObserver(() => requestAnimationFrame(syncAll));
    document.querySelectorAll(".modal-backdrop").forEach(m => {
      modalMo.observe(m, { attributes: true, attributeFilter: ["class"] });
    });
    setTimeout(syncAll, 60);
  }

  // bak132: Ensure newly added built-in apps (audio, clip, sticky) exist in saved state.appTiles
  function ensureBak132Apps() {
    if (!Array.isArray(state.appTiles)) state.appTiles = makeDefaultAppTiles();
    const defaults = makeDefaultAppTiles();
    let added = false;
    ["audio", "clip", "sticky"].forEach(id => {
      if (!state.appTiles.some(t => t && (t.id === id || t.widgetId === id))) {
        const d = defaults.find(x => x.id === id);
        if (d) { state.appTiles.push(d); added = true; }
      }
    });
    if (added) saveState();
  }

  // bak132: Zero-stream Web Audio API 3-channel mixer + Soft Chime synergy
  const AudioEngine = {
    KEY: "studio_audio_mixer_v1",
    settings: { brown: 0.55, rain: 0.30, hum: 0.18, playing: false, softChime: true },
    ctx: null,
    masterGain: null,
    channels: null,
    load() {
      try {
        const raw = localStorage.getItem(this.KEY);
        if (raw) {
          const p = JSON.parse(raw);
          if (p && typeof p === "object") {
            this.settings = {
              brown: Math.max(0, Math.min(1, Number(p.brown ?? 0.55))),
              rain: Math.max(0, Math.min(1, Number(p.rain ?? 0.30))),
              hum: Math.max(0, Math.min(1, Number(p.hum ?? 0.18))),
              playing: false,
              softChime: p.softChime !== false
            };
          }
        }
      } catch {}
    },
    save() {
      try {
        localStorage.setItem(this.KEY, JSON.stringify({
          brown: this.settings.brown,
          rain: this.settings.rain,
          hum: this.settings.hum,
          softChime: this.settings.softChime
        }));
      } catch {}
    },
    ensureContext() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.0;
        this.masterGain.connect(this.ctx.destination);

        // Brown noise buffer (2s loop)
        const bufSize = this.ctx.sampleRate * 2;
        const brownBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const bd = brownBuf.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufSize; i++) {
          const white = Math.random() * 2 - 1;
          bd[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = bd[i];
          bd[i] *= 2.4;
        }
        const brownSrc = this.ctx.createBufferSource();
        brownSrc.buffer = brownBuf;
        brownSrc.loop = true;
        const brownGain = this.ctx.createGain();
        brownGain.gain.value = this.settings.brown;
        brownSrc.connect(brownGain).connect(this.masterGain);
        brownSrc.start();

        // Soft rain (band-passed white noise)
        const rainBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const rd = rainBuf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) rd[i] = (Math.random() * 2 - 1) * 0.6;
        const rainSrc = this.ctx.createBufferSource();
        rainSrc.buffer = rainBuf;
        rainSrc.loop = true;
        const rainFilter = this.ctx.createBiquadFilter();
        rainFilter.type = "bandpass";
        rainFilter.frequency.value = 1350;
        rainFilter.Q.value = 0.55;
        const rainGain = this.ctx.createGain();
        rainGain.gain.value = this.settings.rain * 0.55;
        rainSrc.connect(rainFilter).connect(rainGain).connect(this.masterGain);
        rainSrc.start();

        // Warm hum (gentle low harmonic sine)
        const humOsc = this.ctx.createOscillator();
        humOsc.type = "sine";
        humOsc.frequency.value = 92;
        const humGain = this.ctx.createGain();
        humGain.gain.value = this.settings.hum * 0.16;
        humOsc.connect(humGain).connect(this.masterGain);
        humOsc.start();

        this.channels = { brownGain, rainGain, humGain };
      }
      return this.ctx;
    },
    setLevel(ch, val) {
      const v = Math.max(0, Math.min(1, Number(val)));
      this.settings[ch] = v;
      if (this.channels && this.ctx) {
        const t = this.ctx.currentTime;
        if (ch === "brown") this.channels.brownGain.gain.setTargetAtTime(v, t, 0.05);
        if (ch === "rain") this.channels.rainGain.gain.setTargetAtTime(v * 0.55, t, 0.05);
        if (ch === "hum") this.channels.humGain.gain.setTargetAtTime(v * 0.16, t, 0.05);
      }
      this.save();
    },
    async togglePlay() {
      if (this.settings.playing) {
        this.stop();
      } else {
        const ctx = this.ensureContext();
        if (!ctx) return;
        if (ctx.state === "suspended") await ctx.resume();
        this.masterGain.gain.setTargetAtTime(0.65, ctx.currentTime, 0.12);
        this.settings.playing = true;
      }
      if (typeof MagneticRail !== "undefined") MagneticRail.renderAll();
    },
    stop() {
      this.settings.playing = false;
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.08);
        setTimeout(() => {
          if (!this.settings.playing && this.ctx && this.ctx.state === "running") {
            this.ctx.suspend().catch(() => {});
          }
        }, 260);
      }
    },
    async playSoftChime() {
      try {
        const ctx = this.ensureContext();
        if (!ctx) return;
        if (ctx.state === "suspended") await ctx.resume();
        const now = ctx.currentTime + 0.02;
        [392.0, 523.25, 659.25].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          const t0 = now + i * 0.18;
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.exponentialRampToValueAtTime(0.11, t0 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.45);
          osc.connect(gain).connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 1.55);
        });
      } catch {}
    },
    renderInto(container) {
      if (!container) return;
      const paired = typeof MagneticRail !== "undefined" && MagneticRail.isPairedAudioTimer();
      const s = this.settings;
      container.innerHTML = `<div class="peg-audio-widget">
        <div class="peg-audio-top">
          <button type="button" class="btn-sm ${s.playing ? "btn-accent" : "btn-util"}" data-audio-toggle="1">${s.playing ? "Mute" : "Play"}</button>
          <span class="peg-audio-status">${s.playing ? "Playing local synth" : "Idle · 0 stream"}</span>
        </div>
        <div class="peg-audio-faders">
          <label class="peg-fader"><span>Brown</span><input type="range" min="0" max="100" value="${Math.round(s.brown * 100)}" data-audio-fader="brown" aria-label="Brown noise volume"><span class="peg-fader-val">${Math.round(s.brown * 100)}%</span></label>
          <label class="peg-fader"><span>Rain</span><input type="range" min="0" max="100" value="${Math.round(s.rain * 100)}" data-audio-fader="rain" aria-label="Soft rain volume"><span class="peg-fader-val">${Math.round(s.rain * 100)}%</span></label>
          <label class="peg-fader"><span>Hum</span><input type="range" min="0" max="100" value="${Math.round(s.hum * 100)}" data-audio-fader="hum" aria-label="Warm hum volume"><span class="peg-fader-val">${Math.round(s.hum * 100)}%</span></label>
        </div>
        ${paired ? `<div class="peg-soft-chime-row">
          <label class="peg-chime-toggle"><input type="checkbox" data-audio-softchime="1" ${s.softChime ? "checked" : ""}><span>Soft Chime at 00:00</span></label>
          <button type="button" class="peg-mini-link" data-audio-previewchime="1">Test</button>
        </div>` : ""}
      </div>`;
    }
  };

  // bak132: Clip (Clipboard + Auto Hex Palette Builder + Magnetic Rail Palettes + Turn-into-Sticky)
  const ClipPaletteStore = {
    KEY: "studio_clip_palettes_v1",
    data: { draft: "", snippets: [], palettes: [], pinnedPaletteIds: [], palName: "" },
    load() {
      try {
        const raw = localStorage.getItem(this.KEY);
        if (raw) {
          const p = JSON.parse(raw);
          if (p && typeof p === "object") {
            this.data = {
              draft: typeof p.draft === "string" ? p.draft : "",
              snippets: Array.isArray(p.snippets) ? p.snippets.slice(0, 12) : [],
              palettes: Array.isArray(p.palettes) ? p.palettes.slice(0, 20) : [],
              pinnedPaletteIds: Array.isArray(p.pinnedPaletteIds) ? p.pinnedPaletteIds : [],
              palName: ""
            };
          }
        }
      } catch {}
    },
    save() {
      try {
        localStorage.setItem(this.KEY, JSON.stringify({
          draft: this.data.draft,
          snippets: this.data.snippets,
          palettes: this.data.palettes,
          pinnedPaletteIds: this.data.pinnedPaletteIds
        }));
      } catch {}
    },
    extractHexes(text) {
      const m = String(text || "").match(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g) || [];
      const seen = new Set();
      const out = [];
      m.forEach(h => {
        const norm = h.length === 4
          ? ("#" + h[1]+h[1]+h[2]+h[2]+h[3]+h[3]).toUpperCase()
          : h.toUpperCase();
        if (!seen.has(norm)) { seen.add(norm); out.push(norm); }
      });
      return out.slice(0, 8);
    },
    addSnippet(text) {
      const clean = String(text || "").trim();
      if (!clean) return;
      this.data.snippets = [
        { id: "sn_" + Date.now(), text: clean, ts: Date.now() },
        ...this.data.snippets.filter(s => s.text !== clean)
      ].slice(0, 8);
      this.data.draft = "";
      this.save();
    },
    deleteSnippet(id) {
      this.data.snippets = this.data.snippets.filter(s => s.id !== id);
      this.save();
    },
    savePaletteFromHexes(hexes, name, pinNow = true) {
      if (!Array.isArray(hexes) || !hexes.length) return null;
      const cleanName = String(name || "").trim() || `Palette ${this.data.palettes.length + 1}`;
      const id = "pal_" + Date.now();
      const pal = { id, name: cleanName.slice(0, 24), colors: hexes.slice(0, 8) };
      this.data.palettes.unshift(pal);
      if (pinNow && !this.data.pinnedPaletteIds.includes(id)) {
        this.data.pinnedPaletteIds.push(id);
        const tok = `palette:${id}`;
        if (typeof DeskLayout !== "undefined" && !DeskLayout.data.railOrder.includes(tok)) {
          DeskLayout.data.railOrder.push(tok);
          DeskLayout.save(true);
        }
      }
      this.save();
      if (typeof MagneticRail !== "undefined") MagneticRail.render();
      return pal;
    },
    togglePinPalette(id) {
      const i = this.data.pinnedPaletteIds.indexOf(id);
      if (i >= 0) {
        this.data.pinnedPaletteIds.splice(i, 1);
      } else {
        this.data.pinnedPaletteIds.push(id);
        const tok = `palette:${id}`;
        if (typeof DeskLayout !== "undefined" && !DeskLayout.data.railOrder.includes(tok)) {
          DeskLayout.data.railOrder.push(tok);
          DeskLayout.save(true);
        }
      }
      this.save();
      if (typeof MagneticRail !== "undefined") MagneticRail.render();
    },
    turnIntoSticky(text, durHours = 2, keep = false) {
      const clean = String(text || "").trim().slice(0, 168);
      const wb = window.WhiteboardSheet; if (!clean || !wb) return false;
      const now = Date.now();
      const newId = "ks_" + now + "_" + Math.random().toString(36).slice(2, 6);
      const isKeep = Boolean(keep);
      const dur = isKeep ? 0 : (Number(durHours) || 2);
      const item = {
        id: newId,
        text: clean,
        createdAt: now,
        updatedAt: now,
        keep: isKeep,
        durationHours: dur,
        expiresAt: isKeep ? null : now + dur * 3600000
      };
      if (!Array.isArray(wb.keptStickies)) wb.keptStickies = [];
      wb.keptStickies.unshift(item);
      if (window.StudioCore && typeof window.StudioCore.normalizeKeptStickies === "function") {
        wb.keptStickies = window.StudioCore.normalizeKeptStickies(wb.keptStickies);
      }
      if (!Array.isArray(wb.headerPinnedIds)) wb.headerPinnedIds = [];
      wb.headerPinnedIds = [newId, ...wb.headerPinnedIds.filter(x => x !== newId)].slice(0, 3);
      wb.bubblePinnedIds = wb.headerPinnedIds.slice();
      wb.pinsUpdatedAt = now;
      wb.persist(true);
      if (typeof wb.renderKeptRow === "function") wb.renderKeptRow();
      else if (typeof wb.renderHeaderStickies === "function") wb.renderHeaderStickies();
      return true;
    },
    copyText(txt, btnEl) {
      try { navigator.clipboard.writeText(txt).catch(() => {}); } catch {}
      if (btnEl) {
        const prev = btnEl.textContent;
        btnEl.textContent = "Copied";
        setTimeout(() => { btnEl.textContent = prev; }, 900);
      }
    },
    renderSwatchesHtml(hexes) {
      if (!hexes.length) return "";
      return `<div class="peg-hex-strip" role="list" aria-label="Detected hex colors">
        ${hexes.map(h => `<button type="button" class="peg-hex-chip" data-copy-hex="${escapeHtml(h)}" aria-label="Copy ${escapeHtml(h)}"><span class="peg-hex-dot" style="background:${escapeHtml(h)};"></span><span class="peg-hex-code">${escapeHtml(h)}</span></button>`).join("")}
      </div>`;
    },
    renderInto(container) {
      if (!container) return;
      const hexes = this.extractHexes(this.data.draft);
      const snips = this.data.snippets.slice(0, 4);
      const pals = this.data.palettes.slice(0, 3);
      container.innerHTML = `<div class="peg-clip-widget">
        <textarea class="peg-clip-input" id="clipDraftInput" data-clip-draft="1" rows="2" placeholder="Paste text, URL, or #FFB100 #2D7DD2 hex codes…" aria-label="Clipboard and hex input">${escapeHtml(this.data.draft)}</textarea>
        ${hexes.length ? `<div class="peg-clip-pal-detect">
          ${this.renderSwatchesHtml(hexes)}
          <div class="peg-clip-pal-actions">
            <input type="text" class="peg-pal-name-input" data-pal-name="1" maxlength="24" placeholder="Palette name" value="${escapeHtml(this.data.palName)}" aria-label="Palette name">
            <button type="button" class="btn-accent btn-sm" data-save-palette="1">Save Palette</button>
          </div>
        </div>` : ""}
        <div class="peg-clip-actions">
          <button type="button" class="btn-util btn-sm" data-clip-save="1">Hold</button>
          <button type="button" class="btn-util btn-sm" data-clip-to-sticky="1">→ Sticky (2h)</button>
        </div>
        ${snips.length ? `<div class="peg-clip-list">${snips.map(s => `<div class="peg-clip-row">
          <span class="peg-clip-row-text">${escapeHtml(s.text)}</span>
          <div class="peg-clip-row-btns">
            <button type="button" class="peg-mini-link" data-copy-snippet="${escapeHtml(s.text)}">Copy</button>
            <button type="button" class="peg-mini-link" data-snippet-to-sticky="${escapeHtml(s.text)}">→ Sticky</button>
            <button type="button" class="peg-mini-link" data-del-snippet="${escapeHtml(s.id)}">×</button>
          </div>
        </div>`).join("")}</div>` : ""}
        ${pals.length ? `<div class="peg-saved-pals">${pals.map(p => {
          const isPin = this.data.pinnedPaletteIds.includes(p.id);
          return `<div class="peg-saved-pal-row">
            <span class="peg-saved-pal-name">${escapeHtml(p.name)}</span>
            <span class="peg-saved-pal-dots">${p.colors.slice(0, 6).map(c => `<span style="background:${escapeHtml(c)};"></span>`).join("")}</span>
            <button type="button" class="peg-mini-link ${isPin ? "is-active" : ""}" data-pin-palette="${escapeHtml(p.id)}">${isPin ? "Pinned" : "Pin"}</button>
          </div>`;
        }).join("")}</div>` : ""}
      </div>`;
    }
  };

  // bak132: Dockable Sticky Composer (and unified Sticky+Clip mode when paired!)
  const StickyComposer = {
    draft: "",
    durHours: 2,
    keep: false,
    renderInto(container) {
      if (!container) return;
      const len = this.draft.length;
      container.innerHTML = `<div class="peg-sticky-widget">
        <textarea class="peg-sticky-ta" data-sticky-draft="1" maxlength="168" rows="2" placeholder="Write a quick sticky note…" aria-label="Sticky note text">${escapeHtml(this.draft)}</textarea>
        <div class="peg-sticky-meta-row">
          <div class="peg-dur-pills" role="group" aria-label="Sticky duration">
            ${[2, 12, 24].map(h => `<button type="button" class="peg-dur-pill ${!this.keep && this.durHours === h ? "active" : ""}" data-sticky-dur="${h}">${h}h</button>`).join("")}
            <button type="button" class="peg-dur-pill ${this.keep ? "active" : ""}" data-sticky-keep="1">Keep</button>
          </div>
          <span class="peg-char-count">${len}/168</span>
        </div>
        <div class="peg-sticky-actions">
          <button type="button" class="btn-accent btn-sm" data-sticky-save-pin="1">Save &amp; Pin</button>
          <button type="button" class="btn-util btn-sm" data-sticky-open-editor="1">Photo / Voice ↗</button>
        </div>
      </div>`;
    },
    renderUnified(container) {
      if (!container) return;
      const text = ClipPaletteStore.data.draft || this.draft || "";
      const hexes = ClipPaletteStore.extractHexes(text);
      const snips = ClipPaletteStore.data.snippets.slice(0, 4);
      container.innerHTML = `<div class="peg-unified-head">
        <div class="slot-label-group">
          <span class="peg-pair-dot" aria-hidden="true"></span>
          <span class="slot-widget-name">Sticky + Clip</span>
          <span class="peg-unified-badge">Merged</span>
        </div>
        <div class="peg-slot-actions">
          <button type="button" class="slot-swap-trigger" data-target-slot="1" aria-label="Swap Slot 1 app">Swap 1</button>
          <button type="button" class="slot-swap-trigger" data-target-slot="2" aria-label="Swap Slot 2 app">Swap 2</button>
        </div>
      </div>
      <textarea class="peg-unified-ta" data-unified-draft="1" maxlength="168" rows="4" placeholder="Write a sticky note, paste clipboard snippets, or drop #FFB100 #2D7DD2 hex codes…" aria-label="Unified Sticky and Clipboard text">${escapeHtml(text)}</textarea>
      <div class="peg-sticky-meta-row">
        <div class="peg-dur-pills" role="group" aria-label="Sticky duration">
          ${[2, 12, 24].map(h => `<button type="button" class="peg-dur-pill ${!this.keep && this.durHours === h ? "active" : ""}" data-sticky-dur="${h}">${h}h</button>`).join("")}
          <button type="button" class="peg-dur-pill ${this.keep ? "active" : ""}" data-sticky-keep="1">Keep</button>
        </div>
        <span class="peg-char-count">${text.length}/168</span>
      </div>
      ${hexes.length ? `<div class="peg-clip-pal-detect">
        ${ClipPaletteStore.renderSwatchesHtml(hexes)}
        <div class="peg-clip-pal-actions">
          <input type="text" class="peg-pal-name-input" data-pal-name="1" maxlength="24" placeholder="Palette name" value="${escapeHtml(ClipPaletteStore.data.palName)}" aria-label="Palette name">
          <button type="button" class="btn-accent btn-sm" data-save-palette="1">Save &amp; Pin Palette</button>
        </div>
      </div>` : ""}
      <div class="peg-unified-actions">
        <button type="button" class="btn-accent btn-sm" data-unified-save-sticky="1">Save &amp; Pin Sticky</button>
        <button type="button" class="btn-util btn-sm" data-clip-save="1">Hold Snippet</button>
        <button type="button" class="btn-util btn-sm" data-sticky-open-editor="1">Photo / Voice ↗</button>
      </div>
      ${snips.length ? `<div class="peg-clip-list peg-unified-snips">${snips.map(s => `<div class="peg-clip-row">
        <span class="peg-clip-row-text">${escapeHtml(s.text)}</span>
        <div class="peg-clip-row-btns">
          <button type="button" class="peg-mini-link" data-use-snippet="${escapeHtml(s.text)}">Use</button>
          <button type="button" class="peg-mini-link" data-copy-snippet="${escapeHtml(s.text)}">Copy</button>
          <button type="button" class="peg-mini-link" data-del-snippet="${escapeHtml(s.id)}">×</button>
        </div>
      </div>`).join("")}</div>` : ""}`;
    }
  };

  // bak131: Command Horizon Hybrid — DeskLayout + MagneticRail (2 active slots, draggable rail, smart swap-back)
  const DeskLayout = {
    KEY: "studio_desk_layout_v1",
    data: {
      swapCols: false,
      swapMiddle: false,
      slot1AppId: "timer",
      slot2AppId: "",
      pinnedRailAppIds: ["drop", "pdf"],
      railOrder: [],
      updatedAt: 0
    },
    normalize(p) {
      const base = p && typeof p === "object" ? p : {};
      const pinned = Array.isArray(base.pinnedRailAppIds)
        ? Array.from(new Set(base.pinnedRailAppIds.filter(x => typeof x === "string" && x.trim()).map(x => x.trim())))
        : ["drop", "pdf"];
      const order = Array.isArray(base.railOrder)
        ? Array.from(new Set(base.railOrder.filter(x => typeof x === "string" && (x.startsWith("sticky:") || x.startsWith("app:") || x.startsWith("palette:")))))
        : [];
      return {
        swapCols: Boolean(base.swapCols),
        swapMiddle: Boolean(base.swapMiddle),
        slot1AppId: typeof base.slot1AppId === "string" ? base.slot1AppId : (state.activeWidget || "timer"),
        slot2AppId: typeof base.slot2AppId === "string" ? base.slot2AppId : "",
        pinnedRailAppIds: pinned,
        railOrder: order,
        updatedAt: Number(base.updatedAt) || 0,
      };
    },
    load() {
      try {
        const raw = localStorage.getItem(this.KEY);
        if (raw) {
          this.data = this.normalize(JSON.parse(raw));
        } else {
          this.data.slot1AppId = state.activeWidget || "timer";
        }
      } catch {}
      this.apply();
    },
    save(scheduleSync = true) {
      this.data.updatedAt = Date.now();
      try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch {}
      this.apply();
      if (scheduleSync && typeof DriveSync !== "undefined" && typeof DriveSync.schedulePush === "function") {
        DriveSync.schedulePush();
      }
    },
    getPayload() {
      return {
        swapCols: Boolean(this.data.swapCols),
        swapMiddle: Boolean(this.data.swapMiddle),
        slot1AppId: String(this.data.slot1AppId || ""),
        slot2AppId: String(this.data.slot2AppId || ""),
        pinnedRailAppIds: Array.isArray(this.data.pinnedRailAppIds) ? this.data.pinnedRailAppIds.slice() : [],
        railOrder: Array.isArray(this.data.railOrder) ? this.data.railOrder.slice() : [],
        updatedAt: Number(this.data.updatedAt) || 0
      };
    },
    mergeRemote(rem) {
      if (!rem || typeof rem !== "object") return;
      const rTs = Number(rem.updatedAt) || 0;
      if (rTs > (Number(this.data.updatedAt) || 0)) {
        this.data = this.normalize(rem);
        try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch {}
        this.apply();
        if (typeof MagneticRail !== "undefined") MagneticRail.renderAll();
      }
    },
    apply() {
      const root = document.documentElement;
      root.classList.toggle("desk-swap-cols", Boolean(this.data.swapCols));
      root.classList.toggle("desk-swap-middle", Boolean(this.data.swapMiddle));
    },
    setArranging(on) {
      const active = Boolean(on);
      document.documentElement.classList.toggle("is-desk-arranging", active);
      const bar = document.getElementById("deskArrangeBar");
      const btn = document.getElementById("btnDeskArrange");
      if (bar) bar.classList.toggle("hidden", !active);
      if (btn) {
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        btn.classList.toggle("is-active", active);
      }
    },
    init() {
      this.load();
      const btn = document.getElementById("btnDeskArrange");
      const done = document.getElementById("btnDeskArrangeDone");
      const swapCols = document.getElementById("btnDeskSwapCols");
      const swapMid = document.getElementById("btnDeskSwapMiddle");
      const reset = document.getElementById("btnDeskResetLayout");
      if (btn) btn.addEventListener("click", () => this.setArranging(!document.documentElement.classList.contains("is-desk-arranging")));
      if (done) done.addEventListener("click", () => this.setArranging(false));
      if (swapCols) swapCols.addEventListener("click", () => { this.data.swapCols = !this.data.swapCols; this.save(true); });
      if (swapMid) swapMid.addEventListener("click", () => { this.data.swapMiddle = !this.data.swapMiddle; this.save(true); });
      if (reset) reset.addEventListener("click", () => { this.data.swapCols = false; this.data.swapMiddle = false; this.save(true); });
      const pinQuick = document.getElementById("btnDeskOpenStickyPin");
      if (pinQuick) pinQuick.addEventListener("click", () => {
        if (window.WhiteboardSheet && typeof window.WhiteboardSheet.open === "function") {
          window.WhiteboardSheet.open();
        }
      });
      MagneticRail.init();
    }
  };

  const MagneticRail = {
    targetSlot: 1,
    _dragToken: null,
    _eventsBound: false,

    findTile(idOrWidget) {
      if (!idOrWidget || idOrWidget === "__empty__") return null;
      const tiles = Array.isArray(state.appTiles) ? state.appTiles : [];
      return tiles.find(t => t.id === idOrWidget || t.widgetId === idOrWidget) || null;
    },

    canonicalAppId(idOrWidget) {
      const tile = this.findTile(idOrWidget);
      if (tile) return tile.widgetId || tile.id;
      return WIDGET_META[idOrWidget] ? idOrWidget : String(idOrWidget || "");
    },

    isAppPinned(idOrWidget) {
      if (!idOrWidget || idOrWidget === "__empty__") return false;
      const tile = this.findTile(idOrWidget);
      const pins = DeskLayout.data.pinnedRailAppIds || [];
      return pins.includes(idOrWidget) || Boolean(tile && (pins.includes(tile.id) || (tile.widgetId && pins.includes(tile.widgetId))));
    },

    isAppActiveInAnySlot(idOrWidget) {
      const key = this.canonicalAppId(idOrWidget);
      const s1 = DeskLayout.data.slot1AppId === "__empty__" ? "" : this.canonicalAppId(DeskLayout.data.slot1AppId || state.activeWidget);
      const s2 = this.canonicalAppId(DeskLayout.data.slot2AppId || "");
      return Boolean(key && (key === s1 || key === s2));
    },

    setTargetSlot(slotNum) {
      this.targetSlot = slotNum === 2 ? 2 : 1;
      const pill = document.getElementById("appsDrawerTargetPill");
      if (pill) pill.textContent = `Swap into Slot ${this.targetSlot}`;
      const t1 = document.getElementById("drawerTargetSlot1");
      const t2 = document.getElementById("drawerTargetSlot2");
      if (t1) t1.classList.toggle("active", this.targetSlot === 1);
      if (t2) t2.classList.toggle("active", this.targetSlot === 2);
    },

    openAppsDrawer(slotNum) {
      this.setTargetSlot(slotNum || this.targetSlot || 1);
      renderToolsDock();
      openModal("appsDrawerModal");
    },

    loadIntoTargetSlot(appIdOrWidget) {
      const tile = this.findTile(appIdOrWidget);
      const key = this.canonicalAppId(appIdOrWidget);
      const slotNum = this.targetSlot === 2 ? 2 : 1;
      // Built-in widgets work natively in Slot 1; custom apps or secondary widgets can live in Slot 2
      if (slotNum === 1 && !WIDGET_META[key]) {
        // Put non-widget custom apps into Slot 2 automatically if Slot 1 was targeted
        this.setSlotApp(2, key, true);
      } else {
        this.setSlotApp(slotNum, key, true);
      }
      if (tile && !WIDGET_META[key] && slotNum === 1) {
        this.setTargetSlot(2);
      }
    },

    setSlotApp(slotNum, appIdOrWidget, persist = true) {
      const key = this.canonicalAppId(appIdOrWidget);
      if (!key) return;
      const s1Cur = DeskLayout.data.slot1AppId === "__empty__" ? "" : this.canonicalAppId(DeskLayout.data.slot1AppId || state.activeWidget);
      const s2Cur = this.canonicalAppId(DeskLayout.data.slot2AppId || "");

      if (slotNum === 1) {
        if (!WIDGET_META[key]) {
          // Slot 1 hosts built-in interactive widgets; fallback to Slot 2 for custom URL apps
          this.setSlotApp(2, key, persist);
          return;
        }
        if (s2Cur === key) {
          // Swap Slot 1 & Slot 2 cleanly
          DeskLayout.data.slot2AppId = s1Cur && s1Cur !== key ? s1Cur : "";
        }
        DeskLayout.data.slot1AppId = key;
        state.activeWidget = key;
        saveState();
      } else {
        if (s1Cur === key) {
          // Swap Slot 2 & Slot 1 cleanly
          if (WIDGET_META[s2Cur]) {
            DeskLayout.data.slot1AppId = s2Cur;
            state.activeWidget = s2Cur;
            saveState();
          } else {
            DeskLayout.data.slot1AppId = "__empty__";
          }
        }
        DeskLayout.data.slot2AppId = key;
      }

      // Smart swap-back rule: outgoing app stays in pinnedRailAppIds if pinned, so render() automatically returns it to the magnetic rail!
      if (persist) DeskLayout.save(true);
      this.renderAll();
    },

    clearSlot(slotNum) {
      if (slotNum === 1) {
        DeskLayout.data.slot1AppId = "__empty__";
      } else {
        DeskLayout.data.slot2AppId = "";
      }
      DeskLayout.save(true);
      this.renderAll();
    },

    togglePinApp(appIdOrWidget) {
      const key = this.canonicalAppId(appIdOrWidget);
      if (!key) return;
      const pins = Array.isArray(DeskLayout.data.pinnedRailAppIds) ? DeskLayout.data.pinnedRailAppIds.slice() : [];
      const idx = pins.findIndex(x => this.canonicalAppId(x) === key);
      if (idx >= 0) {
        pins.splice(idx, 1);
      } else {
        pins.push(key);
        const tok = `app:${key}`;
        if (!DeskLayout.data.railOrder.includes(tok)) DeskLayout.data.railOrder.push(tok);
      }
      DeskLayout.data.pinnedRailAppIds = pins;
      DeskLayout.save(true);
      this.renderAll();
    },

    renderSlot2() {
      const slot = document.getElementById("secondaryWidgetSlot");
      const nameEl = document.getElementById("slot2WidgetName");
      const bodyEl = document.getElementById("slot2Body");
      const clearBtn = document.getElementById("btnClearSlot2");
      if (!slot || !nameEl || !bodyEl) return;

      const appId = DeskLayout.data.slot2AppId || "";
      slot.dataset.slotApp = appId;
      if (!appId) {
        nameEl.textContent = "Open slot";
        if (clearBtn) clearBtn.classList.add("hidden");
        slot.classList.add("is-slot-empty");
        bodyEl.innerHTML = `<div class="peg-slot-empty" data-open-swap="2" role="button" tabindex="0" aria-label="Choose an app for Slot 2">
          <span class="peg-slot-plus" aria-hidden="true">+</span>
        </div>`;
        return;
      }

      slot.classList.remove("is-slot-empty");
      if (clearBtn) clearBtn.classList.remove("hidden");
      const tile = this.findTile(appId);
      const wMeta = WIDGET_META[appId];
      const displayName = (wMeta && wMeta.label) || (tile && tile.name) || appId;
      const color = (tile && tile.color) || (wMeta ? "#2D7DD2" : "#34D1BF");
      nameEl.textContent = displayName;

      if (appId === "audio" && typeof AudioEngine !== "undefined") {
        AudioEngine.renderInto(bodyEl);
        return;
      }
      if (appId === "clip" && typeof ClipPaletteStore !== "undefined") {
        ClipPaletteStore.renderInto(bodyEl);
        return;
      }
      if (appId === "sticky" && typeof StickyComposer !== "undefined") {
        StickyComposer.renderInto(bodyEl);
        return;
      }
      if (wMeta) {
        let detail = "Quick module docked";
        if (appId === "timer") {
          const disp = document.getElementById("timerDisplay");
          detail = `Focus timer · ${disp ? disp.textContent : "25:00"}`;
        } else if (appId === "schedule") {
          const now = new Date();
          const minsNow = now.getHours() * 60 + now.getMinutes();
          const next = (buildDayBlocks(now) || []).find(b => b.endMin > minsNow && !b.title.includes("Sleep"));
          detail = next ? `${next.title} (${next.range})` : "No remaining blocks today";
        } else if (appId === "pdf") {
          const count = (typeof convState !== "undefined" && Array.isArray(convState.sheets)) ? convState.sheets.length : 0;
          detail = `${count} page${count === 1 ? "" : "s"} queued · PDF / CBZ / ZIP`;
        } else if (appId === "drop") {
          const dc = (typeof DropSync !== "undefined") ? DropSync.visibleFiles().length : 0;
          detail = `${dc} file${dc === 1 ? "" : "s"} in STUDIO Drop`;
        } else if (appId === "backup") {
          detail = state.lastBackupAt ? `Last backup: ${state.lastBackupAt}` : "Export or import prep.json";
        } else if (appId === "boot") {
          detail = state.startAsBubble ? "Launches as Bubble" : "Launches Full Dashboard";
        }
        bodyEl.innerHTML = `<div class="peg-slot2-active" style="--block-color:${escapeHtml(color)};">
          <div class="peg-slot2-detail">${escapeHtml(detail)}</div>
          <div class="peg-slot2-actions">
            <button type="button" class="btn-accent btn-sm" data-slot2-promote="${escapeHtml(appId)}">Use in Slot 1</button>
            <button type="button" class="btn-util btn-sm" data-slot2-launch="${escapeHtml(appId)}">Open ↗</button>
          </div>
        </div>`;
      } else {
        const desc = (tile && tile.desc) ? tile.desc : (tile && tile.url ? tile.url : "Custom app module");
        bodyEl.innerHTML = `<div class="peg-slot2-active" style="--block-color:${escapeHtml(color)};">
          <div class="peg-slot2-detail">${escapeHtml(desc)}</div>
          <div class="peg-slot2-actions">
            <button type="button" class="btn-accent btn-sm" data-slot2-launch="${escapeHtml(appId)}">Launch ↗</button>
            <button type="button" class="btn-util btn-sm" data-open-swap="2">Swap</button>
          </div>
        </div>`;
      }
    },

    render() {
      const appsHost = document.getElementById("magneticRailItems");
      const stickyHost = document.getElementById("desktopHeaderStickies");
      const track = document.getElementById("magneticRailTrack");
      if (!appsHost || !track) return;

      // Render pinned apps NOT currently occupying Slot 1 or Slot 2
      const pins = Array.isArray(DeskLayout.data.pinnedRailAppIds) ? DeskLayout.data.pinnedRailAppIds : [];
      const restingPins = [];
      const seenKeys = new Set();
      pins.forEach(rawId => {
        const key = this.canonicalAppId(rawId);
        if (!key || seenKeys.has(key)) return;
        seenKeys.add(key);
        if (this.isAppActiveInAnySlot(key)) return; // Currently pulled off rail into Slot 1/2!
        const tile = this.findTile(key);
        const wMeta = WIDGET_META[key];
        if (!tile && !wMeta) return;
        restingPins.push({
          key,
          name: (tile && tile.name) || (wMeta && wMeta.label) || key,
          color: (tile && tile.color) || (wMeta ? "#2D7DD2" : "#34D1BF"),
          isWidget: Boolean(wMeta)
        });
      });

      appsHost.innerHTML = restingPins.map(app => {
        const tok = `app:${app.key}`;
        return `<div class="peg-rail-app-chip" draggable="true" data-rail-token="${escapeHtml(tok)}" data-rail-app="${escapeHtml(app.key)}" style="--block-color:${escapeHtml(app.color)};" role="listitem">
          <button type="button" class="peg-rail-app-load" data-load-rail-app="${escapeHtml(app.key)}" aria-label="Load ${escapeHtml(app.name)} into active slot">
            <span class="peg-rail-app-dot" aria-hidden="true"></span>
            <span class="peg-rail-app-name">${escapeHtml(app.name)}</span>
          </button>
          <button type="button" class="peg-rail-app-unpin" data-unpin-rail-app="${escapeHtml(app.key)}" aria-label="Unpin ${escapeHtml(app.name)} from magnetic rail">×</button>
        </div>`;
      }).join("");

      // Render pinned color palettes on the Magnetic Rail (interleaved & draggable!)
      const palHost = document.getElementById("magneticRailPalettes");
      if (palHost && typeof ClipPaletteStore !== "undefined") {
        const pinPals = (ClipPaletteStore.data.pinnedPaletteIds || [])
          .map(pid => ClipPaletteStore.data.palettes.find(p => p.id === pid))
          .filter(Boolean);
        palHost.innerHTML = pinPals.map(p => `<div class="peg-rail-pal-chip" draggable="true" data-rail-token="palette:${escapeHtml(p.id)}" data-rail-palette="${escapeHtml(p.id)}" role="listitem">
          <button type="button" class="peg-rail-pal-load" data-copy-palette="${escapeHtml(p.colors.join(" "))}" aria-label="Copy ${escapeHtml(p.name)} hex colors">
            <span class="peg-rail-pal-swatches">${p.colors.slice(0, 5).map(c => `<span style="background:${escapeHtml(c)};"></span>`).join("")}</span>
            <span class="peg-rail-pal-name">${escapeHtml(p.name)}</span>
          </button>
          <button type="button" class="peg-rail-app-unpin" data-unpin-palette="${escapeHtml(p.id)}" aria-label="Unpin ${escapeHtml(p.name)} from rail">×</button>
        </div>`).join("");
      }

      // Assign stable data-rail-token to sticky/Polaroid nodes too
      const stickyNodes = stickyHost ? Array.from(stickyHost.children) : [];
      const stickyIds = (typeof WhiteboardSheet !== "undefined" && Array.isArray(WhiteboardSheet.headerPinnedIds))
        ? WhiteboardSheet.headerPinnedIds
        : [];
      stickyNodes.forEach((el, idx) => {
        const sid = el.dataset.stickyId || el.dataset.id || stickyIds[idx] || String(idx);
        el.dataset.railToken = `sticky:${sid}`;
        el.setAttribute("draggable", "true");
      });

      // Compute complete interleaved order via CSS flex order (keeps stickies, Polaroids, AND pinned apps on one draggable rail!)
      const presentTokens = [];
      stickyNodes.forEach(el => { if (el.dataset.railToken) presentTokens.push(el.dataset.railToken); });
      const palNodes = palHost ? Array.from(palHost.children) : [];
      Array.from(appsHost.children).forEach(el => { if (el.dataset.railToken) presentTokens.push(el.dataset.railToken); });
      palNodes.forEach(el => { if (el.dataset.railToken) presentTokens.push(el.dataset.railToken); });

      const savedOrder = Array.isArray(DeskLayout.data.railOrder) ? DeskLayout.data.railOrder : [];
      const mergedOrder = savedOrder.filter(tok => presentTokens.includes(tok));
      presentTokens.forEach(tok => { if (!mergedOrder.includes(tok)) mergedOrder.push(tok); });

      const orderMap = new Map(mergedOrder.map((tok, i) => [tok, i]));
      stickyNodes.forEach(el => { el.style.order = String(orderMap.get(el.dataset.railToken) ?? 999); });
      Array.from(appsHost.children).forEach(el => { el.style.order = String(orderMap.get(el.dataset.railToken) ?? 999); });
      palNodes.forEach(el => { el.style.order = String(orderMap.get(el.dataset.railToken) ?? 999); });

      // Open socket stays at the far right end
      const openSock = document.getElementById("pegOpenSocket");
      if (openSock) openSock.style.order = "9999";
    },

    getSlotPair() {
      const s1 = DeskLayout.data.slot1AppId === "__empty__" ? "" : this.canonicalAppId(DeskLayout.data.slot1AppId || state.activeWidget);
      const s2 = this.canonicalAppId(DeskLayout.data.slot2AppId || "");
      return [s1, s2];
    },

    isPairedAudioTimer() {
      const [s1, s2] = this.getSlotPair();
      return (s1 === "audio" && s2 === "timer") || (s1 === "timer" && s2 === "audio");
    },

    isPairedStickyClip() {
      const [s1, s2] = this.getSlotPair();
      return (s1 === "sticky" && s2 === "clip") || (s1 === "clip" && s2 === "sticky");
    },

    renderAll() {
      // Stop Audio cleanly if swapped out of both slots
      const [s1, s2] = this.getSlotPair();
      if (s1 !== "audio" && s2 !== "audio" && typeof AudioEngine !== "undefined" && AudioEngine.settings.playing) {
        AudioEngine.stop();
      }
      const col = document.getElementById("heroAppSlotsCol");
      const synBar = document.getElementById("pairSynergyBar");
      const synText = document.getElementById("pairSynergyText");
      const unifiedEl = document.getElementById("unifiedStickyClipPanel");
      const pairStickyClip = this.isPairedStickyClip();
      const pairAudioTimer = this.isPairedAudioTimer();

      if (col) col.classList.toggle("is-paired-sticky-clip", pairStickyClip);
      if (unifiedEl) {
        unifiedEl.classList.toggle("hidden", !pairStickyClip);
        if (pairStickyClip && typeof StickyComposer !== "undefined") StickyComposer.renderUnified(unifiedEl);
      }
      if (synBar && synText) {
        if (pairAudioTimer) {
          synText.textContent = "Paired · Audio + Timer (Soft Chime active)";
          synBar.classList.remove("hidden");
        } else if (pairStickyClip) {
          synText.textContent = "Paired · Sticky + Clip merged";
          synBar.classList.remove("hidden");
        } else {
          synBar.classList.add("hidden");
        }
      }

      renderActiveWidgetSlot();
      this.renderSlot2();
      this.render();
      renderToolsDock();
    },

    init() {
      if (this._eventsBound) return;
      this._eventsBound = true;

      // Top-rail Apps drawer button & slot target tabs
      const openBtn = document.getElementById("btnOpenAppsDrawer");
      if (openBtn) openBtn.addEventListener("click", () => {
        const s1Empty = !DeskLayout.data.slot1AppId || DeskLayout.data.slot1AppId === "__empty__";
        const s2Empty = !DeskLayout.data.slot2AppId || DeskLayout.data.slot2AppId === "__empty__";
        const autoSlot = s1Empty ? 1 : (s2Empty ? 2 : 1);
        this.openAppsDrawer(autoSlot);
      });

      const t1 = document.getElementById("drawerTargetSlot1");
      const t2 = document.getElementById("drawerTargetSlot2");
      if (t1) t1.addEventListener("click", () => this.setTargetSlot(1));
      if (t2) t2.addEventListener("click", () => this.setTargetSlot(2));

      // Slot swap / clear triggers (delegated)
      document.addEventListener("click", (e) => {
        const swapTrig = e.target.closest("[data-target-slot], [data-open-swap]");
        if (swapTrig) {
          const sn = Number(swapTrig.dataset.targetSlot || swapTrig.dataset.openSwap) === 2 ? 2 : 1;
          this.openAppsDrawer(sn);
          return;
        }
        if (e.target.closest("#btnClearSlot1")) {
          this.clearSlot(1);
          return;
        }
        if (e.target.closest("#btnClearSlot2")) {
          this.clearSlot(2);
          return;
        }
        const promote = e.target.closest("[data-slot2-promote]");
        if (promote) {
          const appId = promote.dataset.slot2Promote;
          if (WIDGET_META[appId]) this.setSlotApp(1, appId, true);
          return;
        }
        const launch = e.target.closest("[data-slot2-launch]");
        if (launch) {
          const tile = this.findTile(launch.dataset.slot2Launch);
          if (tile) launchAppTile(tile);
          return;
        }
        const loadRail = e.target.closest("[data-load-rail-app]");
        if (loadRail) {
          const appId = loadRail.dataset.loadRailApp;
          // Smart placement: put in Slot 1 if empty & widget, else Slot 2 if empty, else swap into Slot 1 (if widget) or Slot 2
          const s1Empty = DeskLayout.data.slot1AppId === "__empty__";
          const s2Empty = !DeskLayout.data.slot2AppId;
          if (s1Empty && WIDGET_META[appId]) this.setSlotApp(1, appId, true);
          else if (s2Empty) this.setSlotApp(2, appId, true);
          else if (WIDGET_META[appId]) this.setSlotApp(1, appId, true);
          else this.setSlotApp(2, appId, true);
          return;
        }
        const unpinRail = e.target.closest("[data-unpin-rail-app]");
        if (unpinRail) {
          e.stopPropagation();
          this.togglePinApp(unpinRail.dataset.unpinRailApp);
        }
      });

      // Drag-and-drop reorder across the ENTIRE magnetic rail (stickies + Polaroids + pinned apps)
      const track = document.getElementById("magneticRailTrack");
      if (track) {
        track.addEventListener("dragstart", (e) => {
          const item = e.target.closest("[data-rail-token]");
          if (!item) return;
          this._dragToken = item.dataset.railToken;
          item.classList.add("is-rail-dragging");
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            try { e.dataTransfer.setData("text/plain", this._dragToken); } catch {}
          }
        });
        track.addEventListener("dragover", (e) => {
          if (this._dragAppFromDrawer) {
            e.preventDefault();
            track.classList.add("is-drag-over");
            return;
          }
          if (!this._dragToken) return;
          e.preventDefault();
          const target = e.target.closest("[data-rail-token]");
          track.querySelectorAll(".is-rail-drop-before, .is-rail-drop-after").forEach(n => {
            n.classList.remove("is-rail-drop-before", "is-rail-drop-after");
          });
          if (target && target.dataset.railToken !== this._dragToken) {
            const rect = target.getBoundingClientRect();
            const after = e.clientX > rect.left + rect.width / 2;
            target.classList.add(after ? "is-rail-drop-after" : "is-rail-drop-before");
          }
        });
        track.addEventListener("drop", (e) => {
          const drawerAppId = this._dragAppFromDrawer || (e.dataTransfer && e.dataTransfer.getData("application/x-studio-app-id"));
          if (drawerAppId) {
            e.preventDefault();
            this._dragAppFromDrawer = null;
            track.classList.remove("is-drag-ready", "is-drag-over");
            document.body.classList.remove("is-dragging-from-apps-drawer");
            if (!this.isAppPinned(drawerAppId)) {
              this.togglePinApp(drawerAppId);
            } else {
              this.render();
            }
            closeModal("appsDrawerModal");
            if (typeof UI !== "undefined" && UI.toast) UI.toast("Pinned to magnetic rail");
            return;
          }
          if (!this._dragToken) return;
          e.preventDefault();
          const target = e.target.closest("[data-rail-token]");
          const dragTok = this._dragToken;
          this._dragToken = null;
          track.querySelectorAll(".is-rail-dragging, .is-rail-drop-before, .is-rail-drop-after").forEach(n => {
            n.classList.remove("is-rail-dragging", "is-rail-drop-before", "is-rail-drop-after");
          });
          if (!target || target.dataset.railToken === dragTok) return;
          const rect = target.getBoundingClientRect();
          const after = e.clientX > rect.left + rect.width / 2;

          // Build current visual order of all tokens on rail
          const allEls = Array.from(track.querySelectorAll("[data-rail-token]"));
          allEls.sort((a, b) => (Number(a.style.order) || 0) - (Number(b.style.order) || 0));
          const ordered = allEls.map(el => el.dataset.railToken).filter(t => t !== dragTok);
          const targetIdx = ordered.indexOf(target.dataset.railToken);
          if (targetIdx >= 0) ordered.splice(after ? targetIdx + 1 : targetIdx, 0, dragTok);
          else ordered.push(dragTok);

          // Persist interleaved railOrder (keeping tokens that might be temporarily pulled into Slot 1/2)
          const offRail = (DeskLayout.data.railOrder || []).filter(t => !ordered.includes(t));
          DeskLayout.data.railOrder = [...ordered, ...offRail];
          DeskLayout.save(true);
          this.render();
        });
        track.addEventListener("dragend", () => {
          this._dragToken = null;
          track.querySelectorAll(".is-rail-dragging, .is-rail-drop-before, .is-rail-drop-after").forEach(n => {
            n.classList.remove("is-rail-dragging", "is-rail-drop-before", "is-rail-drop-after");
          });
        });
      }

      // Drop a pinned rail app directly onto Slot 1 or Slot 2!
      [1, 2].forEach(sn => {
        const el = document.getElementById(sn === 1 ? "activeWidgetSlot" : "secondaryWidgetSlot");
        if (!el) return;
        el.addEventListener("dragover", (e) => {
          if ((this._dragToken && this._dragToken.startsWith("app:")) || this._dragAppFromDrawer) {
            e.preventDefault();
            el.classList.add("is-drag-over");
          }
        });
        el.addEventListener("dragleave", () => el.classList.remove("is-drag-over"));
        el.addEventListener("drop", (e) => {
          const drawerAppId = this._dragAppFromDrawer || (e.dataTransfer && e.dataTransfer.getData("application/x-studio-app-id"));
          if (drawerAppId) {
            e.preventDefault();
            this._dragAppFromDrawer = null;
            document.body.classList.remove("is-dragging-from-apps-drawer");
            document.querySelectorAll(".is-drag-ready, .is-drag-over").forEach(n => n.classList.remove("is-drag-ready", "is-drag-over"));
            this.setSlotApp(sn, drawerAppId, true);
            closeModal("appsDrawerModal");
            return;
          }
          if (!this._dragToken || !this._dragToken.startsWith("app:")) return;
          e.preventDefault();
          el.classList.remove("is-drag-over");
          const appId = this._dragToken.slice(4);
          this._dragToken = null;
          this.setSlotApp(sn, appId, true);
        });
      });

      this.renderAll();
    }
  };

  window.DeskLayout = DeskLayout;
  window.MagneticRail = MagneticRail;


  window.DeskLayout = DeskLayout;
  window.MagneticRail = MagneticRail;

  ensureBak132Apps();
  AudioEngine.load();
  ClipPaletteStore.load();
  init();
  DeskLayout.init();
  window.AudioEngine = AudioEngine;
  window.ClipPaletteStore = ClipPaletteStore;
  window.StickyComposer = StickyComposer;

  document.addEventListener("input", (e) => {
    const fader = e.target.closest("[data-audio-fader]");
    if (fader) {
      const pct = Number(fader.value) || 0;
      AudioEngine.setLevel(fader.dataset.audioFader, pct / 100);
      const valEl = fader.parentElement?.querySelector(".peg-fader-val");
      if (valEl) valEl.textContent = `${pct}%`;
      return;
    }
    if (e.target.matches("[data-clip-draft]")) {
      ClipPaletteStore.data.draft = e.target.value;
      ClipPaletteStore.save();
      const prevLen = ClipPaletteStore.extractHexes(e.target.value).length;
      const hasPalBox = Boolean(e.target.closest(".peg-clip-widget")?.querySelector(".peg-clip-pal-detect"));
      if ((prevLen > 0) !== hasPalBox) {
        MagneticRail.renderAll();
        const next = document.querySelector("[data-clip-draft]");
        if (next) { next.focus(); try { next.setSelectionRange(next.value.length, next.value.length); } catch {} }
      }
      return;
    }
    if (e.target.matches("[data-sticky-draft]")) {
      StickyComposer.draft = e.target.value;
      const cnt = e.target.closest(".peg-sticky-widget")?.querySelector(".peg-char-count");
      if (cnt) cnt.textContent = `${e.target.value.length}/168`;
      return;
    }
    if (e.target.matches("[data-unified-draft]")) {
      StickyComposer.draft = e.target.value;
      ClipPaletteStore.data.draft = e.target.value;
      ClipPaletteStore.save();
      const cnt = e.target.closest(".peg-unified-sticky-clip")?.querySelector(".peg-char-count");
      if (cnt) cnt.textContent = `${e.target.value.length}/168`;
      const hasHex = ClipPaletteStore.extractHexes(e.target.value).length > 0;
      const hasPalBox = Boolean(e.target.closest(".peg-unified-sticky-clip")?.querySelector(".peg-clip-pal-detect"));
      if (hasHex !== hasPalBox) {
        StickyComposer.renderUnified(document.getElementById("unifiedStickyClipPanel"));
        const next = document.querySelector("[data-unified-draft]");
        if (next) { next.focus(); try { next.setSelectionRange(next.value.length, next.value.length); } catch {} }
      }
      return;
    }
    if (e.target.matches("[data-pal-name]")) {
      ClipPaletteStore.data.palName = e.target.value;
    }
  });

  document.addEventListener("change", (e) => {
    if (e.target.matches("[data-audio-softchime]")) {
      AudioEngine.settings.softChime = Boolean(e.target.checked);
      AudioEngine.save();
    }
  });

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-audio-toggle]")) { AudioEngine.togglePlay(); return; }
    if (e.target.closest("[data-audio-previewchime]")) { AudioEngine.playSoftChime(); return; }
    const copyHex = e.target.closest("[data-copy-hex]");
    if (copyHex) { ClipPaletteStore.copyText(copyHex.dataset.copyHex, copyHex.querySelector(".peg-hex-code") || copyHex); return; }
    if (e.target.closest("[data-save-palette]")) {
      const hexes = ClipPaletteStore.extractHexes(ClipPaletteStore.data.draft);
      ClipPaletteStore.savePaletteFromHexes(hexes, ClipPaletteStore.data.palName, true);
      ClipPaletteStore.data.palName = "";
      MagneticRail.renderAll();
      return;
    }
    if (e.target.closest("[data-clip-save]")) {
      const txt = ClipPaletteStore.data.draft || StickyComposer.draft || "";
      if (txt.trim()) { ClipPaletteStore.addSnippet(txt); StickyComposer.draft = ""; MagneticRail.renderAll(); }
      return;
    }
    if (e.target.closest("[data-clip-to-sticky]")) {
      const txt = ClipPaletteStore.data.draft || "";
      if (ClipPaletteStore.turnIntoSticky(txt, 2, false)) { ClipPaletteStore.data.draft = ""; ClipPaletteStore.save(); MagneticRail.renderAll(); }
      return;
    }
    const copySn = e.target.closest("[data-copy-snippet]");
    if (copySn) { ClipPaletteStore.copyText(copySn.dataset.copySnippet, copySn); return; }
    const useSn = e.target.closest("[data-use-snippet]");
    if (useSn) { ClipPaletteStore.data.draft = useSn.dataset.useSnippet; StickyComposer.draft = useSn.dataset.useSnippet; MagneticRail.renderAll(); return; }
    const snToSticky = e.target.closest("[data-snippet-to-sticky]");
    if (snToSticky) { ClipPaletteStore.turnIntoSticky(snToSticky.dataset.snippetToSticky, 2, false); return; }
    const delSn = e.target.closest("[data-del-snippet]");
    if (delSn) { ClipPaletteStore.deleteSnippet(delSn.dataset.delSnippet); MagneticRail.renderAll(); return; }
    const pinPal = e.target.closest("[data-pin-palette]");
    if (pinPal) { ClipPaletteStore.togglePinPalette(pinPal.dataset.pinPalette); MagneticRail.renderAll(); return; }
    const copyPal = e.target.closest("[data-copy-palette]");
    if (copyPal) { ClipPaletteStore.copyText(copyPal.dataset.copyPalette, copyPal.querySelector(".peg-rail-pal-name") || copyPal); return; }
    const unpinPal = e.target.closest("[data-unpin-palette]");
    if (unpinPal) { e.stopPropagation(); ClipPaletteStore.togglePinPalette(unpinPal.dataset.unpinPalette); return; }
    const durBtn = e.target.closest("[data-sticky-dur]");
    if (durBtn) { StickyComposer.keep = false; StickyComposer.durHours = Number(durBtn.dataset.stickyDur) || 2; MagneticRail.renderAll(); return; }
    if (e.target.closest("[data-sticky-keep]")) { StickyComposer.keep = true; MagneticRail.renderAll(); return; }
    if (e.target.closest("[data-sticky-save-pin]")) {
      if (ClipPaletteStore.turnIntoSticky(StickyComposer.draft, StickyComposer.durHours, StickyComposer.keep)) { StickyComposer.draft = ""; MagneticRail.renderAll(); }
      return;
    }
    if (e.target.closest("[data-unified-save-sticky]")) {
      const txt = ClipPaletteStore.data.draft || StickyComposer.draft || "";
      if (ClipPaletteStore.turnIntoSticky(txt, StickyComposer.durHours, StickyComposer.keep)) { StickyComposer.draft = ""; ClipPaletteStore.data.draft = ""; ClipPaletteStore.save(); MagneticRail.renderAll(); }
      return;
    }
    if (e.target.closest("[data-sticky-open-editor]")) {
      if (window.WhiteboardSheet && typeof window.WhiteboardSheet.open === "function") window.WhiteboardSheet.open();
    }
  });

  initSlidingSegmentedControls();
})();

// === Secondary Desktop Module ===
(function () {
  const MAX_SLOTS = 6;
  const overlay = document.getElementById("tasksFullscreenOverlay");
  const grid = document.getElementById("tasksFsGrid");
  const pill = document.getElementById("tasksFsProgressPill");
  const openBtn = document.getElementById("btnExpandTasksFull");
  const closeBtn = document.getElementById("btnCloseTasksFull");
  if (!overlay || !grid || !openBtn || !closeBtn) return;

  function esc(s) {
    return window.StudioCore ? window.StudioCore.escapeHtml(s) : String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  }

  function getLiveGoals() {
    try {
      if (typeof window.__studioGetGoals === "function") {
        const live = window.__studioGetGoals();
        if (Array.isArray(live)) return live;
      }
      if (typeof state !== "undefined" && state && Array.isArray(state.goals)) return state.goals;
      const saved = window.StudioCore ? window.StudioCore.readJsonStorage("startup_desk_v1", null) : null;
      return saved && Array.isArray(saved.goals) ? saved.goals : [];
    } catch { return []; }
  }

  function persistAndRefresh() {
    try {
      if (typeof window.__studioSaveAndRenderGoals === "function") {
        window.__studioSaveAndRenderGoals();
      } else if (typeof state !== "undefined") {
        try { localStorage.setItem("startup_desk_v1", JSON.stringify(state)); } catch {}
        if (typeof DriveSync !== "undefined" && DriveSync && typeof DriveSync.schedulePush === "function") DriveSync.schedulePush();
      }
    } catch {}
    render();
  }

  const tabsWrap = document.getElementById("tasksFsTabs");
  const addBarBtn = document.getElementById("btnTasksFsAddBar");
  const composer = document.getElementById("tasksFsComposer");
  const newInput = document.getElementById("tasksFsNewInput");
  const groupSelect = document.getElementById("tasksFsGroupSelect");
  const newGroupRow = document.getElementById("tasksFsNewGroupRow");
  const newGroupInput = document.getElementById("tasksFsNewGroupInput");
  let activeTab = "all"; // all | inbox | projects

  function getInboxGoal(goals) {
    return goals.find(g => g.id === "goal-quick-inbox") || null;
  }

  function ensureInboxGoal(goals) {
    let inbox = getInboxGoal(goals);
    if (!inbox) {
      inbox = {
        id: "goal-quick-inbox",
        title: "My Tasks",
        subtitle: "Quick capture · synced",
        accent: "#34D1BF",
        pinnedTaskId: null,
        updatedAt: new Date().toISOString(),
        tasks: []
      };
      goals.unshift(inbox);
    }
    return inbox;
  }

  function syncGroupSelect(goals) {
    if (!groupSelect) return;
    const prevVal = groupSelect.value;
    const opts = [];
    const inbox = getInboxGoal(goals);
    opts.push(`<option value="goal-quick-inbox">${esc(inbox ? (inbox.title || "My Tasks") : "My Tasks")}</option>`);
    goals.forEach(g => {
      if (g.id === "goal-quick-inbox") return;
      opts.push(`<option value="${esc(g.id)}">${esc(g.title || "Untitled Project")}</option>`);
    });
    opts.push(`<option value="__new__">+ New list…</option>`);
    groupSelect.innerHTML = opts.join("");
    if (prevVal && Array.from(groupSelect.options).some(o => o.value === prevVal)) {
      groupSelect.value = prevVal;
    } else if (activeTab === "projects") {
      const firstProj = goals.find(g => g.id !== "goal-quick-inbox");
      if (firstProj) groupSelect.value = firstProj.id;
    } else {
      groupSelect.value = "goal-quick-inbox";
    }
    if (newGroupRow) newGroupRow.classList.toggle("hidden", groupSelect.value !== "__new__");
  }

  function setTab(tab) {
    activeTab = (tab === "inbox" || tab === "projects") ? tab : "all";
    if (tabsWrap) {
      tabsWrap.dataset.activeTab = activeTab;
      tabsWrap.querySelectorAll("button[data-tasks-tab]").forEach(btn => {
        const isOn = btn.dataset.tasksTab === activeTab;
        btn.classList.toggle("active", isOn);
        btn.setAttribute("aria-selected", isOn ? "true" : "false");
      });
    }
    render();
  }

  function render() {
    const goals = getLiveGoals();
    let total = 0, done = 0;
    goals.forEach(g => {
      const tasks = Array.isArray(g.tasks) ? g.tasks : [];
      total += tasks.length;
      done += tasks.filter(t => t && t.done).length;
    });
    if (pill) pill.textContent = `${done} / ${total} done`;

    const visibleGoals = goals.filter(g => {
      if (activeTab === "inbox") return g.id === "goal-quick-inbox";
      if (activeTab === "projects") return g.id !== "goal-quick-inbox";
      return true;
    });

    if (visibleGoals.length === 0) {
      grid.innerHTML = `
        <div class="studio-tasks-group-card" style="grid-column: 1 / -1;">
          <div class="studio-tasks-empty">All done!</div>
        </div>`;
    } else {
      grid.innerHTML = visibleGoals.map(goal => {
        const tasks = Array.isArray(goal.tasks) ? goal.tasks : [];
        const gDone = tasks.filter(t => t && t.done).length;
        const itemsHtml = tasks.map(t => `
          <div class="studio-task-row ${t.done ? "is-done" : ""}" data-fs-goal="${esc(goal.id)}" data-fs-task="${esc(t.id)}">
            <input type="checkbox" class="studio-task-check" ${t.done ? "checked" : ""} aria-label="Toggle ${esc(t.text)}">
            <span class="studio-task-text">${esc(t.text)}</span>
            <button type="button" class="studio-task-del" aria-label="Delete task">&times;</button>
          </div>`).join("");
        return `
          <div class="studio-tasks-group-card" data-fs-goal="${esc(goal.id)}">
            <div class="studio-tasks-group-head">
              <h3 class="studio-tasks-group-title">${esc(goal.title || "Untitled List")}</h3>
              <span class="studio-tasks-group-count">${gDone}/${tasks.length}</span>
            </div>
            <div class="studio-tasks-list">${itemsHtml || '<div class="studio-tasks-empty">All done!</div>'}</div>
          </div>`;
      }).join("");
    }
    syncGroupSelect(goals);
  }

  function openFs() {
    if (composer) composer.classList.add("hidden");
    render();
    overlay.classList.remove("hidden");
  }
  function closeFs() {
    overlay.classList.add("hidden");
    if (composer) composer.classList.add("hidden");
  }

  openBtn.addEventListener("click", openFs);
  closeBtn.addEventListener("click", closeFs);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeFs();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !overlay.classList.contains("hidden")) {
      if (composer && !composer.classList.contains("hidden")) {
        composer.classList.add("hidden");
      } else {
        closeFs();
      }
    }
  });

  if (tabsWrap) {
    tabsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-tasks-tab]");
      if (btn) setTab(btn.dataset.tasksTab);
    });
  }

  if (addBarBtn && composer) {
    addBarBtn.addEventListener("click", () => {
      const opening = composer.classList.contains("hidden");
      composer.classList.toggle("hidden", !opening);
      if (opening) {
        syncGroupSelect(getLiveGoals());
        if (newInput) newInput.focus();
      }
    });
  }

  if (groupSelect && newGroupRow) {
    groupSelect.addEventListener("change", () => {
      const isNew = groupSelect.value === "__new__";
      newGroupRow.classList.toggle("hidden", !isNew);
      if (isNew && newGroupInput) newGroupInput.focus();
    });
  }

  if (composer) {
    composer.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = newInput ? newInput.value.trim() : "";
      if (!text) return;
      const goals = getLiveGoals();
      const nowIso = new Date().toISOString();
      let target = null;
      const selVal = groupSelect ? groupSelect.value : "goal-quick-inbox";
      if (selVal === "__new__") {
        const gTitle = newGroupInput ? newGroupInput.value.trim() : "";
        if (!gTitle) { if (newGroupInput) newGroupInput.focus(); return; }
        target = {
          id: "goal-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5),
          title: gTitle.slice(0, 48),
          subtitle: "",
          accent: "#2D7DD2",
          pinnedTaskId: null,
          updatedAt: nowIso,
          tasks: []
        };
        goals.push(target);
        if (newGroupInput) newGroupInput.value = "";
      } else if (selVal === "goal-quick-inbox") {
        target = ensureInboxGoal(goals);
      } else {
        target = goals.find(g => g.id === selVal) || ensureInboxGoal(goals);
      }
      if (!Array.isArray(target.tasks)) target.tasks = [];
      target.tasks.unshift({
        id: "t-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
        text: text.slice(0, 200),
        done: false,
        updatedAt: nowIso
      });
      target.updatedAt = nowIso;
      if (newInput) newInput.value = "";
      if (newGroupRow) newGroupRow.classList.add("hidden");
      composer.classList.add("hidden");
      persistAndRefresh();
    });
  }

  grid.addEventListener("change", (e) => {
    const chk = e.target.closest(".studio-task-check");
    if (!chk) return;
    const item = chk.closest(".studio-task-row");
    if (!item) return;
    const goal = getLiveGoals().find(g => g.id === item.dataset.fsGoal);
    const task = goal && (goal.tasks || []).find(t => t.id === item.dataset.fsTask);
    if (!task) return;
    const nowIso = new Date().toISOString();
    task.done = Boolean(chk.checked);
    task.updatedAt = nowIso;
    goal.updatedAt = nowIso;
    persistAndRefresh();
  });

  grid.addEventListener("click", (e) => {
    const delBtn = e.target.closest(".studio-task-del");
    if (delBtn) {
      const item = delBtn.closest(".studio-task-row");
      const goal = item && getLiveGoals().find(g => g.id === item.dataset.fsGoal);
      if (!goal) return;
      const tid = item.dataset.fsTask;
      goal.tasks = (goal.tasks || []).filter(t => t.id !== tid);
      goal.updatedAt = new Date().toISOString();
      if (typeof window.__studioRecordDeletedId === "function") {
        window.__studioRecordDeletedId(tid);
      }
      persistAndRefresh();
      return;
    }

    const txt = e.target.closest(".studio-task-text");
    if (!txt) return;
    const item = txt.closest(".studio-task-row");
    const goal = item && getLiveGoals().find(g => g.id === item.dataset.fsGoal);
    const task = goal && (goal.tasks || []).find(t => t.id === item.dataset.fsTask);
    if (!task) return;
    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "studio-task-edit-input";
    inp.value = task.text || "";
    inp.maxLength = 200;
    txt.replaceWith(inp);
    inp.focus();
    inp.select();
    let saved = false;
    const finish = (commit) => {
      if (saved) return;
      saved = true;
      if (commit && inp.value.trim()) {
        const nowIso = new Date().toISOString();
        task.text = inp.value.trim().slice(0, 200);
        task.updatedAt = nowIso;
        goal.updatedAt = nowIso;
        persistAndRefresh();
      } else {
        render();
      }
    };
    inp.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); finish(true); }
      else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); finish(false); }
    });
    inp.addEventListener("blur", () => finish(true));
  });

  window.renderTasksFullscreen = render;
  window.openTasksFullscreen = openFs;
  window.closeTasksFullscreen = closeFs;
  window.renderTasksFullscreen = render;
})();


/* =====================================================================
 * bak95: Touch-only Desktop Pull-to-Refresh (slingshot -> ball launch)
 * Strictly ignores mouse wheel scrolling.
 * ===================================================================== */
(function initDesktopTouchPtr() {
  const wrap = document.getElementById("deskPtrWrap");
  if (wrap) wrap.classList.add("is-slingshot-managed");
  if (!window.StudioCore || typeof window.StudioCore.createSlingshotPtr !== "function") return;

  const ptr = window.StudioCore.createSlingshotPtr({
    threshold: 118,
    slop: 8,
    maxSag: 38,
    gradientId: "deskPtrSlingshotGrad",
    getTopOffset: () => 2,
    isBlocked: (target) => {
      if (document.querySelector(".modal-backdrop.open, .wb-modal-backdrop:not(.hidden)")) return true;
      if (target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) return true;
      return false;
    },
    reloadDelayMs: 0,
    onRefresh: () => {
      if (typeof DriveSync !== "undefined" && typeof DriveSync.syncNow === "function") {
        DriveSync.syncNow();
      }
      if (typeof NewsTicker !== "undefined" && typeof NewsTicker.fetch === "function") {
        NewsTicker.fetch(true);
      }
    }
  });

  window.__deskPtrDebug = ptr;

})();
