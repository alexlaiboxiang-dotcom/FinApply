# FinApply Auto-Fill — Chrome Extension (v2.7.0)

A Chrome extension that auto-fills forms on any website using data from the FinApply platform. The extension is a **dumb client** — it scrapes form structure, sends it to the FinApply backend API, and applies the returned fill instructions. All intelligence lives on the server.

Version 2.7.0 adds **"Add Another" entry detection** and a **Stop button**.

---

## What's New in v2.7.0

- **"Add Another" detection** — When the API response includes `add_more: true`, the extension looks for "Add Another" / "Add Work Experience" / "Add Education" buttons on the page, clicks them, waits for new empty fields to appear, fills them via the API, and repeats until the API says `add_more: false` or no add-another button is found. This handles multi-entry sections like multiple work experiences or education entries.
- **Stop button** — A Stop button now appears in the popup while filling is in progress. Clicking it gracefully aborts the fill process after the current operation completes. The extension shows what was filled so far.

### Previous: v2.6.0

- **Multi-page auto-advance** — After filling a page, the extension automatically detects and clicks the "Next" / "Continue" / "Save & Continue" button, waits for the next page to load, and repeats the fill cycle. This works across both SPA-style page transitions and full-page reloads (e.g., Workday).
- **Smart stop conditions** — The extension stops automatically when:
  1. **Submit button detected** — it sees "Submit" / "Submit Application" and does NOT click it, so you can review first.
  2. **Page stuck** — the site refused to advance (validation errors from required unfilled fields).
  3. **No next button** — no more pages detected (final page or unknown layout).
- **Removed floating action button (FAB)** — Fill is now triggered only from the popup's "Fill This Page" button. The in-page FAB has been removed for a cleaner experience.
- **Cumulative results** — The popup shows results across all pages filled in a single session.
- **Full-page reload continuity** — For sites like Workday that perform full-page navigations between steps, the extension persists state to `chrome.storage.local` and auto-resumes filling on the new page.

### Older Versions

- **v2.5.0** — Fixed `isHidden` for below-fold elements, pre-scrape scroll, Workday cx-select combobox support, pill dedup fix.
- **v2.4.2** — Workday cx-select-pills detection.
- **v2.4.1** — Workday pill-style radio detection, helper text capture.
- **v2.4** — Resume / cover letter auto-attachment via DataTransfer API.
- **v2.3** — API URL alignment, user profile display, 401 auto-logout.
- **v2.2** — API key authentication.
- **v2.1** — Form submission capture (later removed).
- **v2.0** — Universal site support.
- **v1.0** — Initial build.

---

## Features

- **Works on any website** — Activates on any page with form fields.
- **Multi-page auto-fill** — Automatically fills, advances to the next page, and repeats until it reaches the submit button or runs out of pages.
- **ATS-optimized** — Enhanced scrapers for Workday, Greenhouse, and other major ATS platforms, with a generic fallback for all other sites.
- **Robust form scraping** — Detects `<input>`, `<textarea>`, `<select>`, radio buttons, checkboxes, date fields, file uploads, `contenteditable` elements, custom dropdowns, and Workday pill-style radio groups.
- **Helper text capture** — Sends field descriptions, hints, and instruction text alongside labels so the backend LLM has full context.
- **Resume / cover letter attachment** — Automatically downloads and attaches resume and cover letter files to file input fields.
- **Framework-compatible filling** — Uses native property setters and synthetic events to work with React, Angular, Vue, and other frameworks.
- **Visual feedback** — Filled fields get a green border highlight; skipped fields get a yellow highlight with a tooltip.

---

## Installation

1. Download and unzip the extension files.
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the extension folder.
5. The FinApply icon will appear in your Chrome toolbar.

---

## Setup

1. Click the FinApply extension icon in the toolbar.
2. Enter your **API key** — you can generate one from your [FinApply Profile page](https://strange-fin-path-flow.base44.app/profile). API keys are permanent and do not expire.
3. Click **Save**. The extension will validate your key against the backend.
4. On success, you'll see your name and email displayed, confirming the connection.

---

## Usage

1. Navigate to any webpage with a form (job application, registration, survey, etc.).
2. Open the popup and click **Fill This Page**.
3. The extension scrapes the form structure and sends it to the FinApply API.
4. Wait 10–15 seconds while the AI generates answers based on your profile.
5. Fields are filled automatically — green highlights indicate filled fields, yellow indicates skipped.
6. **The extension automatically clicks "Next" / "Continue"** and fills the next page.
7. This repeats until:
   - A **Submit** button is detected (the extension stops WITHOUT clicking it).
   - A page has **validation errors** that prevented navigation (required fields the AI couldn't fill).
   - **No more pages** are detected.
8. **Review all filled values before submitting** — you can click any field to edit it.

---

## Multi-Page Auto-Advance (v2.6.0)

### How It Works

After filling all fields on a page, the extension:

1. **Scans for navigation buttons** — Looks for "Next", "Continue", "Save & Continue", etc.
2. **Checks for submit buttons** — If it sees "Submit", "Submit Application", etc., it **stops** so you can review.
3. **Clicks the next button** — If a next/continue button is found.
4. **Waits for page transition** — Detects both SPA-style DOM changes and full-page reloads.
5. **Repeats** — Fills the new page and looks for the next button again.

### Stop Conditions

| Condition | What Happens |
|-----------|-------------|
| Submit button detected | Extension stops. Does NOT click submit. You review and submit manually. |
| Page stuck (validation errors) | Extension stops. Required fields that the AI couldn't fill prevented navigation. Fill them manually. |
| No next button found | Extension stops. Either it's the last page or the button wasn't recognized. |
| No form fields on page | Extension stops. The page has no fillable content. |
| User clicked Stop | Extension stops gracefully after the current operation. Shows what was filled so far. |
| Safety limit (20 pages) | Extension stops to prevent infinite loops. |

### Next Button Detection

The extension recognizes these patterns (case-insensitive):

- **Workday automation IDs**: `bottom-navigation-next-button`, `bottomnavigation-next`, `nextbutton`
- **Button text**: "Next", "Continue", "Save and Continue", "Save & Continue", "Proceed", "Next Step", "Next Page", "Move Forward", "Go to Next"
- **Internationalized**: "Weiter" (German), "Continuer" (French), "Siguiente" (Spanish)

### Submit Button Detection

The extension recognizes these as "final" buttons and does NOT click them:

- "Submit", "Submit Application", "Submit My Application", "Apply Now", "Confirm and Submit", "Send Application", "Complete Application", "Finish & Submit"

### "Add Another" Detection (v2.7.0)

When the API response includes `add_more: true`, the extension:

1. Searches for an "Add Another" button on the page.
2. Clicks it and waits up to 5 seconds for new empty fields to appear.
3. Sends the new fields to the API for filling.
4. Repeats until `add_more: false` or no button/fields found (max 10 rounds).

Recognized button text: "Add Another", "Add Work Experience", "Add Education", "Add Certification", "Add Language", "Add Skill", "Add Entry", "Add More", "Add New", plus German/French/Spanish translations.

### Stop Button (v2.7.0)

While filling is in progress, a **Stop** button appears in the popup. Clicking it:
- Sets a global stop flag in the content script.
- The flag is checked between every major operation (before scraping, before API calls, between individual field fills, before page navigation).
- The current atomic operation (e.g., a single field fill) completes, then the process stops.
- The popup shows cumulative results of everything filled before the stop.

### Full-Page Reload Handling

Some ATS platforms (notably Workday) navigate between pages using full-page reloads rather than SPA transitions. The extension handles this by:

1. Saving multi-page state (cumulative results, page index) to `chrome.storage.local` before clicking Next.
2. On the new page load, `init()` checks for active multi-page state.
3. If found and recent (< 60 seconds old), automatically resumes filling.

---

## API Endpoints

The extension communicates with two backend endpoints. All requests are `POST` with `api_key` in the JSON body.

### 1. Validate API Key

```
POST https://strange-fin-path-flow.base44.app/api/functions/validateApiKey
Content-Type: application/json

{ "api_key": "<stored_key>" }
```

**Success response (200):**
```json
{ "valid": true, "email": "user@example.com", "full_name": "John Doe" }
```

### 2. Get Auto-Fill Data

```
POST https://strange-fin-path-flow.base44.app/api/functions/getApplicationData
Content-Type: application/json

{
  "api_key": "<stored_key>",
  "company": "Acme Corp",
  "job_title": "Software Engineer",
  "job_url": "https://acme.com/careers/123",
  "form_fields": [
    { "id": "#first-name", "type": "text", "label": "First Name", "options": null },
    { "id": "#country", "type": "select", "label": "Country", "options": [{"value": "US", "text": "United States"}] }
  ]
}
```

**Response:**
```json
{
  "fills": [
    { "id": "#first-name", "type": "text", "value": "John", "label": "First Name" },
    { "id": "#country", "type": "select", "value": "US", "label": "Country" }
  ],
  "resume_url": "https://example.com/files/resume.pdf",
  "cover_letter_url": "https://example.com/files/cover-letter.pdf",
  "add_more": false
}
```

**`add_more` field (v2.7.0):** When `true`, the extension will look for an "Add Another" button on the page, click it, scrape the newly added fields, and call this endpoint again with those fields. The loop continues until `add_more` is `false` or no add-another button is found.

---

## File Structure

```
finapply-extension/
├── manifest.json              # Manifest V3 configuration
├── popup.html                 # Popup UI
├── scripts/
│   ├── background.js          # Service worker (API calls, file download)
│   ├── content.js             # Content script (scraping, filling, multi-page, file attachment)
│   └── popup.js               # Popup logic
├── styles/
│   ├── content.css            # Injected page styles (highlights, toasts)
│   └── popup.css              # Popup styles
├── icons/
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

---

## Supported ATS Platforms (Enhanced Scraping)

| Platform | URL Pattern | Enhancements |
|----------|-------------|-------------|
| Workday | `*.myworkdayjobs.com/*` | Pill radio groups, cx-select combobox, contenteditable, fieldset groupings, bottom-navigation-next-button detection |
| Greenhouse | `*.greenhouse.io/*` | `[data-field]` container detection |
| Lever | `*.lever.co/*` | Generic scraper |
| Taleo | `*.taleo.net/*` | Generic scraper |
| SmartRecruiters | `*.smartrecruiters.com/*` | Generic scraper |
| iCIMS | `*.icims.com/*` | Generic scraper |
| Jobvite | `*.jobvite.com/*` | Generic scraper |

---

## Technical Notes

- **Manifest V3** — Uses service worker, `chrome.storage.local` for persistence.
- **No floating button** — Fill is triggered only from the popup.
- **Multi-page state** — Stored in `chrome.storage.local` key `finapply_multipage`. Auto-cleared on completion, error, or after 60 seconds of staleness.
- **Page change detection** — Uses MutationObserver + polling to detect SPA transitions, and storage-based state for full-page reloads.
- **Selector priority** — `data-automation-id` > `data-testid` > `id` > `name` > `aria-label` > path-based fallback.
- **React/Angular/Vue compatibility** — Uses native property setters and synthetic events.
- **Custom dropdown handling** — Click-to-open, find matching option, click-to-select.
- **SPA support** — Re-checks for form fields every 5 seconds for up to 60 seconds after page load.
- **File download in background** — Files fetched by service worker to avoid CORS.
- **Internal metadata stripping** — `_fillMethod` stripped before sending to API.

---

## Troubleshooting

- **"No forms detected"** — The page may still be loading. Wait a few seconds and try again.
- **"API key is no longer valid"** — Your key may have been regenerated. Check your FinApply Profile page.
- **Fields not filling correctly** — Some sites use heavily customized form widgets. Manual adjustment may be needed.
- **Extension doesn't advance to next page** — The next button may use an unusual label or structure. The extension stops and lets you advance manually.
- **Extension stopped at "validation errors"** — The site has required fields the AI couldn't fill. Fill them manually, click Next yourself, then re-trigger Fill from the popup for the remaining pages.
- **Workday page reloads but fill doesn't resume** — If the reload takes longer than 60 seconds, the saved state expires. Re-trigger Fill from the popup.
- **File not attaching** — The site may use a custom upload widget. Upload manually.
- **Extension not appearing** — Make sure it's enabled in `chrome://extensions/` and pinned to the toolbar.

---

## Privacy

- The extension only reads form structure (field labels, types, options, and helper text) — it does **not** read existing field values unless filling them.
- All data is sent to the FinApply backend over HTTPS.
- Your API key is stored locally in `chrome.storage.local` and never shared with third parties.
- Multi-page state (cumulative fill results) is stored temporarily in `chrome.storage.local` and auto-cleared when the fill session completes.
- Resume and cover letter files are downloaded directly from URLs provided by the FinApply backend. The file data passes through the extension's background script (in memory only) and is not stored persistently.
