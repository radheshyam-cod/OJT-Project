// Reusable accessible poster upload widget for President event forms
(function (global) {
  "use strict";

  const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
  const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function readImageMetadata(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        resolve({
          width: img.naturalWidth || 0,
          height: img.naturalHeight || 0
        });
      };
      img.onerror = () => resolve({ width: 0, height: 0 });
      img.src = dataUrl;
    });
  }

  /**
   * Mounts an accessible drag-and-drop + file-picker poster upload controller.
   * @param {Object} opts
   * @param {HTMLElement} opts.root
   * @param {function(Object|null): void} [opts.onChange]
   */
  function mountPosterUpload(opts) {
    const root = opts && opts.root;
    if (!root) return null;

    const dropzone = root.querySelector("[data-poster-dropzone]");
    const fileInput = root.querySelector("[data-poster-input]");
    const emptyState = root.querySelector("[data-poster-empty]");
    const previewState = root.querySelector("[data-poster-preview]");
    const previewImg = root.querySelector("[data-poster-img]");
    const fileNameEl = root.querySelector("[data-poster-filename]");
    const fileMetaEl = root.querySelector("[data-poster-meta]");
    const replaceBtn = root.querySelector("[data-poster-replace]");
    const removeBtn = root.querySelector("[data-poster-remove]");
    const errorEl = root.querySelector("[data-poster-error]");
    const statusEl = root.querySelector("[data-poster-status]");

    let currentPoster = null;

    function setError(message) {
      if (!errorEl) return;
      if (message) {
        errorEl.textContent = message;
        errorEl.hidden = false;
        if (dropzone) dropzone.classList.add("pres-poster-dropzone--error");
      } else {
        errorEl.textContent = "";
        errorEl.hidden = true;
        if (dropzone) dropzone.classList.remove("pres-poster-dropzone--error");
      }
    }

    function setStatus(message) {
      if (statusEl) statusEl.textContent = message || "";
    }

    function render() {
      const hasPoster = Boolean(currentPoster && currentPoster.dataUrl);
      if (emptyState) emptyState.hidden = hasPoster;
      if (previewState) previewState.hidden = !hasPoster;

      if (hasPoster) {
        if (previewImg) {
          previewImg.src = currentPoster.dataUrl;
          previewImg.alt = currentPoster.alt || `Event poster preview: ${currentPoster.name || "uploaded image"}`;
        }
        if (fileNameEl) fileNameEl.textContent = currentPoster.name || "event-poster.jpg";
        if (fileMetaEl) {
          const parts = [];
          if (currentPoster.dimensions) parts.push(currentPoster.dimensions);
          if (currentPoster.sizeLabel) parts.push(currentPoster.sizeLabel);
          fileMetaEl.textContent = parts.join(" · ") || "Ready for portal display";
        }
      } else {
        if (previewImg) {
          previewImg.removeAttribute("src");
          previewImg.alt = "";
        }
        if (fileNameEl) fileNameEl.textContent = "";
        if (fileMetaEl) fileMetaEl.textContent = "";
      }
    }

    function notify() {
      if (typeof opts.onChange === "function") {
        opts.onChange(currentPoster ? { ...currentPoster } : null);
      }
    }

    function handleFile(file) {
      if (!file) return;
      setError("");

      if (!ALLOWED_TYPES.has(file.type)) {
        setError("Unsupported format. Please upload a PNG, JPG, or WebP image.");
        return;
      }

      if (file.size > MAX_BYTES) {
        setError(`File is ${formatBytes(file.size)}. Maximum allowed poster size is 5 MB.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = String(reader.result || "");
        if (!dataUrl) {
          setError("Could not read the selected image file.");
          return;
        }

        const dims = await readImageMetadata(dataUrl);
        const dimensions = dims.width && dims.height ? `${dims.width} × ${dims.height} px` : "";
        currentPoster = {
          dataUrl,
          name: file.name,
          size: file.size,
          sizeLabel: formatBytes(file.size),
          dimensions
        };

        render();
        setStatus(`Poster "${file.name}" attached.`);
        notify();
      };
      reader.onerror = () => {
        setError("Failed to read file. Please try another image.");
      };
      reader.readAsDataURL(file);
    }

    if (fileInput) {
      fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (file) {
          handleFile(file);
          fileInput.value = "";
        }
      });
    }

    if (dropzone) {
      ["dragenter", "dragover"].forEach((evtName) => {
        dropzone.addEventListener(evtName, (e) => {
          e.preventDefault();
          dropzone.classList.add("pres-poster-dropzone--active");
        });
      });

      ["dragleave", "drop"].forEach((evtName) => {
        dropzone.addEventListener(evtName, (e) => {
          e.preventDefault();
          dropzone.classList.remove("pres-poster-dropzone--active");
        });
      });

      dropzone.addEventListener("drop", (e) => {
        const files = e.dataTransfer && e.dataTransfer.files;
        if (files && files[0]) {
          handleFile(files[0]);
        }
      });
    }

    if (replaceBtn && fileInput) {
      replaceBtn.addEventListener("click", () => {
        fileInput.click();
      });
    }

    if (removeBtn) {
      removeBtn.addEventListener("click", () => {
        currentPoster = null;
        if (fileInput) fileInput.value = "";
        setError("");
        render();
        setStatus("Poster removed.");
        notify();
        if (fileInput) fileInput.focus();
      });
    }

    render();

    return {
      getPoster() {
        return currentPoster ? { ...currentPoster } : null;
      },
      setPoster(poster) {
        currentPoster = poster && poster.dataUrl ? { ...poster } : null;
        setError("");
        setStatus("");
        render();
      },
      clear() {
        currentPoster = null;
        if (fileInput) fileInput.value = "";
        setError("");
        setStatus("");
        render();
      }
    };
  }

  global.PresidentPosterUpload = { mount: mountPosterUpload, formatBytes };
})(window);
