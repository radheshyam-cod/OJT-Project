(async function () {
  "use strict";

  const { fetchData } = window.AppData;

  const DRAFTS_STORAGE_KEY = "ems_president_drafts";
  const ACTIVE_DRAFT_KEY = "ems_active_draft_id";

  const CATEGORY_CONFIG = {
    Cultural: { icon: "lucide:mic-2", reviewer: "Prof. Sarah Jenkins · Teacher", tone: "accent" },
    Academic: { icon: "lucide:graduation-cap", reviewer: "Dr. Meera Nair · Academic Advisor", tone: "muted" },
    Workshop: { icon: "lucide:flask-conical", reviewer: "Dr. Vikram Rao · Faculty Mentor", tone: "muted" },
    Technical: { icon: "lucide:cpu", reviewer: "Dr. Vikram Rao · Faculty Mentor", tone: "accent" },
    Seminar: { icon: "lucide:book-open", reviewer: "Dr. Meera Nair · Academic Advisor", tone: "muted" },
    Sports: { icon: "lucide:trophy", reviewer: "Coach Arjun Kapoor · Athletics", tone: "accent" }
  };

  const form = document.getElementById("create-event-form");
  const titleInput = document.getElementById("event-title");
  const descInput = document.getElementById("event-description");
  const categorySelect = document.getElementById("event-category");
  const capacityInput = document.getElementById("event-capacity");
  const dateInput = document.getElementById("event-date");
  const timeInput = document.getElementById("event-time");
  const venueSelect = document.getElementById("event-venue");

  const descCountEl = document.getElementById("event-desc-count");
  const organizerEl = document.getElementById("pres-organizer-name");
  const reviewerEl = document.getElementById("pres-reviewer-name");
  const statusEl = document.getElementById("create-form-status");
  const stageBadgeEl = document.getElementById("create-stage-badge");

  const previewIcon = document.getElementById("preview-icon");
  const previewPosterImg = document.getElementById("preview-poster-img");
  const previewNoteBox = document.getElementById("preview-note-box");
  const previewTitle = document.getElementById("preview-title");
  const previewCategory = document.getElementById("preview-category");
  const previewDesc = document.getElementById("preview-description");
  const previewDatetime = document.getElementById("preview-datetime");
  const previewVenue = document.getElementById("preview-venue");
  const previewCapacity = document.getElementById("preview-capacity");

  const posterUploadRoot = document.getElementById("create-poster-upload");
  let currentPoster = null;

  const saveDraftBtn = document.getElementById("btn-save-draft");
  const saveExitBtn = document.getElementById("btn-save-exit");
  const submitBtn = document.getElementById("btn-continue-budget");

  const FIELD_CONFIG = [
    { el: titleInput, errEl: document.getElementById("event-title-error"), label: "Event title" },
    { el: descInput, errEl: document.getElementById("event-desc-error"), label: "Description" },
    { el: categorySelect, errEl: document.getElementById("event-category-error"), label: "Category" },
    { el: capacityInput, errEl: document.getElementById("event-capacity-error"), label: "Maximum capacity" },
    { el: dateInput, errEl: document.getElementById("event-date-error"), label: "Date" },
    { el: timeInput, errEl: document.getElementById("event-time-error"), label: "Start time" },
    { el: venueSelect, errEl: document.getElementById("event-venue-error"), label: "Venue" }
  ];

  const touchedFields = new WeakSet();

  function formatDateDisplay(isoDate) {
    if (!isoDate) return "Date TBD";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    const [year, month, day] = parts.map(Number);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (Number.isNaN(dt.getTime())) return isoDate;
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC"
    }).format(dt);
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

  function formatTimeDisplay(timeStr) {
    if (!timeStr) return "Time TBD";
    const [hStr, mStr] = timeStr.split(":");
    const hours = Number(hStr);
    const minutes = Number(mStr);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return timeStr;
    const period = hours >= 12 ? "PM" : "AM";
    const hour12 = hours % 12 || 12;
    return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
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

  function updatePreview() {
    const titleVal = titleInput.value.trim() || "Untitled Event";
    const descVal = descInput.value.trim() || "Event description will appear here once entered.";
    const catVal = categorySelect.value || "Cultural";
    const capNum = Math.max(0, Number(capacityInput.value) || 0);
    const dateVal = formatDateDisplay(dateInput.value);
    const timeVal = formatTimeDisplay(timeInput.value);
    const venueVal = venueSelect.value || "Venue TBD";

    const catMeta = CATEGORY_CONFIG[catVal] || CATEGORY_CONFIG.Cultural;

    if (previewTitle) previewTitle.textContent = titleVal;
    if (previewCategory) previewCategory.textContent = catVal;
    if (previewDesc) previewDesc.textContent = descVal;
    if (previewDatetime) previewDatetime.textContent = `${dateVal} · ${timeVal}`;
    if (previewVenue) previewVenue.textContent = venueVal;
    if (previewCapacity) previewCapacity.textContent = `0 / ${capNum}`;
    if (previewIcon) previewIcon.setAttribute("icon", catMeta.icon);
    if (reviewerEl) reviewerEl.textContent = catMeta.reviewer;

    if (descCountEl) {
      const len = descInput.value.length;
      const maxLen = descInput.maxLength > 0 ? descInput.maxLength : 750;
      descCountEl.textContent = `${len} / ${maxLen} characters`;
    }
  }

  function setStatus(message, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.classList.toggle("pres-form-status--error", isError);
  }

  function syncPreviewPoster(poster) {
    currentPoster = poster;
    const hasPoster = Boolean(poster && poster.dataUrl);
    if (previewPosterImg) {
      if (hasPoster) {
        previewPosterImg.src = poster.dataUrl;
        previewPosterImg.alt = `${titleInput.value.trim() || "Event"} poster preview`;
        previewPosterImg.hidden = false;
      } else {
        previewPosterImg.removeAttribute("src");
        previewPosterImg.alt = "";
        previewPosterImg.hidden = true;
      }
    }
    if (previewIcon) {
      previewIcon.style.display = hasPoster ? "none" : "";
    }
    if (previewNoteBox) {
      previewNoteBox.textContent = hasPoster
        ? "Poster attached and previewed above. Approved details will publish on submission."
        : "Your poster and approved details will appear here after submission.";
    }
  }

  if (posterUploadRoot && window.PresidentPosterUpload) {
    window.PresidentPosterUpload.mount({
      root: posterUploadRoot,
      onChange: syncPreviewPoster
    });
  }

  function buildDraftRecord() {
    const catVal = categorySelect.value || "Cultural";
    const catMeta = CATEGORY_CONFIG[catVal] || CATEGORY_CONFIG.Cultural;
    const existingId = sessionStorage.getItem(ACTIVE_DRAFT_KEY) || `evt-draft-${Date.now()}`;
    sessionStorage.setItem(ACTIVE_DRAFT_KEY, existingId);

    return {
      id: existingId,
      title: titleInput.value.trim() || "Untitled Event",
      fullTitle: titleInput.value.trim() || "Untitled Event",
      description: descInput.value.trim(),
      category: catVal,
      icon: catMeta.icon,
      iconTone: catMeta.tone,
      status: "Draft",
      stageIndex: 1,
      upcoming: true,
      date: dateInput.value,
      time: timeInput.value,
      dateLabel: formatShortDate(dateInput.value),
      venue: venueSelect.value,
      registeredCount: 0,
      capacity: Number(capacityInput.value) || 150,
      milestoneLabel: "Saved draft",
      milestoneTime: formatTimeDisplay(timeInput.value),
      posterDataUrl: currentPoster ? currentPoster.dataUrl : "",
      posterName: currentPoster ? currentPoster.name : "",
      posterSizeLabel: currentPoster ? currentPoster.sizeLabel : "",
      posterDimensions: currentPoster ? currentPoster.dimensions : ""
    };
  }

  function persistDraft() {
    const draft = buildDraftRecord();
    try {
      const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const next = Array.isArray(list) ? list.filter((item) => item.id !== draft.id) : [];
      next.unshift(draft);
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
      return draft;
    } catch (_err) {
      // Fallback without bulky image data if localStorage quota is exceeded
      try {
        const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
        const list = raw ? JSON.parse(raw) : [];
        const compact = { ...draft, posterDataUrl: "" };
        const next = Array.isArray(list) ? list.filter((item) => item.id !== compact.id) : [];
        next.unshift(compact);
        localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
      } catch (_innerErr) {
        // Ignore if storage is disabled
      }
      return draft;
    }
  }

  FIELD_CONFIG.forEach((cfg) => {
    const { el } = cfg;
    if (!el) return;

    el.addEventListener("input", () => {
      updatePreview();
      if (touchedFields.has(el)) {
        clearFieldError(cfg);
      }
    });

    el.addEventListener("change", () => {
      updatePreview();
      if (touchedFields.has(el)) {
        validateField(cfg);
      }
    });

    el.addEventListener("blur", () => {
      touchedFields.add(el);
      validateField(cfg);
    });
  });

  if (saveDraftBtn) {
    saveDraftBtn.addEventListener("click", () => {
      const draft = persistDraft();
      if (stageBadgeEl) stageBadgeEl.textContent = "Create an event · Draft saved";
      setStatus(`Draft "${draft.title}" saved locally.`);
    });
  }

  if (saveExitBtn) {
    saveExitBtn.addEventListener("click", () => {
      persistDraft();
      window.location.href = "dashboard.html";
    });
  }

  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();

      let firstInvalid = null;
      FIELD_CONFIG.forEach((cfg) => {
        touchedFields.add(cfg.el);
        const ok = validateField(cfg);
        if (!ok && !firstInvalid) {
          firstInvalid = cfg.el;
        }
      });

      if (firstInvalid) {
        setStatus("Please fix the highlighted fields before continuing.", true);
        firstInvalid.focus();
        return;
      }

      const draft = persistDraft();
      if (submitBtn) submitBtn.disabled = true;
      setStatus("Dossier validated. Continuing to budget...");
      window.location.href = `budget.html?draft=${encodeURIComponent(draft.id)}`;
    });
  }

  // Hydrate organizer name from shared users.json
  try {
    const users = await fetchData("users");
    const president = Array.isArray(users)
      ? users.find((u) => u.id === "u-pres-001" || u.roleKey === "president")
      : null;
    if (president && organizerEl) {
      organizerEl.textContent = `${president.fullName || president.firstName} · President`;
    }
  } catch (_err) {
    // Keep sensible static fallback when opened without HTTP server
  }

  updatePreview();
})();