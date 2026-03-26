/**
 * FinApply Auto-Fill — Popup Script  (v2.6.0)
 *
 * v2.6.0 changes:
 * - Multi-page status display: shows current page index and cumulative totals
 * - "stoppedReason" indicator when the fill loop stops
 * - Loading phase text updated for multi-page context
 *
 * Previous:
 * - Uses api_key (in request body, no Authorization header)
 * - Validates key via validateApiKey endpoint
 * - Displays user profile (name + email) on successful validation
 * - Handles 401 errors with re-auth prompt
 * - File attachment results shown with paperclip icon
 */

document.addEventListener("DOMContentLoaded", () => {
  /* ---- DOM refs ---- */
  const sectionLogin = document.getElementById("section-login");
  const sectionMain = document.getElementById("section-main");
  const apikeyInput = document.getElementById("apikey-input");
  const btnSaveKey = document.getElementById("btn-save-key");
  const loginError = document.getElementById("login-error");
  const validatingState = document.getElementById("validating-state");
  const authIndicator = document.getElementById("auth-indicator");
  const authLabel = document.getElementById("auth-label");
  const userProfile = document.getElementById("user-profile");
  const userName = document.getElementById("user-name");
  const userEmail = document.getElementById("user-email");
  const siteStatus = document.getElementById("site-status");
  const siteIcon = document.getElementById("site-icon");
  const siteLabel = document.getElementById("site-label");
  const btnFill = document.getElementById("btn-fill");
  const loadingState = document.getElementById("loading-state");
  const reauthPrompt = document.getElementById("reauth-prompt");
  const btnReauth = document.getElementById("btn-reauth");
  const resultsSection = document.getElementById("results-section");
  const countFilled = document.getElementById("count-filled");
  const countSkipped = document.getElementById("count-skipped");
  const resultsList = document.getElementById("results-list");
  const btnLogout = document.getElementById("btn-logout");
  const loadingText = document.getElementById("loading-text");
  const loadingHint = document.getElementById("loading-hint");
  const loadingProgress = document.getElementById("loading-progress");
  const progressFill = document.getElementById("progress-fill");
  const progressLabel = document.getElementById("progress-label");
  const btnStop = document.getElementById("btn-stop");

  let _pollingStopped = false; // flag to kill the polling loop on Stop

  /* ---- Init ---- */
  checkAuth();

  /* ================================================================ */
  /*  Auth                                                             */
  /* ================================================================ */

  async function checkAuth() {
    const resp = await sendBg({ action: "GET_API_KEY" });
    if (resp.apiKey) {
      showMainSection();
      const profileResp = await sendBg({ action: "GET_USER_PROFILE" });
      if (profileResp.profile && profileResp.profile.full_name) {
        showUserProfile(profileResp.profile);
      }
      checkPageStatus();
    } else {
      showLoginSection();
    }
  }

  /* ---- Save key ---- */
  btnSaveKey.addEventListener("click", async () => {
    const key = apikeyInput.value.trim();
    if (!key) {
      showLoginError("Please enter an API key.");
      return;
    }

    loginError.style.display = "none";
    validatingState.style.display = "flex";
    btnSaveKey.disabled = true;

    const resp = await sendBg({ action: "VALIDATE_API_KEY", apiKey: key });

    validatingState.style.display = "none";
    btnSaveKey.disabled = false;

    if (resp.valid) {
      await sendBg({ action: "SET_API_KEY", apiKey: key });
      const profile = {
        full_name: resp.full_name || "",
        email: resp.email || "",
      };
      if (profile.full_name || profile.email) {
        showUserProfile(profile);
      }
      showMainSection();
      checkPageStatus();
    } else {
      showLoginError(resp.message || resp.error || "Invalid API key. Please check and try again.");
    }
  });

  apikeyInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") btnSaveKey.click();
  });

  /* ---- Logout ---- */
  btnLogout.addEventListener("click", async () => {
    await sendBg({ action: "CLEAR_API_KEY" });
    showLoginSection();
    resetResults();
  });

  /* ---- Re-auth (401 prompt) ---- */
  btnReauth.addEventListener("click", async () => {
    await sendBg({ action: "CLEAR_API_KEY" });
    showLoginSection();
    resetResults();
  });

  /* ================================================================ */
  /*  User profile display                                             */
  /* ================================================================ */

  function showUserProfile(profile) {
    if (!profile) return;
    if (profile.full_name) {
      userName.textContent = profile.full_name;
    }
    if (profile.email) {
      userEmail.textContent = profile.email;
    }
    userProfile.style.display = "flex";

    authIndicator.className = "auth-badge auth-badge-connected";
    authLabel.textContent = profile.full_name || "Connected";
  }

  /* ================================================================ */
  /*  Page status                                                      */
  /* ================================================================ */

  async function checkPageStatus() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) {
        showStatus("Cannot access this page", "noforms");
        return;
      }

      if (tab.url && (tab.url.startsWith("chrome://") || tab.url.startsWith("chrome-extension://") || tab.url.startsWith("about:"))) {
        showStatus("Cannot run on browser pages", "noforms");
        return;
      }

      chrome.tabs.sendMessage(tab.id, { action: "GET_STATUS" }, (resp) => {
        if (chrome.runtime.lastError || !resp) {
          showStatus("Page not ready — try refreshing", "noforms");
          return;
        }

        const count = resp.fieldCount || 0;
        const ats = detectATSFromURL(tab.url);

        if (count > 0) {
          if (ats) {
            showStatus(`Career site detected — ${count} fields found`, "ats");
          } else {
            showStatus(`Ready to fill — ${count} fields found`, "ready");
          }
          btnFill.disabled = false;

          // If a fill was already done, show results
          if (resp.status === "done" || resp.status === "stopped") {
            // Use cumulative results if available, else current-page results
            const displayFields = (resp.cumulativeResults && resp.cumulativeResults.length > 0)
              ? resp.cumulativeResults
              : resp.fields;
            if (displayFields && displayFields.length > 0) {
              showResults(displayFields, resp.stoppedReason, resp.pageIndex);
            }
          }
          // Show re-auth if needed
          if (resp.status === "error" && resp.errorMessage && resp.errorMessage.includes("re-authenticate")) {
            showReauthPrompt();
          }
          // If still running, start polling
          if (["scraping", "calling_api", "filling", "advancing"].includes(resp.status)) {
            btnStop.disabled = false;
            btnStop.textContent = "Stop";
            btnFill.disabled = true;
            loadingState.style.display = "block";
            updateLoadingPhase(resp);
            pollForResults(tab.id);
          }
        } else {
          showStatus("No forms detected on this page", "noforms");
          btnFill.disabled = true;
        }
      });
    } catch (err) {
      showStatus("Error checking page", "noforms");
    }
  }

  function detectATSFromURL(url) {
    if (!url) return null;
    const patterns = [
      /\.myworkdayjobs\.com/i,
      /greenhouse\.io/i,
      /\.lever\.co/i,
      /\.taleo\.net/i,
      /\.smartrecruiters\.com/i,
      /\.icims\.com/i,
      /\.jobvite\.com/i,
    ];
    return patterns.some((p) => p.test(url)) ? true : null;
  }

  function showStatus(text, type) {
    siteLabel.textContent = text;
    siteStatus.className = "site-status";

    switch (type) {
      case "ats":
        siteIcon.innerHTML = "&#9989;";
        siteStatus.classList.add("site-ats");
        break;
      case "ready":
        siteIcon.innerHTML = "&#128994;";
        siteStatus.classList.add("site-ready");
        break;
      case "noforms":
      default:
        siteIcon.innerHTML = "&#9898;";
        siteStatus.classList.add("site-noforms");
        break;
    }
  }

  /* ================================================================ */
  /*  Fill action                                                      */
  /* ================================================================ */

  btnFill.addEventListener("click", async () => {
    _pollingStopped = false; // reset for new fill
    btnFill.disabled = true;
    loadingState.style.display = "block";
    resultsSection.style.display = "none";
    reauthPrompt.style.display = "none";
    loadingText.textContent = "Scanning form fields\u2026";
    loadingHint.textContent = "Detecting all inputs, dropdowns, and questions on this page.";
    loadingProgress.style.display = "none";
    progressFill.style.width = "0%";

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) return;

      chrome.tabs.sendMessage(tab.id, { action: "START_FILL" }, (resp) => {
        // The fill process is async and multi-page; we poll for results
        if (chrome.runtime.lastError || !resp) {
          loadingState.style.display = "none";
          btnFill.disabled = false;
          showError("Could not communicate with the page. Try refreshing.");
          return;
        }

        if (!resp.success && resp.state) {
          if (resp.state.errorMessage && resp.state.errorMessage.includes("re-authenticate")) {
            showReauthPrompt();
            return;
          }
          showError(resp.state.errorMessage || "Fill failed.");
          return;
        }

        // Poll for multi-page results
        loadingText.textContent = "Filling page 1\u2026";
        loadingHint.textContent = "The extension will auto-advance through all pages.";
        pollForResults(tab.id);
      });
    } catch (err) {
      loadingState.style.display = "none";
      btnFill.disabled = false;
      showError("Error: " + err.message);
    }
  });

  function updateLoadingPhase(resp) {
    const pageNum = (resp.pageIndex || 0) + 1;

    if (resp.status === "scraping") {
      loadingText.textContent = `Page ${pageNum}: Scanning fields\u2026`;
      loadingHint.textContent = "Detecting all inputs, dropdowns, and questions.";
    } else if (resp.status === "calling_api") {
      loadingText.textContent = `Page ${pageNum}: AI is generating answers\u2026`;
      loadingHint.textContent = `${resp.fieldCount || ""} fields sent. This may take 10\u201315 seconds.`;
    } else if (resp.status === "filling") {
      loadingText.textContent = `Page ${pageNum}: Filling in answers\u2026`;
      const filled = resp.fields ? resp.fields.filter(f => f.filled).length : 0;
      const total = resp.fieldCount || 0;
      if (total > 0) {
        loadingProgress.style.display = "flex";
        const pct = Math.round((filled / total) * 100);
        progressFill.style.width = pct + "%";
        progressLabel.textContent = `${filled}/${total} fields filled`;
        loadingHint.textContent = "Watch the page \u2014 fields are being filled in real-time.";
      }
    } else if (resp.status === "advancing") {
      loadingText.textContent = `Page ${pageNum} done. Advancing to next page\u2026`;
      loadingHint.textContent = "The extension will auto-fill the next page.";
      loadingProgress.style.display = "none";
    }
  }

  /* ---- Stop button (v2.7.0) ---- */
  btnStop.addEventListener("click", async () => {
    btnStop.disabled = true;
    btnStop.textContent = "Stopped";

    // 1. Kill the polling loop so it doesn't overwrite our instant UI update
    _pollingStopped = true;

    // 2. Tell the content script to stop (it will halt at the next checkpoint)
    sendBg({ action: "STOP_FILL" });

    // 2. Immediately fetch current state and show results — don't wait for
    //    the content script to actually stop. This makes it feel instant.
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, { action: "GET_STATUS" }, (resp) => {
        loadingState.style.display = "none";
        btnFill.disabled = false;
        btnStop.disabled = false;
        btnStop.textContent = "Stop";

        if (resp) {
          const displayFields = (resp.cumulativeResults && resp.cumulativeResults.length > 0)
            ? resp.cumulativeResults
            : (resp.fields && resp.fields.length > 0 ? resp.fields : null);
          if (displayFields && displayFields.length > 0) {
            showResults(displayFields, "user_stopped", resp.pageIndex);
          } else {
            showStatus("Stopped. No fields were filled yet.", "noforms");
          }
        } else {
          showStatus("Stopped.", "noforms");
        }
      });
    } else {
      loadingState.style.display = "none";
      btnFill.disabled = false;
      btnStop.disabled = false;
      btnStop.textContent = "Stop";
    }
  });

  function pollForResults(tabId, attempts = 0) {
    if (_pollingStopped) return; // Stop clicked — don't poll anymore
    if (attempts > 120) { // 120 attempts × ~650ms avg = ~78 seconds per page, plenty for multi-page
      loadingState.style.display = "none";
      btnFill.disabled = false;
      showError("Timed out waiting for results.");
      return;
    }

    const delay = attempts > 0 && attempts % 2 === 0 ? 500 : 800;
    setTimeout(() => {
      chrome.tabs.sendMessage(tabId, { action: "GET_STATUS" }, (resp) => {
        if (chrome.runtime.lastError || !resp) {
          loadingState.style.display = "none";
          btnFill.disabled = false;
          return;
        }

        // Update loading phase
        updateLoadingPhase(resp);

        if (resp.status === "done" || resp.status === "stopped") {
          loadingState.style.display = "none";
          btnFill.disabled = false;
          btnStop.disabled = false;
          btnStop.textContent = "Stop";
          const displayFields = (resp.cumulativeResults && resp.cumulativeResults.length > 0)
            ? resp.cumulativeResults
            : resp.fields;
          showResults(displayFields || [], resp.stoppedReason, resp.pageIndex);
        } else if (resp.status === "error") {
          loadingState.style.display = "none";
          btnFill.disabled = false;
          btnStop.disabled = false;
          btnStop.textContent = "Stop";
          if (resp.errorMessage && resp.errorMessage.includes("re-authenticate")) {
            showReauthPrompt();
          } else {
            showError(resp.errorMessage || "Fill failed.");
          }
        } else {
          // Still in progress (scraping / calling_api / filling / advancing)
          if (!_pollingStopped) pollForResults(tabId, attempts + 1);
        }
      });
    }, delay);
  }

  /* ================================================================ */
  /*  Results display                                                  */
  /* ================================================================ */

  function showResults(fields, stoppedReason, pageIndex) {
    if (!fields || fields.length === 0) return;

    const filled = fields.filter((f) => f.filled);
    const skipped = fields.filter((f) => f.skipped);

    countFilled.textContent = filled.length;
    countSkipped.textContent = skipped.length;

    resultsList.innerHTML = "";

    // Show stop reason banner if applicable
    if (stoppedReason) {
      const banner = document.createElement("div");
      banner.className = "result-stop-banner";
      const pages = (pageIndex || 0) + 1;
      switch (stoppedReason) {
        case "submit_detected":
          banner.innerHTML = `<span class="stop-icon">&#9632;</span> Stopped at Submit button (${pages} page${pages > 1 ? "s" : ""} filled). Review and submit when ready.`;
          break;
        case "page_stuck":
          banner.innerHTML = `<span class="stop-icon">&#9888;</span> Stopped — page has required fields that could not be filled. Please fill them manually.`;
          break;
        case "no_next_button":
          banner.innerHTML = `<span class="stop-icon">&#10003;</span> All pages filled (${pages} total). No more pages detected.`;
          break;
        case "no_fields":
          banner.innerHTML = `<span class="stop-icon">&#10003;</span> No more form fields found (${pages} page${pages > 1 ? "s" : ""} filled).`;
          break;
        case "user_stopped":
          banner.innerHTML = `<span class="stop-icon">&#9724;</span> Stopped by you after ${pages} page${pages > 1 ? "s" : ""}. You can continue manually or re-run Fill.`;
          break;
        default:
          banner.innerHTML = `<span class="stop-icon">&#10003;</span> Done (${pages} page${pages > 1 ? "s" : ""}).`;
      }
      resultsList.appendChild(banner);
    }

    filled.forEach((f) => {
      const isFile = f.type === "file";
      const icon = isFile ? "&#128206;" : "&#10003;";
      const item = document.createElement("div");
      item.className = "result-item result-item-filled";
      item.innerHTML = `<span class="result-icon">${icon}</span><span class="result-label">${escapeHtml(f.label || f.id)}</span>${isFile && f.reason ? `<span class="result-reason result-reason-file">${escapeHtml(f.reason)}</span>` : ""}`;
      resultsList.appendChild(item);
    });

    skipped.forEach((f) => {
      const item = document.createElement("div");
      item.className = "result-item result-item-skipped";
      item.innerHTML = `<span class="result-icon">&#8212;</span><span class="result-label">${escapeHtml(f.label || f.id)}</span><span class="result-reason">${escapeHtml(f.reason || "")}</span>`;
      resultsList.appendChild(item);
    });

    resultsSection.style.display = "block";
  }

  function resetResults() {
    resultsSection.style.display = "none";
    resultsList.innerHTML = "";
    countFilled.textContent = "0";
    countSkipped.textContent = "0";
    reauthPrompt.style.display = "none";
  }

  /* ================================================================ */
  /*  Re-auth prompt (401)                                             */
  /* ================================================================ */

  function showReauthPrompt() {
    reauthPrompt.style.display = "block";
    loadingState.style.display = "none";
    btnFill.disabled = true;
  }

  /* ================================================================ */
  /*  UI helpers                                                       */
  /* ================================================================ */

  function showLoginSection() {
    sectionLogin.style.display = "block";
    sectionMain.style.display = "none";
    authIndicator.className = "auth-badge auth-badge-disconnected";
    authLabel.textContent = "Not connected";
    userProfile.style.display = "none";
    apikeyInput.value = "";
    loginError.style.display = "none";
  }

  function showMainSection() {
    sectionLogin.style.display = "none";
    sectionMain.style.display = "block";
    authIndicator.className = "auth-badge auth-badge-connected";
    if (authLabel.textContent === "Not connected") {
      authLabel.textContent = "Connected";
    }
  }

  function showLoginError(msg) {
    loginError.textContent = msg;
    loginError.style.display = "block";
  }

  function showError(msg) {
    siteLabel.textContent = msg;
    siteStatus.className = "site-status site-noforms";
    siteIcon.innerHTML = "&#9888;";
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  /* ================================================================ */
  /*  Background message helper                                        */
  /* ================================================================ */

  function sendBg(msg) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(msg, (resp) => {
        resolve(resp || {});
      });
    });
  }
});
