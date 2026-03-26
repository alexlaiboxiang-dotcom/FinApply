/**
 * FinApply Auto-Fill — Background Service Worker  (v2.6.0)
 *
 * Matches the official FinApply backend integration guide:
 *   - API URLs use app subdomain format
 *   - api_key sent in request body (no Authorization header)
 *   - validateApiKey returns { valid, email, full_name }
 *   - getApplicationData for auto-fill data
 *   - 401 responses auto-clear stored key and prompt re-auth
 *   - No submitApplicationData (removed per guide)
 *   - User profile (name + email) stored and surfaced to popup
 *
 * v2.6.0 changes:
 *   - Multi-page state handled by content script via chrome.storage.local
 *     (key: finapply_multipage). Background needs no extra logic.
 *   - FAB removed; fill only triggered via popup or TRIGGER_FILL relay.
 *
 * v2.4 additions:
 *   - DOWNLOAD_FILE message handler: fetches a file URL and returns
 *     base64-encoded data so the content script can attach it to
 *     file input fields via the DataTransfer API (avoids CORS).
 */

const BASE = "https://strange-fin-path-flow.base44.app/api/functions";

const ENDPOINTS = {
  validateApiKey:     `${BASE}/validateApiKey`,
  getApplicationData: `${BASE}/getApplicationData`,
};

/* ---- Known ATS patterns (for badge cosmetics only) ---- */
const ATS_PATTERNS = [
  /myworkdayjobs\.com/i,
  /greenhouse\.io/i,
  /lever\.co/i,
  /taleo\.net/i,
  /smartrecruiters\.com/i,
  /icims\.com/i,
  /jobvite\.com/i,
  /boards\.eu\.greenhouse\.io/i,
];

function isKnownATS(url) {
  return ATS_PATTERNS.some((p) => p.test(url));
}

/* ================================================================ */
/*  API key helpers                                                  */
/* ================================================================ */

async function getApiKey() {
  const data = await chrome.storage.local.get("finapply_api_key");
  return data.finapply_api_key || null;
}

async function setApiKey(key) {
  await chrome.storage.local.set({ finapply_api_key: key });
}

async function clearApiKey() {
  await chrome.storage.local.remove(["finapply_api_key", "finapply_user_profile"]);
}

/* ================================================================ */
/*  User profile helpers                                             */
/* ================================================================ */

async function getUserProfile() {
  const data = await chrome.storage.local.get("finapply_user_profile");
  return data.finapply_user_profile || null;
}

async function setUserProfile(profile) {
  await chrome.storage.local.set({ finapply_user_profile: profile });
}

/* ================================================================ */
/*  Generic API caller — api_key in body, 401 auto-clear             */
/* ================================================================ */

async function callAPI(endpoint, bodyFields = {}) {
  const apiKey = await getApiKey();
  if (!apiKey) {
    return { success: false, error: "NO_API_KEY", message: "No API key stored." };
  }

  const body = { api_key: apiKey, ...bodyFields };

  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    /* ---- 401 handling: auto-clear key ---- */
    if (resp.status === 401) {
      await clearApiKey();
      return {
        success: false,
        error: "AUTH_EXPIRED",
        status: 401,
        message: "API key is no longer valid. It may have been regenerated. Please enter your new key.",
      };
    }

    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      return {
        success: false,
        error: "HTTP_ERROR",
        status: resp.status,
        message: `Server returned ${resp.status}: ${text.slice(0, 200)}`,
      };
    }

    const data = await resp.json();
    return { success: true, data };
  } catch (err) {
    return { success: false, error: "NETWORK_ERROR", message: err.message };
  }
}

/* ================================================================ */
/*  Validate API key (standalone — used during initial setup)        */
/* ================================================================ */

async function validateApiKey(apiKey) {
  try {
    const resp = await fetch(ENDPOINTS.validateApiKey, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey }),
    });

    if (resp.status === 401) {
      const errData = await resp.json().catch(() => ({}));
      return { success: false, valid: false, message: errData.error || "Invalid API key" };
    }

    if (!resp.ok) {
      return { success: false, valid: false, message: `Server returned ${resp.status}` };
    }

    const data = await resp.json();

    if (data.valid) {
      // Store user profile
      await setUserProfile({
        email: data.email || "",
        full_name: data.full_name || "",
      });
      return {
        success: true,
        valid: true,
        email: data.email || "",
        full_name: data.full_name || "",
      };
    } else {
      return { success: false, valid: false, message: data.error || "Invalid API key" };
    }
  } catch (err) {
    return { success: false, valid: false, message: `Network error: ${err.message}` };
  }
}

/* ================================================================ */
/*  File download helper (v2.4)                                      */
/*  Fetches a URL in the background (no CORS issues) and returns     */
/*  the file as base64-encoded data for DataTransfer attachment.     */
/* ================================================================ */

async function downloadFile(url) {
  try {
    const resp = await fetch(url);

    if (!resp.ok) {
      return {
        success: false,
        error: `Download failed: HTTP ${resp.status}`,
      };
    }

    // Determine MIME type
    const contentType = resp.headers.get("Content-Type") || "application/octet-stream";
    const mimeType = contentType.split(";")[0].trim();

    // Extract filename from Content-Disposition header or URL
    let filename = extractFilename(resp.headers.get("Content-Disposition"), url, mimeType);

    // Read as ArrayBuffer and convert to base64
    const buffer = await resp.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    // Process in chunks to avoid call stack overflow on large files
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
      binary += String.fromCharCode.apply(null, chunk);
    }
    const base64 = btoa(binary);

    return {
      success: true,
      data: base64,
      filename,
      mimeType,
      size: bytes.length,
    };
  } catch (err) {
    return {
      success: false,
      error: `Download error: ${err.message}`,
    };
  }
}

/**
 * Extract a reasonable filename from Content-Disposition header or URL.
 */
function extractFilename(contentDisposition, url, mimeType) {
  // 1. Try Content-Disposition header
  if (contentDisposition) {
    // filename*=UTF-8''encoded_name
    const utf8Match = contentDisposition.match(/filename\*=(?:UTF-8''|utf-8'')([^;\s]+)/i);
    if (utf8Match) {
      try { return decodeURIComponent(utf8Match[1]); } catch (_) {}
    }
    // filename="name" or filename=name
    const match = contentDisposition.match(/filename\s*=\s*"?([^";\n]+)"?/i);
    if (match) return match[1].trim();
  }

  // 2. Try URL path
  try {
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split("/").filter(Boolean);
    const last = pathParts[pathParts.length - 1];
    if (last && last.includes(".") && last.length < 200) {
      return decodeURIComponent(last);
    }
  } catch (_) {}

  // 3. Fallback based on MIME type
  const extMap = {
    "application/pdf": "document.pdf",
    "application/msword": "document.doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "document.docx",
    "text/plain": "document.txt",
    "application/rtf": "document.rtf",
  };
  return extMap[mimeType] || "document.pdf";
}

/* ================================================================ */
/*  Badge management                                                 */
/* ================================================================ */

function updateBadge(tabId, fieldCount, url) {
  if (fieldCount > 0) {
    const text = String(fieldCount);
    const color = isKnownATS(url || "") ? "#22c55e" : "#6366f1";
    chrome.action.setBadgeText({ text, tabId });
    chrome.action.setBadgeBackgroundColor({ color, tabId });
  } else {
    chrome.action.setBadgeText({ text: "", tabId });
  }
}

/* ================================================================ */
/*  Message handler                                                  */
/* ================================================================ */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const tabId = sender.tab?.id;

  switch (message.action) {
    /* ---- API key management ---- */
    case "GET_API_KEY":
      getApiKey().then((apiKey) => sendResponse({ apiKey }));
      return true;

    case "SET_API_KEY":
      setApiKey(message.apiKey).then(() => sendResponse({ success: true }));
      return true;

    case "CLEAR_API_KEY":
      clearApiKey().then(() => sendResponse({ success: true }));
      return true;

    case "VALIDATE_API_KEY":
      validateApiKey(message.apiKey).then((result) => sendResponse(result));
      return true;

    /* ---- User profile ---- */
    case "GET_USER_PROFILE":
      getUserProfile().then((profile) => sendResponse({ profile }));
      return true;

    /* ---- Site check ---- */
    case "CHECK_SITE": {
      const tab = sender.tab;
      const url = tab?.url || "";
      sendResponse({ supported: true, isKnownATS: isKnownATS(url) });
      return false;
    }

    /* ---- Field count from content script ---- */
    case "PAGE_HAS_FIELDS": {
      const url = sender.tab?.url || "";
      if (tabId) updateBadge(tabId, message.count || 0, url);
      sendResponse({ ok: true });
      return false;
    }

    /* ---- Auto-fill API call ---- */
    case "CALL_API": {
      const payload = message.payload || {};
      callAPI(ENDPOINTS.getApplicationData, payload).then((result) => {
        sendResponse(result);
      });
      return true;
    }

    /* ---- File download (v2.4) ---- */
    case "DOWNLOAD_FILE": {
      const fileUrl = message.url;
      if (!fileUrl) {
        sendResponse({ success: false, error: "No URL provided" });
        return false;
      }
      downloadFile(fileUrl).then((result) => sendResponse(result));
      return true;
    }

    /* ---- Trigger fill (relay to content script) ---- */
    case "TRIGGER_FILL": {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]?.id) {
          chrome.tabs.sendMessage(tabs[0].id, { action: "START_FILL" }, (resp) => {
            sendResponse(resp || { success: false });
          });
        } else {
          sendResponse({ success: false, error: "No active tab" });
        }
      });
      return true;
    }

    /* ---- Stop fill (relay to content script) (v2.7.0) ---- */
    case "STOP_FILL": {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]?.id) {
          chrome.tabs.sendMessage(tabs[0].id, { action: "STOP_FILL" }, (resp) => {
            sendResponse(resp || { success: false });
          });
        } else {
          sendResponse({ success: false, error: "No active tab" });
        }
      });
      return true;
    }

    /* ---- Get fill status (relay to content script) ---- */
    case "GET_FILL_STATUS": {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]?.id) {
          chrome.tabs.sendMessage(tabs[0].id, { action: "GET_STATUS" }, (resp) => {
            sendResponse(resp || { status: "idle", fieldCount: 0 });
          });
        } else {
          sendResponse({ status: "idle", fieldCount: 0 });
        }
      });
      return true;
    }

    default:
      sendResponse({ error: "Unknown action" });
      return false;
  }
});

/* ---- Clear badge on tab navigation ---- */
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") {
    chrome.action.setBadgeText({ text: "", tabId });
  }
});

/* ---- Clear badge on tab switch ---- */
chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.action.setBadgeText({ text: "", tabId });
});
