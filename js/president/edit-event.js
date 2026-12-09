(async function () {
  "use strict";

  const { fetchData, esc } = window.AppData;

  const DRAFTS_STORAGE_KEY = "ems_president_drafts";
  const OVERRIDES_STORAGE_KEY = "ems_president_overrides";

  const STATUS_CLASS_MAP = {
    "Draft": "pres-status-pill--draft",
    "With Teacher": "pres-status-pill--teacher",
    "With Director": "pres-status-pill--director",
    "Live": "pres-status-pill--live"
  };

  const CATEGORY_META = {
    Cultural: { icon: "lucide:mic-2", tone: "accent", reviewer: "Prof. Sarah Jenkins", reviewerRole: "Teacher" },
    Academic: { icon: "lucide:graduation-cap", tone: "muted", reviewer: "Dr. Meera Nair", reviewerRole: "Academic Advisor" },
    Workshop: { icon: "lucide:flask-conical", tone: "muted", reviewer: "Dr. Vikram Rao", reviewerRole: "Faculty Mentor" },
    Technical: { icon: "lucide:cpu", tone: "accent", reviewer: "Dr. Vikram Rao", reviewerRole: "Faculty Mentor" },
    Seminar: { icon: "lucide:book-open", tone: "muted", reviewer: "Dr. Meera Nair", reviewerRole: "Academic Advisor" },
    Sports: { icon: "lucide:trophy", tone: "accent", reviewer: "Coach Arjun Kapoor", reviewerRole: "Athletics" }
  };

  const headerBackEl = document.querySelector(".pres-edit-back");
  const headerTitleEl = document.getElementById("edit-header-title");
  const headerStatusEl = document.getElementById("edit-header-status");
  const eyebrowEl = document.getElementById("edit-eyebrow");
  const pageHeadingEl = document.getElementById("edit-page-heading");

  const bannerEl = document.getElementById("edit-banner");
  const bannerIconEl = document.getElementById("edit-banner-icon");
  const bannerHeadingEl = document.getElementById("edit-banner-heading");
  const bannerCopyEl = document.getElementById("edit-banner-copy");
  const bannerActionsEl = document.getElementById("edit-banner-actions");

  const lockedViewEl = document.getElementById("locked-summary-view");
  const summaryPosterWrapEl = document.getElementById("summary-poster-wrap");
  const summaryPosterImgEl = document.getElementById("summary-poster-img");
  const summaryTitleEl = document.getElementById("summary-event-title");
  const summaryDescEl = document.getElementById("summary-event-desc");
  const summaryScheduleEl = document.getElementById("summary-schedule");
  const summaryVenueEl = document.getElementById("summary-venue");
  const summaryCategoryEl = document.getElementById("summary-category");
  const summaryCapacityEl = document.getElementById("summary-capacity");

  const formEl = document.getElementById("edit-event-form");
  const titleInput = document.getElementById("edit-title");
  const descInput = document.getElementById("edit-description");
  const descCountEl = document.getElementById("edit-desc-count");
  const categorySelect = document.getElementById("edit-category");
  const capacityInput = document.getElementById("edit-capacity");
  const dateInput = document.getElementById("edit-date");
  const timeInput = document.getElementById("edit-time");
  const venueSelect = document.getElementById("edit-venue");
  const formStatusEl = document.getElementById("edit-form-status");
  const saveEditsBtn = document.getElementById("btn-save-edits");

  const routeListEl = document.getElementById("approval-route-list");
  const reviewerNoteTextEl = document.getElementById("reviewer-note-text");
  const reviewerNoteMetaEl = document.getElementById("reviewer-note-meta");
  const liveAnnounceEl = document.getElementById("edit-live-announce");

  const recallDialog = document.getElementById("recall-confirm-dialog");
  const posterUploadRoot = document.getElementById("edit-poster-upload");
  let currentPoster = null;

  const posterUploader =
    posterUploadRoot && window.PresidentPosterUpload
      ? window.PresidentPosterUpload.mount({
          root: posterUploadRoot,
          onChange: (poster) => {
            currentPoster = poster;
          }
        })
      : null;

  const FIELD_CONFIG = [
    { el: titleInput, errEl: document.getElementById("edit-title-error"), label: "Event title" },
    { el: descInput, errEl: document.getElementById("edit-desc-error"), label: "Description" },
    { el: categorySelect, errEl: document.getElementById("edit-category-error"), label: "Category" },
    { el: capacityInput, errEl: document.getElementById("edit-capacity-error"), label: "Maximum capacity" },
    { el: dateInput, errEl: document.getElementById("edit-date-error"), label: "Date" },
    { el: timeInput, errEl: document.getElementById("edit-time-error"), label: "Start time" },
    { el: venueSelect, errEl: document.getElementById("edit-venue-error"), label: "Venue" }
  ];

  const touchedFields = new WeakSet();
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
      // Ignore storage quota errors in restricted environments
    }
  }

  function formatShortDate(isoDate) {
    if (!isoDate) return "TBD";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    const [year, month, day] = parts.map(Number);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (Number.isNaN(dt.getTime())) return isoDate;
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC"
    }).format(dt);
  }

  function formatScheduleLabel(isoDate, startTime, endTime) {
    if (!isoDate) return "Schedule TBD";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    const [year, month, day] = parts.map(Number);
    const dt = new Date(Date.UTC(year, month - 1, day));
    const datePart = Number.isNaN(dt.getTime())
      ? isoDate
      : new Intl.DateTimeFormat("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "UTC"
        })
          .format(dt)
          .toUpperCase();
    const startPart = startTime || "17:00";
    return endTime ? `${datePart} · ${startPart}–${endTime}` : `${datePart} · ${startPart}`;
  }

  function saveCurrentEventState() {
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

  function getValidationMessage(input, label) {
    const v = input.validity;
    if (v.valueMissing) return `${label} is required.`;
    if (v.tooShort) return `${label} must be at least ${input.minLength} characters.`;
    if (v.tooLong) return `${label} cannot exceed ${input.maxLength} characters.`;
    if (v.rangeUnderflow) return `${label} must be at least ${input.min}.`;
    if (v.rangeOverflow) return `${label} cannot exceed ${input.max}.`;
    if (v.badInput) return `Please enter a valid ${label.toLowerCase()}.`;
    return input.validationMessage || `Please check ${label.toLowerCase()}.`;
  }

  function validateField(cfg) {
    const { el, errEl, label } = cfg;
    if (!el || !errEl) return true;
    const valid = el.checkValidity();
    el.setAttribute("aria-invalid", String(!valid));
    if (valid) {
      errEl.textContent = "";
      errEl.hidden = true;
    } else {
      errEl.textContent = getValidationMessage(el, label);
      errEl.hidden = false;
    }
    return valid;
  }

  function clearFieldError(cfg) {
    const { el, errEl } = cfg;
    if (!el || !errEl) return;
    if (el.checkValidity()) {
      el.setAttribute("aria-invalid", "false");
      errEl.textContent = "";
      errEl.hidden = true;
    }
  }

  function updateDescCounter() {
    if (!descInput || !descCountEl) return;
    const maxLen = descInput.maxLength > 0 ? descInput.maxLength : 750;
    descCountEl.textContent = `${descInput.value.length} / ${maxLen} characters`;
  }

  function setFormStatus(message, isError = false) {
    if (!formStatusEl) return;
    formStatusEl.textContent = message;
    formStatusEl.classList.toggle("pres-form-status--error", isError);
  }

  function renderApprovalRoute(evt) {
    if (!routeListEl) return;
    const stage = Number(evt.stageIndex) || 1;
    const isDraft = evt.status === "Draft";
    const isTeacher = evt.status === "With Teacher";
    const isDirector = evt.status === "With Director";
    const isLive = evt.status === "Live";

    const steps = [
      {
        badge: isDraft ? "1" : "✓",
        active: !isDraft,
        pending: false,
        title: isDraft ? "Draft in progress" : "Draft submitted",
        meta: isDraft ? "Ready for edits" : evt.submittedAt || "Submitted",
        metaClass: isDraft ? "pres-route-meta pres-route-meta--active" : "pres-route-meta pres-route-meta--mono"
      },
      {
        badge: stage > 2 ? "✓" : "2",
        active: isTeacher || stage > 2,
        pending: isDraft,
        title: "Teacher review",
        meta: isDraft
          ? "Awaiting draft submission"
          : isTeacher
          ? "In progress"
          : `Approved by ${evt.reviewer || "Teacher"}`,
        metaClass: isTeacher ? "pres-route-meta pres-route-meta--active" : "pres-route-meta"
      },
      {
        badge: isLive ? "✓" : "3",
        active: isDirector || isLive,
        pending: stage < 3,
        title: "Academic Director",
        meta: isLive
          ? "Approved & published"
          : isDirector
          ? "In progress"
          : "Awaiting teacher approval",
        metaClass: isDirector ? "pres-route-meta pres-route-meta--active" : "pres-route-meta"
      }
    ];

    routeListEl.innerHTML = steps
      .map((step) => {
        const liCls = step.pending ? "pres-route-step pres-route-step--pending" : "pres-route-step";
        const badgeCls = step.active ? "pres-route-badge pres-route-badge--active" : "pres-route-badge";
        return `
          <li class="${liCls}">
            <span class="${badgeCls}" aria-hidden="true">${esc(step.badge)}</span>
            <div>
              <p class="pres-route-title">${esc(step.title)}</p>
              <p class="${step.metaClass}">${esc(step.meta)}</p>
            </div>
          </li>
        `;
      })
      .join("");
  }

  function populateForm(evt) {
    if (!formEl) return;
    titleInput.value = evt.fullTitle || evt.title || "";
    descInput.value = evt.description || "";
    categorySelect.value = evt.category || "Cultural";
    capacityInput.value = String(Number(evt.capacity) || 100);
    dateInput.value = evt.date || "2024-09-21";
    timeInput.value = evt.time || "17:00";

    if (evt.venue && !Array.from(venueSelect.options).some((opt) => opt.value === evt.venue)) {
      const opt = document.createElement("option");
      opt.value = evt.venue;
      opt.textContent = evt.venue;
      venueSelect.appendChild(opt);
    }
    venueSelect.value = evt.venue || "Main Hall";

    FIELD_CONFIG.forEach((cfg) => {
      if (cfg.el && cfg.errEl) {
        cfg.el.setAttribute("aria-invalid", "false");
        cfg.errEl.textContent = "";
        cfg.errEl.hidden = true;
      }
    });
    updateDescCounter();
    if (posterUploader) {
      if (evt.posterDataUrl) {
        currentPoster = {
          dataUrl: evt.posterDataUrl,
          name: evt.posterName || "event-poster.jpg",
          sizeLabel: evt.posterSizeLabel || "",
          dimensions: evt.posterDimensions || ""
        };
        posterUploader.setPoster(currentPoster);
      } else {
        currentPoster = null;
        posterUploader.clear();
      }
    }
  }

  function ensureOption(selectEl, value) {
    if (!value) return;
    if (!Array.from(selectEl.options).some((opt) => opt.value === value)) {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = value;
      selectEl.appendChild(opt);
    }
  }

  function renderEventView(evt) {
    const status = evt.status || "Draft";
    const statusCls = STATUS_CLASS_MAP[status] || "pres-status-pill--draft";

    if (headerBackEl && evt.id) {
      headerBackEl.href = `event-overview.html?id=${encodeURIComponent(evt.id)}`;
    }
    if (headerTitleEl) headerTitleEl.textContent = evt.title || "Event Dossier";
    if (headerStatusEl) {
      headerStatusEl.textContent = status;
      headerStatusEl.className = `pres-status-pill ${statusCls}`;
    }

    const isDraft = status === "Draft";
    const isLive = status === "Live";
    const reviewerLabel = `${evt.reviewer || "Faculty reviewer"}`;

    if (isDraft) {
      if (eyebrowEl) eyebrowEl.textContent = "Event dossier · Editable draft";
      if (pageHeadingEl) pageHeadingEl.textContent = "Edit Event";
      if (bannerEl) bannerEl.className = "pres-lock-banner pres-lock-banner--editable";
      if (bannerIconEl) bannerIconEl.setAttribute("icon", "lucide:pencil");
      if (bannerHeadingEl) bannerHeadingEl.textContent = "This draft is unlocked for editing.";
      if (bannerCopyEl) {
        bannerCopyEl.textContent = `Make updates to schedule, venue, capacity, or description before submitting to ${reviewerLabel} for review.`;
      }
      if (bannerActionsEl) bannerActionsEl.innerHTML = "";

      if (lockedViewEl) lockedViewEl.hidden = true;
      if (formEl) {
        formEl.hidden = false;
        ensureOption(categorySelect, evt.category);
        ensureOption(venueSelect, evt.venue);
        populateForm(evt);
      }
    } else {
      if (eyebrowEl) {
        eyebrowEl.textContent = isLive ? "Event dossier · Published state" : "Event dossier · Review state";
      }
      if (pageHeadingEl) {
        pageHeadingEl.textContent = isLive ? "Event is live on portal" : "Event details are locked";
      }
      if (bannerEl) bannerEl.className = "pres-lock-banner";
      if (bannerIconEl) bannerIconEl.setAttribute("icon", isLive ? "lucide:circle-check" : "lucide:lock");

      if (isLive) {
        if (bannerHeadingEl) bannerHeadingEl.textContent = "Registrations are currently open.";
        if (bannerCopyEl) {
          bannerCopyEl.textContent =
            "Published event details are locked so registered students receive consistent venue and schedule information.";
        }
        if (bannerActionsEl) {
          bannerActionsEl.innerHTML = `
            <div class="flex flex-wrap gap-3 mt-4">
              <a href="registrations.html" class="pres-recall-btn mt-0">View Registrations</a>
              <a href="attendance.html" class="pres-btn-secondary">Open Attendance QR</a>
            </div>
          `;
        }
      } else {
        const approverCopy =
          status === "With Director"
            ? "the Academic Director completes final campus clearance"
            : `${reviewerLabel} reviews your event details and preliminary budget`;
        if (bannerHeadingEl) bannerHeadingEl.textContent = "This event is currently in review.";
        if (bannerCopyEl) {
          bannerCopyEl.textContent = `Editing is locked while ${approverCopy}. If changes are necessary, request a draft recall.`;
        }
        if (bannerActionsEl) {
          bannerActionsEl.innerHTML = `
            <button type="button" id="btn-request-recall" class="pres-recall-btn">
              Request draft recall
            </button>
          `;
          const recallBtn = document.getElementById("btn-request-recall");
          if (recallBtn && recallDialog) {
            recallBtn.addEventListener("click", () => {
              if (typeof recallDialog.showModal === "function") {
                recallDialog.showModal();
              }
            });
          }
        }
      }

      if (formEl) formEl.hidden = true;
      if (lockedViewEl) lockedViewEl.hidden = false;

      if (summaryTitleEl) summaryTitleEl.textContent = evt.fullTitle || evt.title;
      if (summaryPosterWrapEl && summaryPosterImgEl) {
        if (evt.posterDataUrl) {
          summaryPosterImgEl.src = evt.posterDataUrl;
          summaryPosterImgEl.alt = `${evt.title || "Event"} poster`;
          summaryPosterWrapEl.hidden = false;
        } else {
          summaryPosterImgEl.removeAttribute("src");
          summaryPosterImgEl.alt = "";
          summaryPosterWrapEl.hidden = true;
        }
      }
      if (summaryDescEl) summaryDescEl.textContent = evt.description || "No description provided.";
      if (summaryScheduleEl) {
        summaryScheduleEl.textContent =
          evt.scheduleLabel || formatScheduleLabel(evt.date, evt.time, evt.endTime);
      }
      if (summaryVenueEl) summaryVenueEl.textContent = evt.venue || "TBD";
      if (summaryCategoryEl) summaryCategoryEl.textContent = evt.category || "General";
      if (summaryCapacityEl) summaryCapacityEl.textContent = `${Number(evt.capacity) || 0} STUDENTS`;
    }

    if (reviewerNoteTextEl) {
      reviewerNoteTextEl.textContent =
        evt.reviewerNote ||
        "“No reviewer comments recorded yet. Submit your draft when ready for evaluation.”";
    }
    if (reviewerNoteMetaEl) {
      reviewerNoteMetaEl.textContent = evt.reviewerNoteMeta || `${reviewerLabel} · Pending`;
    }

    renderApprovalRoute(evt);
  }

  function applyFormValuesToEvent(nextStatus) {
    const titleFull = titleInput.value.trim();
    const shortTitle = titleFull.split("—")[0].trim() || titleFull;
    const catVal = categorySelect.value;
    const catMeta = CATEGORY_META[catVal] || CATEGORY_META.Cultural;
    const dateVal = dateInput.value;
    const timeVal = timeInput.value;

    currentEvent = {
      ...currentEvent,
      title: shortTitle,
      fullTitle: titleFull,
      description: descInput.value.trim(),
      category: catVal,
      icon: catMeta.icon,
      iconTone: catMeta.tone,
      capacity: Number(capacityInput.value) || 100,
      date: dateVal,
      time: timeVal,
      dateLabel: formatShortDate(dateVal),
      scheduleLabel: formatScheduleLabel(dateVal, timeVal, currentEvent.endTime),
      venue: venueSelect.value,
      reviewer: catMeta.reviewer,
      reviewerRole: catMeta.reviewerRole,
      status: nextStatus,
      stageIndex: nextStatus === "With Teacher" ? 2 : 1,
      milestoneLabel: nextStatus === "With Teacher" ? "Review due" : "Saved draft",
      milestoneTime: nextStatus === "With Teacher" ? "Pending teacher" : formatShortDate(dateVal),
      submittedAt: nextStatus === "With Teacher" ? "Just now" : "Not yet submitted",
      posterDataUrl: currentPoster ? currentPoster.dataUrl : "",
      posterName: currentPoster ? currentPoster.name : "",
      posterSizeLabel: currentPoster ? currentPoster.sizeLabel : "",
      posterDimensions: currentPoster ? currentPoster.dimensions : ""
    };
  }

  // Accessible dialog close + light-dismiss fallback (per Modern Web Guidance dialog guide)
  if (recallDialog) {
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = recallDialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      recallDialog.addEventListener("pointerdown", (e) => {
        pressedOutside = outside(e);
      });
      recallDialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e)) recallDialog.close("cancel");
      });
    }

    recallDialog.addEventListener("close", () => {
      const action = recallDialog.returnValue;
      recallDialog.returnValue = "";

      if (action === "confirm" && currentEvent) {
        currentEvent = {
          ...currentEvent,
          status: "Draft",
          stageIndex: 1,
          milestoneLabel: "Recalled draft",
          reviewerNote: "“Recalled to Draft by president for schedule or dossier updates.”",
          reviewerNoteMeta: "President Workspace · Recalled just now"
        };
        saveCurrentEventState();
        renderEventView(currentEvent);
        setFormStatus("Event recalled to Draft. All fields are now editable.");
        if (liveAnnounceEl) {
          liveAnnounceEl.textContent = "Event recalled to Draft. Editing form is now unlocked.";
        }
        if (titleInput) titleInput.focus();
      }
    });
  }

  // Form listeners
  FIELD_CONFIG.forEach((cfg) => {
    const { el } = cfg;
    if (!el) return;

    el.addEventListener("input", () => {
      if (el === descInput) updateDescCounter();
      if (touchedFields.has(el)) clearFieldError(cfg);
    });

    el.addEventListener("change", () => {
      if (touchedFields.has(el)) validateField(cfg);
    });

    el.addEventListener("blur", () => {
      touchedFields.add(el);
      validateField(cfg);
    });
  });

  if (saveEditsBtn) {
    saveEditsBtn.addEventListener("click", () => {
      let firstInvalid = null;
      FIELD_CONFIG.forEach((cfg) => {
        touchedFields.add(cfg.el);
        if (!validateField(cfg) && !firstInvalid) firstInvalid = cfg.el;
      });

      if (firstInvalid) {
        setFormStatus("Please fix the highlighted fields before saving.", true);
        firstInvalid.focus();
        return;
      }

      applyFormValuesToEvent("Draft");
      saveCurrentEventState();
      if (headerTitleEl) headerTitleEl.textContent = currentEvent.title;
      setFormStatus(`Draft changes saved for "${currentEvent.title}".`);
      if (liveAnnounceEl) liveAnnounceEl.textContent = "Draft changes saved.";
    });
  }

  if (formEl) {
    formEl.addEventListener("submit", (event) => {
      event.preventDefault();

      let firstInvalid = null;
      FIELD_CONFIG.forEach((cfg) => {
        touchedFields.add(cfg.el);
        if (!validateField(cfg) && !firstInvalid) firstInvalid = cfg.el;
      });

      if (firstInvalid) {
        setFormStatus("Please fix the highlighted fields before submitting.", true);
        firstInvalid.focus();
        return;
      }

      applyFormValuesToEvent("With Teacher");
      saveCurrentEventState();
      renderEventView(currentEvent);
      if (liveAnnounceEl) {
        liveAnnounceEl.textContent = "Event submitted for teacher review and locked.";
      }
    });
  }

  // Load event from JSON + localStorage drafts/overrides
  try {
    const baseEvents = await fetchData("presidentEvents");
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
      renderEventView(currentEvent);
    }
  } catch (_err) {
    if (bannerHeadingEl) {
      bannerHeadingEl.textContent = "Unable to load event dossier.";
    }
    if (bannerCopyEl) {
      bannerCopyEl.textContent =
        "Serve this workspace over a local HTTP server (for example, python3 -m http.server 8000) to load event records.";
    }
  }
})();
