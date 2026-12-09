(async function () {
  "use strict";

  const { fetchData, esc } = window.AppData;

  const DRAFTS_STORAGE_KEY = "ems_president_drafts";
  const OVERRIDES_STORAGE_KEY = "ems_president_overrides";

  const iconBoxEl = document.getElementById("overview-icon-box");
  const statusBadgeEl = document.getElementById("overview-status-badge");
  const categoryEyebrowEl = document.getElementById("overview-category-eyebrow");
  const titleEl = document.getElementById("overview-event-title");
  const scheduleEl = document.getElementById("overview-schedule");
  const venueEl = document.getElementById("overview-venue");

  const actionsBtn = document.getElementById("overview-actions-btn");
  const actionsMenu = document.getElementById("overview-actions-menu");
  const menuOpenPosterBtn = document.getElementById("menu-open-poster");
  const menuEditLink = document.getElementById("menu-edit-link");
  const menuBudgetLink = document.getElementById("menu-budget-link");

  const timelineRegCountEl = document.getElementById("timeline-reg-count");
  const timelineCheckinTimeEl = document.getElementById("timeline-checkin-time");
  const rosterLinkEl = document.getElementById("overview-roster-link");

  const qaEditEvent = document.getElementById("qa-edit-event");
  const qaUploadPoster = document.getElementById("qa-upload-poster");
  const qaOpenCheckin = document.getElementById("qa-open-checkin");
  const qaAddExpense = document.getElementById("qa-add-expense");
  const qaRequestPerm = document.getElementById("qa-request-perm");

  const budgetRemainingEl = document.getElementById("overview-budget-remaining");
  const budgetSubEl = document.getElementById("overview-budget-sub");
  const budgetProgressEl = document.getElementById("overview-budget-progress");
  const budgetLinkEl = document.getElementById("overview-budget-link");

  const posterDialog = document.getElementById("overview-poster-dialog");
  const posterDialogClose = document.getElementById("poster-dialog-close");
  const posterUploadRoot = document.getElementById("overview-poster-upload");
  const liveAnnounceEl = document.getElementById("overview-live-announce");

  let currentEvent = null;
  let isLocalDraft = false;

  function readStorageJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function writeStorageJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_err) {
      // Ignore storage quota errors
    }
  }

  function saveCurrentEvent() {
    if (!currentEvent) return;
    if (isLocalDraft) {
      const drafts = readStorageJson(DRAFTS_STORAGE_KEY, []);
      const list = Array.isArray(drafts) ? drafts : [];
      const idx = list.findIndex((item) => item && item.id === currentEvent.id);
      if (idx >= 0) {
        list[idx] = currentEvent;
      } else {
        list.unshift(currentEvent);
      }
      writeStorageJson(DRAFTS_STORAGE_KEY, list);
      return;
    }

    const overrides = readStorageJson(OVERRIDES_STORAGE_KEY, {});
    const map = overrides && typeof overrides === "object" && !Array.isArray(overrides) ? overrides : {};
    map[currentEvent.id] = currentEvent;
    writeStorageJson(OVERRIDES_STORAGE_KEY, map);
  }

  function formatInr(amount) {
    return `₹${Math.max(0, Number(amount) || 0).toLocaleString("en-IN")}`;
  }

  function formatLongDate(isoDate, fallback) {
    if (!isoDate) return fallback || "Date TBD";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return fallback || isoDate;
    const [year, month, day] = parts.map(Number);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (Number.isNaN(dt.getTime())) return fallback || isoDate;
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC"
    }).format(dt);
  }

  function renderHeroMedia(evt) {
    if (!iconBoxEl) return;
    if (evt.posterDataUrl) {
      iconBoxEl.innerHTML = `<img src="${esc(evt.posterDataUrl)}" alt="${esc(evt.title || "Event")} poster" class="pres-event-thumb" />`;
    } else {
      iconBoxEl.innerHTML = `<iconify-icon id="overview-hero-icon" icon="${esc(evt.icon || "lucide:mic-2")}"></iconify-icon>`;
    }
  }

  function syncEventLinks(eventId) {
    const encoded = encodeURIComponent(eventId);
    document.querySelectorAll("[data-tab-target]").forEach((link) => {
      const target = link.dataset.tabTarget;
      const hash = link.dataset.tabHash || "";
      link.href = `${target}?id=${encoded}${hash}`;
    });

    if (menuEditLink) menuEditLink.href = `edit-event.html?id=${encoded}`;
    if (menuBudgetLink) menuBudgetLink.href = `budget.html?id=${encoded}`;
    if (rosterLinkEl) rosterLinkEl.href = `registrations.html?id=${encoded}`;
    if (qaEditEvent) qaEditEvent.href = `edit-event.html?id=${encoded}`;
    if (qaOpenCheckin) qaOpenCheckin.href = `attendance.html?id=${encoded}`;
    if (qaAddExpense) qaAddExpense.href = `expenses.html?id=${encoded}`;
    if (qaRequestPerm) qaRequestPerm.href = `permissions.html?id=${encoded}`;
    if (budgetLinkEl) budgetLinkEl.href = `budget.html?id=${encoded}`;
  }

  function renderOverview(evt, budgetRecord) {
    renderHeroMedia(evt);
    if (statusBadgeEl) statusBadgeEl.textContent = (evt.status || "Draft").toUpperCase();
    if (categoryEyebrowEl) categoryEyebrowEl.textContent = `${evt.category || "Event"} · Event dossier`;
    if (titleEl) titleEl.textContent = evt.title || "Event Dossier";

    const longDate = formatLongDate(evt.date, evt.dateLabel);
    const timeRange = evt.endTime ? `${evt.time || "17:00"}–${evt.endTime}` : evt.time || "17:00";
    if (scheduleEl) scheduleEl.textContent = `${longDate} · ${timeRange}`;
    if (venueEl) venueEl.textContent = evt.venue || "Venue TBD";

    if (timelineRegCountEl) {
      timelineRegCountEl.textContent = `${Number(evt.registeredCount) || 0} / ${Number(evt.capacity) || 0} filled`;
    }
    if (timelineCheckinTimeEl) {
      timelineCheckinTimeEl.textContent = `${evt.dateLabel || "Event day"} · 15:30`;
    }

    const allocated = budgetRecord ? Number(budgetRecord.allocated) || 0 : 25000;
    const spent = budgetRecord ? Number(budgetRecord.spent) || 0 : 16200;
    const remaining = Math.max(0, allocated - spent);
    if (budgetRemainingEl) budgetRemainingEl.textContent = formatInr(remaining);
    if (budgetSubEl) budgetSubEl.textContent = `Remaining of approved ${formatInr(allocated)}`;
    if (budgetProgressEl) {
      budgetProgressEl.max = Math.max(1, allocated);
      budgetProgressEl.value = Math.min(allocated, spent);
    }

    syncEventLinks(evt.id);
  }

  // Accessible Actions Menu
  function setMenuOpen(open, focusFirst = false) {
    if (!actionsBtn || !actionsMenu) return;
    actionsMenu.hidden = !open;
    actionsBtn.setAttribute("aria-expanded", String(open));
    if (open && focusFirst) {
      const firstItem = actionsMenu.querySelector('[role="menuitem"]');
      if (firstItem) firstItem.focus();
    }
  }

  if (actionsBtn && actionsMenu) {
    actionsBtn.addEventListener("click", () => {
      const isOpen = actionsBtn.getAttribute("aria-expanded") === "true";
      setMenuOpen(!isOpen, false);
    });

    actionsBtn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMenuOpen(true, true);
      }
    });

    actionsMenu.addEventListener("keydown", (e) => {
      const items = Array.from(actionsMenu.querySelectorAll('[role="menuitem"]'));
      const idx = items.indexOf(document.activeElement);
      if (e.key === "Escape") {
        e.preventDefault();
        setMenuOpen(false);
        actionsBtn.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        items[(idx + 1) % items.length].focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length].focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        items[0].focus();
      } else if (e.key === "End") {
        e.preventDefault();
        items[items.length - 1].focus();
      }
    });

    document.addEventListener("click", (e) => {
      if (!actionsBtn.contains(e.target) && !actionsMenu.contains(e.target)) {
        setMenuOpen(false);
      }
    });
  }

  // Poster Upload Dialog Integration
  const posterUploader =
    posterUploadRoot && window.PresidentPosterUpload
      ? window.PresidentPosterUpload.mount({
          root: posterUploadRoot,
          onChange: (poster) => {
            if (!currentEvent) return;
            currentEvent = {
              ...currentEvent,
              posterDataUrl: poster ? poster.dataUrl : "",
              posterName: poster ? poster.name : "",
              posterSizeLabel: poster ? poster.sizeLabel : "",
              posterDimensions: poster ? poster.dimensions : ""
            };
            saveCurrentEvent();
            renderHeroMedia(currentEvent);
            if (liveAnnounceEl) {
              liveAnnounceEl.textContent = poster
                ? `Updated poster for ${currentEvent.title}.`
                : `Removed poster for ${currentEvent.title}.`;
            }
          }
        })
      : null;

  function openPosterModal() {
    setMenuOpen(false);
    if (!posterDialog) return;
    if (posterUploader && currentEvent) {
      if (currentEvent.posterDataUrl) {
        posterUploader.setPoster({
          dataUrl: currentEvent.posterDataUrl,
          name: currentEvent.posterName || "event-poster.jpg",
          sizeLabel: currentEvent.posterSizeLabel || "",
          dimensions: currentEvent.posterDimensions || ""
        });
      } else {
        posterUploader.clear();
      }
    }
    if (typeof posterDialog.showModal === "function") {
      posterDialog.showModal();
    }
  }

  if (qaUploadPoster) qaUploadPoster.addEventListener("click", openPosterModal);
  if (menuOpenPosterBtn) menuOpenPosterBtn.addEventListener("click", openPosterModal);
  if (posterDialogClose && posterDialog) {
    posterDialogClose.addEventListener("click", () => posterDialog.close("close"));
  }

  if (posterDialog && !("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = posterDialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    posterDialog.addEventListener("pointerdown", (e) => {
      pressedOutside = outside(e);
    });
    posterDialog.addEventListener("pointerup", (e) => {
      if (pressedOutside && outside(e)) posterDialog.close("cancel");
    });
  }

  try {
    const [users, baseEvents, budgets, notifs] = await Promise.all([
      fetchData("users"),
      fetchData("presidentEvents"),
      fetchData("budgets"),
      fetchData("notifications")
    ]);

    const president = Array.isArray(users)
      ? users.find((u) => u.id === "u-pres-001" || u.roleKey === "president") || users[0]
      : null;
    if (president) {
      document.querySelectorAll("[data-user-avatar]").forEach((el) => {
        el.src = president.avatarUrl;
        el.alt = `${president.fullName || president.firstName} profile portrait`;
      });
    }

    const hasUnread =
      Array.isArray(notifs) &&
      notifs.some((n) => !n.read && (!n.userId || n.userId === "u-pres-001"));
    document.querySelectorAll("[data-notification-dot]").forEach((el) => {
      el.classList.toggle("hidden", !hasUnread);
    });

    const drafts = readStorageJson(DRAFTS_STORAGE_KEY, []);
    const overrides = readStorageJson(OVERRIDES_STORAGE_KEY, {});
    const draftList = Array.isArray(drafts) ? drafts : [];
    const overrideMap =
      overrides && typeof overrides === "object" && !Array.isArray(overrides) ? overrides : {};

    const requestedId = new URLSearchParams(window.location.search).get("id") || "evt-pres-001";
    const draftMatch = draftList.find((d) => d && d.id === requestedId);
    const baseMatch = Array.isArray(baseEvents) ? baseEvents.find((e) => e.id === requestedId) : null;

    if (draftMatch) {
      isLocalDraft = true;
      currentEvent = draftMatch;
    } else if (baseMatch) {
      currentEvent = overrideMap[baseMatch.id] ? { ...baseMatch, ...overrideMap[baseMatch.id] } : baseMatch;
    } else if (Array.isArray(baseEvents) && baseEvents.length) {
      const first = baseEvents[0];
      currentEvent = overrideMap[first.id] ? { ...first, ...overrideMap[first.id] } : first;
    }

    if (currentEvent) {
      const budgetEvents = budgets && Array.isArray(budgets.events) ? budgets.events : [];
      const budgetRecord = budgetEvents.find((b) => b.eventId === currentEvent.id) || null;
      renderOverview(currentEvent, budgetRecord);
    }
  } catch (_err) {
    if (titleEl) titleEl.textContent = "Event overview unavailable";
  }
})();
