(async function () {
  "use strict";

  const { fetchData, esc } = window.AppData;

  const PIPELINE_STAGES = ["Draft", "Teacher", "Director", "Live"];
  const STATUS_CLASS_MAP = {
    "Draft": "pres-status-pill--draft",
    "With Teacher": "pres-status-pill--teacher",
    "With Director": "pres-status-pill--director",
    "Live": "pres-status-pill--live"
  };

  let assignedEvents = [];
  let activeFilter = "All";
  let searchQuery = "";

  const eventsGrid = document.getElementById("pres-events-grid");
  const resultsLive = document.getElementById("pres-results-live");
  const filterButtons = Array.from(document.querySelectorAll("[data-status-filter]"));
  const searchInputs = Array.from(document.querySelectorAll("[data-event-search]"));

  // Mobile/Tablet Navigation Drawer
  const navDialog = document.getElementById("pres-nav-dialog");
  const menuOpenBtn = document.getElementById("pres-menu-open");
  const menuCloseBtn = document.getElementById("pres-menu-close");

  if (navDialog && menuOpenBtn && menuCloseBtn) {
    menuOpenBtn.addEventListener("click", () => {
      if (typeof navDialog.showModal === "function") {
        navDialog.showModal();
      } else {
        navDialog.setAttribute("open", "");
      }
    });

    menuCloseBtn.addEventListener("click", () => navDialog.close());

    navDialog.addEventListener("click", (event) => {
      if (event.target === navDialog) {
        navDialog.close();
      }
    });

    navDialog.querySelectorAll("[data-drawer-close]").forEach((el) => {
      el.addEventListener("click", () => navDialog.close());
    });
  }

  function formatTwoDigit(num) {
    return String(num).padStart(2, "0");
  }

  function renderFilterCounts(events) {
    const counts = {
      "All": events.length,
      "Draft": events.filter((e) => e.status === "Draft").length,
      "With Teacher": events.filter((e) => e.status === "With Teacher").length,
      "With Director": events.filter((e) => e.status === "With Director").length,
      "Live": events.filter((e) => e.status === "Live").length
    };

    document.querySelectorAll("[data-count-for]").forEach((el) => {
      const key = el.dataset.countFor;
      if (Object.hasOwn(counts, key)) {
        el.textContent = formatTwoDigit(counts[key]);
      }
    });
  }

  function renderPipeline(stageIndex, status) {
    const safeStage = Math.min(Math.max(Number(stageIndex) || 1, 1), PIPELINE_STAGES.length);

    const labelsHtml = PIPELINE_STAGES.map((label, idx) => {
      const stepNum = idx + 1;
      const cls =
        stepNum === safeStage
          ? "pres-pipeline-label--current"
          : stepNum < safeStage
          ? "pres-pipeline-label--done"
          : "";
      return `<span class="${cls}">${esc(label)}</span>`;
    }).join("");

    const segmentsHtml = PIPELINE_STAGES.map((_, idx) => {
      const stepNum = idx + 1;
      const cls =
        stepNum === safeStage
          ? "pres-pipeline-seg pres-pipeline-seg--current"
          : stepNum < safeStage
          ? "pres-pipeline-seg pres-pipeline-seg--done"
          : "pres-pipeline-seg";
      return `<span class="${cls}"></span>`;
    }).join("");

    return `
      <div class="pres-pipeline" aria-label="Approval pipeline: stage ${safeStage} of 4, ${esc(status)}">
        <div class="pres-pipeline-labels">${labelsHtml}</div>
        <div class="pres-pipeline-track" aria-hidden="true">${segmentsHtml}</div>
      </div>
    `;
  }

  function renderEvents() {
    if (!eventsGrid) return;

    const query = searchQuery.trim().toLowerCase();
    const filtered = assignedEvents.filter((evt) => {
      const matchesStatus = activeFilter === "All" || evt.status === activeFilter;
      if (!matchesStatus) return false;
      if (!query) return true;

      const haystack = `${evt.title} ${evt.category} ${evt.venue} ${evt.status} ${evt.dateLabel} ${evt.id}`.toLowerCase();
      return haystack.includes(query);
    });

    if (resultsLive) {
      resultsLive.textContent = `Showing ${filtered.length} of ${assignedEvents.length} assigned events.`;
    }

    if (!filtered.length) {
      eventsGrid.innerHTML = `
        <div class="pres-empty-card">
          <div class="pres-empty-icon"><iconify-icon icon="lucide:calendar-x" aria-hidden="true"></iconify-icon></div>
          <h3 class="section-title mt-4">No assigned events match your view</h3>
          <p class="text-sm text-muted mt-2">Try clearing your search query or switching back to all approval stages.</p>
          <button type="button" id="pres-reset-filters" class="pres-manage-btn mt-5">Reset filters</button>
        </div>
      `;

      const resetBtn = document.getElementById("pres-reset-filters");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          activeFilter = "All";
          searchQuery = "";
          searchInputs.forEach((input) => { input.value = ""; });
          syncFilterButtons();
          renderEvents();
        });
      }
      return;
    }

    eventsGrid.innerHTML = filtered
      .map((evt) => {
        const iconToneClass = evt.iconTone === "accent" ? "pres-event-icon--accent" : "pres-event-icon--muted";
        const catToneClass = evt.iconTone === "accent" ? "pres-category-pill--accent" : "pres-category-pill--muted";
        const statusClass = STATUS_CLASS_MAP[evt.status] || "pres-status-pill--draft";

        const mediaInner = evt.posterDataUrl
          ? `<img src="${esc(evt.posterDataUrl)}" alt="" class="pres-event-thumb" />`
          : `<iconify-icon icon="${esc(evt.icon || "lucide:calendar")}"></iconify-icon>`;

        return `
          <article class="pres-event-card">
            <div class="pres-event-top">
              <div class="pres-event-icon ${iconToneClass}" aria-hidden="true">
                ${mediaInner}
              </div>
              <div class="pres-event-main">
                <div class="pres-event-head">
                  <div>
                    <span class="pres-category-pill ${catToneClass}">${esc(evt.category)}</span>
                    <h3 class="pres-event-title">${esc(evt.title)}</h3>
                  </div>
                  <span class="pres-status-pill ${statusClass}">${esc(evt.status)}</span>
                </div>
                <div class="pres-event-meta">
                  <span class="pres-event-meta-item">
                    <iconify-icon icon="lucide:calendar" aria-hidden="true"></iconify-icon>
                    <span>${esc(evt.dateLabel)} · ${esc(evt.venue)}</span>
                  </span>
                  <span class="pres-event-capacity">${Number(evt.registeredCount) || 0} / ${Number(evt.capacity) || 0}</span>
                </div>
              </div>
            </div>

            <div class="pres-event-bottom">
              ${renderPipeline(evt.stageIndex, evt.status)}
              <div class="pres-event-footer">
                <p class="pres-event-due">
                  ${esc(evt.milestoneLabel)}
                  <span class="pres-event-due-time">${esc(evt.milestoneTime)}</span>
                </p>
                <a href="event-overview.html?id=${esc(evt.id)}" class="pres-manage-btn">
                  Manage Event
                </a>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function syncFilterButtons() {
    filterButtons.forEach((btn) => {
      const isSelected = btn.dataset.statusFilter === activeFilter;
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.statusFilter || "All";
      syncFilterButtons();
      renderEvents();
    });
  });

  searchInputs.forEach((input) => {
    input.addEventListener("input", (event) => {
      searchQuery = event.target.value;
      searchInputs.forEach((other) => {
        if (other !== event.target) other.value = searchQuery;
      });
      renderEvents();
    });
  });

  try {
    const [users, presidentEvents, budgets, notifs] = await Promise.all([
      fetchData("users"),
      fetchData("presidentEvents"),
      fetchData("budgets"),
      fetchData("notifications")
    ]);

    const president =
      users.find((u) => u.id === "u-pres-001" || u.roleKey === "president") || users[0];

    if (president) {
      document.querySelectorAll("[data-user-avatar]").forEach((el) => {
        el.src = president.avatarUrl;
        el.alt = `${president.fullName || president.firstName} profile portrait`;
      });
      document.querySelectorAll("[data-user-fullname]").forEach((el) => {
        el.textContent = president.fullName || president.firstName;
      });
      document.querySelectorAll("[data-user-role]").forEach((el) => {
        el.textContent = president.role;
      });

      const workspaceDate = document.getElementById("pres-workspace-date");
      const greetingHeading = document.getElementById("pres-greeting-heading");
      const ayLabel = document.getElementById("pres-ay-label");

      if (workspaceDate && president.termLabel) {
        workspaceDate.textContent = president.termLabel;
      }
      if (greetingHeading && president.firstName) {
        greetingHeading.textContent = `Good morning, ${president.firstName}!`;
      }
      if (ayLabel && president.academicYear) {
        ayLabel.textContent = president.academicYear;
      }
    }

    let localDrafts = [];
    let localOverrides = {};
    try {
      const rawDrafts = localStorage.getItem("ems_president_drafts");
      const parsedDrafts = rawDrafts ? JSON.parse(rawDrafts) : [];
      if (Array.isArray(parsedDrafts)) localDrafts = parsedDrafts;

      const rawOverrides = localStorage.getItem("ems_president_overrides");
      const parsedOverrides = rawOverrides ? JSON.parse(rawOverrides) : {};
      if (parsedOverrides && typeof parsedOverrides === "object" && !Array.isArray(parsedOverrides)) {
        localOverrides = parsedOverrides;
      }
    } catch (_err) {
      localDrafts = [];
      localOverrides = {};
    }

    const baseEvents = (Array.isArray(presidentEvents) ? presidentEvents : []).map((evt) =>
      localOverrides[evt.id] ? { ...evt, ...localOverrides[evt.id] } : evt
    );
    const baseIds = new Set(baseEvents.map((e) => e.id));
    assignedEvents = [...localDrafts.filter((d) => d && !baseIds.has(d.id)), ...baseEvents];

    const totalActive = assignedEvents.length;
    const totalUpcoming = assignedEvents.filter((e) => Boolean(e.upcoming)).length;
    const totalRegs = assignedEvents.reduce(
      (sum, evt) => sum + (Number(evt.registeredCount) || 0),
      0
    );

    const budgetSummary = (budgets && budgets.summary) || {};
    const statsMap = {
      activeEvents: formatTwoDigit(totalActive),
      upcomingEvents: formatTwoDigit(totalUpcoming),
      totalRegistrations: String(totalRegs),
      budgetUsed: budgetSummary.usedLabel || "₹0",
      budgetMeta: budgetSummary.usedMeta || "Across completed events."
    };

    document.querySelectorAll("[data-stat]").forEach((el) => {
      const key = el.dataset.stat;
      if (Object.hasOwn(statsMap, key)) {
        el.textContent = statsMap[key];
      }
    });

    const hasUnread = Array.isArray(notifs) && notifs.some((n) => !n.read && (!n.userId || n.userId === "u-pres-001"));
    document.querySelectorAll("[data-notification-dot]").forEach((el) => {
      el.classList.toggle("hidden", !hasUnread);
    });

    renderFilterCounts(assignedEvents);
    syncFilterButtons();
    renderEvents();
  } catch (err) {
    if (eventsGrid) {
      eventsGrid.innerHTML = `
        <div class="pres-empty-card">
          <div class="pres-empty-icon"><iconify-icon icon="lucide:wifi-off" aria-hidden="true"></iconify-icon></div>
          <h3 class="section-title mt-4">Unable to load assigned events</h3>
          <p class="text-sm text-muted mt-2">Serve this workspace over a local HTTP server (for example, python3 -m http.server 8000) to view live event data.</p>
        </div>
      `;
    }
  }
})();
