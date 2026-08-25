// Select DOM Elements
const form = document.querySelector("#download-form");
const urlInput = document.querySelector("#video-url");
const clearUrlBtn = document.querySelector("#clear-url-btn");
const qualitySelect = document.querySelector("#quality");
const permissionInput = document.querySelector("#has-permission");
const submitButton = document.querySelector("#submit-btn");
const buttonLabel = document.querySelector("#button-label");
const btnSpinner = document.querySelector("#btn-spinner");
const btnIcon = document.querySelector("#btn-icon");

// Preview Elements
const previewCard = document.querySelector("#preview-card");
const previewSkeleton = document.querySelector("#preview-skeleton");
const previewThumbnail = document.querySelector("#preview-thumbnail");
const previewDuration = document.querySelector("#preview-duration");
const previewPlatformBadge = document.querySelector("#preview-platform-badge");
const previewPlatformText = document.querySelector("#preview-platform-text");
const platformIcon = document.querySelector("#platform-icon");
const previewTitle = document.querySelector("#preview-title");
const previewUploader = document.querySelector("#preview-uploader");

// Status Elements
const statusBadge = document.querySelector("#status-badge");
const statusTitle = document.querySelector("#status-title");
const statusMessage = document.querySelector("#status-message");
const progressBar = document.querySelector("#progress-bar");
const progressPercentage = document.querySelector("#progress-percentage");
const statsRow = document.querySelector("#stats-row");
const downloadSpeed = document.querySelector("#download-speed");
const downloadEta = document.querySelector("#download-eta");
const downloadLink = document.querySelector("#download-link");

// Logs Elements
const logsToggle = document.querySelector("#logs-toggle");
const logsContent = document.querySelector("#logs-content");
const logsConsole = document.querySelector("#logs-console");

// History Elements
const historyList = document.querySelector("#history-list");
const clearHistoryBtn = document.querySelector("#clear-history-btn");

// Theme Toggle Element
const themeToggle = document.querySelector("#theme-toggle");
const sunIcon = document.querySelector(".sun-icon");
const moonIcon = document.querySelector(".moon-icon");

// State variables
let pollTimer = null;
let debounceTimer = null;
let currentPreviewData = null;
let fetchedUrl = "";

// Default resolutions if preview metadata doesn't provide formats
const DEFAULT_RESOLUTIONS = [
  { value: "best", label: "Best Available" },
  { value: "1080", label: "1080p (FHD)" },
  { value: "720", label: "720p (HD)" },
  { value: "480", label: "480p (SD)" },
  { value: "360", label: "360p (Mobile)" }
];

// SVG Logos for platforms
const PLATFORM_THEMES = {
  youtube: { color: "#ef4444", text: "YouTube", iconBg: "#ff0000" },
  tiktok: { color: "#00f2fe", text: "TikTok", iconBg: "#010101" },
  instagram: { color: "#ec4899", text: "Instagram", iconBg: "#e1306c" },
  twitter: { color: "#f3f4f6", text: "Twitter / X", iconBg: "#000000" },
  soundcloud: { color: "#f97316", text: "SoundCloud", iconBg: "#ff5500" },
  twitch: { color: "#a855f7", text: "Twitch", iconBg: "#9146ff" },
  vimeo: { color: "#0ea5e9", text: "Vimeo", iconBg: "#1ab7ea" },
  facebook: { color: "#3b82f6", text: "Facebook", iconBg: "#1877f2" },
  generic: { color: "#94a3b8", text: "Media Link", iconBg: "#64748b" }
};

/* ==========================================================================
   1. Theme Management (Light / Dark Mode)
   ========================================================================== */
function initTheme() {
  const savedTheme = localStorage.getItem("kyrexi-theme") || "dark";
  document.documentElement.setAttribute("data-theme", savedTheme);
  updateThemeIcons(savedTheme);
}

function updateThemeIcons(theme) {
  if (theme === "dark") {
    sunIcon.style.display = "block";
    moonIcon.style.display = "none";
  } else {
    sunIcon.style.display = "none";
    moonIcon.style.display = "block";
  }
}

themeToggle.addEventListener("click", () => {
  const currentTheme = document.documentElement.getAttribute("data-theme");
  const newTheme = currentTheme === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", newTheme);
  localStorage.setItem("kyrexi-theme", newTheme);
  updateThemeIcons(newTheme);
});

/* ==========================================================================
   2. UI Helper Functions
   ========================================================================== */
function setStatus(badgeText, badgeState, title, message, progress = 0, speed = null, eta = null, isError = false) {
  statusBadge.textContent = badgeText;
  statusBadge.className = `status-badge ${badgeState}`;
  statusTitle.textContent = title;
  statusMessage.textContent = message;
  statusMessage.classList.toggle("is-error", isError);
  
  const clampProgress = Math.max(0, Math.min(100, progress));
  progressBar.style.width = `${clampProgress}%`;
  progressPercentage.textContent = `${Math.round(clampProgress)}%`;

  if (speed || eta) {
    statsRow.hidden = false;
    downloadSpeed.textContent = speed || "—";
    downloadEta.textContent = eta || "—";
  } else {
    statsRow.hidden = true;
  }
}

function setBusy(isBusy) {
  submitButton.disabled = isBusy;
  btnSpinner.hidden = !isBusy;
  btnIcon.hidden = isBusy;
  buttonLabel.textContent = isBusy ? "Processing..." : "Download Media";
}

function selectedFormat() {
  return new FormData(form).get("format") || "video";
}

function addLogLine(text, type = "info") {
  const line = document.createElement("div");
  line.className = `log-line ${type}`;
  line.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
  logsConsole.appendChild(line);
  logsConsole.scrollTop = logsConsole.scrollHeight;
}

function clearLogs() {
  logsConsole.innerHTML = "";
}

/* ==========================================================================
   3. Detailed Logs Expand/Collapse Drawer
   ========================================================================== */
logsToggle.addEventListener("click", () => {
  const isExpanded = logsToggle.getAttribute("aria-expanded") === "true";
  logsToggle.setAttribute("aria-expanded", !isExpanded);
  logsContent.hidden = isExpanded;
});

/* ==========================================================================
   4. LocalStorage History Manager
   ========================================================================== */
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem("kyrexi_history")) || [];
  } catch {
    return [];
  }
}

function saveHistory(item) {
  const history = getHistory();
  // Avoid duplicate entries
  const filtered = history.filter(h => h.url !== item.url || h.format !== item.format);
  filtered.unshift(item);
  localStorage.setItem("kyrexi_history", JSON.stringify(filtered.slice(0, 15))); // Cap at 15 items
  renderHistory();
}

function renderHistory() {
  const history = getHistory();
  if (history.length === 0) {
    clearHistoryBtn.hidden = true;
    historyList.innerHTML = `
      <div class="history-empty">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="empty-icon">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
        <span>No completed downloads on this device.</span>
      </div>
    `;
    return;
  }

  clearHistoryBtn.hidden = false;
  historyList.innerHTML = "";
  
  history.forEach(item => {
    const card = document.createElement("div");
    card.className = "history-item";
    
    const thumbUrl = item.thumbnail || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='79' viewBox='0 0 140 79'%3E%3Crect width='100%25' height='100%25' fill='%2311131c'/%3E%3C/svg%3E";
    const badgeText = item.format === "audio" ? "MP3" : (item.quality === "best" ? "HD+" : `${item.quality}p`);
    
    card.innerHTML = `
      <div class="history-thumb">
        <img src="${thumbUrl}" alt="Thumbnail" onerror="this.src='data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='79' viewBox='0 0 140 79'%3E%3Crect width='100%25' height='100%25' fill='%2311131c'/%3E%3C/svg%3E'">
      </div>
      <div class="history-meta">
        <h4 class="history-title" title="${item.title}">${item.title}</h4>
        <div class="history-sub">
          <span class="history-badge">${badgeText}</span>
          <span>${item.duration || ""}</span>
        </div>
      </div>
      <button type="button" class="history-download-action" aria-label="Re-download">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
      </button>
    `;
    
    // Wire up clicking re-download
    card.querySelector(".history-download-action").addEventListener("click", () => {
      urlInput.value = item.url;
      triggerInputResetButton();
      // Select format
      const videoRadio = form.querySelector('input[value="video"]');
      const audioRadio = form.querySelector('input[value="audio"]');
      if (item.format === "audio") {
        audioRadio.checked = true;
      } else {
        videoRadio.checked = true;
      }
      onFormatChanged();
      
      // Select quality after the info loads, or set directly
      qualitySelect.value = item.quality;
      
      // Auto fetch video info
      fetchMetadata(item.url);
      
      // Scroll to form nicely
      form.scrollIntoView({ behavior: "smooth" });
    });
    
    historyList.appendChild(card);
  });
}

clearHistoryBtn.addEventListener("click", () => {
  localStorage.removeItem("kyrexi_history");
  renderHistory();
});

/* ==========================================================================
   5. Metadata Scraper Integration (/api/info)
   ========================================================================== */
async function fetchMetadata(url) {
  if (url === fetchedUrl) return;
  
  fetchedUrl = url;
  previewCard.hidden = true;
  previewSkeleton.hidden = false;
  currentPreviewData = null;
  
  addLogLine(`Querying video information from backend for: ${url.substring(0, 45)}...`, "system");
  
  try {
    const response = await fetch("/api/info", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url })
    });
    
    if (!response.ok) {
      const errPayload = await response.json().catch(() => ({}));
      throw new Error(errPayload.error || "Failed to fetch metadata.");
    }
    
    const info = await response.json();
    currentPreviewData = info;
    
    addLogLine(`Metadata loaded: "${info.title}" [${info.duration}]`, "system");
    
    // Update preview card
    previewTitle.textContent = info.title;
    previewUploader.textContent = info.uploader;
    previewDuration.textContent = info.duration;
    
    if (info.thumbnail) {
      previewThumbnail.src = info.thumbnail;
      previewThumbnail.hidden = false;
    } else {
      previewThumbnail.src = "";
      previewThumbnail.hidden = true;
    }
    
    // Apply Platform badge styling
    const platform = info.platform || "generic";
    const theme = PLATFORM_THEMES[platform] || PLATFORM_THEMES.generic;
    
    previewPlatformText.textContent = theme.text;
    previewPlatformBadge.style.color = theme.color;
    platformIcon.style.backgroundColor = theme.iconBg;
    
    // Dynamically update resolutions select dropdown
    updateQualityOptions(info.resolutions);
    
    previewSkeleton.hidden = true;
    previewCard.hidden = false;
  } catch (error) {
    addLogLine(`Metadata fetch failed: ${error.message}. Downloading is still possible.`, "error");
    previewSkeleton.hidden = true;
    previewCard.hidden = true;
    currentPreviewData = null;
    
    // Restore default options
    updateQualityOptions(null);
  }
}

function updateQualityOptions(resolutions) {
  qualitySelect.innerHTML = "";
  
  if (Array.isArray(resolutions) && resolutions.length > 0) {
    // Add best
    const optBest = document.createElement("option");
    optBest.value = "best";
    optBest.textContent = "Best Available Quality";
    qualitySelect.appendChild(optBest);
    
    resolutions.forEach(res => {
      const opt = document.createElement("option");
      opt.value = res.toString();
      opt.textContent = `${res}p`;
      // Default to 720p if present, or let first resolution stay
      if (res === 720) {
        opt.selected = true;
      }
      qualitySelect.appendChild(opt);
    });
  } else {
    // Restore default choices
    DEFAULT_RESOLUTIONS.forEach(res => {
      const opt = document.createElement("option");
      opt.value = res.value;
      opt.textContent = res.label;
      if (res.value === "720") opt.selected = true;
      qualitySelect.appendChild(opt);
    });
  }
}

// Debounce URL input to fetch metadata on paste/type
urlInput.addEventListener("input", () => {
  triggerInputResetButton();
  
  const url = urlInput.value.trim();
  if (debounceTimer) clearTimeout(debounceTimer);
  
  if (!url) {
    previewCard.hidden = true;
    previewSkeleton.hidden = true;
    fetchedUrl = "";
    currentPreviewData = null;
    updateQualityOptions(null);
    return;
  }
  
  // Simple validation for media URLs
  try {
    new URL(url);
    debounceTimer = setTimeout(() => {
      fetchMetadata(url);
    }, 650);
  } catch {
    // If not a valid URL yet, do nothing and hide details
    previewCard.hidden = true;
    previewSkeleton.hidden = true;
  }
});

function triggerInputResetButton() {
  clearUrlBtn.hidden = urlInput.value.length === 0;
}

clearUrlBtn.addEventListener("click", () => {
  urlInput.value = "";
  clearUrlBtn.hidden = true;
  previewCard.hidden = true;
  previewSkeleton.hidden = true;
  fetchedUrl = "";
  currentPreviewData = null;
  updateQualityOptions(null);
  urlInput.focus();
});

/* ==========================================================================
   6. Download Form Submit & Process Polling
   ========================================================================== */
function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error || "Request failed.");
  }

  return payload;
}

async function pollJob(id) {
  const job = await requestJson(`/api/downloads/${id}`);
  
  // Parse logs
  if (Array.isArray(job.logs)) {
    const uniqueLogs = job.logs.slice(logsConsole.children.length);
    uniqueLogs.forEach(log => {
      addLogLine(log, "info");
    });
  }

  if (job.status === "running") {
    setStatus(
      "Downloading", 
      "active", 
      "Archiving Media", 
      job.message, 
      job.progress || 0,
      job.speed,
      job.eta
    );
  } else if (job.status === "queued") {
    setStatus("Queued", "active", "In Queue", job.message, job.progress || 0);
  }

  if (job.status === "done") {
    stopPolling();
    setBusy(false);
    
    addLogLine(`Job completed successfully. Filename resolved: ${job.filename || "download"}`, "system");
    setStatus(
      "Completed", 
      "completed", 
      "Archival Complete", 
      "Media package assembled successfully. Ready for storage.", 
      100
    );
    
    downloadLink.hidden = false;
    downloadLink.href = job.downloadUrl;
    
    // Save to history using metadata or form input
    const historyItem = {
      id: job.id,
      url: urlInput.value.trim(),
      title: (currentPreviewData && currentPreviewData.title) || "Media Download",
      uploader: (currentPreviewData && currentPreviewData.uploader) || "Kyrexi Downloader",
      thumbnail: (currentPreviewData && currentPreviewData.thumbnail) || "",
      duration: (currentPreviewData && currentPreviewData.duration) || "",
      format: selectedFormat(),
      quality: qualitySelect.value,
      timestamp: Date.now()
    };
    saveHistory(historyItem);
  }

  if (job.status === "failed") {
    stopPolling();
    setBusy(false);
    addLogLine(`Error during job: ${job.message}`, "error");
    setStatus("Error", "error", "Process Failure", job.message, job.progress || 0, null, null, true);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  stopPolling();
  downloadLink.hidden = true;
  downloadLink.removeAttribute("href");

  if (!permissionInput.checked) {
    setStatus("Security Check", "error", "Authorization Required", "You must confirm ownership or download authorization to run this task.", 0, null, null, true);
    addLogLine("Process halted: download authorization checkbox must be accepted.", "error");
    return;
  }

  const url = urlInput.value.trim();
  if (!url) return;

  setBusy(true);
  clearLogs();
  addLogLine(`Initiating connection for: ${url.substring(0, 50)}...`, "system");
  setStatus("Starting", "active", "Initializing Link", "Connecting to server backend...", 3);

  try {
    const job = await requestJson("/api/downloads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url,
        format: selectedFormat(),
        quality: qualitySelect.value,
        hasPermission: permissionInput.checked
      })
    });

    addLogLine(`Job registered on backend. ID assigned: ${job.id}`, "system");
    setStatus("Queued", "active", "Handshake Verified", job.message, 8);
    
    pollTimer = setInterval(() => {
      pollJob(job.id).catch((error) => {
        stopPolling();
        setBusy(false);
        addLogLine(`Communication error during polling: ${error.message}`, "error");
        setStatus("Error", "error", "Handshake Failed", error.message, 0, null, null, true);
      });
    }, 1200);
  } catch (error) {
    setBusy(false);
    addLogLine(`Registration rejected: ${error.message}`, "error");
    setStatus("Error", "error", "Rejected by Server", error.message, 0, null, null, true);
  }
});

/* ==========================================================================
   7. Choice/Format Interactive Visibility
   ========================================================================== */
function onFormatChanged() {
  const format = selectedFormat();
  const qualityField = document.querySelector("#quality-field");
  if (format === "audio") {
    // Hide resolution select if MP3 format is chosen
    qualityField.style.opacity = "0.4";
    qualityField.style.pointerEvents = "none";
  } else {
    qualityField.style.opacity = "1";
    qualityField.style.pointerEvents = "auto";
  }
}

form.querySelectorAll('input[name="format"]').forEach(radio => {
  radio.addEventListener("change", onFormatChanged);
});

/* ==========================================================================
   8. Initialize App
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  renderHistory();
  triggerInputResetButton();
  onFormatChanged();
});
