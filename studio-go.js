/* STUDIO Go — Extracted & debloated script bundle (bak76) */
const GoTicker = {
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

(() => {
  "use strict";

  /* =====================================================================
   * STUDIO_CONFIG — Single toggle point to scale features up or pare down
   * Edit flags below without touching sync schema or saved localStorage.
   * ===================================================================== */
  const STUDIO_CONFIG = {
    schemaVersion: 1,
    storageKey: "studio_quick_v1",
    syncMetaKey: "studio_quick_drive_meta_v1",
    syncFolderUrl: "https://drive.google.com/drive/folders/1W34mA-Gw1a1m96wTU5gM6vqwXeVvAfJZ",
    // Google Drive API Auto-Sync (optional; leave blank to use offline Export/Import)
    googleClientId: "811099108044-2s4sj5k0do7csiat8ojuit7ask6okvq1.apps.googleusercontent.com",
    driveFolderName: "STUDIO Sync",
    driveFolderId: "",
    driveFileId: "",
    driveFileName: "prep.json",
    newsFileName: "news.json",
    newsFileId: "1ZYf7vcwxrlzY2gJXpycW-S-HCxoiGFjt",
    newsCacheKey: "studio_go_news_cache_v1",
    privateFeedUrlKey: "studio_go_private_feed_url_v1",
    privateFeedUrlUpdatedKey: "studio_go_private_feed_url_updated_v1",
    autoPushDebounceMs: 1200,
    autoPullIntervalMs: 30000,
    focusSyncThrottleMs: 5000,
    tokenExpiryBufferMs: 60000,
    calendarAutoSync: true,
    calendarId: "primary",
    calendarDaysAhead: 14,
    calendarCacheKey: "studio_go_gcal_cache_v1",
    features: {
      autoSortByKeyword: false, // Optional: auto-route "email/draft/research" → Assistant
      goalsPreview: false,      // Optional: show synced goal titles chip strip
      driveSyncHelper: true,    // Show collapsible Sync & Setup sheet with Drive link
      driveAutoSync: true,      // Optional: GIS + Drive v3 REST API auto-sync
      chatCopy: true,           // Show "Copy for Chat" handoff button
      swipeDelete: true         // Touch swipe-left to delete on phones
    }
  };

  const STATUS_LABELS = {
    queued: "Queued",
    in_progress: "In Progress",
    ready_for_review: "Ready for Review",
    needs_revision: "Needs Revision",
    done: "Done"
  };

  /* =====================================================================
   * SyncCodec — Shared versioned prep.json schema (v1) + backward compat
   * Canonical shape: { schemaVersion, updatedAt, assistantQueue, userTasks, goals, notes }
   * ===================================================================== */
  const SyncCodec = {
    uid(prefix) {
      return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    },
    normalizeStatus(raw) {
      const s = String(raw || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
      if (s === "in_progress" || s === "working" || s === "active") return "in_progress";
      if (s === "ready_for_review" || s === "ready" || s === "review") return "ready_for_review";
      if (s === "needs_revision" || s === "revision" || s === "revise") return "needs_revision";
      if (s === "done" || s === "approved" || s === "complete" || s === "completed") return "done";
      return "queued";
    },
    normalizePriority(raw) {
      const p = String(raw || "").trim().toLowerCase();
      if (p === "high" || p === "urgent") return "high";
      if (p === "low") return "low";
      return "normal";
    },
    normalizeAssistantItem(raw) {
      if (!raw || typeof raw !== "object") return null;
      const title = String(raw.title || "").trim();
      if (!title) return null;
      const output = String(raw.output != null ? raw.output : (raw.content || raw.body || raw.draft || "")).trim();
      const instructions = String(raw.instructions != null ? raw.instructions : (raw.notes || "")).trim();
      const rawStatus = raw.status !== undefined ? raw.status : (raw.approved === true ? "done" : (output ? "ready_for_review" : "queued"));
      return {
        id: raw.id ? String(raw.id) : this.uid("prep"),
        title,
        category: String(raw.category || "Admin").trim() || "Admin",
        priority: this.normalizePriority(raw.priority),
        status: this.normalizeStatus(rawStatus),
        instructions,
        cue: String(raw.cue || raw.action || "").trim(),
        output,
        followUps: Array.isArray(raw.followUps) ? raw.followUps : (Array.isArray(raw.followups) ? raw.followups : []),
        updatedAt: raw.updatedAt || raw.createdAt || new Date().toISOString()
      };
    },
    normalizeUserTask(raw) {
      if (!raw || typeof raw !== "object") return null;
      const title = String(raw.title || raw.text || "").trim();
      if (!title) return null;
      return {
        id: raw.id ? String(raw.id) : this.uid("me"),
        title,
        done: Boolean(raw.done),
        updatedAt: raw.updatedAt || new Date().toISOString()
      };
    },
    exportPayload(state) {
      return {
        schemaVersion: STUDIO_CONFIG.schemaVersion,
        updatedAt: new Date().toISOString(),
        assistantQueue: state.assistantQueue.map(i => this.normalizeAssistantItem(i)).filter(Boolean),
        userTasks: state.userTasks.map(i => this.normalizeUserTask(i)).filter(Boolean),
        goals: Array.isArray(state.goals) ? state.goals : [],
        notes: typeof state.notes === "string" ? state.notes : "",
        scheduleOverrides: (state.scheduleOverrides && typeof state.scheduleOverrides === "object") ? state.scheduleOverrides : {},
        customSprints: Array.isArray(state.customSprints) ? state.customSprints : [],
        recurringBlocks: Array.isArray(state.recurringBlocks) ? state.recurringBlocks : [],
        whiteboard: (typeof WhiteboardSheet !== "undefined" && WhiteboardSheet.getPayload()) || undefined,
        keptStickies: (typeof WhiteboardSheet !== "undefined" && WhiteboardSheet.getKeptPayload()) || [],
        // bak88: unified cross-device pin list + last-write-wins timestamp + backward-compat mirrors
        pinnedStickyIds: (typeof WhiteboardSheet !== "undefined" && typeof WhiteboardSheet.getUnifiedPinnedIds === "function") ? WhiteboardSheet.getUnifiedPinnedIds() : [],
        pinsUpdatedAt: (typeof WhiteboardSheet !== "undefined" && Number(WhiteboardSheet.pinsUpdatedAt)) ? Number(WhiteboardSheet.pinsUpdatedAt) : 0,
        dashboardPinnedIds: (typeof WhiteboardSheet !== "undefined" && typeof WhiteboardSheet.getUnifiedPinnedIds === "function") ? WhiteboardSheet.getUnifiedPinnedIds() : [],
        headerPinnedIds: (typeof WhiteboardSheet !== "undefined" && typeof WhiteboardSheet.getUnifiedPinnedIds === "function") ? WhiteboardSheet.getUnifiedPinnedIds() : [],
        bubblePinnedIds: (typeof WhiteboardSheet !== "undefined" && typeof WhiteboardSheet.getUnifiedPinnedIds === "function") ? WhiteboardSheet.getUnifiedPinnedIds() : [],
        pinnedStickies: Array.isArray(state.pinnedStickies) ? state.pinnedStickies : [],
        privateFeedUrl: (typeof FeedTicker !== "undefined" && typeof FeedTicker.getPrivateFeedUrl === "function") ? FeedTicker.getPrivateFeedUrl() : "",
        privateFeedUrlUpdatedAt: (typeof FeedTicker !== "undefined" && typeof FeedTicker.getPrivateFeedUrlUpdatedAt === "function") ? FeedTicker.getPrivateFeedUrlUpdatedAt() : "",
        deletedIds: DriveSync.pruneDeletedIds(state.deletedIds)
      };
    },
    parseImport(parsed) {
      // Accepts: (1) v1 canonical object, (2) desktop STUDIO backup object, or (3) legacy bare array
      if (Array.isArray(parsed)) {
        return {
          assistantQueue: parsed.map(i => this.normalizeAssistantItem(i)).filter(Boolean),
          userTasks: [],
          goals: null,
          notes: null
        };
      }
      if (!parsed || typeof parsed !== "object") {
        throw new Error("Invalid prep.json structure");
      }
      const rawAssistant = Array.isArray(parsed.assistantQueue)
        ? parsed.assistantQueue
        : (Array.isArray(parsed.prepQueue) ? parsed.prepQueue : []);
      const rawUser = Array.isArray(parsed.userTasks)
        ? parsed.userTasks
        : (Array.isArray(parsed.me) ? parsed.me : []);
      return {
        assistantQueue: rawAssistant.map(i => this.normalizeAssistantItem(i)).filter(Boolean),
        userTasks: rawUser.map(i => this.normalizeUserTask(i)).filter(Boolean),
        goals: Array.isArray(parsed.goals) ? parsed.goals : null,
        notes: typeof parsed.notes === "string" ? parsed.notes : null,
        scheduleOverrides: (parsed.scheduleOverrides && typeof parsed.scheduleOverrides === "object" && !Array.isArray(parsed.scheduleOverrides))
          ? parsed.scheduleOverrides
          : null,
        customSprints: Array.isArray(parsed.customSprints) ? parsed.customSprints : null,
        recurringBlocks: Array.isArray(parsed.recurringBlocks) ? parsed.recurringBlocks : null,
        whiteboard: (parsed.whiteboard && typeof parsed.whiteboard === "object" && !Array.isArray(parsed.whiteboard)) ? parsed.whiteboard : null,
        keptStickies: Array.isArray(parsed.keptStickies) ? parsed.keptStickies : null,
        pinnedStickyIds: Array.isArray(parsed.pinnedStickyIds)
          ? parsed.pinnedStickyIds
          : (Array.isArray(parsed.dashboardPinnedIds)
              ? parsed.dashboardPinnedIds
              : (Array.isArray(parsed.headerPinnedIds)
                  ? parsed.headerPinnedIds
                  : (Array.isArray(parsed.bubblePinnedIds) ? parsed.bubblePinnedIds : null))),
        pinsUpdatedAt: Number(parsed.pinsUpdatedAt) > 0 ? Number(parsed.pinsUpdatedAt) : 0,
        pinnedStickies: Array.isArray(parsed.pinnedStickies) ? parsed.pinnedStickies : null,
        privateFeedUrl: typeof parsed.privateFeedUrl === "string" ? parsed.privateFeedUrl : null,
        privateFeedUrlUpdatedAt: typeof parsed.privateFeedUrlUpdatedAt === "string" ? parsed.privateFeedUrlUpdatedAt : "",
        deletedIds: (parsed.deletedIds && typeof parsed.deletedIds === "object" && !Array.isArray(parsed.deletedIds))
          ? parsed.deletedIds
          : {}
      };
    }
  };

  /* =====================================================================
   * Store — Isolated localStorage persistence & state mutations
   * ===================================================================== */
  const Store = {
    makeDefault() {
      const now = new Date().toISOString();
      return {
        schemaVersion: STUDIO_CONFIG.schemaVersion,
        updatedAt: now,
        assistantQueue: [
          {
            id: "prep-quick-sample",
            title: "Draft quick reply copy for upcoming studio inquiry",
            category: "Admin",
            priority: "normal",
            status: "queued",
            instructions: "",
            cue: "",
            output: "",
            followUps: [],
            updatedAt: now
          }
        ],
        userTasks: [
          {
            id: "me-quick-sample",
            title: "Snap reference photo for tonight's layout",
            done: false,
            updatedAt: now
          }
        ],
        goals: [],
        notes: "",
        scheduleOverrides: {},
        customSprints: [],
        deletedIds: {}
      };
    },
    load() {
      try {
        const raw = localStorage.getItem(STUDIO_CONFIG.storageKey);
        if (!raw) return this.makeDefault();
        const parsed = JSON.parse(raw);
        // Migrate older v1 { assistant, me } shape transparently
        const assistantRaw = Array.isArray(parsed.assistantQueue)
          ? parsed.assistantQueue
          : (Array.isArray(parsed.assistant) ? parsed.assistant : []);
        const userRaw = Array.isArray(parsed.userTasks)
          ? parsed.userTasks
          : (Array.isArray(parsed.me) ? parsed.me : []);
        return {
          schemaVersion: STUDIO_CONFIG.schemaVersion,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          assistantQueue: assistantRaw.map(i => SyncCodec.normalizeAssistantItem(i)).filter(Boolean),
          userTasks: userRaw.map(i => SyncCodec.normalizeUserTask(i)).filter(Boolean),
          goals: Array.isArray(parsed.goals) ? parsed.goals : [],
          notes: typeof parsed.notes === "string" ? parsed.notes : "",
          scheduleOverrides: (parsed.scheduleOverrides && typeof parsed.scheduleOverrides === "object" && !Array.isArray(parsed.scheduleOverrides))
            ? parsed.scheduleOverrides
            : {},
          customSprints: Array.isArray(parsed.customSprints) ? parsed.customSprints : [],
          recurringBlocks: Array.isArray(parsed.recurringBlocks) ? parsed.recurringBlocks : null,
          deletedIds: (parsed.deletedIds && typeof parsed.deletedIds === "object" && !Array.isArray(parsed.deletedIds))
            ? parsed.deletedIds
            : {}
        };
      } catch (e) {
        return this.makeDefault();
      }
    },
    save(state) {
      state.schemaVersion = STUDIO_CONFIG.schemaVersion;
      state.updatedAt = new Date().toISOString();
      try {
        localStorage.setItem(STUDIO_CONFIG.storageKey, JSON.stringify(state));
      } catch (e) {
        UI.toast("Storage unavailable");
      }
      if (typeof DriveSync !== "undefined") DriveSync.schedulePush();
    }
  };

  /* =====================================================================
   * UI — Pure rendering & event wiring driven by STUDIO_CONFIG
   * ===================================================================== */
  let state = Store.load();
  let activeTarget = "me";
  let activeTab = "me";
  let meSubView = "quick"; // quick | all (inline on home screen, bak109)
  let syncSheetOpen = false;
  let toastTimer = null;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    fallbackCopy(text);
    return Promise.resolve();
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  const UI = {
    toast(msg) {
      const el = document.getElementById("toast");
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
    },
    applyFeatureFlags() {
      document.getElementById("driveFolderLink").href = STUDIO_CONFIG.syncFolderUrl;

      document.getElementById("goalsPreview").classList.toggle("hidden", !STUDIO_CONFIG.features.goalsPreview || state.goals.length === 0);
    },
    setSyncSheet(open) {
      syncSheetOpen = Boolean(open);
      const backdrop = document.getElementById("syncModalBackdrop");
      if (backdrop) backdrop.classList.toggle("hidden", !syncSheetOpen);
    },
    render() {
      const openA = state.assistantQueue.filter(t => t.status !== "done").length;
      const openM = state.userTasks.filter(t => !t.done).length;

      document.getElementById("tabCountAssistant").textContent = openA;
      const _inlineBotCnt = document.getElementById("tabCountStudioInline");
      if (_inlineBotCnt) _inlineBotCnt.textContent = openA;
      document.getElementById("headCountAssistant").textContent = openA;
      document.getElementById("tabCountMe").textContent = openM;
      document.getElementById("headCountMe").textContent = openM;

      const tabsWrap = document.getElementById("listTabsSwitch");
      if (tabsWrap) tabsWrap.dataset.activeTab = activeTab;
      document.getElementById("panelAssistant").classList.toggle("active", activeTab === "assistant");
      document.getElementById("panelMe").classList.toggle("active", activeTab === "me" && meSubView !== "all");
      const panelAll = document.getElementById("panelAllTasks");
      if (panelAll) panelAll.classList.toggle("active", activeTab === "me" && meSubView === "all");
      if (typeof window.__syncGoSwitchBar === "function") window.__syncGoSwitchBar(activeTab);


      if (STUDIO_CONFIG.features.goalsPreview && state.goals.length > 0) {
        const gp = document.getElementById("goalsPreview");
        gp.classList.remove("hidden");
        gp.innerHTML = state.goals.slice(0, 6).map(g =>
          `<span class="goal-chip">${escapeHtml(g.title || g.name || String(g))}</span>`
        ).join("");
      }

      const listA = document.getElementById("listAssistant");
      if (state.assistantQueue.length === 0) {
        listA.innerHTML = `<li class="empty-state">No STUDIO tasks queued. Type above and tap Add.</li>`;
      } else {
        listA.innerHTML = state.assistantQueue.map(item => {
          const isDone = item.status === "done";
          const isReview = item.status === "ready_for_review";
          const cls = ["task-card", "is-assistant", isReview ? "is-review" : "", isDone ? "is-done" : ""].filter(Boolean).join(" ");
          const stLabel = STATUS_LABELS[item.status] || "Queued";
          const outHtml = item.output ? `<div class="task-output-preview">${escapeHtml(item.output)}</div>` : "";
          return `<li class="${cls}" data-list="assistant" data-id="${escapeHtml(item.id)}">
            <div class="task-card-inner">
              <input type="checkbox" class="task-check" ${isDone ? "checked" : ""} data-action="toggle" aria-label="Mark ${escapeHtml(item.title)} done">
              <div class="task-body">
                <div class="task-text">${escapeHtml(item.title)}</div>${item.url && /^https?:\/\//i.test(String(item.url).trim()) ? `<a class="task-source-link" href="${escapeHtml(String(item.url).trim())}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.source || "Source")} ↗</a>` : (item.source ? `<span class="task-source-link is-muted">${escapeHtml(item.source)}</span>` : "")}
                <div class="task-meta">
                  <span class="status-badge ${escapeHtml(item.status)}">${escapeHtml(stLabel)}</span>
                </div>
                ${outHtml}
              </div>
              <div class="task-actions">
                <button type="button" class="mini-icon-btn" data-action="move">→ Me</button>
                <button type="button" class="mini-icon-btn del" data-action="delete" aria-label="Delete task">×</button>
              </div>
            </div>
          </li>`;
        }).join("");
      }

      const listM = document.getElementById("listMe");
      if (state.userTasks.length === 0) {
        listM.innerHTML = `<li class="empty-state">All done!</li>`;
      } else {
        listM.innerHTML = state.userTasks.map(item => {
          const cls = ["task-card", item.done ? "is-done" : ""].filter(Boolean).join(" ");
          return `<li class="${cls}" data-list="me" data-id="${escapeHtml(item.id)}">
            <div class="task-card-inner">
              <input type="checkbox" class="task-check" ${item.done ? "checked" : ""} data-action="toggle" aria-label="Mark ${escapeHtml(item.title)} done">
              <div class="task-body">
                <div class="task-text">${escapeHtml(item.title)}</div>
              </div>
              <div class="task-actions">
                <button type="button" class="mini-icon-btn" data-action="move">→ STUDIO</button>
                <button type="button" class="mini-icon-btn del" data-action="delete" aria-label="Delete task">×</button>
              </div>
            </div>
          </li>`;
        }).join("");
      }

      document.getElementById("btnClearDoneAssistant").style.display = state.assistantQueue.some(t => t.status === "done") ? "inline-flex" : "none";
      document.getElementById("btnClearDoneMe").style.display = state.userTasks.some(t => t.done) ? "inline-flex" : "none";
      if (typeof AllTasksModal !== "undefined" && typeof AllTasksModal.updateBadge === "function") {
        AllTasksModal.updateBadge();
        if (AllTasksModal.isOpen()) AllTasksModal.render();
      }
    }
  };

  function detectTarget(title) {
    if (!STUDIO_CONFIG.features.autoSortByKeyword) return activeTarget;
    if (/\b(draft|email|research|summarize|pitch|copy|write|compare)\b/i.test(title)) return "assistant";
    return activeTarget;
  }

  function addTask(rawTitle) {
    const title = String(rawTitle || "").trim();
    if (!title) return;
    const target = detectTarget(title);
    const now = new Date().toISOString();
    if (target === "assistant") {
      state.assistantQueue.unshift({
        id: SyncCodec.uid("prep"),
        title,
        category: "Admin",
        priority: "normal",
        status: "queued",
        instructions: "",
        cue: "",
        output: "",
        followUps: [],
        updatedAt: now
      });
      activeTab = "assistant";
    } else {
      state.userTasks.unshift({
        id: SyncCodec.uid("me"),
        title,
        done: false,
        updatedAt: now
      });
      activeTab = "me";
    }
    Store.save(state);
    UI.render();
  }

  function handleListAction(e) {
    const card = e.target.closest(".task-card");
    if (!card) return;
    const listName = card.dataset.list;
    const id = card.dataset.id;
    const actionEl = e.target.closest("[data-action]");
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === "toggle") {
      if (listName === "assistant") {
        const item = state.assistantQueue.find(t => t.id === id);
        if (item) {
          item.status = item.status === "done" ? "queued" : "done";
          item.updatedAt = new Date().toISOString();
        }
      } else {
        const item = state.userTasks.find(t => t.id === id);
        if (item) {
          item.done = !item.done;
          item.updatedAt = new Date().toISOString();
        }
      }
      Store.save(state);
      UI.render();
    } else if (action === "delete") {
      DriveSync.recordDeleted(id);
      if (listName === "assistant") state.assistantQueue = state.assistantQueue.filter(t => t.id !== id);
      else state.userTasks = state.userTasks.filter(t => t.id !== id);
      Store.save(state);
      UI.render();
    } else if (action === "move") {
      const now = new Date().toISOString();
      if (listName === "assistant") {
        const idx = state.assistantQueue.findIndex(t => t.id === id);
        if (idx !== -1) {
          const [item] = state.assistantQueue.splice(idx, 1);
          DriveSync.recordDeleted(item.id);
          state.userTasks.unshift({ id: SyncCodec.uid("me"), title: item.title, done: item.status === "done", updatedAt: now });
        }
      } else {
        const idx = state.userTasks.findIndex(t => t.id === id);
        if (idx !== -1) {
          const [item] = state.userTasks.splice(idx, 1);
          DriveSync.recordDeleted(item.id);
          state.assistantQueue.unshift({
            id: SyncCodec.uid("prep"),
            title: item.title,
            category: "Admin",
            priority: "normal",
            status: item.done ? "done" : "queued",
            instructions: "",
            cue: "",
            output: "",
            followUps: [],
            updatedAt: now
          });
        }
      }
      Store.save(state);
      UI.render();
    }
  }

  function bindSwipeDelete(container) {
    if (!STUDIO_CONFIG.features.swipeDelete) return;
    let startX = 0, curX = 0, activeInner = null, activeCard = null;
    container.addEventListener("touchstart", (e) => {
      const card = e.target.closest(".task-card");
      if (!card || e.target.closest("button, input")) return;
      activeCard = card;
      activeInner = card.querySelector(".task-card-inner");
      startX = e.touches[0].clientX;
      curX = startX;
      activeInner.style.transition = "none";
    }, { passive: true });
    container.addEventListener("touchmove", (e) => {
      if (!activeInner) return;
      curX = e.touches[0].clientX;
      const dx = Math.min(0, curX - startX);
      if (dx < -10) activeInner.style.transform = `translateX(${dx}px)`;
    }, { passive: true });
    container.addEventListener("touchend", () => {
      if (!activeInner || !activeCard) return;
      const dx = curX - startX;
      activeInner.style.transition = "transform 0.18s ease";
      if (dx < -95) {
        const listName = activeCard.dataset.list;
        const id = activeCard.dataset.id;
        activeInner.style.transform = "translateX(-110%)";
        setTimeout(() => {
          DriveSync.recordDeleted(id);
          if (listName === "assistant") state.assistantQueue = state.assistantQueue.filter(t => t.id !== id);
          else state.userTasks = state.userTasks.filter(t => t.id !== id);
          Store.save(state);
          UI.render();
            }, 160);
      } else {
        activeInner.style.transform = "translateX(0)";
      }
      activeInner = null;
      activeCard = null;
    });
  }

  function exportPrepJson() {
    const payload = SyncCodec.exportPayload(state);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "prep.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function copyQueueForChat() {
    const active = state.assistantQueue.filter(t => t.status === "queued" || t.status === "needs_revision" || t.status === "in_progress");
    if (active.length === 0) {
      UI.toast("No active STUDIO items");
      return;
    }
    const nowStr = new Date().toLocaleString([], { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
    const lines = [
      `STUDIO HANDOFF BRIEF (${nowStr})`,
      `Please work through these ${active.length} active task(s) from my startup board and return a prep.json file (schemaVersion: ${STUDIO_CONFIG.schemaVersion}) using the exact IDs below (setting status to "ready_for_review", filling "output", and updating "updatedAt"):`,
      ""
    ];
    active.forEach((item, idx) => {
      const label = STATUS_LABELS[item.status] || item.status;
      lines.push(`${idx + 1}. [${(item.priority || "normal").toUpperCase()} | ${item.category || "Admin"} | ${label}] ${item.title}`);
      lines.push(`   ID: ${item.id}`);
      if (item.instructions) lines.push(`   Instructions: ${item.instructions.replace(/\n/g, "\n   ")}`);
      if (Array.isArray(item.followUps) && item.followUps.length > 0) {
        const last = item.followUps[item.followUps.length - 1];
        if (last && last.text) lines.push(`   Latest Follow-Up: ${last.text}`);
      }
      lines.push("");
    });
    copyText(lines.join("\n")).then(() => { if (window.StudioCore?.flashCopyBtn) window.StudioCore.flashCopyBtn(document.activeElement?.closest("button") || document.getElementById("btnCopyQueue")); });
  }

  function importPrepJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const imported = SyncCodec.parseImport(parsed);
        let added = 0, updated = 0;
        imported.assistantQueue.forEach(item => {
          const idx = state.assistantQueue.findIndex(t => t.id === item.id);
          if (idx !== -1) { state.assistantQueue[idx] = item; updated++; }
          else { state.assistantQueue.unshift(item); added++; }
        });
        imported.userTasks.forEach(item => {
          const idx = state.userTasks.findIndex(t => t.id === item.id);
          if (idx !== -1) { state.userTasks[idx] = item; }
          else { state.userTasks.unshift(item); }
        });
        if (imported.goals) state.goals = imported.goals;
        if (imported.notes !== null) state.notes = imported.notes;
        activeTab = "assistant";
        Store.save(state);
        UI.render();
      } catch (err) {
        UI.toast("Invalid prep.json file");
      }
    };
    reader.readAsText(file);
  }

  /* =====================================================================
   * DriveSync — Modular GIS + Drive v3 REST auto-sync (drive.file scope)
   * Works lazily without blocking offline usage.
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
    meta: {
      clientId: "",
      fileId: "",
      folderId: "",
      fileUrl: "",
      lastSyncedAt: "",
      accessToken: "",
      tokenExpiresAt: 0,
      driveWasConnected: false
    },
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
        if (raw) {
          const parsed = JSON.parse(raw);
          this.meta = { ...this.meta, ...parsed };
        }
      } catch (e) {}
      if (!this.meta.clientId && STUDIO_CONFIG.googleClientId) {
        this.meta.clientId = STUDIO_CONFIG.googleClientId;
      }
      if (!this.meta.fileId && STUDIO_CONFIG.driveFileId) {
        this.meta.fileId = STUDIO_CONFIG.driveFileId;
      }
      if (!this.meta.folderId && STUDIO_CONFIG.driveFolderId) {
        this.meta.folderId = STUDIO_CONFIG.driveFolderId;
      }
    },
    saveMeta() {
      try {
        localStorage.setItem(STUDIO_CONFIG.syncMetaKey, JSON.stringify(this.meta));
      } catch (e) {}
    },
    effectiveClientId() {
      return (this.meta.clientId || STUDIO_CONFIG.googleClientId || "").trim();
    },
    isHttpsLike() {
      const proto = window.location.protocol;
      const host = window.location.hostname;
      return proto === "https:" || host === "localhost" || host === "127.0.0.1";
    },
    setStatus(mode, label, detailMsg, msgTone) {
      const pill = document.getElementById("syncStatusPill");
      const txt = document.getElementById("syncStatusText");
      if (pill && txt) {
        const isOffline = !mode || mode === "offline";
        const wasOffline = typeof this._wasOffline === "boolean" ? this._wasOffline : isOffline;
        pill.classList.remove("is-synced", "is-syncing", "is-error", "is-connected");
        if (!isOffline) pill.classList.add("is-connected");
        if (mode === "synced") pill.classList.add("is-synced");
        else if (mode === "syncing") pill.classList.add("is-syncing");
        else if (mode === "error") pill.classList.add("is-error");
        txt.textContent = label;
        const fullLabel = `Google Drive sync: ${label}`;
        pill.setAttribute("aria-label", fullLabel);
        const stateKey = `${mode || ""}:${label || ""}`;
        if (!pill.dataset.orbitBound) {
          pill.dataset.orbitBound = "1";
          pill.addEventListener("animationend", () => {
            pill.classList.remove("is-orbiting", "is-traveling");
          });
        }
        if (this._lastOrbitKey && this._lastOrbitKey !== stateKey) {
          if (wasOffline !== isOffline) {
            pill.classList.remove("is-orbiting", "is-traveling");
            void pill.offsetWidth;
            pill.classList.add("is-traveling");
          } else if (!isOffline) {
            pill.classList.remove("is-orbiting", "is-traveling");
            void pill.offsetWidth;
            pill.classList.add("is-orbiting");
          }
        }
        this._wasOffline = isOffline;
        this._lastOrbitKey = stateKey;
      }
      const msgEl = document.getElementById("driveStatusMsg");
      if (msgEl && detailMsg !== undefined) {
        msgEl.textContent = detailMsg;
        msgEl.classList.remove("is-error", "is-ok");
        if (msgTone === "error") msgEl.classList.add("is-error");
        if (msgTone === "ok") msgEl.classList.add("is-ok");
      }
      const connected = this.hasValidToken();
      const btnConnect = document.getElementById("btnDriveConnect");
      const btnNow = document.getElementById("btnDriveSyncNow");
      const btnDisc = document.getElementById("btnDriveDisconnect");
      if (btnConnect) btnConnect.textContent = connected ? "Reconnect" : "Connect Drive";
      if (btnNow) btnNow.classList.toggle("hidden", !connected);
      if (btnDisc) btnDisc.classList.toggle("hidden", !connected);
    },
    loadGis() {
      if (this.gisLoaded && window.google && window.google.accounts && window.google.accounts.oauth2) {
        return Promise.resolve();
      }
      return new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-studio-gis="1"]');
        if (existing) {
          existing.addEventListener("load", () => { this.gisLoaded = true; resolve(); }, { once: true });
          existing.addEventListener("error", () => reject(new Error("Could not load Google Sign-In script (offline?)")), { once: true });
          return;
        }
        const s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client";
        s.async = true;
        s.defer = true;
        s.dataset.studioGis = "1";
        s.onload = () => { this.gisLoaded = true; resolve(); };
        s.onerror = () => reject(new Error("Could not load Google Sign-In script (offline?)"));
        document.head.appendChild(s);
      });
    },
    async connect() {
      if (!STUDIO_CONFIG.features.driveAutoSync) return;
      if (!this.isHttpsLike()) {
        UI.setSyncSheet(true);
        this.setStatus("error", "Needs HTTPS", "Google OAuth requires an https:// origin.", "error");
        return;
      }
      const inp = document.getElementById("driveClientIdInput");
      if (inp && inp.value.trim()) {
        this.meta.clientId = inp.value.trim();
        this.saveMeta();
      }
      const clientId = this.effectiveClientId();
      if (!clientId) {
        UI.setSyncSheet(true);
        this.setStatus("error", "Client ID needed", "Paste your Client ID above.", "error");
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
            this.setStatus("error", "Sign in", `Sign-in cancelled or failed (${resp.error}).`, "error");
            return;
          }
          this.saveToken(resp.access_token, resp.expires_in);
          this.setStatus("syncing", "Syncing…", "Connected! Syncing with Drive…");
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
              this.setStatus("offline", "Sign in", "Ready to connect.");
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
      GoTicker.add(() => {
        if (this.busy) return;
        if (this.hasValidToken()) {
          this.syncNow();
        } else if (this.meta.driveWasConnected) {
          this.trySilentRefresh();
        }
      });
      GoTicker.start(intervalMs);
    },
    disconnect() {
      if (this.accessToken && window.google && window.google.accounts && window.google.accounts.oauth2) {
        try { window.google.accounts.oauth2.revoke(this.accessToken, () => {}); } catch (e) {}
      }
      this.clearToken(true);
      clearTimeout(this.pushTimer);
      this.setStatus("offline", "Offline", "Disconnected. Tasks remain saved locally in this browser.");
    },
    async driveFetch(url, opts = {}) {
      const headers = { ...(opts.headers || {}), Authorization: `Bearer ${this.accessToken}` };
      return fetch(url, { ...opts, headers });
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
        body: JSON.stringify({
          name: STUDIO_CONFIG.driveFolderName,
          mimeType: "application/vnd.google-apps.folder"
        })
      });
      if (!createRes.ok) throw new Error("Failed to create STUDIO Sync folder in Drive.");
      const created = await createRes.json();
      return created.id;
    },
    async createPrepFile(folderId, payload) {
      const boundary = "-------studioQuickBoundary" + Date.now();
      const metadata = {
        name: STUDIO_CONFIG.driveFileName,
        mimeType: "application/json",
        parents: folderId ? [folderId] : undefined
      };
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
      if (!res.ok) throw new Error("Failed to create prep.json in Drive.");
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
    mergeItems(localArr, remoteArr, normalizeFn, deletedIds = {}) {
      const map = new Map();
      remoteArr.map(i => normalizeFn(i)).filter(Boolean).forEach(item => {
        if (!this.isTombstoned(item, deletedIds)) map.set(item.id, item);
      });
      localArr.map(i => normalizeFn(i)).filter(Boolean).forEach(item => {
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
    mergeScheduleOverrides(localObj, remoteObj) {
      const out = {};
      const keys = new Set([...Object.keys(localObj || {}), ...Object.keys(remoteObj || {})]);
      keys.forEach(dateKey => {
        const lArr = Array.isArray(localObj && localObj[dateKey]) ? localObj[dateKey] : [];
        const rArr = Array.isArray(remoteObj && remoteObj[dateKey]) ? remoteObj[dateKey] : [];
        const byId = new Map();
        rArr.forEach(item => {
          if (item && item.id) byId.set(item.id, { ...item });
        });
        lArr.forEach(item => {
          if (!item || !item.id) return;
          const prev = byId.get(item.id);
          if (!prev) {
            byId.set(item.id, { ...item });
          } else {
            const lt = Date.parse(item.updatedAt || 0) || 0;
            const rt = Date.parse(prev.updatedAt || 0) || 0;
            if (lt >= rt) byId.set(item.id, { ...item });
          }
        });
        const merged = Array.from(byId.values())
          .filter(x => !x.deleted && !this.isTombstoned(x, state.deletedIds))
          .sort((a, b) => (a.startMin || 0) - (b.startMin || 0));
        if (merged.length > 0) out[dateKey] = merged;
      });
      return out;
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
      this.setStatus("syncing", "Syncing…", "Pulling & merging prep.json…");
      try {
        let fileId = "";
        let remoteParsed = null;

        // bak130: Always discover the most recently modified prep.json dynamically
        // so duplicate STUDIO Sync folders never pin devices to different files.
        const qPrep = encodeURIComponent(`name='${STUDIO_CONFIG.driveFileName.replace(/'/g, "\'")}' and trashed=false`);
        const findRes = await this.driveFetch(`https://www.googleapis.com/drive/v3/files?q=${qPrep}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime,webViewLink,parents)&pageSize=10`);
        if (findRes.status === 401) {
          this.clearToken(false);
          this.setStatus("error", "Sign in", "Session expired — tap Connect Drive to re-authorize.", "error");
          return;
        }
        if (findRes.ok) {
          const findData = await findRes.json();
          if (findData.files && findData.files[0]) {
            const chosen = findData.files[0];
            fileId = chosen.id;
            this.meta.fileId = chosen.id;
            this.meta.fileUrl = chosen.webViewLink || this.meta.fileUrl;
            if (Array.isArray(chosen.parents) && chosen.parents[0]) {
              this.meta.folderId = chosen.parents[0];
            }
          }
        }
        // Fallback to cached fileId only if search returned nothing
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
            this.setStatus("error", "Sign in", "Session expired — tap Connect Drive to re-authorize.", "error");
            return;
          }
        }

        if (remoteParsed) {
          const remote = SyncCodec.parseImport(remoteParsed);
          state.deletedIds = this.mergeDeletedIds(state.deletedIds, remote.deletedIds);
          state.assistantQueue = this.mergeItems(state.assistantQueue, remote.assistantQueue, i => SyncCodec.normalizeAssistantItem(i), state.deletedIds);
          state.userTasks = this.mergeItems(state.userTasks, remote.userTasks, i => SyncCodec.normalizeUserTask(i), state.deletedIds);
          if (Array.isArray(remote.goals) && typeof StudioCore !== "undefined" && typeof StudioCore.mergeGoals === "function") {
            state.goals = StudioCore.mergeGoals(state.goals, remote.goals, state.deletedIds);
          } else if (remote.goals && remote.goals.length > 0 && state.goals.length === 0) {
            state.goals = remote.goals;
          }
          if (remote.notes && !state.notes) state.notes = remote.notes;
          if (remote.whiteboard && typeof WhiteboardSheet !== "undefined") {
            WhiteboardSheet.mergeRemote(remote.whiteboard);
          }
          if (Array.isArray(remote.keptStickies) && typeof WhiteboardSheet !== "undefined") {
            WhiteboardSheet.mergeRemoteKept(remote.keptStickies, state.deletedIds);
          }
          // bak88: unified cross-device pin sync (last-write-wins by pinsUpdatedAt)
          if (typeof WhiteboardSheet !== "undefined" && typeof WhiteboardSheet.mergeRemotePins === "function") {
            WhiteboardSheet.mergeRemotePins(remote.pinnedStickyIds, remote.pinsUpdatedAt, state.deletedIds);
          }
          if (Array.isArray(remote.pinnedStickies)) {
            state.pinnedStickies = remote.pinnedStickies;
          }
          if (typeof WhiteboardSheet !== "undefined") {
            WhiteboardSheet.renderButton();
            if (typeof WhiteboardSheet.renderHomeWall === "function") WhiteboardSheet.renderHomeWall();
            if (typeof WhiteboardSheet.renderKeptRow === "function") WhiteboardSheet.renderKeptRow();
            if (WhiteboardSheet.isOpen()) WhiteboardSheet.syncModalUI();
          }
          if (remote.privateFeedUrl !== null && typeof FeedTicker !== "undefined" && typeof FeedTicker.mergeRemotePrivateFeedUrl === "function") {
            FeedTicker.mergeRemotePrivateFeedUrl(remote.privateFeedUrl, remote.privateFeedUrlUpdatedAt);
          }
          if (remote.customSprints) {
            const spMap = new Map();
            remote.customSprints.forEach(s => {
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
          }
          if (remote.scheduleOverrides) {
            state.scheduleOverrides = this.mergeScheduleOverrides(state.scheduleOverrides, remote.scheduleOverrides);
          }
          if (typeof ScheduleSheet !== "undefined") ScheduleSheet.renderSprintBadge();
          try { localStorage.setItem(STUDIO_CONFIG.storageKey, JSON.stringify(state)); } catch (e) {}
          UI.render();
          if (typeof ScheduleSheet !== "undefined") ScheduleSheet.renderIfOpen();
        }

        const payload = SyncCodec.exportPayload(state);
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
            this.setStatus("error", "Sign in", "Session expired — tap Connect Drive to re-authorize.", "error");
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
          const link = document.getElementById("driveFolderLink");
          if (link) link.href = this.meta.fileUrl;
        }
        if (STUDIO_CONFIG.calendarAutoSync && typeof CalendarSync !== "undefined") {
          try {
            await CalendarSync.pullFromCalendar(this, false);
          } catch (calErr) {
            // Never break Drive task sync if Calendar API or scope isn't enabled yet
          }
        }
        if (typeof FeedTicker !== "undefined" && typeof FeedTicker.syncFromDrive === "function") {
          try {
            await FeedTicker.syncFromDrive(this);
          } catch (_) {}
        }
        if (typeof DropSync !== "undefined") {
          try { await DropSync.listFiles(this, false); } catch (_) {}
        }
        this.setStatus("synced", "Synced", `Synced to ${STUDIO_CONFIG.driveFileName} at ${this.meta.lastSyncedAt}.`, "ok");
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
      const box = document.getElementById("driveAutoSyncBox");
      if (box) box.classList.toggle("hidden", !STUDIO_CONFIG.features.driveAutoSync);
      const pill = document.getElementById("syncStatusPill");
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
        this.setStatus("offline", "Offline", "Offline — requires HTTPS origin.");
      } else if (!this.effectiveClientId()) {
        this.setStatus("offline", "Sign in", "Add Client ID to sync.");
      } else if (restored) {
        this.setStatus("syncing", "Syncing…", "Resuming Drive session…");
        this.syncNow();
      } else {
        this.setStatus("offline", "Sign in", "Ready to connect.");
        if (this.meta.driveWasConnected) this.trySilentRefresh();
      }
      const btnConnect = document.getElementById("btnDriveConnect");
      const btnNow = document.getElementById("btnDriveSyncNow");
      const btnDisc = document.getElementById("btnDriveDisconnect");
      if (btnConnect) btnConnect.addEventListener("click", () => this.connect());
      if (btnNow) btnNow.addEventListener("click", () => this.syncNow());
      if (btnDisc) btnDisc.addEventListener("click", () => this.disconnect());
      if (pill && !pill.dataset.clickBound) {
        pill.dataset.clickBound = "1";
        pill.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          UI.setSyncSheet(true);
        });
      }
    }
  };

  // Inline owner icon toggle (Robot = Assistant, Smiley = Me)
  const OWNER_ICONS = {
    assistant: `<img src="./studio-robot.svg?v=130" class="studio-robot-img" width="19" height="19" alt="" aria-hidden="true">`,
    me: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M8.5 14.5c1 1.6 2.2 2.2 3.5 2.2s2.5-.6 3.5-2.2"></path><circle cx="9" cy="10" r="1.15" fill="currentColor" stroke="none"></circle><circle cx="15" cy="10" r="1.15" fill="currentColor" stroke="none"></circle></svg>`
  };

  function syncOwnerIconBtn(animate) {
    const btn = document.getElementById("ownerToggleBtn");
    const inp = document.getElementById("captureInput");
    if (!btn) return;
    const isAssistant = activeTarget === "assistant";
    btn.dataset.target = activeTarget;
    const wrap = document.getElementById("captureInputWrap");
    if (wrap) wrap.dataset.target = activeTarget;
    const form = document.getElementById("captureForm");
    if (form) form.dataset.target = activeTarget;
    btn.innerHTML = isAssistant ? OWNER_ICONS.assistant : OWNER_ICONS.me;
    btn.setAttribute("aria-label", isAssistant ? "STUDIO" : "Assign to Me");
    if (inp) {
      inp.placeholder = isAssistant ? "Task for STUDIO..." : "Task for me...";
      inp.setAttribute("aria-label", isAssistant ? "Task for STUDIO" : "Task for me");
    }
    if (animate) {
      btn.classList.remove("is-popping");
      void btn.offsetWidth;
      btn.classList.add("is-popping");
      setTimeout(() => btn.classList.remove("is-popping"), 220);
    }
  }

  // Event wiring
  document.getElementById("ownerToggleBtn").addEventListener("click", () => {
    activeTarget = activeTarget === "assistant" ? "me" : "assistant";
    syncOwnerIconBtn(true);
    document.getElementById("captureInput").focus();
  });

  document.getElementById("captureForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = document.getElementById("captureInput");
    if (!inp.value.trim()) { inp.focus(); return; }
    addTask(inp.value);
    inp.value = "";
  });

  document.querySelectorAll(".tab-btn").forEach(btn => {
    if (btn.id === "goSwitchLeftBtn" || btn.id === "goSwitchRightBtn") return;
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab;
      UI.render();
    });
  });

  const listA = document.getElementById("listAssistant");
  const listM = document.getElementById("listMe");
  listA.addEventListener("click", handleListAction);
  listM.addEventListener("click", handleListAction);
  bindSwipeDelete(listA);
  bindSwipeDelete(listM);

  document.getElementById("btnClearDoneAssistant").addEventListener("click", () => {
    state.assistantQueue.filter(t => t.status === "done").forEach(t => DriveSync.recordDeleted(t.id));
    state.assistantQueue = state.assistantQueue.filter(t => t.status !== "done");
    Store.save(state);
    UI.render();
  });
  document.getElementById("btnClearDoneMe").addEventListener("click", () => {
    state.userTasks.filter(t => t.done).forEach(t => DriveSync.recordDeleted(t.id));
    state.userTasks = state.userTasks.filter(t => !t.done);
    Store.save(state);
    UI.render();
  });

  document.getElementById("btnCloseSyncModal").addEventListener("click", () => UI.setSyncSheet(false));
  document.getElementById("syncModalBackdrop").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) UI.setSyncSheet(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && syncSheetOpen) UI.setSyncSheet(false);
  });

  const THEME_OVERRIDE_KEY = "studio_go_theme_override_v1";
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
      const prevMode = document.documentElement.dataset.theme === "night" ? "night" : "day";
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
      const current = document.documentElement.dataset.theme === "night" ? "night" : "day";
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

      /* =====================================================================
   * DropSync — Minimal two-way file drop via Google Drive (drive.file)
   * ===================================================================== */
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
        UI.toast(`Read file failed: ${err && err.message ? err.message : err}`);
        return;
      }
      if (!snaps.length) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        UI.toast("You're offline — reconnect to upload to STUDIO Drop.");
        this.render();
        return;
      }
      if (!driveSync || !driveSync.hasValidToken()) {
        UI.toast("Sign in to Google Drive (token missing or expired).");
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
                appProperties: { studioDrop: "1", uploadedFrom: "go" }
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
          UI.toast(errors[0] || "Upload failed: 0 files uploaded.");
        } else if (errors.length) {
          UI.toast(`Sent ${uploadedCount} of ${snaps.length} files — ${errors[0]}`);
        } else {
        }
      } catch (err) {
        UI.toast(err && err.message ? err.message : "Could not upload file.");
      } finally {
        this.uploading = false;
        this.render();
      }
    },
    async downloadAndDelete(driveSync, fileId, fileName) {
      if (!driveSync.hasValidToken()) {
        UI.toast("Sign in to Google Drive first");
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
        // Only delete from Drive after blob succeeded
        await driveSync.driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, { method: "DELETE" });
        this.files = this.files.filter(f => f.id !== fileId);
        this.render();
      } catch (err) {
        UI.toast(err.message || "Could not download file");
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
        UI.toast(err && err.message ? err.message : "Could not remove file");
      }
    },
    render() {
      const shownFiles = this.visibleFiles();
      const hasWaiting = shownFiles.length > 0;
      const dot = document.getElementById("goDropDot");
      if (dot) dot.classList.toggle("hidden", !hasWaiting);
      const clipBtn = document.getElementById("btnOpenDrop");
      if (clipBtn) clipBtn.classList.toggle("has-waiting", hasWaiting);
      const authNote = document.getElementById("goDropAuthNote");
      const connected = typeof DriveSync !== "undefined" && DriveSync.hasValidToken();
      if (authNote) authNote.classList.toggle("hidden", connected);
      const dz = document.getElementById("goDropzoneBtn");
      const plus = document.getElementById("goDropzonePlus");
      const stage = document.getElementById("goDropStage");
      if (stage) stage.classList.toggle("has-files", hasWaiting);
      const camBtn = document.getElementById("goDropCamBtn");
      if (camBtn) camBtn.classList.toggle("is-uploading", this.uploading);
      if (dz) dz.classList.toggle("is-uploading", this.uploading);
      if (plus) plus.textContent = this.uploading ? "…" : "+";
      const list = document.getElementById("goDropFileList");
      if (!list) return;
      if (!connected) {
        list.innerHTML = "";
        return;
      }
      if (!shownFiles.length) {
        list.innerHTML = `<div class="go-drop-empty">No waiting files</div>`;
        return;
      }
      list.innerHTML = shownFiles.map(f => {
        const safeName = String(f.name || "file").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        const safeId = String(f.id || "").replace(/"/g, "&quot;");
        return `<div class="go-drop-row">
          <div class="go-drop-meta">
            <div class="go-drop-name">${safeName}</div>
            <div class="go-drop-size">${this.formatSize(f.size)}</div>
          </div>
          <button type="button" class="go-drop-dl" data-drop-dl="${safeId}" data-drop-name="${safeName}">Download</button>
          <button type="button" class="go-drop-rm" data-drop-rm="${safeId}" aria-label="Remove ${safeName}">×</button>
        </div>`;
      }).join("");
    },
    open() {
      const bd = document.getElementById("dropModalBackdrop");
      if (bd) bd.classList.remove("hidden");
      this.render();
      if (typeof DriveSync !== "undefined" && DriveSync.hasValidToken()) {
        this.listFiles(DriveSync, false).catch(() => {});
      }
    },
    close() {
      const bd = document.getElementById("dropModalBackdrop");
      if (bd) bd.classList.add("hidden");
    },
    init() {
      document.getElementById("btnOpenDrop")?.addEventListener("click", () => this.open());
      document.getElementById("btnCloseDropModal")?.addEventListener("click", () => this.close());
      document.getElementById("dropModalBackdrop")?.addEventListener("click", (e) => {
        if (e.target === e.currentTarget) this.close();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          const bd = document.getElementById("dropModalBackdrop");
          if (bd && !bd.classList.contains("hidden")) this.close();
        }
      });
      const dz = document.getElementById("goDropzoneBtn");
      const inp = document.getElementById("goDropFileInput");
      const camBtn = document.getElementById("goDropCamBtn");
      const camInp = document.getElementById("goDropCameraInput");
      const handleInputChange = async (inputEl) => {
        let snaps = [];
        try {
          snaps = await this._snapshotFiles(inputEl.files);
        } catch (err) {
          UI.toast(`Read file failed: ${err && err.message ? err.message : err}`);
        } finally {
          inputEl.value = "";
        }
        if (snaps.length) this.uploadFiles(DriveSync, snaps);
      };
      if (camBtn && camInp) {
        camBtn.addEventListener("click", () => { if (!this.uploading) camInp.click(); });
        camInp.addEventListener("change", () => handleInputChange(camInp));
      }
      if (dz && inp) {
        dz.addEventListener("click", () => { if (!this.uploading) inp.click(); });
        inp.addEventListener("change", () => handleInputChange(inp));
        dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("is-dragover"); });
        dz.addEventListener("dragleave", () => dz.classList.remove("is-dragover"));
        dz.addEventListener("drop", (e) => {
          e.preventDefault();
          dz.classList.remove("is-dragover");
          const dropped = (e.dataTransfer && e.dataTransfer.files) ? Array.from(e.dataTransfer.files) : [];
          if (dropped.length) this.uploadFiles(DriveSync, dropped);
        });
      }
      document.getElementById("goDropFileList")?.addEventListener("click", (e) => {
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
      this.render();
    }
  };
  DropSync.init();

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
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", isDay ? "#EFEFEF" : "#000000");

    const mark = document.getElementById("brandDayNightMark");
    if (!mark) return;
    const label = `${isDay ? "Day" : "Night"} (${isManual ? "manual" : "auto"}) · Click to switch`;
    mark.classList.toggle("is-day", isDay);
    mark.classList.toggle("is-night", !isDay);
    mark.setAttribute("aria-label", label);
    mark.setAttribute("aria-pressed", isDay ? "false" : "true");
    mark.innerHTML = isDay ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2" fill="currentColor"></circle><line x1="12" y1="2.5" x2="12" y2="5"></line><line x1="12" y1="19" x2="12" y2="21.5"></line><line x1="4.9" y1="4.9" x2="6.7" y2="6.7"></line><line x1="17.3" y1="17.3" x2="19.1" y2="19.1"></line><line x1="2.5" y1="12" x2="5" y2="12"></line><line x1="19" y1="12" x2="21.5" y2="12"></line><line x1="4.9" y1="19.1" x2="6.7" y2="17.3"></line><line x1="17.3" y1="6.7" x2="19.1" y2="4.9"></line></svg>` : `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
  }
  updateDayNightMark();
  GoTicker.add(updateDayNightMark);
  scheduleNextSunFlip();
  if (window.StudioCore && typeof window.StudioCore.requestSunLocation === "function") {
    window.StudioCore.requestSunLocation(() => { updateDayNightMark(true); scheduleNextSunFlip(); });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        window.StudioCore.requestSunLocation(() => { updateDayNightMark(true); scheduleNextSunFlip(); });
        updateDayNightMark();
        scheduleNextSunFlip();
      }
    });
  }

  /* =====================================================================
   * CalendarSync — Two-way Google Calendar v3 REST API sync for STUDIO Go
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
          if (parsed && typeof parsed === "object" && parsed.eventsByDate) this.cache = parsed;
        }
      } catch (e) {}
    },
    saveCache() {
      try { localStorage.setItem(STUDIO_CONFIG.calendarCacheKey, JSON.stringify(this.cache)); } catch (e) {}
    },
    getCalendarId() {
      return STUDIO_CONFIG.calendarId || "primary";
    },
    toDateKey(d) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },
    parseDateKey(key) {
      const [y, m, d] = String(key).split("-").map(Number);
      return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
    },
    toLocalRfc3339(dateKey, mins) {
      const d = this.parseDateKey(dateKey);
      const clamped = Math.max(0, Math.min(1440, Math.round(mins)));
      if (clamped === 1440) {
        d.setDate(d.getDate() + 1);
        d.setHours(0, 0, 0, 0);
      } else {
        d.setHours(Math.floor(clamped / 60), clamped % 60, 0, 0);
      }
      const pad = n => String(n).padStart(2, "0");
      const tzOffset = -d.getTimezoneOffset();
      const sign = tzOffset >= 0 ? "+" : "-";
      const absOff = Math.abs(tzOffset);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${sign}${pad(Math.floor(absOff / 60))}:${pad(absOff % 60)}`;
    },
    getEventsForDate(dateKey) {
      const arr = this.cache && this.cache.eventsByDate && this.cache.eventsByDate[dateKey];
      return Array.isArray(arr) ? arr : [];
    },
    upsertCachedEvent(dateKey, ev) {
      if (!ev || !ev.gcalEventId) return;
      if (!this.cache.eventsByDate) this.cache.eventsByDate = {};
      const list = this.getEventsForDate(dateKey).slice();
      const idx = list.findIndex(x => x.gcalEventId === ev.gcalEventId);
      if (idx >= 0) list[idx] = { ...list[idx], ...ev };
      else list.push(ev);
      list.sort((a, b) => a.startMin - b.startMin);
      this.cache.eventsByDate[dateKey] = list;
      this.saveCache();
    },
    removeCachedEvent(dateKey, gcalEventId) {
      if (!this.cache.eventsByDate || !Array.isArray(this.cache.eventsByDate[dateKey])) return;
      this.cache.eventsByDate[dateKey] = this.cache.eventsByDate[dateKey].filter(x => x.gcalEventId !== gcalEventId);
      this.saveCache();
    },
    normalizeEvent(ev, calId) {
      if (!ev || ev.status === "cancelled" || !ev.id) return null;
      if (!ev.start || !ev.start.dateTime || !ev.end || !ev.end.dateTime) return null;
      const sDt = new Date(ev.start.dateTime);
      const eDt = new Date(ev.end.dateTime);
      if (isNaN(sDt.getTime()) || isNaN(eDt.getTime())) return null;
      const dateKey = this.toDateKey(sDt);
      const startMin = sDt.getHours() * 60 + sDt.getMinutes();
      let endMin = eDt.getHours() * 60 + eDt.getMinutes();
      if (this.toDateKey(eDt) !== dateKey || endMin <= startMin) {
        endMin = Math.min(1440, Math.max(startMin + 15, this.toDateKey(eDt) !== dateKey ? 1440 : endMin));
      }
      return {
        gcalEventId: ev.id,
        calendarId: calId,
        dateKey,
        title: (ev.summary || "Untitled Event").trim(),
        htmlLink: ev.htmlLink || "",
        startMin,
        endMin
      };
    },
    renderNotice() {
      const box = document.getElementById("goSchedCalNotice");
      const dot = document.getElementById("goSchedCalDot");
      const txt = document.getElementById("goSchedCalText");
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
    async pullFromCalendar(driveSync, showToastMsg = false) {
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
            this.statusMessage = `Calendar scope missing (${codeTag}) — tap Reconnect in ? Sync.`;
          } else if (res.status === 403 && (/accessNotConfigured|SERVICE_DISABLED/i.test(errReason + " " + errStatus) || /not been used|disabled/i.test(errText))) {
            this.status = "api_disabled";
            this.statusMessage = `Google Calendar API disabled on this Cloud project (${codeTag}). Enable it in Cloud Console (Drive sync still works).`;
          } else if (res.status === 401) {
            this.status = "scope_missing";
            this.statusMessage = `Session expired (${codeTag}) — re-sign in via ? Sync.`;
          } else {
            this.status = "error";
            const detail = errText ? ` — ${errText.slice(0, 120)}` : "";
            this.statusMessage = `Calendar error (${codeTag})${detail}`;
          }
          this.renderNotice();
          if (showToastMsg) UI.toast(this.statusMessage);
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
        const tStr = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        this.status = "synced";
        this.statusMessage = `Google Calendar synced (${tStr})`;
        this.renderNotice();
        if (typeof ScheduleSheet !== "undefined") ScheduleSheet.renderIfOpen();
      } catch (err) {
        this.status = "error";
        this.statusMessage = "Offline — showing cached events.";
        this.renderNotice();
        if (showToastMsg) UI.toast(this.statusMessage);
      }
    },
    async createEvent({ dateKey, title, startMin, endMin }) {
      const calId = this.getCalendarId();
      const res = await DriveSync.driveFetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: title,
          start: { dateTime: this.toLocalRfc3339(dateKey, startMin) },
          end: { dateTime: this.toLocalRfc3339(dateKey, endMin) }
        })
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
      const res = await DriveSync.driveFetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events/${encodeURIComponent(gcalEventId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            summary: title,
            start: { dateTime: this.toLocalRfc3339(dateKey, startMin) },
            end: { dateTime: this.toLocalRfc3339(dateKey, endMin) }
          })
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

  /* =====================================================================
   * ScheduleSheet — Minimal mobile schedule modal (GCal + STUDIO prep.json)
   * ===================================================================== */
  function makeDefaultGoRecurringBlocks() {
    const allDays = [0, 1, 2, 3, 4, 5, 6];
    return [
      { id: "rb-gym", title: "Gym & Morning Routine", startMin: 420, endMin: 525, phase: "all", days: allDays, enabled: true },
      { id: "rb-day", title: "Flexible / Studio Block", startMin: 525, endMin: 1125, phase: "all", days: allDays, enabled: true, isDaytimeToggle: true },
      { id: "rb-dinner", title: "Dinner & Reset", startMin: 1125, endMin: 1185, phase: "all", days: allDays, enabled: true },
      { id: "rb-dec-rp", title: "Ruined Place Concept Art", startMin: 1200, endMin: 1320, phase: "dec2026", days: allDays, enabled: true },
      { id: "rb-dec-em", title: "Emerald Layouts (4/night)", startMin: 1320, endMin: 1350, phase: "dec2026", days: allDays, enabled: true },
      { id: "rb-wb-em", title: "Emerald Comic (Full Sprint)", startMin: 1200, endMin: 1350, phase: "winterBreak", days: allDays, enabled: true },
      { id: "rb-sp-study", title: "Homework / Study", startMin: 1200, endMin: 1275, phase: "spring2027", days: [0, 1, 5, 6], enabled: true },
      { id: "rb-sp-em", title: "Emerald Comic (1 page/day)", startMin: 1275, endMin: 1350, phase: "spring2027", days: [0, 1, 5, 6], enabled: true },
      { id: "rb-sp-pers", title: "Personal Time", startMin: 1185, endMin: 1350, phase: "spring2027", days: [2, 4], enabled: true },
      { id: "rb-sp-movie", title: "Movie Night", startMin: 1140, endMin: 1350, phase: "spring2027", days: [3], enabled: true },
      { id: "rb-wind", title: "Wind-Down", startMin: 1350, endMin: 1380, phase: "all", days: allDays, enabled: true },
      { id: "rb-sleep", title: "Sleep Window", startMin: 1380, endMin: 1440, phase: "all", days: allDays, enabled: true },
      { id: "rb-sleep-am", title: "Sleep Window", startMin: 0, endMin: 420, phase: "all", days: allDays, enabled: true }
    ];
  }

  const GO_PENCIL_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>`;

  function layoutOverlapColumns(items) {
    const sorted = items.slice().sort((a, b) => (a.startMin - b.startMin) || ((b.endMin - b.startMin) - (a.endMin - a.startMin)));
    const placed = [];
    let cluster = [];
    let clusterEnd = -1;
    const flushCluster = () => {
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
      if (cluster.length && ev.startMin >= clusterEnd) flushCluster();
      cluster.push(ev);
      clusterEnd = Math.max(clusterEnd, ev.endMin);
    });
    flushCluster();
    return placed;
  }

  const ScheduleSheet = {
    selectedDateKey: "",
    activeTab: "schedule",
    editingState: null,
    beTarget: "local",
    beScope: "day",
    beColor: "",
    PX_PER_MIN: 52 / 60,
    ensureRecurring() {
      if (!Array.isArray(state.recurringBlocks)) {
        state.recurringBlocks = makeDefaultGoRecurringBlocks();
      }
      return state.recurringBlocks;
    },
    getPhaseForDate(dateKey) {
      if (dateKey <= "2026-12-31") return "dec2026";
      if (dateKey <= "2027-01-18") return "winterBreak";
      return "spring2027";
    },
    setTab(tab) {
      this.activeTab = tab === "sprints" ? "sprints" : (tab === "phases" ? "phases" : "schedule");
      const tabsEl = document.getElementById("goSchedTabs");
      if (tabsEl) tabsEl.dataset.activeTab = this.activeTab;
      document.querySelectorAll("#goSchedTabs button").forEach(b => {
        b.classList.toggle("active", b.dataset.goSchedTab === this.activeTab);
      });
      document.getElementById("goSchedMainPane")?.classList.toggle("hidden", this.activeTab !== "schedule");
      document.getElementById("goSchedPhasesPane")?.classList.toggle("hidden", this.activeTab !== "phases");
      document.getElementById("goSchedSprintsPane")?.classList.toggle("hidden", this.activeTab !== "sprints");
      this.render();
    },
    formatSprintLabel(name) {
      const clean = String(name || "").trim();
      if (!clean) return "Active Sprint";
      return /sprint$/i.test(clean) ? clean : `${clean} Sprint`;
    },
    formatSprintRangeShort(startStr, endStr) {
      const fmt = (s) => {
        const [y, m, d] = String(s || "").split("-").map(Number);
        if (!y || !m || !d) return s || "";
        return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      };
      return startStr === endStr ? fmt(startStr) : `${fmt(startStr)} – ${fmt(endStr)}`;
    },
    getActiveSprintForDate(dateKey) {
      const list = Array.isArray(state.customSprints) ? state.customSprints : [];
      const matches = list.filter(s => s && s.name && s.startDate && s.endDate && s.startDate <= dateKey && dateKey <= s.endDate);
      if (!matches.length) return null;
      matches.sort((a, b) => {
        const spanA = String(a.endDate).localeCompare(String(a.startDate));
        const spanB = String(b.endDate).localeCompare(String(b.startDate));
        if (spanA !== spanB) return spanA - spanB;
        return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
      });
      return matches[0];
    },
    renderSprintBadge() {
      const txt = document.getElementById("goSprintBadgeText");
      if (!txt) return;
      const todayKey = CalendarSync.toDateKey(new Date());
      const active = this.getActiveSprintForDate(todayKey);
      if (active) txt.textContent = this.formatSprintLabel(active.name);
      else if (todayKey <= "2026-12-31") txt.textContent = "Dec 29–31 Sprint";
      else if (todayKey <= "2027-01-18") txt.textContent = "Winter Break";
      else txt.textContent = "Spring 2027";
    },
    esc(s) {
      return String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
    },
    minsToInput(m) {
      const c = Math.max(0, Math.min(1439, Math.round(m)));
      return `${String(Math.floor(c / 60)).padStart(2, "0")}:${String(c % 60).padStart(2, "0")}`;
    },
    inputToMins(val) {
      const [h, m] = String(val || "0:0").split(":").map(Number);
      return (h || 0) * 60 + (m || 0);
    },
    formatTime(m) {
      const c = Math.max(0, Math.min(1440, Math.round(m)));
      const h24 = Math.floor(c / 60) % 24;
      const mm = String(c % 60).padStart(2, "0");
      const ampm = h24 >= 12 ? "PM" : "AM";
      const h12 = h24 % 12 || 12;
      return `${h12}:${mm} ${ampm}`;
    },
    formatHour(h) {
      if (h === 0) return "12 AM";
      if (h < 12) return `${h} AM`;
      if (h === 12) return "12 PM";
      return `${h - 12} PM`;
    },
    ensureDateArr(dateKey) {
      if (!state.scheduleOverrides || typeof state.scheduleOverrides !== "object") state.scheduleOverrides = {};
      if (!Array.isArray(state.scheduleOverrides[dateKey])) state.scheduleOverrides[dateKey] = [];
      return state.scheduleOverrides[dateKey];
    },
    getCombinedForDate(dateKey) {
      const localArr = (state.scheduleOverrides && Array.isArray(state.scheduleOverrides[dateKey]))
        ? state.scheduleOverrides[dateKey]
        : [];
      const hasOverride = localArr.length > 0;
      const hiddenRecIds = new Set(localArr.filter(x => x && x.deleted && x.fromRecId).map(x => x.fromRecId));
      const seenGcal = new Set();
      const out = [];

      localArr.filter(x => x && !x.deleted).forEach(b => {
        if (b.gcalEventId) seenGcal.add(b.gcalEventId);
        const effRecId = b.fromRecId || b.recId || "";
        out.push({ ...b, recId: effRecId, isGcal: Boolean(b.gcalEventId), isRecurring: Boolean(effRecId) });
      });

      // Include recurring phase blocks unless overridden away
      if (!hasOverride || localArr.some(x => x && x.fromRecId)) {
        const dObj = CalendarSync.parseDateKey(dateKey);
        const dow = dObj.getDay();
        const phase = this.getPhaseForDate(dateKey);
        const overRecIds = new Set(localArr.filter(x => x && x.fromRecId).map(x => x.fromRecId));
        this.ensureRecurring().forEach(rb => {
          if (!rb || !rb.enabled) return;
          if (hiddenRecIds.has(rb.id) || overRecIds.has(rb.id)) return;
          if (rb.phase !== "all" && rb.phase !== phase) return;
          if (Array.isArray(rb.days) && !rb.days.includes(dow)) return;
          out.push({
            id: `rec:${rb.id}`,
            recId: rb.id,
            title: rb.title,
            startMin: rb.startMin,
            endMin: rb.endMin,
            color: rb.color || "",
            isGcal: false,
            isRecurring: true
          });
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
      CalendarSync.getEventsForDate(dateKey).forEach(ev => {
        if (!ev || !ev.gcalEventId || seenGcal.has(ev.gcalEventId)) return;
        const matchIdx = out.findIndex(item => !item.isGcal && isSameCalEvent(item, ev, 5));
        if (matchIdx >= 0) {
          const prev = out[matchIdx];
          out[matchIdx] = {
            ...prev,
            gcalEventId: ev.gcalEventId,
            calendarId: ev.calendarId || CalendarSync.getCalendarId(),
            htmlLink: ev.htmlLink || "",
            isGcal: true
          };
          seenGcal.add(ev.gcalEventId);
          return;
        }
        out.push({
          id: `gcal-${ev.gcalEventId}`,
          gcalEventId: ev.gcalEventId,
          calendarId: ev.calendarId || CalendarSync.getCalendarId(),
          htmlLink: ev.htmlLink || "",
          title: ev.title,
          startMin: ev.startMin,
          endMin: ev.endMin,
          isGcal: true,
          isRecurring: false
        });
      });
      out.sort((a, b) => (a.startMin || 0) - (b.startMin || 0));
      return out;
    },
    isOpen() {
      const el = document.getElementById("schedModalBackdrop");
      return Boolean(el && !el.classList.contains("hidden"));
    },
    open(initialTab = "schedule") {
      if (!this.selectedDateKey) this.selectedDateKey = CalendarSync.toDateKey(new Date());
      document.getElementById("schedModalBackdrop")?.classList.remove("hidden");
      this.setTab(initialTab);
      if (DriveSync.hasValidToken() && CalendarSync.status !== "synced") {
        CalendarSync.pullFromCalendar(DriveSync, false);
      }
      if (this.activeTab === "schedule") this.scrollToCurrentHour();
    },
    scrollToCurrentHour() {
      const scroller = document.getElementById("goTlScroll");
      if (!scroller) return;
      const isToday = this.selectedDateKey === CalendarSync.toDateKey(new Date());
      const targetHr = isToday ? Math.max(0, new Date().getHours() - 1) : 7;
      setTimeout(() => { scroller.scrollTop = targetHr * 52; }, 20);
    },
    close() {
      document.getElementById("schedModalBackdrop")?.classList.add("hidden");
      this.closeBlockEditor();
    },
    renderIfOpen() {
      if (this.isOpen()) this.render();
    },
    shiftDate(delta) {
      const d = CalendarSync.parseDateKey(this.selectedDateKey);
      d.setDate(d.getDate() + delta);
      this.selectedDateKey = CalendarSync.toDateKey(d);
      this.render();
      this.scrollToCurrentHour();
    },
    render() {
      this.renderSprintBadge();
      if (this.activeTab === "sprints") { this.renderSprints(); return; }
      if (this.activeTab === "phases") { this.renderPhases(); return; }
      const todayKey = CalendarSync.toDateKey(new Date());
      const tom = new Date(); tom.setDate(tom.getDate() + 1);
      const tomKey = CalendarSync.toDateKey(tom);
      const picker = document.getElementById("goSchedDatePicker");
      if (picker) picker.value = this.selectedDateKey;
      const lbl = document.getElementById("goSchedDateLabel");
      if (lbl) {
        lbl.textContent = (window.StudioCore && typeof window.StudioCore.formatCalendarDateLabel === "function")
          ? window.StudioCore.formatCalendarDateLabel(this.selectedDateKey)
          : this.selectedDateKey;
      }
      const todayJump = document.getElementById("btnGoSchedToday");
      if (todayJump) todayJump.classList.toggle("hidden", this.selectedDateKey === todayKey);
      CalendarSync.renderNotice();

      const grid = document.getElementById("goTlGrid");
      if (!grid) return;

      let hoursHtml = "";
      for (let h = 0; h < 24; h++) {
        hoursHtml += `<div class="tl-hour-row" style="top:${h * 52}px;">
          <div class="tl-hour-label">${this.formatHour(h)}</div>
          <div class="tl-hour-slot" data-tl-hour="${h}"></div>
        </div>`;
      }

      const items = layoutOverlapColumns(this.getCombinedForDate(this.selectedDateKey));
      const eventsHtml = items.map(ev => {
        const top = ev.startMin * this.PX_PER_MIN;
        const height = Math.max(24, (ev.endMin - ev.startMin) * this.PX_PER_MIN - 2);
        const colW = 100 / ev._cols;
        const leftPct = ev._col * colW;
        const customStyle = ev.color
          ? `border-left-color:${this.esc(ev.color)};border-color:${this.esc(ev.color)}88;background:${this.esc(ev.color)}2b;`
          : "";
        return `<div class="tl-block ${ev.isGcal ? "is-gcal" : "is-studio"}" style="top:${top}px;height:${height}px;left:${leftPct}%;width:calc(${colW}% - 3px);${customStyle}" data-tl-id="${this.esc(ev.id)}">
          <div class="tl-block-title">${this.esc(ev.title)}</div>
          ${height >= 36 ? `<div class="tl-block-time">${this.esc(this.formatTime(ev.startMin))} – ${this.esc(this.formatTime(ev.endMin))}</div>` : ""}
          <button type="button" class="tl-block-edit" data-tl-edit="${this.esc(ev.id)}" aria-label="Edit block">${GO_PENCIL_SVG}</button>
        </div>`;
      }).join("");

      const now = new Date();
      const nowLine = this.selectedDateKey === todayKey
        ? `<div class="tl-now-line" style="top:${(now.getHours() * 60 + now.getMinutes()) * this.PX_PER_MIN}px;"></div>`
        : "";

      grid.innerHTML = `${hoursHtml}<div class="tl-events-layer">${eventsHtml}</div>${nowLine}`;
      this._renderedItems = items;
    },
    renderPhases() {
      const list = document.getElementById("goPhaseList");
      if (!list) return;
      const blocks = this.ensureRecurring().slice().sort((a, b) => a.startMin - b.startMin);
      const pNames = { all: "All Recurring", dec2026: "Dec 29–31", winterBreak: "Winter Break", spring2027: "Spring 2027" };
      list.innerHTML = blocks.map(b => `
        <div class="go-phase-row" data-phase-id="${this.esc(b.id)}">
          <div style="min-width:0;flex:1;">
            <div style="font-size:12.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${this.esc(b.title)}</div>
            <div style="font-size:11px;color:var(--text-dim);">${this.esc(this.formatTime(b.startMin))} – ${this.esc(this.formatTime(b.endMin))} · ${this.esc(pNames[b.phase] || b.phase)}</div>
          </div>
          <div class="go-phase-actions">
            <button type="button" class="go-icon-btn" data-ph-act="edit" aria-label="Edit">${GO_PENCIL_SVG}</button>
            <button type="button" class="go-icon-btn is-del" data-ph-act="delete" aria-label="Delete">×</button>
          </div>
        </div>`).join("");
    },
    renderSprints() {
      const list = document.getElementById("goSprintList");
      if (!list) return;
      const todayKey = CalendarSync.toDateKey(new Date());
      const sprints = (Array.isArray(state.customSprints) ? state.customSprints : [])
        .slice()
        .sort((a, b) => String(a.startDate || "").localeCompare(String(b.startDate || "")));
      if (!sprints.length) {
        list.innerHTML = `<div class="sched-empty">No custom sprints yet.</div>`;
        return;
      }
      list.innerHTML = sprints.map(s => {
        const isActive = s.startDate <= todayKey && todayKey <= s.endDate;
        return `<div class="sched-item" data-sprint-id="${this.esc(s.id)}">
          <div class="sched-item-top">
            <div class="sched-item-info">
              <span class="sched-item-title">${this.esc(this.formatSprintLabel(s.name))}</span>
              <span class="sched-time-chip">${this.esc(this.formatSprintRangeShort(s.startDate, s.endDate))}</span>
              ${isActive ? `<span class="sched-badge local">Active</span>` : ""}
            </div>
            <button type="button" class="go-icon-btn is-del" data-sp-act="delete" aria-label="Delete">×</button>
          </div>
        </div>`;
      }).join("");
    },
    openBlockEditor(opts) {
      this.editingState = opts || { mode: "new", startMin: 540, endMin: 600 };
      const st = this.editingState;
      document.getElementById("goBlockEditTitle").textContent = st.mode === "new" ? "Add Block" : "Edit Block";
      document.getElementById("goBeTitle").value = st.title || "";
      document.getElementById("goBeStart").value = this.minsToInput(st.startMin ?? 540);
      document.getElementById("goBeEnd").value = this.minsToInput(st.endMin ?? 600);
      this.beTarget = st.isGcal ? "gcal" : "local";
      this.beScope = st.mode === "phase" ? "all" : "day";
      this.beColor = st.color || "";
      document.getElementById("goBeScopeWrap")?.classList.toggle("hidden", !st.isRecurring || st.mode === "phase");
      document.getElementById("btnGoBeDelete")?.classList.toggle("hidden", st.mode === "new");
      this.syncBlockEditorUI();
      document.getElementById("goBlockEditBackdrop")?.classList.remove("hidden");
    },
    closeBlockEditor() {
      document.getElementById("goBlockEditBackdrop")?.classList.add("hidden");
      this.editingState = null;
    },
    syncBlockEditorUI() {
      document.querySelectorAll("#goBeTargetToggle button").forEach(b => {
        b.classList.toggle("active", b.dataset.beTarget === this.beTarget);
      });
      document.querySelectorAll("#goBeScopeWrap button").forEach(b => {
        b.classList.toggle("active", b.dataset.beScope === this.beScope);
      });
      document.querySelectorAll("#goBeSwatches button").forEach(b => {
        b.classList.toggle("active", (b.dataset.beColor || "") === this.beColor);
      });
      const ci = document.getElementById("goBeColorCustom");
      if (ci && this.beColor) ci.value = this.beColor;
    },
    async saveBlockEditor() {
      const title = document.getElementById("goBeTitle").value.trim();
      const sMin = this.inputToMins(document.getElementById("goBeStart").value);
      const eMin = this.inputToMins(document.getElementById("goBeEnd").value);
      if (!title || eMin <= sMin) { UI.toast("Enter title and valid time range"); return; }
      const st = this.editingState || { mode: "new" };
      const nowIso = new Date().toISOString();

      if (st.mode === "phase" || (st.isRecurring && this.beScope === "all" && st.recId)) {
        const rb = this.ensureRecurring().find(x => x.id === st.recId);
        if (rb) { rb.title = title; rb.startMin = sMin; rb.endMin = eMin; rb.color = this.beColor; }
        Store.save(state);
        this.closeBlockEditor();
        this.render();
        return;
      }

      const arr = this.ensureDateArr(this.selectedDateKey);
      if (st.mode === "new") {
        let gcalEventId = "";
        let calendarId = "";
        if (this.beTarget === "gcal" && DriveSync.hasValidToken()) {
          try {
            const created = await CalendarSync.createEvent(title, this.selectedDateKey, sMin, eMin);
            if (created && created.id) { gcalEventId = created.id; calendarId = CalendarSync.getCalendarId(); }
          } catch (_) { UI.toast("Saved locally (Calendar error)"); }
        }
        arr.push({ id: SyncCodec.uid("ov"), title, startMin: sMin, endMin: eMin, color: this.beColor, gcalEventId, calendarId, updatedAt: nowIso });
      } else if (st.isRecurring && this.beScope === "day") {
        arr.push({ id: SyncCodec.uid("ov"), fromRecId: st.recId, title, startMin: sMin, endMin: eMin, color: this.beColor, updatedAt: nowIso });
      } else {
        const existing = arr.find(x => x.id === st.id);
        if (existing) {
          existing.title = title; existing.startMin = sMin; existing.endMin = eMin; existing.color = this.beColor; existing.updatedAt = nowIso;
          if (existing.gcalEventId && DriveSync.hasValidToken()) {
            try { await CalendarSync.updateEvent(existing.gcalEventId, title, this.selectedDateKey, sMin, eMin, existing.calendarId); } catch (_) {}
          }
        } else if (st.gcalEventId) {
          if (DriveSync.hasValidToken()) {
            try { await CalendarSync.updateEvent(st.gcalEventId, title, this.selectedDateKey, sMin, eMin, st.calendarId); } catch (_) {}
          }
          if (this.beColor || st.isRecurring) {
            arr.push({ id: SyncCodec.uid("ov"), fromRecId: st.recId || "", title, startMin: sMin, endMin: eMin, color: this.beColor, gcalEventId: st.gcalEventId, calendarId: st.calendarId || CalendarSync.getCalendarId(), updatedAt: nowIso });
          }
        }
      }
      Store.save(state);
      this.closeBlockEditor();
      this.render();
    },
    async deleteFromBlockEditor() {
      const st = this.editingState;
      if (!st) return;
      const recId = st.recId || st.fromRecId || "";
      if (st.mode === "phase" || ((st.isRecurring || recId) && this.beScope === "all")) {
        const targetIds = new Set([recId, st.id].filter(Boolean));
        state.recurringBlocks = this.ensureRecurring().filter(x => x && !targetIds.has(x.id));
        if (state.scheduleOverrides && typeof state.scheduleOverrides === "object") {
          Object.keys(state.scheduleOverrides).forEach(dk => {
            if (Array.isArray(state.scheduleOverrides[dk])) {
              state.scheduleOverrides[dk] = state.scheduleOverrides[dk].filter(x => {
                if (!x) return false;
                if (recId && x.fromRecId === recId) return false;
                if (st.id && x.id === st.id) return false;
                return true;
              });
            }
          });
        }
        if (recId && typeof SyncCodec.recordDelete === "function") SyncCodec.recordDelete(state, recId);
        if (st.gcalEventId && DriveSync.hasValidToken()) {
          try { await CalendarSync.deleteEvent(st.gcalEventId, st.calendarId); } catch (_) {}
        }
        Store.save(state);
        this.closeBlockEditor();
        this.render();
        return;
      }
      const arr = this.ensureDateArr(this.selectedDateKey);
      if ((st.isRecurring || recId) && this.beScope === "day" && recId) {
        if (st.gcalEventId && DriveSync.hasValidToken()) {
          try { await CalendarSync.deleteEvent(st.gcalEventId, st.calendarId); } catch (_) {}
        }
        const cleaned = arr.filter(x => x && x.id !== st.id && x.fromRecId !== recId);
        cleaned.push({ id: SyncCodec.uid("ov"), fromRecId: recId, deleted: true, updatedAt: new Date().toISOString() });
        state.scheduleOverrides[this.selectedDateKey] = cleaned;
        if (st.id && st.id !== `rec:${recId}` && typeof SyncCodec.recordDelete === "function") {
          SyncCodec.recordDelete(state, st.id);
        }
      } else {
        if (st.gcalEventId && DriveSync.hasValidToken()) {
          try { await CalendarSync.deleteEvent(st.gcalEventId, st.calendarId); } catch (_) {}
        }
        state.scheduleOverrides[this.selectedDateKey] = arr.filter(x => x && x.id !== st.id);
        if (st.id && typeof SyncCodec.recordDelete === "function") SyncCodec.recordDelete(state, st.id);
      }
      Store.save(state);
      this.closeBlockEditor();
      this.render();
    },
    init() {
      this.selectedDateKey = CalendarSync.toDateKey(new Date());
      this.renderSprintBadge();
      document.getElementById("btnOpenCalendarTop")?.addEventListener("click", () => this.open("schedule"));
      document.getElementById("goSprintBadge")?.addEventListener("click", () => this.open("sprints"));
      document.getElementById("btnCloseSchedModal")?.addEventListener("click", () => this.close());
      document.getElementById("schedModalBackdrop")?.addEventListener("click", (e) => {
        if (e.target === e.currentTarget) this.close();
      });
      document.querySelectorAll("#goSchedTabs button").forEach(b => {
        b.addEventListener("click", () => this.setTab(b.dataset.goSchedTab));
      });
      document.getElementById("btnGoSchedPrev")?.addEventListener("click", () => this.shiftDate(-1));
      document.getElementById("btnGoSchedNext")?.addEventListener("click", () => this.shiftDate(1));
      document.getElementById("btnGoSchedToday")?.addEventListener("click", () => { this.selectedDateKey = CalendarSync.toDateKey(new Date()); this.render(); this.scrollToCurrentHour(); });
      document.getElementById("btnGoSchedTomorrow")?.addEventListener("click", () => { const t = new Date(); t.setDate(t.getDate() + 1); this.selectedDateKey = CalendarSync.toDateKey(t); this.render(); this.scrollToCurrentHour(); });
      document.getElementById("goSchedDatePicker")?.addEventListener("change", (e) => { if (e.target.value) { this.selectedDateKey = e.target.value; this.render(); } });
      document.getElementById("goSchedDatePillWrap")?.addEventListener("click", () => { const p = document.getElementById("goSchedDatePicker"); if (p && typeof p.showPicker === "function") { try { p.showPicker(); } catch {} } });
      document.getElementById("btnGoSchedRefresh")?.addEventListener("click", () => { if (DriveSync.hasValidToken()) CalendarSync.pullFromCalendar(DriveSync, true); else UI.toast("Sign in to sync Calendar"); });
      document.getElementById("btnGoTlQuickAdd")?.addEventListener("click", () => {
        const h = new Date().getHours();
        this.openBlockEditor({ mode: "new", startMin: h * 60, endMin: Math.min(1440, (h + 1) * 60) });
      });

      document.getElementById("goTlGrid")?.addEventListener("click", (e) => {
        const slot = e.target.closest("[data-tl-hour]");
        if (slot) {
          const h = Number(slot.dataset.tlHour) || 9;
          this.openBlockEditor({ mode: "new", startMin: h * 60, endMin: Math.min(1440, (h + 1) * 60) });
          return;
        }
        const blk = e.target.closest("[data-tl-id], [data-tl-edit]");
        if (blk) {
          const id = blk.dataset.tlEdit || blk.dataset.tlId;
          const ev = (this._renderedItems || []).find(x => x.id === id);
          if (ev) this.openBlockEditor({ ...ev, mode: "edit" });
        }
      });

      // Block Editor bindings
      document.getElementById("btnCloseGoBlockEdit")?.addEventListener("click", () => this.closeBlockEditor());
      document.getElementById("goBlockEditBackdrop")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) this.closeBlockEditor(); });
      document.querySelectorAll("#goBeTargetToggle button").forEach(b => b.addEventListener("click", () => { this.beTarget = b.dataset.beTarget; this.syncBlockEditorUI(); }));
      document.querySelectorAll("#goBeScopeWrap button").forEach(b => b.addEventListener("click", () => { this.beScope = b.dataset.beScope; this.syncBlockEditorUI(); }));
      document.querySelectorAll("#goBeSwatches button").forEach(b => b.addEventListener("click", () => { this.beColor = b.dataset.beColor || ""; this.syncBlockEditorUI(); }));
      document.getElementById("goBeColorCustom")?.addEventListener("input", (e) => { this.beColor = e.target.value; this.syncBlockEditorUI(); });
      document.getElementById("btnGoBeSave")?.addEventListener("click", () => this.saveBlockEditor());
      document.getElementById("btnGoBeDelete")?.addEventListener("click", () => this.deleteFromBlockEditor());

      // Phases tab bindings
      document.getElementById("btnGoAddPhase")?.addEventListener("click", () => {
        const title = document.getElementById("goAddPhaseTitle").value.trim();
        const sMin = this.inputToMins(document.getElementById("goAddPhaseStart").value);
        const eMin = this.inputToMins(document.getElementById("goAddPhaseEnd").value);
        const phase = document.getElementById("goAddPhaseGroup").value;
        if (!title || eMin <= sMin) { UI.toast("Enter valid recurring block"); return; }
        this.ensureRecurring().push({ id: SyncCodec.uid("rb"), title, phase, startMin: sMin, endMin: eMin, days: [0, 1, 2, 3, 4, 5, 6], enabled: true });
        document.getElementById("goAddPhaseTitle").value = "";
        Store.save(state);
        this.renderPhases();
      });
      document.getElementById("goPhaseList")?.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-ph-act]");
        if (!btn) return;
        const row = btn.closest("[data-phase-id]");
        const rb = this.ensureRecurring().find(x => x.id === row?.dataset.phaseId);
        if (!rb) return;
        if (btn.dataset.phAct === "edit") {
          this.openBlockEditor({ mode: "phase", recId: rb.id, title: rb.title, startMin: rb.startMin, endMin: rb.endMin, color: rb.color || "", isRecurring: true });
        } else if (btn.dataset.phAct === "delete") {
          state.recurringBlocks = this.ensureRecurring().filter(x => x.id !== rb.id);
          Store.save(state);
          this.renderPhases();
          }
      });

      // Sprints tab bindings
      document.getElementById("btnGoAddSprint")?.addEventListener("click", () => {
        const name = document.getElementById("goAddSprintName").value.trim();
        const startDate = document.getElementById("goAddSprintStart").value;
        const endDate = document.getElementById("goAddSprintEnd").value;
        if (!name || !startDate || !endDate || endDate < startDate) { UI.toast("Enter name & valid dates"); return; }
        const nowIso = new Date().toISOString();
        if (!Array.isArray(state.customSprints)) state.customSprints = [];
        state.customSprints.push({ id: SyncCodec.uid("sp"), name, startDate, endDate, createdAt: nowIso, updatedAt: nowIso });
        document.getElementById("goAddSprintName").value = "";
        Store.save(state);
        this.renderSprints();
        this.renderSprintBadge();
      });
      document.getElementById("goSprintList")?.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-sp-act]");
        if (!btn) return;
        const id = btn.closest("[data-sprint-id]")?.dataset.sprintId;
        if (!id) return;
        state.customSprints = (state.customSprints || []).filter(x => x.id !== id);
        if (typeof SyncCodec.recordDelete === "function") SyncCodec.recordDelete(state, id);
        Store.save(state);
        this.renderSprints();
        this.renderSprintBadge();
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          const be = document.getElementById("goBlockEditBackdrop");
          if (be && !be.classList.contains("hidden")) { this.closeBlockEditor(); return; }
          if (this.isOpen()) this.close();
        }
      });
    }
  };
  /* =====================================================================
   * WhiteboardSheet — Single-slot 168-char ephemeral sticky note (24h / Keep)
   * ===================================================================== */
  const WhiteboardSheet = {
    STORAGE_KEY: "studio_go_whiteboard_v1",
    KEPT_STORAGE_KEY: "studio_go_kept_stickies_v1",
    DAY_MS: 24 * 60 * 60 * 1000,
    WARN_MS: 60 * 60 * 1000,
    data: { text: "", createdAt: 0, expiresAt: 0, keep: false, durationHours: 2, updatedAt: 0 },
    DASH_PIN_KEY: "studio_go_dash_pins_v1",
    PINS_TS_KEY: "studio_go_pins_updated_at_v1",
    keptStickies: [],
    dashboardPinnedIds: [],
    pinsUpdatedAt: 0,
    _swapCandidateId: null,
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
      if (typeof UI !== "undefined" && UI.toast) UI.toast(msg);
    },
    recordTombstone(id) {
      if (!id) return;
      if (typeof DriveSync !== "undefined" && typeof DriveSync.recordDeleted === "function") {
        DriveSync.recordDeleted(id);
      } else if (state && typeof state === "object") {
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
      const cap = (window.StudioCore && window.StudioCore.MAX_KEPT_STICKIES) || 7;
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
      try {
        const rawPinsTs = Number(localStorage.getItem(this.PINS_TS_KEY) || 0);
        if (Number.isFinite(rawPinsTs) && rawPinsTs > 0) this.pinsUpdatedAt = rawPinsTs;
        const rawPins = localStorage.getItem(this.DASH_PIN_KEY);
        if (rawPins && window.StudioCore && typeof window.StudioCore.normalizePinnedIds === "function") {
          this.dashboardPinnedIds = window.StudioCore.normalizePinnedIds(JSON.parse(rawPins), this.keptStickies, 3);
        } else if (Array.isArray(this.keptStickies) && this.keptStickies.length && !rawPins) {
          this.dashboardPinnedIds = this.keptStickies.slice(0, 3).map(k => k.id);
        }
      } catch {}
      if (!this.activeKeptId && typeof this._resolveMatchingKeptId === "function") {
        const matched = this._resolveMatchingKeptId(this.data && this.data.text);
        if (matched) this.activeKeptId = matched;
      }
      this.checkExpiry(true);
    },
    persist(scheduleSync = true) {
      try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.data)); } catch {}
      try { localStorage.setItem(this.KEPT_STORAGE_KEY, JSON.stringify(this.keptStickies || [])); } catch (e) { if (typeof UI !== "undefined" && UI.toast) UI.toast("Storage full — delete an old voice or photo sticky."); }
      try { localStorage.setItem(this.DASH_PIN_KEY, JSON.stringify(this.dashboardPinnedIds || [])); } catch {}
      try { localStorage.setItem(this.PINS_TS_KEY, String(Number(this.pinsUpdatedAt) || 0)); } catch {}
      if (state && typeof state === "object") {
        const unified = Array.isArray(this.dashboardPinnedIds) ? [...this.dashboardPinnedIds] : [];
        state.whiteboard = { ...this.data };
        state.keptStickies = Array.isArray(this.keptStickies) ? this.keptStickies.map(k => ({ ...k })) : [];
        state.pinnedStickyIds = unified;
        state.pinsUpdatedAt = Number(this.pinsUpdatedAt) || 0;
        state.dashboardPinnedIds = unified;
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
      if (Array.isArray(this.dashboardPinnedIds) && this.dashboardPinnedIds.length) {
        const activeIds = new Set(this.keptStickies.map(k => k && k.id).filter(Boolean));
        const delMap = (deletedIds && typeof deletedIds === "object") ? deletedIds : {};
        const expSet = new Set(prunedInfo.expiredIds || []);
        const filteredPins = this.dashboardPinnedIds.filter(pid => {
          if (delMap[pid] || expSet.has(pid)) return false;
          if (activeIds.size > 0 && !activeIds.has(pid)) return false;
          return true;
        });
        if (JSON.stringify(filteredPins) !== JSON.stringify(this.dashboardPinnedIds)) {
          this.dashboardPinnedIds = filteredPins;
          if (prunedInfo.expiredIds.length || filteredPins.some(() => true)) {
            this.persist(false);
          }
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
      const cap = (window.StudioCore && window.StudioCore.MAX_PINNED_STICKIES) || 3;
      return Array.isArray(this.dashboardPinnedIds) ? this.dashboardPinnedIds.slice(0, cap) : [];
    },
    mergeRemotePins(remoteIds, remoteUpdatedAt, deletedIds) {
      if (!Array.isArray(remoteIds)) return false;
      const remoteTs = Number(remoteUpdatedAt) > 0 ? Number(remoteUpdatedAt) : 0;
      const localTs = Number(this.pinsUpdatedAt) > 0 ? Number(this.pinsUpdatedAt) : 0;
      // Last-write-wins: never overwrite local pins with an older or timestamp-less remote pull
      if (remoteTs <= localTs) return false;
      const cap = (window.StudioCore && window.StudioCore.MAX_PINNED_STICKIES) || 3;
      const delMap = (deletedIds && typeof deletedIds === "object") ? deletedIds : {};
      const cleaned = remoteIds.map(id => String(id || "").trim()).filter(id => id && !delMap[id]);
      const next = (window.StudioCore && typeof window.StudioCore.normalizePinnedIds === "function")
        ? window.StudioCore.normalizePinnedIds(cleaned, this.keptStickies, cap)
        : cleaned.slice(0, cap);
      const changed = JSON.stringify(next) !== JSON.stringify(this.dashboardPinnedIds) || remoteTs !== localTs;
      this.dashboardPinnedIds = next;
      this.pinsUpdatedAt = remoteTs;
      if (changed) {
        this.persist(false);
        this.renderHomeWall();
        if (this.isOpen()) this.syncModalUI(false);
      }
      return changed;
    },
    getVisibleKept() {
      const cap = (window.StudioCore && window.StudioCore.MAX_KEPT_STICKIES) || 7;
      return Array.isArray(this.keptStickies) ? this.keptStickies.slice(0, cap) : [];
    },
    renderKeptRow() {
      this.pruneExpiredStickies(true);
      const row = document.getElementById("wbKeptRow");
      if (!row || !window.StudioCore || typeof window.StudioCore.renderKeptStickiesRow !== "function") return;
      const cap = window.StudioCore.MAX_KEPT_STICKIES_MOBILE;
      const ta = document.getElementById("wbTextarea");
      const hasDraftText = Boolean((ta && String(ta.value || "").trim().length > 0) || this.hasText());
      const showNew = Boolean(this.activeKeptId || hasDraftText);
      const onReorder = (orderedIds) => {
        if (window.StudioCore && typeof window.StudioCore.reorderStickiesByIds === "function") {
          this.keptStickies = window.StudioCore.reorderStickiesByIds(this.keptStickies, orderedIds);
          this.persist(true);
          this.renderKeptRow();
        }
      };
      window.StudioCore.renderKeptStickiesRow(row, this.getVisibleKept(), this.activeKeptId, (item) => {
        this.loadKeptSticky(item);
      }, {
        maxCap: cap,
        isDesktop: false,
        showNewButton: showNew,
        onNew: () => this.startNewSticky(),
        onReorder
      });
      this.renderHomeWall(onReorder);
    },
    getDashboardPinnedItems() {
      const ids = (window.StudioCore && typeof window.StudioCore.normalizePinnedIds === "function")
        ? window.StudioCore.normalizePinnedIds(this.dashboardPinnedIds, this.keptStickies, 3)
        : (this.dashboardPinnedIds || []).slice(0, 3);
      this.dashboardPinnedIds = ids;
      const byId = new Map((this.keptStickies || []).map(k => [k.id, k]));
      return ids.map(id => byId.get(id)).filter(Boolean);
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
    togglePinDashboard() {
      const ta = document.getElementById("wbTextarea");
      const rawText = ta ? String(ta.value || "").slice(0, this.getMaxChars()) : String(this.data.text || "");
      const matchedId = this._resolveMatchingKeptId(rawText);
      if (matchedId) this.activeKeptId = matchedId;
      if (!rawText.trim() && !this.hasPhoto() && !this.activeKeptId) {
        this.toastMsg("Write a sticky first to pin it.");
        return;
      }
      if (!this.activeKeptId && (rawText.trim() || this.hasPhoto())) {
        this.saveNote(rawText, this.data.keep);
      }
      const id = this.activeKeptId;
      if (!id) return;
      const pins = Array.isArray(this.dashboardPinnedIds) ? [...this.dashboardPinnedIds] : [];
      const idx = pins.indexOf(id);
      if (idx >= 0) {
        pins.splice(idx, 1);
        this.dashboardPinnedIds = pins;
        this.pinsUpdatedAt = Date.now();
        this._swapCandidateId = null;
        this.persist(true);
        this.renderKeptRow();
        this.syncModalUI(false);
        window.StudioCore?.pulseEl?.(document.getElementById("wbPinDashBtn"));
        return;
      }
      if (pins.length < 3) {
        pins.push(id);
        this.dashboardPinnedIds = pins;
        this.pinsUpdatedAt = Date.now();
        this._swapCandidateId = null;
        this.persist(true);
        this.renderKeptRow();
        this.syncModalUI(false);
        window.StudioCore?.pulseEl?.(document.getElementById("wbPinDashBtn"));
        return;
      }
      // 3/3 full -> close editor & enter shake-to-swap mode on dashboard!
      this._swapCandidateId = id;
      this.close();
      this.renderHomeWall();
    },
    cancelSwapMode() {
      this._swapCandidateId = null;
      this.renderHomeWall();
    },
    renderHomeWall() {
      const wall = document.getElementById("goHomeStickyWall");
      const banner = document.getElementById("goSwapBanner");
      if (!wall || !window.StudioCore || typeof window.StudioCore.renderKeptStickiesRow !== "function") return;
      const pinned = this.getDashboardPinnedItems();
      const isSwapping = Boolean(this._swapCandidateId && pinned.length >= 3);
      if (banner) banner.classList.toggle("hidden", !isSwapping);
      window.StudioCore.renderKeptStickiesRow(wall, pinned, null, (item, el) => {
        if (this._swapCandidateId && isSwapping) {
          const newId = this._swapCandidateId;
          this._swapCandidateId = null;
          window.StudioCore.animateStickyFallOff(el, () => {
            this.dashboardPinnedIds = this.dashboardPinnedIds.map(pid => pid === item.id ? newId : pid);
            this.pinsUpdatedAt = Date.now();
            this.persist(true);
            this.renderKeptRow();
          });
          return;
        }
        this.loadKeptSticky(item);
        this.open();
      }, {
        maxCap: 3,
        isDesktop: false,
        showNewButton: false,
        isSwapping,
        onReorder: (orderedIds) => {
          this.dashboardPinnedIds = orderedIds.slice(0, 3);
          this.pinsUpdatedAt = Date.now();
          this.persist(true);
          this.renderHomeWall();
        }
      });
    },
    requestSummary(id, text) {
      if (!id) return;
      const clean = String(text || "").replace(/\s+/g, " ").trim();
      if (!clean) return;
      const localSum = (window.StudioCore && typeof window.StudioCore.buildLocalStickySummary === "function")
        ? window.StudioCore.buildLocalStickySummary(clean)
        : clean.slice(0, 26);
      const item = this.keptStickies.find(k => k.id === id);
      if (item && !item.summary) {
        item.summary = localSum;
      }
      const endpoint = (typeof this.getAiEndpoint === "function") ? this.getAiEndpoint() : "";
      if (!endpoint || clean.length <= 26) return;
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ mode: "summarize", text: clean })
      })
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          const sum = data && typeof data.summary === "string" ? data.summary.replace(/\s+/g, " ").trim().slice(0, 40) : "";
          if (!sum) return;
          const target = this.keptStickies.find(k => k.id === id);
          if (!target || String(target.text || "").replace(/\s+/g, " ").trim() !== clean) return;
          target.summary = sum;
          this.persist(false);
          this.renderKeptRow();
        })
        .catch(() => {});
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
      const btn = document.getElementById("goWhiteboardBtn");
      if (!btn) return;
      const active = this.hasContent();
      btn.classList.remove("is-filled", "is-warning");
      if (!active) {
        btn.innerHTML = '<img src="./studio-sticky.svg?v=130" class="studio-sticky-img" width="20" height="20" alt="" aria-hidden="true">';
        btn.setAttribute("aria-label", "Sticky empty. Tap to add a note.");
        return;
      }
      if (!this.data.keep && this.data.expiresAt > 0) {
        const rem = this.data.expiresAt - Date.now();
        if (rem > 0 && rem <= this.WARN_MS) {
          btn.textContent = "!";
          btn.classList.add("is-warning");
          btn.setAttribute("aria-label", `Sticky expiring soon: ${this.formatRemaining(rem)}`);
          return;
        }
      }
      btn.textContent = "";
      btn.classList.add("is-filled");
      btn.setAttribute("aria-label", this.data.keep ? "Sticky note kept. Tap to view." : "Sticky note active. Tap to view.");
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
        const maxKept = window.StudioCore.MAX_KEPT_STICKIES_MOBILE;
        const isFull = false;
        const tfGroup = document.getElementById("wbTimeframeGroup");
        if (tfGroup) tfGroup.classList.toggle("is-max-full", isFull);
        bKeep.classList.toggle("is-hidden-full", isFull);
        bKeep.hidden = isFull;
        bKeep.disabled = isFull;
        bKeep.setAttribute("aria-hidden", isFull ? "true" : "false");
        bKeep.classList.toggle("is-active", Boolean(this.data.keep && (this.activeKeptId || !isFull)));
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
      const pinBtn = document.getElementById("wbPinDashBtn");
      if (pinBtn) {
        const isPinned = Boolean(this.activeKeptId && Array.isArray(this.dashboardPinnedIds) && this.dashboardPinnedIds.includes(this.activeKeptId));
        pinBtn.classList.toggle("is-pinned", isPinned);
      }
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
      const maxKept = (window.StudioCore && window.StudioCore.MAX_KEPT_STICKIES) || 7;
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
          if (this.getVisibleKept().length >= maxKept) {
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
          if (this.getVisibleKept().length < maxKept) {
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
      if (this.activeKeptId && hasContent) this.requestSummary(this.activeKeptId, rawText);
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
      const maxKept = (window.StudioCore && window.StudioCore.MAX_KEPT_STICKIES) || 7;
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
            const textChanged = existing.text !== text;
            existing.text = text;
            existing.updatedAt = now;
            if (textChanged) existing.summary = window.StudioCore.buildLocalStickySummary(text);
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
        if (this.getVisibleKept().length < maxKept) {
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
        const u = String((typeof FeedTicker !== "undefined" && typeof FeedTicker.getPrivateFeedUrl === "function") ? FeedTicker.getPrivateFeedUrl() : localStorage.getItem("studio_go_private_feed_url_v1") || "").trim();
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
          if (!out.skipped) if (typeof UI !== "undefined" && UI.toast) UI.toast(`STUDIO polish unavailable (${out.error}) \u2014 kept live note.`);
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
          if (!out.skipped) if (typeof UI !== "undefined" && UI.toast) UI.toast(`STUDIO transcription unavailable (${out.error}) \u2014 kept live note.`);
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
        if (this._aiSeq === seq) { if (typeof UI !== "undefined" && UI.toast) UI.toast(`STUDIO transcription unavailable (${window.StudioCore.cleanErrorMessage(err, "read error")}) \u2014 kept live note.`); }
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

      if (this._disableMicProbe) return;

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
      const wasListening = this._listening || Boolean(this._rec);
      const hadSpeech = Boolean(this._dictHadSpeech);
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
      this._dictHadSpeech = false;

      if (!runAi) {
        this._aiSeq += 1;
        this._aiBusy = false;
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
          if (runAi && wasListening && hadSpeech && fullText.trim()) {
            const endpoint = this.getAiEndpoint();
            if (endpoint) this.runAiPolish(fullText, inputStamp);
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
            if (typeof UI !== "undefined" && UI.toast) UI.toast("Microphone access blocked.");
          } else if (code === "audio-capture") {
            if (typeof UI !== "undefined" && UI.toast) UI.toast("Microphone unavailable.");
          } else if (code === "network") {
            if (typeof UI !== "undefined" && UI.toast) UI.toast("Dictation network error.");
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
        if (typeof UI !== "undefined" && UI.toast) UI.toast("Voice dictation couldn't start.");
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
        if (Array.isArray(this.dashboardPinnedIds) && this.dashboardPinnedIds.includes(oldId)) {
          this.dashboardPinnedIds = this.dashboardPinnedIds.filter(x => x !== oldId);
          this.pinsUpdatedAt = Date.now();
        }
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
      this.renderKeptRow();
      this.renderButton();
      document.getElementById("goWhiteboardBtn")?.addEventListener("click", () => this.open());
      const keptRowEl = document.getElementById("wbKeptRow");
      if (keptRowEl) {
        ["touchstart", "touchmove"].forEach((evt) => {
          keptRowEl.addEventListener(evt, (e) => { e.stopPropagation(); }, { passive: true });
        });
      }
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
      document.getElementById("wbPinDashBtn")?.addEventListener("click", (e) => { e.stopPropagation(); this.togglePinDashboard(); });
      document.getElementById("goSwapCancelBtn")?.addEventListener("click", (e) => { e.stopPropagation(); this.cancelSwapMode(); });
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
      GoTicker.add(() => {
        this.renderButton();
        if (this.isOpen()) this.syncModalUI();
      });
    }
  };
  WhiteboardSheet.init();

  /* =====================================================================
   * FeedTicker — Scrolling • FEED ticker powered by STUDIO Sync/news.json
   * Caches latest headlines in localStorage; tap opens detail modal.
   * ===================================================================== */
  const FeedTicker = {
    headlines: [],
    activeItem: null,
    defaultHeadlines() {
      const connected = (typeof DriveSync !== "undefined" && typeof DriveSync.hasValidToken === "function" && DriveSync.hasValidToken());
      const hasPrivate = Boolean(this.getPrivateFeedUrl());
      if (connected || hasPrivate) {
        return [
          {
            id: "default-feed-connected",
            tag: "",
            text: "No feed items yet — tap Sync or check feed URL",
            detail: "No readable news.json headlines were returned yet. Add your Private Feed URL in Sync or verify news.json inside STUDIO Sync, then tap Sync.",
            url: ""
          }
        ];
      }
      return [
        {
          id: "default-feed-1",
          tag: "",
          text: "Connect Drive or add Private Feed URL",
          detail: "Open Sync to connect Google Drive or paste your Private Feed URL to load live headlines.",
          url: ""
        }
      ];
    },
    tagClass(tag) {
      const t = String(tag || "FEED").trim().toLowerCase();
      if (["trend", "idea", "tip", "deadline", "inbox", "client", "news", "studio"].includes(t)) return "tag-" + t;
      return "";
    },
    loadCache() {
      try {
        const raw = localStorage.getItem(STUDIO_CONFIG.newsCacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          const list = Array.isArray(parsed)
            ? parsed
            : (parsed && Array.isArray(parsed.headlines) ? parsed.headlines : []);
          const valid = list.filter(h => h && (h.text || h.title));
          if (valid.length > 0) {
            this.headlines = valid.map((h, i) => ({
              id: h.id || `n-${i}`,
              tag: String(h.tag || "NEWS").toUpperCase(),
              text: String(h.text || h.title || "").trim(),
              detail: String(h.detail || h.summary || h.text || h.title || "").trim(),
              url: typeof h.url === "string" ? h.url.trim() : "",
              source: typeof h.source === "string" ? h.source.trim() : ""
            }));
            return;
          }
        }
      } catch (_) {}
      this.headlines = [];
    },
    saveCache(list) {
      const clean = (Array.isArray(list) ? list : [])
        .filter(h => h && (h.text || h.title))
        .map((h, i) => ({
          id: h.id || `n-${i}`,
          tag: String(h.tag || "NEWS").toUpperCase(),
          text: String(h.text || h.title || "").trim(),
          detail: String(h.detail || h.summary || h.text || h.title || "").trim(),
          url: typeof h.url === "string" ? h.url.trim() : ""
        }));
      if (clean.length === 0) return false;
      this.headlines = clean;
      try {
        localStorage.setItem(STUDIO_CONFIG.newsCacheKey, JSON.stringify({
          schemaVersion: 1,
          updatedAt: new Date().toISOString(),
          headlines: clean
        }));
      } catch (_) {}
      return true;
    },
    escape(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    },
    render() {
      const track = document.getElementById("goFeedTrack");
      if (!track) return;
      const items = (this.headlines && this.headlines.length > 0) ? this.headlines : this.defaultHeadlines();
      const single = items.map((h, idx) => {
        const rawTag = String(h.tag || "").trim().toUpperCase();
        const showTag = Boolean(rawTag && rawTag !== "FEED");
        const tagHtml = showTag
          ? `<span class="go-feed-tag ${this.tagClass(rawTag)}">${this.escape(rawTag)}</span>`
          : "";
        return `<button type="button" class="go-feed-item" data-feed-idx="${idx}">`
          + tagHtml
          + `<span>${this.escape(h.text)}</span>`
          + `</button><span class="go-feed-sep" aria-hidden="true">•</span>`;
      }).join("");
      // Duplicate for seamless infinite loop
      track.innerHTML = single + single;
      const secs = Math.max(24, Math.min(90, items.length * 14));
      track.style.animationDuration = `${secs}s`;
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
      if (state && typeof state === "object") {
        state.privateFeedUrl = clean;
        state.privateFeedUrlUpdatedAt = iso;
      }
      const inp = document.getElementById("goPrivateFeedUrlInput");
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
        const rawText = await res.text();
        if (!rawText || !rawText.trim()) return false;
        const parsed = JSON.parse(rawText);
        const list = Array.isArray(parsed)
          ? parsed
          : (parsed && Array.isArray(parsed.headlines) ? parsed.headlines : []);
        if (this.saveCache(list)) {
          this.render();
          this._lastFetchMs = Date.now();
          return true;
        }
      } catch (_) {}
      return false;
    },
    async syncFromDrive(driveSync) {
      // 1. Try Private Feed URL first (works even without Drive OAuth)
      if (await this.pullPrivateFeed()) return true;
      // 2. Fallback to Drive news.json if connected
      if (!driveSync || !driveSync.hasValidToken || !driveSync.hasValidToken()) return false;
      const folderId = (typeof DriveSync !== "undefined" && DriveSync.meta && DriveSync.meta.folderId) || STUDIO_CONFIG.driveFolderId || "";
      const fileName = STUDIO_CONFIG.newsFileName || "news.json";
      let fileId = "";
      try {
        // Match desktop STUDIO query: search news.json globally (not restricted to parent) ordered by newest
        const q = encodeURIComponent(`name='${fileName.replace(/'/g, "\'")}' and trashed=false`);
        const findRes = await driveSync.driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime,parents)&pageSize=5`);
        if (findRes.ok) {
          const data = await findRes.json();
          const files = (data && Array.isArray(data.files)) ? data.files : [];
          const inFolder = files.find(f => Array.isArray(f.parents) && f.parents.includes(folderId));
          if (inFolder && inFolder.id) fileId = inFolder.id;
          else if (files[0] && files[0].id) fileId = files[0].id;
        }
      } catch (_) {}
      if (!fileId) fileId = STUDIO_CONFIG.newsFileId || "";
      if (!fileId) {
        this.render();
        return false;
      }
      const res = await driveSync.driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`);
      if (!res.ok) {
        this.render();
        return false;
      }
      const rawText = await res.text();
      if (!rawText || !rawText.trim()) {
        this.render();
        return false;
      }
      const parsed = JSON.parse(rawText);
      const list = Array.isArray(parsed)
        ? parsed
        : (parsed && Array.isArray(parsed.headlines) ? parsed.headlines : []);
      if (this.saveCache(list)) {
        this.render();
        return true;
      }
      this.render();
      return false;
    },
    isOpen() {
      const bd = document.getElementById("newsDetailModalBackdrop");
      return Boolean(bd && !bd.classList.contains("hidden"));
    },
    openDetail(idx) {
      const items = (this.headlines && this.headlines.length > 0) ? this.headlines : this.defaultHeadlines();
      const item = items[Number(idx)];
      if (!item) return;
      this.activeItem = item;
      const tagEl = document.getElementById("newsDetailTag");
      const headEl = document.getElementById("newsDetailHeadline");
      const bodyEl = document.getElementById("newsDetailBody");
      const linkEl = document.getElementById("newsDetailLink");
      const tag = String(item.tag || "").trim().toUpperCase();
      if (tagEl) {
        const displayTag = tag && tag !== "FEED" ? tag : "FEED";
        tagEl.textContent = displayTag;
        tagEl.className = `go-feed-tag ${this.tagClass(displayTag)}`.trim();
      }
      if (headEl) headEl.textContent = item.text || "";
      if (bodyEl) bodyEl.textContent = item.detail || item.text || "";
      if (linkEl) {
        const cleanUrl = typeof item.url === "string" ? item.url.trim() : "";
        if (cleanUrl && /^https?:\/\//i.test(cleanUrl)) {
          linkEl.href = cleanUrl;
          linkEl.classList.remove("hidden");
        } else {
          linkEl.removeAttribute("href");
          linkEl.classList.add("hidden");
        }
      }
      const saveBtn = document.getElementById("btnNewsDetailSaveToTasks");
      if (saveBtn) {
        const already = this.isSavedToMyTasks(item);
        saveBtn.textContent = already ? "Saved ✓" : "Save to My Tasks";
        saveBtn.classList.toggle("is-saved", already);
        saveBtn.disabled = already;
      }
      document.getElementById("newsDetailModalBackdrop")?.classList.remove("hidden");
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
      if (!item || !Array.isArray(state.userTasks)) return false;
      const txt = String(item.text || item.title || "").trim().toLowerCase();
      const url = typeof item.url === "string" ? item.url.trim() : "";
      return state.userTasks.some(t => t && ((url && t.url === url) || (txt && String(t.title || "").trim().toLowerCase() === txt)));
    },
    saveToMyTasks(item) {
      if (!item) return false;
      if (this.isSavedToMyTasks(item)) return true;
      const title = String(item.text || item.title || "").trim().slice(0, 200);
      if (!title) return false;
      const url = (typeof item.url === "string" && /^https?:\/\//i.test(item.url.trim())) ? item.url.trim() : "";
      const source = this._deriveSource(item).slice(0, 80);
      state.userTasks.unshift({ id: SyncCodec.uid("me"), title, done: false, ...(source ? { source } : {}), ...(url ? { url } : {}), updatedAt: new Date().toISOString() });
      Store.save(state);
      UI.render();
      return true;
    },
    closeDetail() {
      document.getElementById("newsDetailModalBackdrop")?.classList.add("hidden");
    },
    init() {
      this.loadCache();
      this.render();
      const bar = document.getElementById("goFeedTicker");
      document.getElementById("goFeedBadge")?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (window.StudioCore?.openFeedModal) window.StudioCore.openFeedModal(this.headlines);
      });
      const track = document.getElementById("goFeedTrack");
      if (track) {
        track.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-feed-idx]");
          if (btn) this.openDetail(btn.dataset.feedIdx);
        });
      }
      if (bar) {
        bar.addEventListener("touchstart", () => bar.classList.add("is-paused"), { passive: true });
        bar.addEventListener("touchend", () => setTimeout(() => bar.classList.remove("is-paused"), 1200), { passive: true });
      }
      if (window.StudioCore?.setFeedSaveHandlers) {
        window.StudioCore.setFeedSaveHandlers({
          isSaved: (it) => this.isSavedToMyTasks(it),
          onSave: (it) => this.saveToMyTasks(it)
        });
      }
      document.getElementById("btnNewsDetailSaveToTasks")?.addEventListener("click", () => {
        if (!this.activeItem) return;
        const ok = this.saveToMyTasks(this.activeItem);
        if (ok) {
          const b = document.getElementById("btnNewsDetailSaveToTasks");
          if (b) { b.textContent = "Saved ✓"; b.classList.add("is-saved"); b.disabled = true; }
        }
      });
      document.getElementById("btnCloseNewsDetail")?.addEventListener("click", () => this.closeDetail());
      document.getElementById("newsDetailModalBackdrop")?.addEventListener("click", (e) => {
        if (e.target === e.currentTarget) this.closeDetail();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && this.isOpen()) this.closeDetail();
      });
      const pfInput = document.getElementById("goPrivateFeedUrlInput");
      if (pfInput) pfInput.value = this.getPrivateFeedUrl();
      document.getElementById("btnToggleGoPrivateFeedUrl")?.addEventListener("click", (e) => {
        if (!pfInput) return;
        const show = pfInput.type === "password";
        pfInput.type = show ? "text" : "password";
        e.currentTarget.textContent = show ? "Hide" : "Show";
      });
      document.getElementById("btnSaveGoPrivateFeedUrl")?.addEventListener("click", async () => {
        const val = pfInput ? pfInput.value.trim() : "";
        this.setPrivateFeedUrl(val);
        if (!val) {
          this.render();
          return;
        }
        const ok = await this.pullPrivateFeed();
        if (!ok && typeof UI !== "undefined" && UI.toast) UI.toast("Saved URL (could not fetch feed yet)");
      });
      this._lastFetchMs = 0;
      const maybeRefreshFeed = () => {
        if (Date.now() - (this._lastFetchMs || 0) < 15000) return;
        if (this.getPrivateFeedUrl()) this.pullPrivateFeed().catch(() => {});
        else if (typeof DriveSync !== "undefined" && DriveSync.hasValidToken && DriveSync.hasValidToken()) {
          this.syncFromDrive(DriveSync).catch(() => {});
        }
      };
      window.addEventListener("focus", maybeRefreshFeed);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) maybeRefreshFeed(); });
      // Immediately pull Private Feed URL or news.json on load
      setTimeout(() => {
        if (this.getPrivateFeedUrl()) {
          this.pullPrivateFeed().catch(() => {});
        } else if (typeof DriveSync !== "undefined" && DriveSync.hasValidToken && DriveSync.hasValidToken()) {
          this.syncFromDrive(DriveSync).catch(() => {});
        }
      }, 0);
    }
  };
  FeedTicker.init();

  /* =====================================================================
   * AllTasksModal — Mobile Calendar-matched full CRUD across both devices (bak100)
   * Keeps the home quick-capture tray calm (only state.userTasks).
   * Syncs two-way with Desktop via prep.json goals[] + userTasks[] + deletedIds.
   * ===================================================================== */
  const AllTasksModal = {
    activeTab: "all", // all | inbox | projects

    isOpen() {
      return activeTab === "me" && meSubView === "all";
    },

    getInboxGoal() {
      if (!Array.isArray(state.goals)) state.goals = [];
      return state.goals.find(g => g && g.id === "goal-quick-inbox") || null;
    },

    ensureInboxGoal() {
      let inbox = this.getInboxGoal();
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
        state.goals.unshift(inbox);
      }
      return inbox;
    },

    // Mirror state.userTasks <-> goal-quick-inbox only (never touches Desktop projects!)
    getMergedInboxTasks() {
      const map = new Map();
      const order = [];
      const inbox = this.getInboxGoal();
      const addOne = (raw) => {
        if (!raw || !raw.id) return;
        const id = String(raw.id);
        if (DriveSync.isTombstoned({ id, updatedAt: raw.updatedAt }, state.deletedIds)) return;
        const text = String(raw.title != null ? raw.title : (raw.text != null ? raw.text : "")).trim();
        if (!text) return;
        const item = { id, text: text.slice(0, 200), done: Boolean(raw.done), updatedAt: String(raw.updatedAt || "") };
        const prev = map.get(id);
        if (!prev) {
          map.set(id, item);
          order.push(id);
        } else if ((Date.parse(item.updatedAt || 0) || 0) >= (Date.parse(prev.updatedAt || 0) || 0)) {
          map.set(id, item);
        }
      };
      (Array.isArray(state.userTasks) ? state.userTasks : []).forEach(addOne);
      if (inbox && Array.isArray(inbox.tasks)) inbox.tasks.forEach(addOne);
      return order.map(id => map.get(id)).filter(Boolean);
    },

    getDisplayGroups() {
      const groups = [];
      const inboxTasks = this.getMergedInboxTasks();
      const inboxGoal = this.getInboxGoal();
      groups.push({
        id: "goal-quick-inbox",
        title: (inboxGoal && inboxGoal.title) || "My Tasks",
        isInbox: true,
        tasks: inboxTasks
      });
      (Array.isArray(state.goals) ? state.goals : []).forEach(g => {
        if (!g || !g.id || g.id === "goal-quick-inbox") return;
        if (DriveSync.isTombstoned(g, state.deletedIds)) return;
        const tasks = (Array.isArray(g.tasks) ? g.tasks : []).filter(t => t && t.id && !DriveSync.isTombstoned(t, state.deletedIds));
        groups.push({
          id: String(g.id),
          title: String(g.title || "Untitled Project"),
          isInbox: false,
          tasks
        });
      });
      return groups;
    },

    updateBadge() {
      const badge = document.getElementById("allTasksBtnCount");
      if (!badge) return;
      const groups = this.getDisplayGroups();
      let openCount = 0;
      groups.forEach(g => {
        openCount += (g.tasks || []).filter(t => t && !t.done).length;
      });
      badge.textContent = String(openCount);
    },

    syncGroupSelect() {
      const sel = document.getElementById("goAllTasksGroupSelect");
      const newRow = document.getElementById("goAllTasksNewGroupRow");
      if (!sel) return;
      const prev = sel.value;
      const groups = this.getDisplayGroups();
      sel.innerHTML =
        groups.map(g => `<option value="${escapeHtml(g.id)}">${escapeHtml(g.title)}</option>`).join("") +
        `<option value="__new__">+ New list…</option>`;
      if (prev && Array.from(sel.options).some(o => o.value === prev)) {
        sel.value = prev;
      } else if (this.activeTab === "projects") {
        const firstProj = groups.find(g => !g.isInbox);
        sel.value = firstProj ? firstProj.id : "goal-quick-inbox";
      } else {
        sel.value = "goal-quick-inbox";
      }
      if (newRow) newRow.classList.toggle("hidden", sel.value !== "__new__");
    },

    setTab(tab) {
      this.activeTab = (tab === "inbox" || tab === "projects") ? tab : "all";
      const tabs = document.getElementById("goAllTasksTabs");
      if (tabs) {
        tabs.dataset.activeTab = this.activeTab;
        tabs.querySelectorAll("button[data-go-tasks-tab]").forEach(btn => {
          const on = btn.dataset.goTasksTab === this.activeTab;
          btn.classList.toggle("active", on);
          btn.setAttribute("aria-selected", on ? "true" : "false");
        });
      }
      this.render();
    },

    persist() {
      state.updatedAt = new Date().toISOString();
      Store.save(state);
      this.updateBadge();
      UI.render();
      if (this.isOpen()) this.render();
      if (typeof DriveSync !== "undefined" && typeof DriveSync.schedulePush === "function") {
        DriveSync.schedulePush();
      }
    },

    addTask(groupId, text, newGroupTitle) {
      const cleanText = String(text || "").trim().slice(0, 200);
      if (!cleanText) return null;
      const nowIso = new Date().toISOString();
      const tid = "t-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
      if (groupId === "__new__") {
        const gTitle = String(newGroupTitle || "").trim().slice(0, 48);
        if (!gTitle) return null;
        if (!Array.isArray(state.goals)) state.goals = [];
        const newGoal = {
          id: "goal-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5),
          title: gTitle,
          subtitle: "",
          accent: "#2D7DD2",
          pinnedTaskId: null,
          updatedAt: nowIso,
          tasks: [{ id: tid, text: cleanText, done: false, updatedAt: nowIso }]
        };
        state.goals.push(newGoal);
        this.persist();
        return { groupId: newGoal.id, taskId: tid };
      }
      if (!groupId || groupId === "goal-quick-inbox") {
        state.userTasks.unshift({ id: tid, title: cleanText, done: false, updatedAt: nowIso });
        const inbox = this.ensureInboxGoal();
        if (!Array.isArray(inbox.tasks)) inbox.tasks = [];
        inbox.tasks.unshift({ id: tid, text: cleanText, done: false, updatedAt: nowIso });
        inbox.updatedAt = nowIso;
        this.persist();
        return { groupId: "goal-quick-inbox", taskId: tid };
      }
      if (!Array.isArray(state.goals)) state.goals = [];
      const goal = state.goals.find(g => g && g.id === groupId);
      if (!goal) return null;
      if (!Array.isArray(goal.tasks)) goal.tasks = [];
      goal.tasks.unshift({ id: tid, text: cleanText, done: false, updatedAt: nowIso });
      goal.updatedAt = nowIso;
      this.persist();
      return { groupId: goal.id, taskId: tid };
    },

    toggleTask(groupId, taskId, done) {
      const nowIso = new Date().toISOString();
      if (groupId === "goal-quick-inbox") {
        const ut = (state.userTasks || []).find(t => t && t.id === taskId);
        if (ut) { ut.done = Boolean(done); ut.updatedAt = nowIso; }
        const inbox = this.getInboxGoal();
        const it = inbox && (inbox.tasks || []).find(t => t && t.id === taskId);
        if (it) { it.done = Boolean(done); it.updatedAt = nowIso; inbox.updatedAt = nowIso; }
      } else {
        const goal = (state.goals || []).find(g => g && g.id === groupId);
        const gt = goal && (goal.tasks || []).find(t => t && t.id === taskId);
        if (gt) { gt.done = Boolean(done); gt.updatedAt = nowIso; goal.updatedAt = nowIso; }
      }
      this.persist();
    },

    editTask(groupId, taskId, newText) {
      const clean = String(newText || "").trim().slice(0, 200);
      if (!clean) return;
      const nowIso = new Date().toISOString();
      if (groupId === "goal-quick-inbox") {
        const ut = (state.userTasks || []).find(t => t && t.id === taskId);
        if (ut) { ut.title = clean; ut.updatedAt = nowIso; }
        const inbox = this.getInboxGoal();
        const it = inbox && (inbox.tasks || []).find(t => t && t.id === taskId);
        if (it) { it.text = clean; it.updatedAt = nowIso; inbox.updatedAt = nowIso; }
      } else {
        const goal = (state.goals || []).find(g => g && g.id === groupId);
        const gt = goal && (goal.tasks || []).find(t => t && t.id === taskId);
        if (gt) { gt.text = clean; gt.updatedAt = nowIso; goal.updatedAt = nowIso; }
      }
      this.persist();
    },

    deleteTask(groupId, taskId) {
      if (!taskId) return;
      DriveSync.recordDeleted(taskId);
      const nowIso = new Date().toISOString();
      if (groupId === "goal-quick-inbox") {
        state.userTasks = (state.userTasks || []).filter(t => t && t.id !== taskId);
        const inbox = this.getInboxGoal();
        if (inbox && Array.isArray(inbox.tasks)) {
          inbox.tasks = inbox.tasks.filter(t => t && t.id !== taskId);
          inbox.updatedAt = nowIso;
        }
      } else {
        const goal = (state.goals || []).find(g => g && g.id === groupId);
        if (goal && Array.isArray(goal.tasks)) {
          goal.tasks = goal.tasks.filter(t => t && t.id !== taskId);
          goal.updatedAt = nowIso;
        }
      }
      this.persist();
    },

    render() {
      const grid = document.getElementById("goAllTasksGrid");
      const pill = document.getElementById("goAllTasksProgressPill");
      if (!grid) return;
      const groups = this.getDisplayGroups();
      let total = 0, done = 0;
      groups.forEach(g => {
        total += g.tasks.length;
        done += g.tasks.filter(t => t && t.done).length;
      });
      if (pill) pill.textContent = `${done} / ${total} done`;

      const visible = groups.filter(g => {
        if (this.activeTab === "inbox") return g.isInbox;
        if (this.activeTab === "projects") return !g.isInbox;
        return true;
      });

      if (visible.length === 0) {
        grid.innerHTML = `<div class="studio-tasks-group-card"><div class="studio-tasks-empty">All done!</div></div>`;
      } else {
        grid.innerHTML = visible.map(g => {
          const gDone = g.tasks.filter(t => t && t.done).length;
          const rows = g.tasks.map(t => `
            <div class="studio-task-row ${t.done ? "is-done" : ""}" data-go-goal="${escapeHtml(g.id)}" data-go-task="${escapeHtml(t.id)}">
              <input type="checkbox" class="studio-task-check" ${t.done ? "checked" : ""} aria-label="Toggle ${escapeHtml(t.text)}">
              <span class="studio-task-text">${escapeHtml(t.text)}</span>
              <button type="button" class="studio-task-del" aria-label="Delete task">&times;</button>
            </div>`).join("");
          return `
            <div class="studio-tasks-group-card" data-go-goal="${escapeHtml(g.id)}">
              <div class="studio-tasks-group-head">
                <h3 class="studio-tasks-group-title">${escapeHtml(g.title)}</h3>
                <span class="studio-tasks-group-count">${gDone}/${g.tasks.length}</span>
              </div>
              <div class="studio-tasks-list">${rows || '<div class="studio-tasks-empty">All done!</div>'}</div>
            </div>`;
        }).join("");
      }
      this.syncGroupSelect();
    },

    open() {
      const composer = document.getElementById("goAllTasksComposer");
      if (composer) composer.classList.add("hidden");
      activeTab = "me";
      meSubView = "all";
      UI.render();
      if (typeof window.__syncGoSwitchBar === "function") window.__syncGoSwitchBar("me", "right");
    },

    close() {
      const composer = document.getElementById("goAllTasksComposer");
      if (composer) composer.classList.add("hidden");
      meSubView = "quick";
      UI.render();
      if (typeof window.__syncGoSwitchBar === "function") window.__syncGoSwitchBar(activeTab, "left");
    },

    init() {
      const openBtn = document.getElementById("btnOpenAllTasks");
      const closeBtn = document.getElementById("btnCloseAllTasks");
      const bd = document.getElementById("allTasksModalBackdrop");
      const tabs = document.getElementById("goAllTasksTabs");
      const grid = document.getElementById("goAllTasksGrid");
      const addBar = document.getElementById("btnGoAllTasksAddBar");
      const composer = document.getElementById("goAllTasksComposer");
      const newInput = document.getElementById("goAllTasksNewInput");
      const groupSelect = document.getElementById("goAllTasksGroupSelect");
      const newGroupRow = document.getElementById("goAllTasksNewGroupRow");
      const newGroupInput = document.getElementById("goAllTasksNewGroupInput");

      if (openBtn) openBtn.addEventListener("click", () => this.open());
      if (closeBtn) closeBtn.addEventListener("click", () => this.close());
      if (bd) bd.addEventListener("click", (e) => { if (e.target === bd) this.close(); });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && this.isOpen()) {
          if (composer && !composer.classList.contains("hidden")) composer.classList.add("hidden");
          else this.close();
        }
      });

      if (tabs) {
        tabs.addEventListener("click", (e) => {
          const btn = e.target.closest("button[data-go-tasks-tab]");
          if (btn) this.setTab(btn.dataset.goTasksTab);
        });
      }

      if (addBar && composer) {
        addBar.addEventListener("click", () => {
          const opening = composer.classList.contains("hidden");
          composer.classList.toggle("hidden", !opening);
          if (opening) {
            this.syncGroupSelect();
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
          const gid = groupSelect ? groupSelect.value : "goal-quick-inbox";
          const gTitle = newGroupInput ? newGroupInput.value.trim() : "";
          if (gid === "__new__" && !gTitle) {
            if (newGroupInput) newGroupInput.focus();
            return;
          }
          this.addTask(gid, text, gTitle);
          if (newInput) newInput.value = "";
          if (newGroupInput) newGroupInput.value = "";
          if (newGroupRow) newGroupRow.classList.add("hidden");
          composer.classList.add("hidden");
        });
      }

      if (grid) {
        grid.addEventListener("change", (e) => {
          const chk = e.target.closest(".studio-task-check");
          if (!chk) return;
          const row = chk.closest(".studio-task-row");
          if (!row) return;
          this.toggleTask(row.dataset.goGoal, row.dataset.goTask, Boolean(chk.checked));
        });

        grid.addEventListener("click", (e) => {
          const delBtn = e.target.closest(".studio-task-del");
          if (delBtn) {
            const row = delBtn.closest(".studio-task-row");
            if (row) this.deleteTask(row.dataset.goGoal, row.dataset.goTask);
            return;
          }
          const txt = e.target.closest(".studio-task-text");
          if (!txt) return;
          const row = txt.closest(".studio-task-row");
          if (!row) return;
          const gid = row.dataset.goGoal;
          const tid = row.dataset.goTask;
          const inp = document.createElement("input");
          inp.type = "text";
          inp.className = "studio-task-edit-input";
          inp.value = txt.textContent || "";
          inp.maxLength = 200;
          txt.replaceWith(inp);
          inp.focus();
          inp.select();
          let doneEdit = false;
          const finish = (commit) => {
            if (doneEdit) return;
            doneEdit = true;
            if (commit && inp.value.trim()) this.editTask(gid, tid, inp.value.trim());
            else this.render();
          };
          inp.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") { ev.preventDefault(); finish(true); }
            else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); finish(false); }
          });
          inp.addEventListener("blur", () => finish(true));
        });
      }

      this.updateBadge();
    }
  };
  window.AllTasksModal = AllTasksModal;
  AllTasksModal.init();

  // bak103: Dual-state single continuous unified sliding switch controller
  // State 1 (assistant): [[robot] STUDIO (count) | My Tasks (count)]
  // State 2 (me): [[robot] | Quick Tasks (openCount) | All Tasks (totalCount)]
  (function initGoSwitchBar() {
    const row = document.getElementById("goSwitchRow");
    const track = document.getElementById("listTabsSwitch");
    const botBtn = document.getElementById("btnStudioInline");
    const leftBtn = document.getElementById("goSwitchLeftBtn");
    const rightBtn = document.getElementById("goSwitchRightBtn");
    const leftLabel = document.getElementById("goSwitchLeftLabel");
    const rightLabel = document.getElementById("goSwitchRightLabel");
    const leftCount = document.getElementById("tabCountLeft");
    const rightCount = document.getElementById("tabCountRight");
    if (!row || !track || !leftBtn || !rightBtn) return;

    let sliderPos = "left";

    function syncSwitchBar(tab, forcePos) {
      const mode = (tab === "assistant") ? "assistant" : "me";
      if (forcePos === "left" || forcePos === "right") {
        sliderPos = forcePos;
      } else if (mode === "assistant") {
        sliderPos = "left";
      } else if (typeof AllTasksModal !== "undefined" && AllTasksModal.isOpen()) {
        sliderPos = "right";
      } else {
        sliderPos = "left";
      }

      row.dataset.activeTab = mode;
      row.dataset.sliderPos = sliderPos;
      track.dataset.activeTab = mode;
      track.dataset.sliderPos = sliderPos;

      const cA = (document.getElementById("tabCountAssistant") || {}).textContent || "0";
      const cM = (document.getElementById("tabCountMe") || {}).textContent || "0";
      const cAll = (document.getElementById("allTasksBtnCount") || {}).textContent || "0";

      const inlineCntEl = document.getElementById("tabCountStudioInline");
      if (inlineCntEl) inlineCntEl.textContent = cA;
      if (botBtn) {
        botBtn.setAttribute("tabindex", mode === "me" ? "0" : "-1");
        botBtn.setAttribute("aria-hidden", mode === "me" ? "false" : "true");
      }

      if (mode === "assistant") {
        if (leftLabel) leftLabel.textContent = "STUDIO";
        if (rightLabel) rightLabel.textContent = "My Tasks";
        if (leftCount) leftCount.textContent = cA;
        if (rightCount) rightCount.textContent = cM;
        leftBtn.classList.add("active");
        rightBtn.classList.remove("active");
        leftBtn.setAttribute("aria-selected", "true");
        rightBtn.setAttribute("aria-selected", "false");
      } else {
        if (leftLabel) leftLabel.textContent = "Quick Tasks";
        if (rightLabel) rightLabel.textContent = "All Tasks";
        if (leftCount) leftCount.textContent = cM;
        if (rightCount) rightCount.textContent = cAll;
        const allOpen = sliderPos === "right";
        leftBtn.classList.toggle("active", !allOpen);
        rightBtn.classList.toggle("active", allOpen);
        leftBtn.setAttribute("aria-selected", !allOpen ? "true" : "false");
        rightBtn.setAttribute("aria-selected", allOpen ? "true" : "false");
      }
    }

    if (botBtn) {
      botBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        activeTab = "assistant";
        meSubView = "quick";
        sliderPos = "left";
        const composer = document.getElementById("goAllTasksComposer");
        if (composer) composer.classList.add("hidden");
        UI.render();
      });
    }

    leftBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (activeTab === "assistant") {
        sliderPos = "left";
        syncSwitchBar("assistant", "left");
      } else {
        sliderPos = "left";
        meSubView = "quick";
        const composer = document.getElementById("goAllTasksComposer");
        if (composer) composer.classList.add("hidden");
        UI.render();
        syncSwitchBar("me", "left");
      }
    });

    rightBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (activeTab === "assistant") {
        activeTab = "me";
        meSubView = "quick";
        sliderPos = "left";
        UI.render();
      } else {
        meSubView = "all";
        sliderPos = "right";
        if (typeof AllTasksModal !== "undefined") AllTasksModal.open();
      }
    });

    window.__syncGoSwitchBar = syncSwitchBar;
    syncSwitchBar(activeTab, "left");
  })();



  ScheduleSheet.init();
  DriveSync.initUI();
})();

// === Keyboard Lift ===
(function () {
  const backdrop = document.getElementById("whiteboardModalBackdrop");
  const shell = backdrop && backdrop.querySelector(".go-wb-modal-shell");
  const textarea = document.getElementById("wbTextarea");
  if (!backdrop || !shell) return;

  let baseFullHeight = Math.max(window.innerHeight || 0, (window.visualViewport && window.visualViewport.height) || 0);
  let lastOrientation = window.innerWidth > window.innerHeight ? "landscape" : "portrait";
  let rafId = 0;
  let debounceTimer = 0;

  function applyBaseHeight() {
    if (baseFullHeight > 0) {
      backdrop.style.setProperty("--wb-base-h", Math.round(baseFullHeight) + "px");
    }
  }
  applyBaseHeight();

  function syncKeyboardLift() {
    rafId = 0;
    const ori = window.innerWidth > window.innerHeight ? "landscape" : "portrait";
    if (ori !== lastOrientation) {
      lastOrientation = ori;
      baseFullHeight = Math.max(window.innerHeight || 0, (window.visualViewport && window.visualViewport.height) || 0);
      applyBaseHeight();
    }

    const vv = window.visualViewport;
    const vvH = vv ? vv.height : window.innerHeight;
    const vvTop = vv ? vv.offsetTop : 0;

    if (vvH > baseFullHeight) {
      baseFullHeight = vvH;
      applyBaseHeight();
    }
    const isOpen = !backdrop.classList.contains("hidden");
    const kbHeightDelta = baseFullHeight - vvH;
    const isKbOpen = isOpen && (kbHeightDelta > 80 || (document.activeElement === textarea && vvH < Math.min(baseFullHeight - 40, 660)));

    if (!isOpen) {
      backdrop.classList.remove("is-kb-open");
      backdrop.style.setProperty("--wb-lift-y", "0px");
      backdrop.style.removeProperty("--wb-vv-height");
      return;
    }

    if (isKbOpen) {
      backdrop.classList.add("is-kb-open");
      backdrop.style.setProperty("--wb-vv-height", Math.max(240, Math.round(vvH)) + "px");
      // Backdrop stays anchored to baseFullHeight so translate3d performs the entire smooth glide.
      const baseCenterY = baseFullHeight / 2;
      const targetCenterY = vvTop + (vvH / 2);
      const liftY = Math.round(targetCenterY - baseCenterY);
      backdrop.style.setProperty("--wb-lift-y", liftY + "px");
    } else {
      backdrop.classList.remove("is-kb-open");
      backdrop.style.setProperty("--wb-vv-height", Math.round(vvH) + "px");
      backdrop.style.setProperty("--wb-lift-y", "0px");
    }
  }

  function schedule() {
    if (rafId) return;
    rafId = window.requestAnimationFrame(syncKeyboardLift);
  }

  function scheduleSettled() {
    schedule();
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(schedule, 45);
  }

  window.syncGoWbKeyboardLift = schedule;

  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", scheduleSettled, { passive: true });
    window.visualViewport.addEventListener("scroll", scheduleSettled, { passive: true });
  }
  window.addEventListener("resize", scheduleSettled, { passive: true });
  window.addEventListener("orientationchange", () => setTimeout(scheduleSettled, 90), { passive: true });

  if (textarea) {
    textarea.addEventListener("focus", () => {
      schedule();
      setTimeout(schedule, 100);
      setTimeout(schedule, 280);
      setTimeout(schedule, 450);
    });
    textarea.addEventListener("blur", () => {
      setTimeout(scheduleSettled, 60);
      setTimeout(schedule, 260);
    });
  }

  if (typeof MutationObserver === "function") {
    new MutationObserver(schedule).observe(backdrop, { attributes: true, attributeFilter: ["class"] });
  }
})();

// === Pull to Refresh (bak95 slingshot -> ball launch) ===
(function () {
  const wrap = document.getElementById("goPtrBarWrap");
  const ticker = document.getElementById("goFeedTicker");
  if (wrap) wrap.classList.add("is-slingshot-managed");

  function syncTopOffset() {
    if (!ticker) return 2;
    const cs = window.getComputedStyle(ticker);
    if (cs.display === "none" || cs.visibility === "hidden") return 2;
    const bottom = Math.max(0, Math.round(ticker.getBoundingClientRect().bottom));
    document.documentElement.style.setProperty("--go-ticker-h", bottom + "px");
    return bottom + 1;
  }

  function isAnyModalOpen() {
    const sel = '[aria-modal="true"], #whiteboardModalBackdrop, .sync-modal-backdrop, .modal-backdrop, .modal-overlay';
    const els = document.querySelectorAll(sel);
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (el.classList.contains("hidden") || el.hasAttribute("hidden")) continue;
      const cs = window.getComputedStyle(el);
      if (cs.display !== "none" && cs.visibility !== "hidden" && parseFloat(cs.opacity) > 0) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return true;
      }
    }
    return false;
  }

  function isBlockedTarget(target) {
    if (isAnyModalOpen()) return true;
    if (!target || !target.closest) return false;
    return Boolean(target.closest('input, textarea, select, [contenteditable="true"], .go-wb-modal, input[type="range"]'));
  }

  if (!window.StudioCore || typeof window.StudioCore.createSlingshotPtr !== "function") return;
  const ptr = window.StudioCore.createSlingshotPtr({
    threshold: 140,
    slop: 8,
    maxSag: 42,
    gradientId: "goPtrSlingshotGrad",
    getTopOffset: syncTopOffset,
    isBlocked: isBlockedTarget,
    reloadDelayMs: 420,
    onRefresh: () => {
      try {
        const guardKey = (window.StudioCore && window.StudioCore.UPDATE_GUARD_KEY) || "studio_reloaded_for_version_v1";
        sessionStorage.removeItem(guardKey);
      } catch {}
      if (typeof window.__goPtrReload === "function") {
        window.__goPtrReload();
      } else if (typeof location !== "undefined" && typeof location.reload === "function") {
        location.reload();
      }
    }
  });

  window.__goPtrDebug = ptr;


})();
