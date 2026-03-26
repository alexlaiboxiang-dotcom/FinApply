/**
 * FinApply Auto-Fill — Content Script  (v2.6.0)
 *
 * v2.7.0 changes:
 *   - "ADD ANOTHER" DETECTION: after filling a page, if the API response
 *     includes add_more: true, the extension looks for "Add Another" /
 *     "Add Work Experience" / "Add Education" buttons, clicks them,
 *     re-scrapes the new empty fields, fills them, and repeats until
 *     the API says add_more: false.
 *   - STOP BUTTON: user can click Stop in the popup at any time to
 *     abort the fill process. A global _stopRequested flag is checked
 *     between every major step (scrape, API call, fill, navigate).
 *
 * v2.6.0 changes:
 *   - REMOVED floating action button (FAB). Fill is triggered only from
 *     the popup "Fill This Page" button or the background TRIGGER_FILL relay.
 *   - MULTI-PAGE AUTO-ADVANCE: after filling a page the script automatically
 *     detects and clicks the "Next" / "Continue" / "Save & Continue" button,
 *     waits for the next page to load, and repeats the fill cycle.
 *   - STOP CONDITIONS:
 *       (a) No next button found (page is the last step or unknown layout)
 *       (b) A "Submit" / "Submit Application" button is detected — the
 *           extension stops WITHOUT clicking it so the user can review.
 *       (c) The page still has validation errors after filling (the site
 *           refused to advance), indicating required blanks remain.
 *   - Background storage key "finapply_multipage" carries cumulative
 *     results across full-page reloads (Workday-style navigation).
 *
 * Previous version notes (v2.5.0 and earlier) remain valid for scraping
 * and filling logic; see inline comments.
 */

(() => {
  "use strict";

  /* ================================================================ */
  /*  State                                                            */
  /* ================================================================ */

  let fillState = {
    status: "idle",        // idle | scraping | calling_api | filling | advancing | done | error | stopped
    fields: [],            // { id, label, type, filled, skipped, reason }
    errorMessage: null,
    fieldCount: 0,         // total fillable fields detected on page
    pageIndex: 0,          // current page in multi-page flow (0-based)
    cumulativeResults: [], // results across all pages
    stoppedReason: null,   // "submit_detected" | "no_next_button" | "page_stuck" | "user_stopped" | null
  };

  /* ---- Stop flag (v2.7.0) ---- */
  let _stopRequested = false;

  function checkStop() {
    if (_stopRequested) {
      throw new Error("__STOP__");
    }
  }

  /* ================================================================ */
  /*  ATS detection                                                    */
  /* ================================================================ */

  const ATS_PATTERNS = {
    workday:         /\.myworkdayjobs\.com/i,
    greenhouse:      /greenhouse\.io/i,
    lever:           /\.lever\.co/i,
    taleo:           /\.taleo\.net/i,
    smartrecruiters: /\.smartrecruiters\.com/i,
    icims:           /\.icims\.com/i,
    jobvite:         /\.jobvite\.com/i,
  };

  function detectATS() {
    const url = window.location.href;
    for (const [name, pattern] of Object.entries(ATS_PATTERNS)) {
      if (pattern.test(url)) return name;
    }
    return null;
  }

  /* ================================================================ */
  /*  Utility: robust selector builder                                 */
  /* ================================================================ */

  function buildSelector(el) {
    if (el.dataset && el.dataset.automationId) {
      const sel = `[data-automation-id="${CSS.escape(el.dataset.automationId)}"]`;
      if (document.querySelectorAll(sel).length === 1) return sel;
    }
    if (el.dataset && el.dataset.testid) {
      const sel = `[data-testid="${CSS.escape(el.dataset.testid)}"]`;
      if (document.querySelectorAll(sel).length === 1) return sel;
    }
    if (el.id) {
      return `#${CSS.escape(el.id)}`;
    }
    if (el.name) {
      const tag = el.tagName.toLowerCase();
      const sel = `${tag}[name="${CSS.escape(el.name)}"]`;
      if (document.querySelectorAll(sel).length === 1) return sel;
    }
    if (el.getAttribute("aria-label")) {
      const tag = el.tagName.toLowerCase();
      const sel = `${tag}[aria-label="${CSS.escape(el.getAttribute("aria-label"))}"]`;
      if (document.querySelectorAll(sel).length === 1) return sel;
    }
    return buildPathSelector(el);
  }

  function buildPathSelector(el) {
    const parts = [];
    let current = el;
    while (current && current !== document.body && current !== document.documentElement) {
      let selector = current.tagName.toLowerCase();
      if (current.id) {
        selector = `#${CSS.escape(current.id)}`;
        parts.unshift(selector);
        break;
      }
      const parent = current.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(
          (c) => c.tagName === current.tagName
        );
        if (siblings.length > 1) {
          const idx = siblings.indexOf(current) + 1;
          selector += `:nth-of-type(${idx})`;
        }
      }
      parts.unshift(selector);
      current = parent;
    }
    return parts.join(" > ");
  }

  /* ================================================================ */
  /*  Utility: find the label for a form element                       */
  /* ================================================================ */

  function findLabel(el) {
    if (el.id) {
      const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (label) return cleanLabel(label.textContent);
    }
    const parentLabel = el.closest("label");
    if (parentLabel) {
      const clone = parentLabel.cloneNode(true);
      clone.querySelectorAll("input, select, textarea, button").forEach((c) => c.remove());
      const text = cleanLabel(clone.textContent);
      if (text) return text;
    }
    if (el.getAttribute("aria-label")) return el.getAttribute("aria-label").trim();
    if (el.getAttribute("aria-labelledby")) {
      const ids = el.getAttribute("aria-labelledby").split(/\s+/);
      const texts = ids.map((id) => {
        const ref = document.getElementById(id);
        return ref ? ref.textContent.trim() : "";
      });
      const joined = texts.filter(Boolean).join(" ");
      if (joined) return cleanLabel(joined);
    }
    if (el.placeholder) return el.placeholder.trim();
    if (el.title) return el.title.trim();
    const wdContainer = el.closest('[data-automation-id*="formField"], [data-automation-id*="FormField"]');
    if (wdContainer) {
      const wdLabel = wdContainer.querySelector(
        '[data-automation-id*="formLabel"], [data-automation-id*="FormLabel"], ' +
        '[data-automation-id*="questionText"], [data-automation-id*="QuestionText"]'
      );
      if (wdLabel && !wdLabel.contains(el) && wdLabel.textContent.trim()) {
        return cleanLabel(wdLabel.textContent);
      }
    }
    const container = el.closest(
      "fieldset, .form-group, .field, .form-field, [class*='field'], [class*='question'], [class*='form-row'], [class*='input-group']"
    );
    if (container) {
      const heading = container.querySelector(
        "label, legend, h1, h2, h3, h4, h5, h6, [class*='label'], [class*='question']"
      );
      if (heading && !heading.contains(el) && heading.textContent.trim()) {
        return cleanLabel(heading.textContent);
      }
    }
    let sibling = el.previousElementSibling;
    while (sibling) {
      if (["LABEL", "SPAN", "P", "DIV", "STRONG", "B"].includes(sibling.tagName)) {
        const t = sibling.textContent.trim();
        if (t && t.length < 200) return cleanLabel(t);
      }
      sibling = sibling.previousElementSibling;
    }
    return el.name || el.id || "";
  }

  function cleanLabel(text) {
    return text.replace(/\s+/g, " ").trim().slice(0, 300);
  }

  /* ================================================================ */
  /*  Utility: find hint / helper / description text for a field       */
  /* ================================================================ */

  function findHint(el) {
    const hints = [];

    const describedBy = el.getAttribute("aria-describedby");
    if (describedBy) {
      const ids = describedBy.split(/\s+/);
      for (const id of ids) {
        const ref = document.getElementById(id);
        if (ref) {
          const text = ref.textContent.trim();
          if (text && text.length < 500) hints.push(text);
        }
      }
    }

    const wdContainer = el.closest(
      '[data-automation-id*="formField"], [data-automation-id*="FormField"], ' +
      '[data-automation-id*="formRow"], [data-automation-id*="FormRow"]'
    );
    if (wdContainer) {
      const wdHintEls = wdContainer.querySelectorAll(
        '[data-automation-id*="helpText"], [data-automation-id*="HelpText"], ' +
        '[data-automation-id*="instructionText"], [data-automation-id*="InstructionText"], ' +
        '[data-automation-id*="subLabel"], [data-automation-id*="SubLabel"]'
      );
      wdHintEls.forEach((h) => {
        const text = h.textContent.trim();
        if (text && text.length < 500 && !hints.includes(text)) hints.push(text);
      });
    }

    const container = el.closest(
      "fieldset, .form-group, .field, .form-field, [class*='field'], [class*='question'], " +
      "[class*='form-row'], [class*='input-group'], [data-automation-id]"
    );
    if (container) {
      const helperSelectors = [
        ".helper-text", ".help-text", ".hint-text", ".description",
        ".field-description", ".field-hint", ".form-text", ".text-muted",
        ".input-hint", ".input-description", ".field-help",
        "[class*='helper']", "[class*='hint']", "[class*='instruction']",
        "[class*='description']", "[class*='help-block']", "[class*='sublabel']",
      ];
      const helperEls = container.querySelectorAll(helperSelectors.join(", "));
      helperEls.forEach((h) => {
        if (h.closest("input, select, textarea")) return;
        const text = h.textContent.trim();
        if (text && text.length < 500 && !hints.includes(text)) hints.push(text);
      });
    }

    const parent = el.parentElement;
    if (parent) {
      let nextEl = el.nextElementSibling;
      let checked = 0;
      while (nextEl && checked < 3) {
        if (["SMALL", "SPAN", "P", "DIV"].includes(nextEl.tagName)) {
          if (nextEl.querySelector("input, select, textarea, button")) break;
          const text = nextEl.textContent.trim();
          const style = window.getComputedStyle(nextEl);
          const fontSize = parseFloat(style.fontSize);
          if (text && text.length > 5 && text.length < 500 && !hints.includes(text)) {
            if (fontSize <= 14 || text.length < 200) {
              hints.push(text);
            }
          }
        }
        nextEl = nextEl.nextElementSibling;
        checked++;
      }
    }

    if (el.id) {
      const labelEl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (labelEl && labelEl.parentElement) {
        let nextEl = labelEl.nextElementSibling;
        let checked = 0;
        while (nextEl && checked < 3) {
          if (nextEl === el || nextEl.contains(el)) break;
          if (["SMALL", "SPAN", "P", "DIV"].includes(nextEl.tagName)) {
            if (nextEl.querySelector("input, select, textarea, button")) break;
            const text = nextEl.textContent.trim();
            if (text && text.length > 5 && text.length < 500 && !hints.includes(text)) {
              hints.push(text);
            }
          }
          nextEl = nextEl.nextElementSibling;
          checked++;
        }
      }
    }

    const unique = [...new Set(hints)];
    return unique.join(" | ").slice(0, 600);
  }

  function findHintForContainer(container) {
    if (!container) return "";
    const hints = [];

    const wdHintEls = container.querySelectorAll(
      '[data-automation-id*="helpText"], [data-automation-id*="HelpText"], ' +
      '[data-automation-id*="instructionText"], [data-automation-id*="InstructionText"], ' +
      '[data-automation-id*="subLabel"], [data-automation-id*="SubLabel"]'
    );
    wdHintEls.forEach((h) => {
      const text = h.textContent.trim();
      if (text && text.length < 500) hints.push(text);
    });

    const helperEls = container.querySelectorAll(
      ".helper-text, .help-text, .hint-text, .description, .field-description, " +
      "[class*='helper'], [class*='hint'], [class*='instruction'], [class*='description']"
    );
    helperEls.forEach((h) => {
      const text = h.textContent.trim();
      if (text && text.length < 500 && !hints.includes(text)) hints.push(text);
    });

    const unique = [...new Set(hints)];
    return unique.join(" | ").slice(0, 600);
  }

  /* ================================================================ */
  /*  Utility: find group label for radio/checkbox groups              */
  /* ================================================================ */

  function findGroupLabel(elements) {
    if (elements.length === 0) return "";
    const first = elements[0];
    const fieldset = first.closest("fieldset");
    if (fieldset) {
      const legend = fieldset.querySelector("legend");
      if (legend) return cleanLabel(legend.textContent);
    }
    const container = first.closest(
      "[role='group'], [class*='group'], [class*='question'], .form-group, .field, [class*='field']"
    );
    if (container) {
      const lbl = container.querySelector(
        "label, legend, [class*='label'], [class*='question-text'], h3, h4, h5"
      );
      if (lbl) {
        const isOption = elements.some((el) => lbl.contains(el));
        if (!isOption) return cleanLabel(lbl.textContent);
      }
    }
    return findLabel(first);
  }

  /* ================================================================ */
  /*  Visibility check                                                 */
  /* ================================================================ */

  function isHidden(el) {
    if (!el) return true;
    if (el.type === "hidden") return true;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return true;
    return false;
  }

  async function scrollToLoadAll() {
    const scrollStep = window.innerHeight;
    const maxScroll = document.documentElement.scrollHeight;
    const originalScroll = window.scrollY;

    for (let pos = 0; pos < maxScroll; pos += scrollStep) {
      window.scrollTo(0, pos);
      await new Promise((r) => setTimeout(r, 50));
    }

    window.scrollTo(0, originalScroll);
    await new Promise((r) => setTimeout(r, 100));
  }

  /* ================================================================ */
  /*  WORKDAY CX-SELECT-PILLS DETECTION  (v2.4.2)                     */
  /* ================================================================ */

  function scrapeWorkdayCxPills(fields, seen) {
    const containers = document.querySelectorAll(
      'ul.cx-select-pills-container, ' +
      'ul[class*="select-pills-container"], ' +
      'ul[class*="select-pill"][role="list"]'
    );

    containers.forEach((ul, idx) => {
      if (isHidden(ul)) return;

      const label = ul.getAttribute("aria-label");
      if (!label || !label.trim()) return;

      const pillButtons = ul.querySelectorAll(
        'button.cx-select-pill-section, ' +
        'button[class*="select-pill"], ' +
        'button[aria-pressed]'
      );
      if (pillButtons.length < 2) return;

      let selector = buildSelector(ul);
      const ariaLabelSel = `ul[aria-label="${CSS.escape(label.trim())}"]`;
      if (document.querySelectorAll(ariaLabelSel).length === 1) {
        selector = ariaLabelSel;
      } else {
        const allMatching = document.querySelectorAll(
          'ul.cx-select-pills-container, ul[class*="select-pills-container"]'
        );
        const globalIdx = Array.from(allMatching).indexOf(ul);
        if (globalIdx >= 0) {
          selector = `__cx_pill_${globalIdx}__${label.trim().substring(0, 60)}`;
        }
      }
      const key = selector + "|pill_radio";
      if (seen.has(key)) return;

      const options = [];
      const optSeen = new Set();
      pillButtons.forEach((btn) => {
        const nameSpan = btn.querySelector(
          'span.cx-select-pill-name, span[class*="select-pill-name"]'
        );
        const text = nameSpan ? nameSpan.textContent.trim() : btn.textContent.trim();
        if (text && !optSeen.has(text) && text.length < 200) {
          optSeen.add(text);
          options.push({ value: text, text: text });
        }
      });

      if (options.length < 2) return;

      const parentContainer = ul.closest(
        '[data-automation-id*="formField"], [data-automation-id*="FormField"], ' +
        '[class*="input-row"], [class*="form-field"], [class*="question"]'
      ) || ul.parentElement;
      const hint = findHintForContainer(parentContainer);

      seen.add(key);
      fields.push({
        id: selector,
        type: "radio",
        label: cleanLabel(label),
        hint: hint || null,
        options: options,
        _fillMethod: "pill_click",
      });
    });

    // Broader fallback
    document.querySelectorAll('ul[role="list"]').forEach((ul) => {
      if (isHidden(ul)) return;

      const pressableButtons = ul.querySelectorAll('button[aria-pressed]');
      if (pressableButtons.length < 2) return;

      const label = ul.getAttribute("aria-label");
      if (!label || !label.trim()) return;

      let selector = buildSelector(ul);
      const ariaLabelSel = `ul[aria-label="${CSS.escape(label.trim())}"]`;
      if (document.querySelectorAll(ariaLabelSel).length === 1) {
        selector = ariaLabelSel;
      }
      const key = selector + "|pill_radio";
      if (seen.has(key)) return;

      const options = [];
      const optSeen = new Set();
      pressableButtons.forEach((btn) => {
        const nameSpan = btn.querySelector('span[class*="pill-name"], span[class*="pill"]');
        const text = nameSpan ? nameSpan.textContent.trim() : btn.textContent.trim();
        if (text && !optSeen.has(text) && text.length < 200) {
          optSeen.add(text);
          options.push({ value: text, text: text });
        }
      });

      if (options.length < 2) return;

      const parentContainer = ul.closest(
        '[class*="input-row"], [class*="form-field"], [class*="question"], ' +
        '[data-automation-id]'
      ) || ul.parentElement;
      const hint = findHintForContainer(parentContainer);

      seen.add(key);
      fields.push({
        id: selector,
        type: "radio",
        label: cleanLabel(label),
        hint: hint || null,
        options: options,
        _fillMethod: "pill_click",
      });
    });
  }

  /* ================================================================ */
  /*  WORKDAY PILL-STYLE RADIO BUTTON DETECTION  (v2.4.1)              */
  /* ================================================================ */

  function scrapeWorkdayPillRadios(fields, seen) {
    const pillContainerSelectors = [
      '[data-automation-id*="radioGroup"]',
      '[data-automation-id*="RadioGroup"]',
      '[data-automation-id*="multiselectInputContainer"]',
      '[data-automation-id*="MultiselectInputContainer"]',
      '[data-automation-id*="checkboxGroup"]',
      '[data-automation-id*="CheckboxGroup"]',
      '[role="radiogroup"]',
    ];

    const containers = document.querySelectorAll(pillContainerSelectors.join(", "));

    containers.forEach((container) => {
      if (isHidden(container)) return;

      const pillButtons = findPillButtons(container);
      if (pillButtons.length < 2) return;

      const selector = buildSelector(container);
      const key = selector + "|pill_radio";
      if (seen.has(key)) return;

      const label = findPillGroupLabel(container);
      if (!label) return;

      const options = [];
      const optSeen = new Set();
      pillButtons.forEach((btn) => {
        const text = btn.textContent.trim();
        if (text && !optSeen.has(text) && text.length < 200) {
          optSeen.add(text);
          options.push({ value: text, text: text });
        }
      });

      if (options.length < 2) return;

      const hint = findHintForContainer(
        container.closest('[data-automation-id*="formField"], [data-automation-id*="FormField"]') || container.parentElement
      );

      seen.add(key);
      fields.push({
        id: selector,
        type: "radio",
        label: label,
        hint: hint || null,
        options: options,
        _fillMethod: "pill_click",
      });
    });

    scrapeWorkdayPillRadiosByHeuristic(fields, seen);
  }

  function scrapeWorkdayPillRadiosByHeuristic(fields, seen) {
    const formFields = document.querySelectorAll(
      '[data-automation-id*="formField"], [data-automation-id*="FormField"]'
    );

    formFields.forEach((container) => {
      if (isHidden(container)) return;

      const hasStandardInput = container.querySelector(
        'input:not([type="hidden"]), select, textarea'
      );
      if (hasStandardInput) return;

      const pillButtons = findPillButtons(container);
      if (pillButtons.length < 2) return;

      const selector = buildSelector(container);
      const key = selector + "|pill_radio";
      if (seen.has(key)) return;

      const label = findPillGroupLabel(container);
      if (!label) return;

      const options = [];
      const optSeen = new Set();
      pillButtons.forEach((btn) => {
        const text = btn.textContent.trim();
        if (text && !optSeen.has(text) && text.length < 200) {
          optSeen.add(text);
          options.push({ value: text, text: text });
        }
      });

      if (options.length < 2) return;

      const hint = findHintForContainer(container);

      seen.add(key);
      fields.push({
        id: selector,
        type: "radio",
        label: label,
        hint: hint || null,
        options: options,
        _fillMethod: "pill_click",
      });
    });
  }

  function findPillButtons(container) {
    let pills = container.querySelectorAll(
      '[data-automation-id*="radioBtn"], [data-automation-id*="RadioBtn"], ' +
      '[data-automation-id*="radio-btn"], ' +
      '[role="radio"], [role="option"]'
    );

    if (pills.length >= 2) return Array.from(pills);

    pills = container.querySelectorAll(
      'button, [role="button"], [tabindex="0"], [data-automation-id*="btn"], ' +
      '[data-automation-id*="Btn"], [data-automation-id*="option"], ' +
      '[data-automation-id*="Option"]'
    );

    if (pills.length >= 2) return Array.from(pills);

    const candidates = [];
    const children = container.querySelectorAll("div, span, button, a, label");
    const textLengths = [];

    children.forEach((child) => {
      if (child.children.length > 3) return;
      const text = child.textContent.trim();
      if (text && text.length > 0 && text.length < 100) {
        textLengths.push(text.length);
      }
    });

    if (textLengths.length < 2) return [];

    const maxDepth = 10;
    for (let depth = 1; depth <= maxDepth; depth++) {
      const atDepth = [];
      walkAtDepth(container, 0, depth, (el) => {
        const text = el.textContent.trim();
        if (text && text.length > 0 && text.length < 100) {
          const innerText = el.innerText || el.textContent;
          if (innerText.trim() === text) {
            atDepth.push(el);
          }
        }
      });

      if (atDepth.length >= 2 && atDepth.length <= 20) {
        const parents = new Set(atDepth.map((el) => el.parentElement));
        if (parents.size <= 2) {
          return atDepth;
        }
      }
    }

    return [];
  }

  function walkAtDepth(el, currentDepth, targetDepth, callback) {
    if (currentDepth === targetDepth) {
      callback(el);
      return;
    }
    for (const child of el.children) {
      walkAtDepth(child, currentDepth + 1, targetDepth, callback);
    }
  }

  function findPillGroupLabel(container) {
    const wdParent = container.closest(
      '[data-automation-id*="formField"], [data-automation-id*="FormField"], ' +
      '[data-automation-id*="formRow"], [data-automation-id*="FormRow"]'
    ) || container.parentElement;

    if (wdParent) {
      const labelSelectors = [
        '[data-automation-id*="formLabel"]',
        '[data-automation-id*="FormLabel"]',
        '[data-automation-id*="questionText"]',
        '[data-automation-id*="QuestionText"]',
        '[data-automation-id*="fieldLabel"]',
        '[data-automation-id*="FieldLabel"]',
      ];
      for (const sel of labelSelectors) {
        const labelEl = wdParent.querySelector(sel);
        if (labelEl && !container.contains(labelEl) && labelEl.textContent.trim()) {
          return cleanLabel(labelEl.textContent);
        }
        if (labelEl && labelEl.textContent.trim()) {
          const labelText = labelEl.textContent.trim();
          const pillTexts = Array.from(container.querySelectorAll('[role="radio"], [role="option"], button, [tabindex="0"]'))
            .map((p) => p.textContent.trim());
          if (!pillTexts.includes(labelText)) {
            return cleanLabel(labelText);
          }
        }
      }
    }

    const fieldset = container.closest("fieldset");
    if (fieldset) {
      const legend = fieldset.querySelector("legend");
      if (legend) return cleanLabel(legend.textContent);
    }

    if (container.getAttribute("aria-label")) {
      return container.getAttribute("aria-label").trim();
    }
    if (container.getAttribute("aria-labelledby")) {
      const ids = container.getAttribute("aria-labelledby").split(/\s+/);
      const texts = ids.map((id) => {
        const ref = document.getElementById(id);
        return ref ? ref.textContent.trim() : "";
      });
      const joined = texts.filter(Boolean).join(" ");
      if (joined) return cleanLabel(joined);
    }

    if (wdParent) {
      const allLabels = wdParent.querySelectorAll(
        "label, legend, h1, h2, h3, h4, h5, h6, [class*='label'], [class*='question']"
      );
      for (const lbl of allLabels) {
        if (!container.contains(lbl) && lbl.textContent.trim()) {
          const text = lbl.textContent.trim();
          if (text.length < 300) return cleanLabel(text);
        }
      }
    }

    let sibling = container.previousElementSibling;
    let checked = 0;
    while (sibling && checked < 5) {
      if (["LABEL", "SPAN", "P", "DIV", "H3", "H4", "H5", "LEGEND"].includes(sibling.tagName)) {
        const t = sibling.textContent.trim();
        if (t && t.length > 2 && t.length < 300) return cleanLabel(t);
      }
      sibling = sibling.previousElementSibling;
      checked++;
    }

    if (wdParent && wdParent !== container) {
      sibling = wdParent.previousElementSibling;
      checked = 0;
      while (sibling && checked < 3) {
        const t = sibling.textContent.trim();
        if (t && t.length > 2 && t.length < 300) return cleanLabel(t);
        sibling = sibling.previousElementSibling;
        checked++;
      }
    }

    return "";
  }

  /* ================================================================ */
  /*  GENERIC FORM SCRAPER  (primary — works on any site)              */
  /* ================================================================ */

  function scrapeFormFieldsGeneric() {
    const fields = [];
    const seen = new Set();

    function addField(field) {
      if (!field.label && !field.id) return;
      const key = field.id + "|" + field.type;
      if (seen.has(key)) return;
      seen.add(key);
      fields.push(field);
    }

    // --- Text-like inputs ---
    const textTypes = new Set(["text", "email", "tel", "url", "number", "search", ""]);
    document.querySelectorAll("input").forEach((el) => {
      const t = (el.type || "").toLowerCase();
      if (!textTypes.has(t)) return;
      if (isHidden(el)) return;

      const isCombobox = el.getAttribute("role") === "combobox" ||
        el.classList.contains("cx-select-input") ||
        (el.getAttribute("aria-haspopup") === "grid" || el.getAttribute("aria-haspopup") === "listbox");

      if (isCombobox) {
        addField({
          id: buildSelector(el),
          type: "select",
          label: findLabel(el),
          hint: findHint(el) || null,
          options: null,
          _fillMethod: "combobox_search",
        });
        return;
      }

      addField({
        id: buildSelector(el),
        type: "text",
        label: findLabel(el),
        hint: findHint(el) || null,
        options: null,
      });
    });

    // --- Password ---
    document.querySelectorAll('input[type="password"]').forEach((el) => {
      if (isHidden(el)) return;
      addField({
        id: buildSelector(el),
        type: "text",
        label: findLabel(el),
        hint: findHint(el) || null,
        options: null,
      });
    });

    // --- Textareas ---
    document.querySelectorAll("textarea").forEach((el) => {
      if (isHidden(el)) return;
      addField({
        id: buildSelector(el),
        type: "textarea",
        label: findLabel(el),
        hint: findHint(el) || null,
        options: null,
      });
    });

    // --- Selects ---
    document.querySelectorAll("select").forEach((el) => {
      if (isHidden(el)) return;
      const options = Array.from(el.options)
        .filter((o) => o.value !== "")
        .map((o) => ({ value: o.value, text: o.textContent.trim() }));
      addField({
        id: buildSelector(el),
        type: "select",
        label: findLabel(el),
        hint: findHint(el) || null,
        options,
      });
    });

    // --- Radio button groups ---
    const radioGroups = {};
    document.querySelectorAll('input[type="radio"]').forEach((el) => {
      if (isHidden(el)) return;
      const name = el.name || buildSelector(el);
      if (!radioGroups[name]) radioGroups[name] = [];
      radioGroups[name].push(el);
    });
    for (const [, elements] of Object.entries(radioGroups)) {
      const groupLabel = findGroupLabel(elements);
      const options = elements.map((el) => ({
        value: el.value,
        text: findLabel(el) || el.value,
      }));
      const hint = findHint(elements[0]) || findHintForContainer(
        elements[0].closest("fieldset, [role='group'], .form-group, [class*='group']")
      );
      addField({
        id: buildSelector(elements[0]),
        type: "radio",
        label: groupLabel,
        hint: hint || null,
        options,
      });
    }

    // --- Checkbox groups ---
    const checkboxGroups = {};
    document.querySelectorAll('input[type="checkbox"]').forEach((el) => {
      if (isHidden(el)) return;
      const name = el.name || buildSelector(el);
      if (!checkboxGroups[name]) checkboxGroups[name] = [];
      checkboxGroups[name].push(el);
    });
    for (const [, elements] of Object.entries(checkboxGroups)) {
      const groupLabel = findGroupLabel(elements);
      const options = elements.map((el) => ({
        value: el.value,
        text: findLabel(el) || el.value,
      }));
      const hint = findHint(elements[0]) || findHintForContainer(
        elements[0].closest("fieldset, [role='group'], .form-group, [class*='group']")
      );
      addField({
        id: buildSelector(elements[0]),
        type: "checkbox",
        label: elements.length === 1 ? (groupLabel || findLabel(elements[0])) : groupLabel,
        hint: hint || null,
        options,
      });
    }

    // --- Date fields ---
    document.querySelectorAll('input[type="date"], input[type="datetime-local"], input[type="month"]').forEach((el) => {
      if (isHidden(el)) return;
      let formatHint = el.type === "date" ? "YYYY-MM-DD"
        : el.type === "month" ? "YYYY-MM"
        : "YYYY-MM-DDTHH:MM";
      if (el.placeholder) formatHint = el.placeholder;
      addField({
        id: buildSelector(el),
        type: "date",
        label: findLabel(el) + (formatHint ? ` (format: ${formatHint})` : ""),
        hint: findHint(el) || null,
        options: null,
      });
    });

    // --- File uploads ---
    document.querySelectorAll('input[type="file"]').forEach((el) => {
      if (isHidden(el)) return;
      addField({
        id: buildSelector(el),
        type: "file",
        label: findLabel(el) || "File upload",
        hint: findHint(el) || null,
        options: null,
      });
    });

    // --- Custom dropdowns ---
    scrapeCustomWidgets(fields, seen);

    // --- Contenteditable elements ---
    scrapeContentEditables(fields, seen);

    // --- Workday cx-select-pills ---
    scrapeWorkdayCxPills(fields, seen);

    // --- Pill-style radio buttons (generic detection) ---
    scrapePillRadiosGeneric(fields, seen);

    return fields;
  }

  function scrapeCustomWidgets(fields, seen) {
    const selectors = [
      '[role="combobox"]',
      '[role="listbox"]',
      '[aria-haspopup="listbox"]',
      '[data-automation-id*="select"]',
      '[data-automation-id*="dropdown"]',
      '[data-automation-id*="Select"]',
      '[data-automation-id*="Dropdown"]',
      '[data-automation-id*="combobox"]',
      '[data-automation-id*="Combobox"]',
    ];
    const combined = selectors.join(", ");

    document.querySelectorAll(combined).forEach((el) => {
      if (isHidden(el)) return;
      if (el.tagName === "SELECT") return;
      if (el.tagName === "INPUT") return;

      const selector = buildSelector(el);
      const key = selector + "|select";
      if (seen.has(key)) return;

      const label = findLabel(el);
      const hint = findHint(el) || findHintForContainer(
        el.closest('[data-automation-id*="formField"], [data-automation-id*="FormField"], .form-group, .field')
      );

      const optionEls = el.querySelectorAll('[role="option"], li[data-value], option, li');
      const options = [];
      const optSeen = new Set();
      optionEls.forEach((o) => {
        const val = o.getAttribute("data-value") || o.getAttribute("value") || o.textContent.trim();
        const text = o.textContent.trim();
        if (val && !optSeen.has(val) && text.length < 300) {
          optSeen.add(val);
          options.push({ value: val, text });
        }
      });

      if (options.length > 0 || label) {
        seen.add(key);
        fields.push({
          id: selector,
          type: "select",
          label: label || "Custom dropdown",
          hint: hint || null,
          options: options.length > 0 ? options : null,
        });
      }
    });
  }

  function scrapeContentEditables(fields, seen) {
    document.querySelectorAll('[contenteditable="true"], [contenteditable=""]').forEach((el) => {
      if (isHidden(el)) return;
      const rect = el.getBoundingClientRect();
      if (rect.height > 600) return;

      const selector = buildSelector(el);
      const key = selector + "|textarea";
      if (seen.has(key)) return;

      const label = findLabel(el);
      if (!label) return;

      seen.add(key);
      fields.push({
        id: selector,
        type: "textarea",
        label,
        hint: findHint(el) || findHintForContainer(el.parentElement) || null,
        options: null,
      });
    });
  }

  function scrapePillRadiosGeneric(fields, seen) {
    document.querySelectorAll('[role="radiogroup"]').forEach((container) => {
      if (isHidden(container)) return;

      const selector = buildSelector(container);
      const key = selector + "|pill_radio";
      if (seen.has(key)) return;

      const radios = container.querySelectorAll('[role="radio"]');
      if (radios.length < 2) return;

      const hasStandardRadio = container.querySelector('input[type="radio"]');
      if (hasStandardRadio) return;

      const label = findPillGroupLabel(container);
      if (!label) return;

      const options = [];
      const optSeen = new Set();
      radios.forEach((r) => {
        const text = r.textContent.trim();
        if (text && !optSeen.has(text) && text.length < 200) {
          optSeen.add(text);
          options.push({ value: text, text });
        }
      });

      if (options.length < 2) return;

      const hint = findHintForContainer(container.parentElement);

      seen.add(key);
      fields.push({
        id: selector,
        type: "radio",
        label,
        hint: hint || null,
        options,
        _fillMethod: "pill_click",
      });
    });

    scrapeWorkdayCxPills(fields, seen);

    document.querySelectorAll('[class*="select-pill"]').forEach((container) => {
      if (isHidden(container)) return;
      if (container.tagName === "BUTTON" || container.tagName === "SPAN") return;

      const selector = buildSelector(container);
      const key = selector + "|pill_radio";
      if (seen.has(key)) return;

      const pressableButtons = container.querySelectorAll('button[aria-pressed]');
      if (pressableButtons.length < 2) return;

      const label = container.getAttribute("aria-label") || findPillGroupLabel(container);
      if (!label) return;

      const options = [];
      const optSeen = new Set();
      pressableButtons.forEach((btn) => {
        const nameSpan = btn.querySelector('span[class*="pill-name"], span[class*="pill"]');
        const text = nameSpan ? nameSpan.textContent.trim() : btn.textContent.trim();
        if (text && !optSeen.has(text) && text.length < 200) {
          optSeen.add(text);
          options.push({ value: text, text });
        }
      });

      if (options.length < 2) return;

      const hint = findHintForContainer(container.parentElement);

      seen.add(key);
      fields.push({
        id: selector,
        type: "radio",
        label: cleanLabel(label),
        hint: hint || null,
        options,
        _fillMethod: "pill_click",
      });
    });
  }

  /* ================================================================ */
  /*  ATS-SPECIFIC SCRAPERS                                            */
  /* ================================================================ */

  function scrapeFormFields() {
    const ats = detectATS();

    if (ats) {
      let atsFields = null;
      try {
        switch (ats) {
          case "workday":
            atsFields = scrapeWorkday();
            break;
          case "greenhouse":
            atsFields = scrapeGreenhouse();
            break;
        }
      } catch (e) {
        console.warn("[FinApply] ATS-specific scraper failed, using generic:", e);
      }

      if (atsFields && atsFields.length > 0) {
        return atsFields;
      }
    }

    return scrapeFormFieldsGeneric();
  }

  function scrapeWorkday() {
    const fields = [];
    const seen = new Set();

    function add(field) {
      const key = field.id + "|" + field.type;
      if (seen.has(key)) return;
      seen.add(key);
      fields.push(field);
    }

    document.querySelectorAll('[data-automation-id]').forEach((el) => {
      if (isHidden(el)) return;
      const aid = el.dataset.automationId;

      if (el.tagName === "INPUT" && !["radio", "checkbox", "file", "hidden"].includes(el.type)) {
        const isCombobox = el.getAttribute("role") === "combobox" ||
          el.classList.contains("cx-select-input") ||
          (el.getAttribute("aria-haspopup") === "grid" || el.getAttribute("aria-haspopup") === "listbox");

        if (isCombobox) {
          add({
            id: buildSelector(el),
            type: "select",
            label: findLabel(el),
            hint: findHint(el) || null,
            options: null,
            _fillMethod: "combobox_search",
          });
        } else {
          add({
            id: buildSelector(el),
            type: "text",
            label: findLabel(el),
            hint: findHint(el) || null,
            options: null,
          });
        }
      }
      if (el.tagName === "TEXTAREA") {
        add({
          id: buildSelector(el),
          type: "textarea",
          label: findLabel(el),
          hint: findHint(el) || null,
          options: null,
        });
      }
      if (el.tagName === "SELECT") {
        const options = Array.from(el.options).filter((o) => o.value !== "").map((o) => ({ value: o.value, text: o.textContent.trim() }));
        add({
          id: buildSelector(el),
          type: "select",
          label: findLabel(el),
          hint: findHint(el) || null,
          options,
        });
      }
      if (aid && (
        aid.includes("select") || aid.includes("Select") ||
        aid.includes("dropdown") || aid.includes("Dropdown") ||
        aid.includes("combobox") || aid.includes("Combobox")
      )) {
        if (el.tagName !== "SELECT" && el.tagName !== "INPUT") {
          const optionEls = el.querySelectorAll('[role="option"], li[data-value], [data-automation-id*="option"], [data-automation-id*="Option"]');
          if (optionEls.length > 0) {
            const options = Array.from(optionEls).map((o) => ({
              value: o.getAttribute("data-value") || o.textContent.trim(),
              text: o.textContent.trim(),
            }));
            add({
              id: buildSelector(el),
              type: "select",
              label: findLabel(el),
              hint: findHint(el) || findHintForContainer(el.closest('[data-automation-id*="formField"]')) || null,
              options,
            });
          }
        }
      }
      if (el.getAttribute("contenteditable") === "true" || el.getAttribute("contenteditable") === "") {
        const rect = el.getBoundingClientRect();
        if (rect.height <= 600) {
          const label = findLabel(el);
          if (label) {
            add({
              id: buildSelector(el),
              type: "textarea",
              label,
              hint: findHint(el) || findHintForContainer(el.closest('[data-automation-id*="formField"]')) || null,
              options: null,
            });
          }
        }
      }
    });

    scrapeWorkdayCxPills(fields, seen);
    scrapeWorkdayPillRadios(fields, seen);

    document.querySelectorAll("fieldset").forEach((fieldset) => {
      if (isHidden(fieldset)) return;
      const legend = fieldset.querySelector("legend");
      if (!legend) return;
      const legendText = legend.textContent.trim();
      if (!legendText) return;

      const hasDetectedFields = Array.from(seen).some((key) => {
        const sel = key.split("|")[0];
        try {
          const el = document.querySelector(sel);
          return el && fieldset.contains(el);
        } catch (_) { return false; }
      });

      if (!hasDetectedFields) {
        const clickables = fieldset.querySelectorAll(
          'button, [role="button"], [role="radio"], [role="option"], [tabindex="0"]'
        );
        if (clickables.length >= 2) {
          const options = [];
          const optSeen = new Set();
          clickables.forEach((c) => {
            const text = c.textContent.trim();
            if (text && !optSeen.has(text) && text.length < 200) {
              optSeen.add(text);
              options.push({ value: text, text });
            }
          });
          if (options.length >= 2) {
            const selector = buildSelector(fieldset);
            const key = selector + "|pill_radio";
            if (!seen.has(key)) {
              seen.add(key);
              fields.push({
                id: selector,
                type: "radio",
                label: cleanLabel(legendText),
                hint: findHintForContainer(fieldset) || null,
                options,
                _fillMethod: "pill_click",
              });
            }
          }
        }
      }
    });

    const generic = scrapeFormFieldsGeneric();
    generic.forEach((f) => {
      const key = f.id + "|" + f.type;
      if (!seen.has(key)) {
        const pillKey = f.id + "|pill_radio";
        if (!seen.has(pillKey)) {
          seen.add(key);
          fields.push(f);
        }
      }
    });

    return fields;
  }

  function scrapeGreenhouse() {
    const fields = scrapeFormFieldsGeneric();
    const seen = new Set(fields.map((f) => f.id + "|" + f.type));

    document.querySelectorAll("[data-field]").forEach((container) => {
      const input = container.querySelector("input, textarea, select");
      if (input && !isHidden(input)) {
        const sel = buildSelector(input);
        const key = sel + "|" + (input.tagName === "TEXTAREA" ? "textarea" : input.tagName === "SELECT" ? "select" : "text");
        if (!seen.has(key)) {
          seen.add(key);
          let type = "text";
          let options = null;
          if (input.tagName === "TEXTAREA") type = "textarea";
          if (input.tagName === "SELECT") {
            type = "select";
            options = Array.from(input.options).filter((o) => o.value !== "").map((o) => ({ value: o.value, text: o.textContent.trim() }));
          }
          fields.push({
            id: sel,
            type,
            label: findLabel(input),
            hint: findHint(input) || null,
            options,
          });
        }
      }
    });

    return fields;
  }

  /* ================================================================ */
  /*  Page context extraction                                          */
  /* ================================================================ */

  function extractPageContext() {
    const url = window.location.href;
    return {
      company: detectCompany(),
      job_title: detectPageHeading(),
      job_url: url,
      page_title: document.title || "",
      nearby_headings: extractNearbyHeadings(),
    };
  }

  function detectCompany() {
    const url = window.location.href;

    let m = url.match(/https?:\/\/([^.]+)\.wd\d+\.myworkdayjobs\.com/i);
    if (m) return formatName(m[1]);
    m = url.match(/greenhouse\.io\/([^/?#]+)/i);
    if (m) return formatName(m[1]);
    m = url.match(/lever\.co\/([^/?#]+)/i);
    if (m) return formatName(m[1]);
    m = url.match(/smartrecruiters\.com\/([^/?#]+)/i);
    if (m) return formatName(m[1]);
    m = url.match(/jobvite\.com\/([^/?#]+)/i);
    if (m) return formatName(m[1]);

    const ogSite = document.querySelector('meta[property="og:site_name"]');
    if (ogSite && ogSite.content) return ogSite.content.trim();

    try {
      const hostname = new URL(url).hostname;
      const parts = hostname.replace(/^www\./, "").split(".");
      if (parts.length >= 2) {
        return formatName(parts[parts.length - 2]);
      }
      return formatName(parts[0]);
    } catch (_) {
      return document.title || "Unknown";
    }
  }

  function detectPageHeading() {
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle && ogTitle.content) return ogTitle.content.trim();

    const h1 = document.querySelector("h1");
    if (h1 && h1.textContent.trim()) return h1.textContent.trim();

    const parts = document.title.split(/[-\u2013|]/);
    return parts[0].trim();
  }

  function extractNearbyHeadings() {
    const headings = [];
    document.querySelectorAll("h1, h2, h3").forEach((h) => {
      const text = h.textContent.trim();
      if (text && text.length < 300) headings.push(text);
    });
    return headings.slice(0, 10);
  }

  function formatName(slug) {
    return slug
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  /* ================================================================ */
  /*  Quick field count (for status reporting)                         */
  /* ================================================================ */

  let _cachedFieldCount = 0;
  let _cachedFieldCountTime = 0;

  function countFormFields() {
    const now = Date.now();
    if (now - _cachedFieldCountTime < 3000 && _cachedFieldCount > 0) {
      return _cachedFieldCount;
    }
    try {
      const fields = scrapeFormFields();
      _cachedFieldCount = fields.length;
      _cachedFieldCountTime = now;
      return _cachedFieldCount;
    } catch (e) {
      let count = 0;
      const check = (sel) => {
        document.querySelectorAll(sel).forEach((el) => {
          if (!isHidden(el)) count++;
        });
      };
      check('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="image"]):not([type="reset"])');
      check("textarea");
      check("select");
      check('ul.cx-select-pills-container');
      return count;
    }
  }

  /* ================================================================ */
  /*  NEXT / SUBMIT BUTTON DETECTION  (v2.6.0)                        */
  /* ================================================================ */

  /**
   * Keywords that indicate a "submit" / "final" button.
   * When we see one of these, we STOP and do NOT click.
   */
  const SUBMIT_KEYWORDS = [
    "submit application",
    "submit my application",
    "submit",
    "apply now",
    "confirm and submit",
    "send application",
    "complete application",
    "finish & submit",
    "finish and submit",
    "place order",
  ];

  /**
   * Keywords that indicate a "next page" / "continue" button.
   * We click this to advance to the next page.
   */
  const NEXT_KEYWORDS = [
    "save and continue",
    "save & continue",
    "next",
    "continue",
    "proceed",
    "move forward",
    "go to next",
    "next step",
    "next page",
    "weiter",            // German
    "continuer",         // French
    "siguiente",         // Spanish
  ];

  /**
   * Scan the visible page for navigation/submit buttons.
   * Returns { type: "submit" | "next" | null, element: HTMLElement | null }
   */
  function detectNavigationButton() {
    // Gather all candidate clickable elements: buttons, inputs[type=submit/button], a with button role
    const candidates = [
      ...document.querySelectorAll(
        'button, input[type="submit"], input[type="button"], a[role="button"], ' +
        '[data-automation-id*="bottom-navigation-next-button"], ' +
        '[data-automation-id*="BottomNavigationNextButton"], ' +
        '[data-automation-id*="submit"], [data-automation-id*="Submit"]'
      ),
    ];

    // Deduplicate
    const seen = new Set();
    const unique = [];
    for (const el of candidates) {
      if (seen.has(el)) continue;
      seen.add(el);
      unique.push(el);
    }

    // First pass: check for submit buttons (we want to detect these to STOP)
    let submitBtn = null;
    let nextBtn = null;

    for (const el of unique) {
      if (isHidden(el)) continue;
      if (el.disabled) continue;

      const text = (el.textContent || el.value || "").trim().toLowerCase();
      const ariaLabel = (el.getAttribute("aria-label") || "").toLowerCase();
      const autoId = (el.dataset?.automationId || "").toLowerCase();
      const combined = `${text} ${ariaLabel} ${autoId}`;

      // Check submit first
      for (const kw of SUBMIT_KEYWORDS) {
        if (combined.includes(kw)) {
          submitBtn = el;
          break;
        }
      }
      if (submitBtn) break;
    }

    // Second pass: look for next/continue buttons
    for (const el of unique) {
      if (isHidden(el)) continue;
      if (el.disabled) continue;
      if (el === submitBtn) continue; // don't double-match

      const text = (el.textContent || el.value || "").trim().toLowerCase();
      const ariaLabel = (el.getAttribute("aria-label") || "").toLowerCase();
      const autoId = (el.dataset?.automationId || "").toLowerCase();
      const combined = `${text} ${ariaLabel} ${autoId}`;

      // Check Workday-specific automation IDs first (very reliable)
      if (autoId.includes("bottom-navigation-next-button") ||
          autoId.includes("bottomnavigation-next") ||
          autoId.includes("nextbutton") ||
          autoId.includes("next-button")) {
        nextBtn = el;
        break;
      }

      for (const kw of NEXT_KEYWORDS) {
        if (combined.includes(kw)) {
          nextBtn = el;
          break;
        }
      }
      if (nextBtn) break;
    }

    // If we found a submit button, report that (caller should STOP)
    if (submitBtn) {
      return { type: "submit", element: submitBtn };
    }

    // If we found a next button, report that (caller should CLICK)
    if (nextBtn) {
      return { type: "next", element: nextBtn };
    }

    return { type: null, element: null };
  }

  /* ================================================================ */
  /*  "ADD ANOTHER" BUTTON DETECTION  (v2.7.0)                         */
  /* ================================================================ */

  /**
   * Keywords for "Add Another" style buttons.
   * These appear inside multi-entry sections (work experience, education, etc.)
   */
  const ADD_ANOTHER_KEYWORDS = [
    "add another",
    "add work experience",
    "add a work experience",
    "add experience",
    "add education",
    "add a education",
    "add certification",
    "add a certification",
    "add language",
    "add a language",
    "add skill",
    "add entry",
    "add section",
    "add more",
    "add new",
    "weitere hinzufügen",     // German
    "ajouter",                // French
    "añadir otro",            // Spanish
  ];

  /**
   * Find an "Add Another" button on the current page.
   * Returns the element if found, null otherwise.
   */
  function detectAddAnotherButton() {
    const candidates = document.querySelectorAll(
      'button, a[role="button"], [role="button"], ' +
      '[data-automation-id*="add"], [data-automation-id*="Add"]'
    );

    for (const el of candidates) {
      if (isHidden(el)) continue;
      if (el.disabled) continue;

      const text = (el.textContent || el.value || "").trim().toLowerCase();
      const ariaLabel = (el.getAttribute("aria-label") || "").toLowerCase();
      const autoId = (el.dataset?.automationId || "").toLowerCase();
      const combined = `${text} ${ariaLabel} ${autoId}`;

      for (const kw of ADD_ANOTHER_KEYWORDS) {
        if (combined.includes(kw)) {
          return el;
        }
      }
    }

    return null;
  }

  /**
   * After clicking "Add Another", wait for new empty fields to appear in the DOM.
   * We compare the field set before and after to find the newly added fields.
   *
   * @param {Set<string>} previousFieldIds - Set of field IDs before clicking.
   * @param {number} timeoutMs - Max time to wait.
   * @returns {Promise<Array>} - Newly added fields (empty ones not in previous set).
   */
  async function waitForNewFields(previousFieldIds, timeoutMs = 5000) {
    const startTime = Date.now();

    while (Date.now() - startTime < timeoutMs) {
      await new Promise((r) => setTimeout(r, 500));
      const currentFields = scrapeFormFields();
      const newFields = currentFields.filter((f) => !previousFieldIds.has(f.id + "|" + f.type));
      if (newFields.length > 0) {
        return newFields;
      }
    }

    return [];
  }

  /**
   * Check whether the page is showing validation errors (required fields
   * that weren't filled). This indicates the page refused to advance.
   * We check for common error indicators after a brief delay following
   * a "next" click.
   */
  function hasValidationErrors() {
    const errorSelectors = [
      '[class*="error"]:not([style*="display: none"]):not([style*="display:none"])',
      '[class*="invalid"]:not([style*="display: none"])',
      '[aria-invalid="true"]',
      '[data-automation-id*="errorMessage"]',
      '[data-automation-id*="ErrorMessage"]',
      '.field-error',
      '.form-error',
      '.validation-error',
      '[role="alert"]',
    ];

    for (const sel of errorSelectors) {
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        if (isHidden(el)) continue;
        const text = el.textContent.trim();
        // Filter out elements that are just styled with "error" class but contain no actual message
        if (text && text.length > 2 && text.length < 500) {
          // Heuristic: skip elements that are huge containers (they happen to have "error" class)
          const rect = el.getBoundingClientRect();
          if (rect.height < 200 && rect.width < 800) {
            console.log("[FinApply] Validation error detected:", text);
            return true;
          }
        }
      }
    }

    return false;
  }

  /* ================================================================ */
  /*  Form filling                                                     */
  /* ================================================================ */

  async function applyFills(fills, onProgress) {
    const results = [];
    let filledSoFar = 0;
    const total = fills.length;

    for (const fill of fills) {
      checkStop(); // v2.7.0: abort if user clicked Stop

      const result = {
        id: fill.id,
        label: fill.label || "",
        type: fill.type,
        filled: false,
        skipped: false,
        reason: "",
      };

      if (fill.type === "skip") {
        result.skipped = true;
        result.reason = fill.reason || "Skipped by server";
        result.label = fill.label || fill.id;
        highlightSkipped(fill.id, fill.reason);
        results.push(result);
        continue;
      }

      let el = null;
      try {
        el = document.querySelector(fill.id);
      } catch (_) {
        const indexMatch = fill.id.match(/^__cx_pill_(\d+)__/);
        if (indexMatch) {
          const pillIdx = parseInt(indexMatch[1], 10);
          const allPills = document.querySelectorAll(
            'ul.cx-select-pills-container, ul[class*="select-pills-container"]'
          );
          if (allPills[pillIdx]) {
            el = allPills[pillIdx];
          }
        }
      }
      if (!el) {
        result.skipped = true;
        result.reason = "Element not found on page";
        results.push(result);
        continue;
      }

      result.label = findLabel(el) || fill.label || fill.id;

      try {
        switch (fill.type) {
          case "text":
          case "textarea":
            if (el.getAttribute("contenteditable") === "true" || el.getAttribute("contenteditable") === "") {
              fillContentEditable(el, fill.value);
            } else {
              fillTextInput(el, fill.value);
            }
            result.filled = true;
            break;

          case "select": {
            const isComboboxEl = el.tagName === "INPUT" && (
              el.getAttribute("role") === "combobox" ||
              el.classList.contains("cx-select-input") ||
              el.getAttribute("aria-haspopup") === "grid" ||
              el.getAttribute("aria-haspopup") === "listbox"
            );
            if (isComboboxEl) {
              await fillComboboxSearch(el, fill.value);
            } else {
              fillSelect(el, fill.value);
            }
            result.filled = true;
            break;
          }

          case "radio":
            if (el.tagName === "INPUT" && el.type === "radio") {
              fillRadio(el, fill.value);
            } else {
              fillPillRadio(el, fill.value);
            }
            result.filled = true;
            break;

          case "checkbox":
            fillCheckbox(el, fill.values || [fill.value]);
            result.filled = true;
            break;

          case "date":
            fillDateInput(el, fill.value);
            result.filled = true;
            break;

          default:
            result.skipped = true;
            result.reason = `Unknown fill type: ${fill.type}`;
        }
      } catch (err) {
        result.skipped = true;
        result.reason = err.message;
      }

      if (result.filled) {
        highlightFilled(el);
        // Scroll the just-filled field into view so the user can watch
        try { el.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (_) {}
        filledSoFar++;
        // Stagger delay so user sees fields fill one-by-one
        await new Promise((r) => setTimeout(r, 80));
      }

      results.push(result);

      if (onProgress) {
        onProgress(filledSoFar, total, result);
      }
    }

    return results;
  }

  /* ---- Individual fill helpers ---- */

  function fillTextInput(el, value) {
    el.focus();

    const proto = el.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;

    if (nativeSetter) {
      nativeSetter.call(el, value);
    } else {
      el.value = value;
    }

    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new InputEvent("input", { bubbles: true, data: value, inputType: "insertText" }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "a" }));
    el.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: "a" }));
  }

  function fillContentEditable(el, value) {
    el.focus();
    el.innerHTML = "";
    el.textContent = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  async function fillComboboxSearch(el, value) {
    el.focus();
    el.click();
    el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    if (nativeSetter) {
      nativeSetter.call(el, "");
    } else {
      el.value = "";
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));

    await new Promise((r) => setTimeout(r, 100));

    if (nativeSetter) {
      nativeSetter.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new InputEvent("input", { bubbles: true, data: value, inputType: "insertText" }));
    el.dispatchEvent(new Event("change", { bubbles: true }));

    const listboxId = el.getAttribute("aria-controls");
    let listbox = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      await new Promise((r) => setTimeout(r, 150));

      if (listboxId) {
        listbox = document.getElementById(listboxId);
      }
      if (!listbox) {
        const container = el.closest(".cx-select-container") || el.closest(".input-field-container") || el.parentElement;
        listbox = container?.querySelector('[role="listbox"], [role="grid"]');
      }
      if (!listbox) {
        listbox = document.querySelector('[role="listbox"]:not([style*="display: none"]), [role="grid"]:not([style*="display: none"])');
      }

      if (listbox && listbox.querySelectorAll('[role="option"], [role="row"], [role="gridcell"]').length > 0) {
        break;
      }
      listbox = null;
    }

    if (listbox) {
      const optionEls = listbox.querySelectorAll(
        '[role="option"], [role="row"], [role="gridcell"], li, [data-automation-id*="option"], [data-automation-id*="Option"]'
      );
      const valueLower = String(value).toLowerCase().trim();
      let bestMatch = null;
      let bestScore = 0;

      for (const opt of optionEls) {
        const optText = opt.textContent.trim().toLowerCase();
        if (optText === valueLower) {
          bestMatch = opt;
          bestScore = 100;
          break;
        }
        if (optText.includes(valueLower) || valueLower.includes(optText)) {
          const score = optText.length;
          if (score > bestScore) {
            bestMatch = opt;
            bestScore = score;
          }
        }
      }

      if (bestMatch) {
        bestMatch.click();
        bestMatch.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        bestMatch.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
        return;
      }

      if (optionEls.length > 0) {
        optionEls[0].click();
        return;
      }
    }

    console.warn("[FinApply] Combobox dropdown did not appear for:", el, "value:", value);
  }

  function fillSelect(el, value) {
    if (el.tagName === "SELECT") {
      const option = Array.from(el.options).find(
        (o) => o.value === value || o.textContent.trim().toLowerCase() === String(value).toLowerCase()
      );
      if (option) {
        el.value = option.value;
      } else {
        el.value = value;
      }
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
      if (nativeSetter && option) {
        nativeSetter.call(el, option.value);
      }
      el.dispatchEvent(new Event("change", { bubbles: true }));
      el.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      el.click();
      el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

      setTimeout(() => {
        const searchContainers = [el, document.body];
        let found = false;

        for (const container of searchContainers) {
          if (found) break;
          const options = container.querySelectorAll(
            '[role="option"], li[data-value], [class*="option"], [class*="menu-item"], ' +
            '[data-automation-id*="option"], [data-automation-id*="Option"]'
          );
          for (const opt of options) {
            const optVal = opt.getAttribute("data-value") || opt.getAttribute("value") || opt.textContent.trim();
            if (
              optVal === value ||
              opt.textContent.trim().toLowerCase() === String(value).toLowerCase()
            ) {
              opt.click();
              found = true;
              break;
            }
          }
        }
      }, 300);
    }
  }

  function fillRadio(el, value) {
    const name = el.name;
    let target;
    if (name) {
      target = document.querySelector(
        `input[type="radio"][name="${CSS.escape(name)}"][value="${CSS.escape(value)}"]`
      );
    }
    if (!target) {
      const container = el.closest(
        "fieldset, [role='group'], .form-group, [class*='group'], [class*='radio']"
      ) || el.parentElement;
      if (container) {
        const radios = container.querySelectorAll('input[type="radio"]');
        target = Array.from(radios).find(
          (r) => r.value === value || (findLabel(r) || "").toLowerCase() === String(value).toLowerCase()
        );
      }
    }
    if (target) {
      target.checked = true;
      target.click();
      target.dispatchEvent(new Event("change", { bubbles: true }));
      target.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  function fillPillRadio(container, value) {
    const valueLower = String(value).toLowerCase().trim();
    let matched = false;

    const cxPillButtons = container.querySelectorAll(
      'button.cx-select-pill-section, ' +
      'button[class*="select-pill"], ' +
      'button[aria-pressed]'
    );

    if (cxPillButtons.length >= 2) {
      for (const btn of cxPillButtons) {
        const nameSpan = btn.querySelector(
          'span.cx-select-pill-name, span[class*="select-pill-name"]'
        );
        const btnText = nameSpan ? nameSpan.textContent.trim() : btn.textContent.trim();
        if (btnText.toLowerCase() === valueLower) {
          btn.click();
          btn.dispatchEvent(new Event("change", { bubbles: true }));
          btn.dispatchEvent(new Event("input", { bubbles: true }));
          matched = true;
          break;
        }
      }
      if (!matched) {
        for (const btn of cxPillButtons) {
          const nameSpan = btn.querySelector(
            'span.cx-select-pill-name, span[class*="select-pill-name"]'
          );
          const btnText = (nameSpan ? nameSpan.textContent.trim() : btn.textContent.trim()).toLowerCase();
          if (btnText.includes(valueLower) || valueLower.includes(btnText)) {
            btn.click();
            btn.dispatchEvent(new Event("change", { bubbles: true }));
            btn.dispatchEvent(new Event("input", { bubbles: true }));
            matched = true;
            break;
          }
        }
      }
    }

    if (matched) return;

    const candidates = container.querySelectorAll(
      '[data-automation-id*="radioBtn"], [data-automation-id*="RadioBtn"], ' +
      '[data-automation-id*="radio-btn"], ' +
      '[role="radio"], [role="option"], ' +
      'button, [role="button"], [tabindex="0"], ' +
      '[data-automation-id*="btn"], [data-automation-id*="Btn"], ' +
      '[data-automation-id*="option"], [data-automation-id*="Option"]'
    );

    for (const btn of candidates) {
      const btnText = btn.textContent.trim();
      if (btnText.toLowerCase() === valueLower) {
        btn.click();
        btn.dispatchEvent(new Event("change", { bubbles: true }));
        btn.dispatchEvent(new Event("input", { bubbles: true }));
        matched = true;
        break;
      }
    }

    if (!matched) {
      for (const btn of candidates) {
        const btnText = btn.textContent.trim().toLowerCase();
        if (btnText.includes(valueLower) || valueLower.includes(btnText)) {
          btn.click();
          btn.dispatchEvent(new Event("change", { bubbles: true }));
          btn.dispatchEvent(new Event("input", { bubbles: true }));
          matched = true;
          break;
        }
      }
    }

    if (!matched) {
      const allClickable = container.querySelectorAll("div, span, button, a, label");
      for (const el of allClickable) {
        const text = el.textContent.trim();
        if (text.toLowerCase() === valueLower && el.children.length <= 2) {
          el.click();
          el.dispatchEvent(new Event("change", { bubbles: true }));
          matched = true;
          break;
        }
      }
    }

    if (!matched) {
      console.warn(`[FinApply] Could not find pill option "${value}" in container`, container);
    }
  }

  function fillCheckbox(el, values) {
    const name = el.name;
    let checkboxes;
    if (name) {
      checkboxes = document.querySelectorAll(
        `input[type="checkbox"][name="${CSS.escape(name)}"]`
      );
    } else {
      const container = el.closest(
        "fieldset, [role='group'], .form-group, [class*='group'], [class*='checkbox']"
      ) || el.parentElement;
      checkboxes = container ? container.querySelectorAll('input[type="checkbox"]') : [el];
    }

    const valuesSet = new Set(values.map((v) => String(v).toLowerCase()));

    checkboxes.forEach((cb) => {
      const shouldCheck = valuesSet.has(cb.value.toLowerCase());
      if (cb.checked !== shouldCheck) {
        cb.checked = shouldCheck;
        cb.click();
        cb.dispatchEvent(new Event("change", { bubbles: true }));
        cb.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
  }

  function fillDateInput(el, value) {
    el.focus();
    const nativeSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype, "value"
    )?.set;
    if (nativeSetter) {
      nativeSetter.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  /* ================================================================ */
  /*  FILE ATTACHMENT (v2.4)                                           */
  /* ================================================================ */

  function classifyFileField(label) {
    const lower = (label || "").toLowerCase();

    const coverLetterKeywords = [
      "cover letter", "cover_letter", "coverletter", "covering letter",
      "letter of motivation", "motivation letter", "anschreiben",
      "lettre de motivation",
    ];
    for (const kw of coverLetterKeywords) {
      if (lower.includes(kw)) return "cover_letter";
    }

    const resumeKeywords = [
      "resume", "résumé", "cv", "curriculum vitae", "curriculum", "lebenslauf",
    ];
    for (const kw of resumeKeywords) {
      if (lower.includes(kw)) return "resume";
    }

    const genericUploadKeywords = ["upload", "attach", "document", "file"];
    for (const kw of genericUploadKeywords) {
      if (lower.includes(kw)) return "resume";
    }

    return null;
  }

  async function attachFileToInput(fileInput, url, label) {
    try {
      const downloadResult = await sendMessage({
        action: "DOWNLOAD_FILE",
        url: url,
      });

      if (!downloadResult.success) {
        console.warn(`[FinApply] Failed to download file for "${label}":`, downloadResult.error);
        return { success: false, error: downloadResult.error || "Download failed" };
      }

      const binaryString = atob(downloadResult.data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const blob = new Blob([bytes], { type: downloadResult.mimeType });
      const file = new File([blob], downloadResult.filename, {
        type: downloadResult.mimeType,
        lastModified: Date.now(),
      });

      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      fileInput.files = dataTransfer.files;

      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      fileInput.dispatchEvent(new Event("input", { bubbles: true }));

      const dropEvent = new DragEvent("drop", {
        bubbles: true,
        dataTransfer: dataTransfer,
      });
      fileInput.dispatchEvent(dropEvent);

      console.log(`[FinApply] Successfully attached "${downloadResult.filename}" to "${label}" (${formatFileSize(downloadResult.size)})`);
      return { success: true, filename: downloadResult.filename };
    } catch (err) {
      console.warn(`[FinApply] Error attaching file to "${label}":`, err);
      return { success: false, error: err.message };
    }
  }

  function formatFileSize(bytes) {
    if (!bytes) return "unknown size";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  async function processFileAttachments(fileFields, resumeUrl, coverLetterUrl) {
    const results = [];

    if (!fileFields || fileFields.length === 0) return results;

    let resumeUsed = false;
    let coverLetterUsed = false;

    for (const field of fileFields) {
      const result = {
        id: field.id,
        label: field.label || "File upload",
        type: "file",
        filled: false,
        skipped: false,
        reason: "",
      };

      const el = document.querySelector(field.id);
      if (!el) {
        result.skipped = true;
        result.reason = "File input element not found";
        results.push(result);
        continue;
      }

      const classification = classifyFileField(field.label);
      let targetUrl = null;
      let fileType = "";

      if (classification === "cover_letter" && coverLetterUrl && !coverLetterUsed) {
        targetUrl = coverLetterUrl;
        coverLetterUsed = true;
        fileType = "cover letter";
      } else if (classification === "resume" && resumeUrl && !resumeUsed) {
        targetUrl = resumeUrl;
        resumeUsed = true;
        fileType = "resume";
      } else if (classification === "cover_letter" && !coverLetterUrl && resumeUrl && !resumeUsed) {
        result.skipped = true;
        result.reason = "No cover letter file available";
        results.push(result);
        continue;
      } else if (classification === null && resumeUrl && !resumeUsed) {
        targetUrl = resumeUrl;
        resumeUsed = true;
        fileType = "resume";
      }

      if (!targetUrl) {
        result.skipped = true;
        result.reason = classification
          ? `No ${classification === "cover_letter" ? "cover letter" : "resume"} file available`
          : "No file URL available for this field";
        highlightSkipped(field.id, result.reason);
        results.push(result);
        continue;
      }

      const attachResult = await attachFileToInput(el, targetUrl, field.label);

      if (attachResult.success) {
        result.filled = true;
        result.reason = `Attached ${fileType}: ${attachResult.filename}`;
        highlightFilled(el);
      } else {
        result.skipped = true;
        result.reason = `File attachment failed: ${attachResult.error}`;
        highlightSkipped(field.id, result.reason);
      }

      results.push(result);
    }

    return results;
  }

  /* ---- Visual highlights ---- */

  function highlightFilled(el) {
    el.classList.add("finapply-filled");
    el.classList.add("finapply-flash");
    setTimeout(() => el.classList.remove("finapply-flash"), 1200);
  }

  function highlightSkipped(selector, reason) {
    let el = null;
    try {
      el = document.querySelector(selector);
    } catch (_) {
      const indexMatch = selector.match(/^__cx_pill_(\d+)__/);
      if (indexMatch) {
        const allPills = document.querySelectorAll(
          'ul.cx-select-pills-container, ul[class*="select-pills-container"]'
        );
        el = allPills[parseInt(indexMatch[1], 10)] || null;
      }
    }
    if (el) {
      el.classList.add("finapply-skipped");
      el.title = `FinApply skipped: ${reason}`;
    }
  }

  /* ================================================================ */
  /*  Toast notifications                                              */
  /* ================================================================ */

  function showToast(msg, type = "info", duration = 6000) {
    const existing = document.getElementById("finapply-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "finapply-toast";
    toast.className = `finapply-toast finapply-toast-${type}`;
    toast.textContent = msg;
    document.body.appendChild(toast);

    if (duration > 0) {
      setTimeout(() => {
        toast.classList.add("finapply-toast-hide");
        setTimeout(() => toast.remove(), 400);
      }, duration);
    }
  }

  function updateProgressToast(msg) {
    const existing = document.getElementById("finapply-toast");
    if (existing) {
      existing.textContent = msg;
    } else {
      showToast(msg, "info", 0);
    }
  }

  /* ================================================================ */
  /*  Multi-page state persistence via chrome.storage.local            */
  /*  Used to carry cumulative results across full-page navigations.   */
  /* ================================================================ */

  async function loadMultipageState() {
    return new Promise((resolve) => {
      chrome.storage.local.get("finapply_multipage", (data) => {
        resolve(data.finapply_multipage || null);
      });
    });
  }

  async function saveMultipageState(state) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ finapply_multipage: state }, resolve);
    });
  }

  async function clearMultipageState() {
    return new Promise((resolve) => {
      chrome.storage.local.remove("finapply_multipage", resolve);
    });
  }

  /* ================================================================ */
  /*  Main fill orchestration — SINGLE PAGE                            */
  /*  Returns { results, resumeUrl, coverLetterUrl } for the caller    */
  /* ================================================================ */

  async function fillCurrentPage() {
    checkStop(); // v2.7.0

    // Check auth
    const keyResp = await sendMessage({ action: "GET_API_KEY" });
    if (!keyResp.apiKey) {
      showToast("Please set up your FinApply API key first. Click the extension icon to enter it.", "error");
      return null;
    }

    fillState.status = "scraping";
    fillState.errorMessage = null;

    // 1. Pre-scrape scroll
    showToast("\u{1F50D} Scanning form fields\u2026", "info", 0);
    await scrollToLoadAll();
    const formFields = scrapeFormFields();

    if (formFields.length === 0) {
      showToast("No form fields found on this page.", "error");
      fillState.status = "error";
      fillState.errorMessage = "No form fields found";
      return null;
    }

    fillState.fieldCount = formFields.length;
    showToast(`\u2728 Found ${formFields.length} fields. AI is generating your answers\u2026`, "info", 0);
    fillState.status = "calling_api";

    // 2. Build payload
    const context = extractPageContext();
    const cleanedFields = formFields.map((f) => {
      const clean = { id: f.id, type: f.type, label: f.label, options: f.options };
      if (f.hint) clean.hint = f.hint;
      return clean;
    });

    const payload = {
      company: context.company,
      job_title: context.job_title,
      job_url: context.job_url,
      page_title: context.page_title,
      nearby_headings: context.nearby_headings,
      form_fields: cleanedFields,
    };

    // 3. Call API
    checkStop(); // v2.7.0
    const apiResp = await sendMessage({ action: "CALL_API", payload });

    if (!apiResp.success) {
      if (apiResp.error === "AUTH_EXPIRED" || apiResp.status === 401) {
        showToast("Your API key is no longer valid. Please open the extension and enter your new key.", "error");
        fillState.status = "error";
        fillState.errorMessage = "API key expired — please re-authenticate";
        return null;
      }

      const msg = apiResp.message || apiResp.error || "API call failed";
      showToast(msg, "error");
      fillState.status = "error";
      fillState.errorMessage = msg;
      return null;
    }

    // 4. Apply fills
    checkStop(); // v2.7.0
    fillState.status = "filling";
    fillState.fields = [];
    showToast("Applying answers\u2026", "info");

    const responseData = apiResp.data || apiResp.data?.result || {};
    const fills = responseData.fills || responseData.result?.fills || [];

    const resumeUrl = responseData.resume_url || responseData.result?.resume_url || null;
    const coverLetterUrl = responseData.cover_letter_url || responseData.result?.cover_letter_url || null;
    const addMore = responseData.add_more || responseData.result?.add_more || false;

    if (fills.length === 0 && !resumeUrl && !coverLetterUrl) {
      showToast("API returned no fill data.", "error");
      fillState.status = "error";
      fillState.errorMessage = "No fill data returned";
      return null;
    }

    const scrapedFieldMap = {};
    formFields.forEach((f) => { scrapedFieldMap[f.id] = f; });

    const annotatedFills = fills.map((fill) => {
      const scraped = scrapedFieldMap[fill.id];
      if (scraped && scraped._fillMethod) {
        return { ...fill, _fillMethod: scraped._fillMethod };
      }
      return fill;
    });

    const standardResults = await applyFills(annotatedFills, (filled, total, lastResult) => {
      fillState.fields = [...(fillState.fields || []), lastResult];
      updateProgressToast(`Filling fields\u2026 ${filled}/${total}`);
    });

    // File attachments
    const fileFields = formFields.filter((f) => f.type === "file");
    let fileResults = [];

    if (fileFields.length > 0) {
      if (resumeUrl || coverLetterUrl) {
        showToast("Attaching files\u2026", "info");
        fileResults = await processFileAttachments(fileFields, resumeUrl, coverLetterUrl);
      } else {
        showToast("File upload fields detected but no resume/cover letter URLs returned by server.", "info");
        fileResults = fileFields.map((f) => ({
          id: f.id,
          label: f.label || "File upload",
          type: "file",
          filled: false,
          skipped: true,
          reason: "No file URL provided by server",
        }));
        fileResults.forEach((r) => highlightSkipped(r.id, r.reason));
      }
    }

    const allResults = [...standardResults, ...fileResults];
    return { results: allResults, resumeUrl, coverLetterUrl, addMore };
  }

  /* ================================================================ */
  /*  Multi-page orchestration loop  (v2.6.0)                          */
  /*                                                                   */
  /*  1. Fill current page                                             */
  /*  2. Check for Submit button → STOP if found                       */
  /*  3. Check for Next button → click it                              */
  /*  4. Wait for page to transition (DOM change or full reload)       */
  /*  5. Repeat from 1                                                 */
  /*                                                                   */
  /*  For full-page reloads (Workday), we persist state to storage     */
  /*  and the init() function resumes on the new page load.            */
  /* ================================================================ */

  /**
   * Waits for the page to visibly change after clicking a navigation button.
   * Handles both SPA-style DOM mutations and the start of full-page navigations.
   *
   * @param {string} previousBodyText - Snapshot of body text before the click.
   * @param {number} timeoutMs - Max time to wait.
   * @returns {Promise<"changed" | "timeout">}
   */
  function waitForPageChange(previousBodyText, timeoutMs = 8000) {
    return new Promise((resolve) => {
      const startTime = Date.now();
      let resolved = false;

      const done = (result) => {
        if (resolved) return;
        resolved = true;
        resolve(result);
      };

      // Strategy 1: MutationObserver for SPA transitions
      const observer = new MutationObserver(() => {
        // Check if the body text has meaningfully changed
        const currentText = (document.body?.innerText || "").substring(0, 2000);
        if (currentText !== previousBodyText) {
          observer.disconnect();
          // Give the new page content a moment to fully render
          setTimeout(() => done("changed"), 800);
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
      });

      // Strategy 2: Polling fallback
      const pollInterval = setInterval(() => {
        if (resolved) {
          clearInterval(pollInterval);
          return;
        }
        const currentText = (document.body?.innerText || "").substring(0, 2000);
        if (currentText !== previousBodyText) {
          clearInterval(pollInterval);
          observer.disconnect();
          setTimeout(() => done("changed"), 800);
        }
      }, 500);

      // Timeout
      setTimeout(() => {
        clearInterval(pollInterval);
        observer.disconnect();
        done("timeout");
      }, timeoutMs);
    });
  }

  /**
   * The main multi-page fill loop. Called once when the user triggers "Fill".
   * Handles multiple pages until a stop condition is met.
   *
   * v2.7.0: Also handles "Add Another" loops within each page and checkStop().
   */
  async function startMultipageFill() {
    const MAX_PAGES = 20; // Safety limit
    const MAX_ADD_ANOTHER = 10; // Safety limit for add-another within a page

    // Load any cumulative state from a previous page (full-reload continuation)
    let mpState = await loadMultipageState();
    let cumulativeResults = [];
    let pageIndex = 0;

    if (mpState && mpState.active) {
      cumulativeResults = mpState.cumulativeResults || [];
      pageIndex = mpState.pageIndex || 0;
      console.log(`[FinApply] Resuming multi-page fill at page ${pageIndex + 1}`);
    }

    fillState.cumulativeResults = cumulativeResults;
    fillState.pageIndex = pageIndex;
    fillState.stoppedReason = null;

    for (let page = pageIndex; page < MAX_PAGES; page++) {
      checkStop(); // v2.7.0
      fillState.pageIndex = page;
      fillState.status = "scraping";

      // Small delay to let the page settle after navigation
      if (page > pageIndex) {
        await new Promise((r) => setTimeout(r, 1500));
        await scrollToLoadAll();
      }

      // Check if there are form fields on this page
      const fieldCount = countFormFields();
      if (fieldCount === 0) {
        console.log("[FinApply] No form fields on this page, stopping.");
        fillState.stoppedReason = "no_fields";
        break;
      }

      // --- STEP 1: Fill the current page ---
      showToast(`Page ${page + 1}: Filling ${fieldCount} fields\u2026`, "info", 0);
      const pageResult = await fillCurrentPage();

      if (!pageResult) {
        // fillCurrentPage returned null (error or no fields)
        break;
      }

      // Accumulate results
      let pageResults = pageResult.results;
      cumulativeResults = [...cumulativeResults, ...pageResults];
      fillState.cumulativeResults = cumulativeResults;
      fillState.fields = pageResults;

      // --- STEP 1b: "Add Another" loop (v2.7.0) ---
      // If the API said add_more: true AND we can find an "Add Another" button,
      // click it, wait for new fields, fill them, and repeat.
      if (pageResult.addMore) {
        for (let addRound = 0; addRound < MAX_ADD_ANOTHER; addRound++) {
          checkStop();

          const addBtn = detectAddAnotherButton();
          if (!addBtn) {
            console.log("[FinApply] API requested add_more but no Add Another button found.");
            break;
          }

          // Snapshot current field IDs before clicking
          const beforeFields = scrapeFormFields();
          const beforeIds = new Set(beforeFields.map((f) => f.id + "|" + f.type));

          showToast(`Adding another entry (round ${addRound + 2})\u2026`, "info", 0);
          addBtn.scrollIntoView({ behavior: "smooth", block: "center" });
          await new Promise((r) => setTimeout(r, 300));
          addBtn.click();
          addBtn.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
          addBtn.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

          // Wait for new fields to appear
          const newFields = await waitForNewFields(beforeIds, 5000);
          if (newFields.length === 0) {
            console.log("[FinApply] No new fields appeared after clicking Add Another.");
            break;
          }

          // Reset field count cache
          _cachedFieldCount = 0;
          _cachedFieldCountTime = 0;

          // Fill the new fields by calling the API with ONLY the new fields
          checkStop();
          showToast(`Filling ${newFields.length} new fields\u2026`, "info", 0);
          const addResult = await fillCurrentPage();

          if (!addResult) break;

          // Accumulate
          cumulativeResults = [...cumulativeResults, ...addResult.results];
          fillState.cumulativeResults = cumulativeResults;

          // If the API says no more, stop the add-another loop
          if (!addResult.addMore) {
            console.log("[FinApply] API says no more entries to add.");
            break;
          }
        }
      }

      const filledCount = cumulativeResults.filter((r) => r.filled).length;
      const skippedCount = cumulativeResults.filter((r) => r.skipped).length;

      // Small delay to let framework state settle after all fills
      await new Promise((r) => setTimeout(r, 1000));

      // --- STEP 2: Detect navigation buttons ---
      checkStop();
      const navBtn = detectNavigationButton();

      if (navBtn.type === "submit") {
        showToast(
          `Done! Filled ${filledCount} fields across ${page + 1} page(s). Review and submit when ready.`,
          "success"
        );
        fillState.stoppedReason = "submit_detected";
        fillState.status = "done";
        await clearMultipageState();
        return;
      }

      if (navBtn.type === "next" && navBtn.element) {
        checkStop();
        fillState.status = "advancing";
        showToast(`Page ${page + 1} done. Advancing to next page\u2026`, "info", 0);

        const bodySnapshot = (document.body?.innerText || "").substring(0, 2000);

        await saveMultipageState({
          active: true,
          pageIndex: page + 1,
          cumulativeResults: cumulativeResults,
          timestamp: Date.now(),
        });

        navBtn.element.scrollIntoView({ behavior: "smooth", block: "center" });
        await new Promise((r) => setTimeout(r, 300));
        navBtn.element.click();
        navBtn.element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        navBtn.element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

        const changeResult = await waitForPageChange(bodySnapshot, 10000);

        if (changeResult === "timeout") {
          await new Promise((r) => setTimeout(r, 500));
          if (hasValidationErrors()) {
            showToast(
              `Page ${page + 1}: Could not advance \u2014 required fields remain. Please fill them manually.`,
              "error"
            );
            fillState.stoppedReason = "page_stuck";
            fillState.status = "done";
            await clearMultipageState();
            return;
          } else {
            await new Promise((r) => setTimeout(r, 3000));
            const retrySnapshot = (document.body?.innerText || "").substring(0, 2000);
            if (retrySnapshot === bodySnapshot) {
              showToast(
                `Page ${page + 1}: Page did not advance. Please check for required fields.`,
                "error"
              );
              fillState.stoppedReason = "page_stuck";
              fillState.status = "done";
              await clearMultipageState();
              return;
            }
          }
        }

        _cachedFieldCount = 0;
        _cachedFieldCountTime = 0;
        continue;
      }

      // No next button and no submit button
      showToast(
        `Done! Filled ${filledCount} fields across ${page + 1} page(s). No more pages detected.`,
        "success"
      );
      fillState.stoppedReason = "no_next_button";
      fillState.status = "done";
      await clearMultipageState();
      return;
    }

    // Safety: hit MAX_PAGES
    showToast(
      `Stopped after ${MAX_PAGES} pages (safety limit). Filled ${cumulativeResults.filter(r => r.filled).length} fields total.`,
      "info"
    );
    fillState.status = "done";
    await clearMultipageState();
  }

  /**
   * Top-level entry point. Called from popup or background relay.
   * Wraps startMultipageFill with error handling and state management.
   * v2.7.0: Handles __STOP__ errors from checkStop() gracefully.
   */
  async function startFillProcess() {
    _stopRequested = false; // Reset on new fill
    try {
      await startMultipageFill();
    } catch (err) {
      if (err.message === "__STOP__") {
        // User-initiated stop
        console.log("[FinApply] Fill stopped by user.");
        showToast(
          `Stopped. Filled ${fillState.cumulativeResults.filter(r => r.filled).length} fields so far.`,
          "info"
        );
        fillState.stoppedReason = "user_stopped";
        fillState.status = "stopped";
        await clearMultipageState();
        return;
      }
      console.error("[FinApply] Multi-page fill error:", err);
      showToast("Error during fill: " + err.message, "error");
      fillState.status = "error";
      fillState.errorMessage = err.message;
      await clearMultipageState();
    }
  }

  /* ================================================================ */
  /*  Message helper                                                   */
  /* ================================================================ */

  function sendMessage(msg) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(msg, (resp) => {
        resolve(resp || {});
      });
    });
  }

  /* ================================================================ */
  /*  Message listener (from popup / background)                       */
  /* ================================================================ */

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.action) {
      case "START_FILL":
        startFillProcess().then(() => {
          sendResponse({ success: true, state: fillState });
        });
        return true; // async

      case "GET_STATUS": {
        const currentCount = countFormFields();
        sendResponse({
          success: true,
          ...fillState,
          fieldCount: currentCount,
        });
        return false;
      }

      case "STOP_FILL":
        _stopRequested = true;
        sendResponse({ success: true });
        return false;

      case "SCRAPE_ONLY": {
        const fields = scrapeFormFields();
        const context = extractPageContext();
        sendResponse({
          success: true,
          company: context.company,
          jobTitle: context.job_title,
          url: context.job_url,
          fields,
        });
        return false;
      }
    }
  });

  /* ================================================================ */
  /*  Init — runs on every page                                        */
  /* ================================================================ */

  async function init() {
    const fieldCount = countFormFields();
    fillState.fieldCount = fieldCount;

    // Report field count to background (for badge)
    sendMessage({ action: "PAGE_HAS_FIELDS", count: fieldCount });

    // Check if we should auto-resume a multi-page fill after a full-page reload
    const mpState = await loadMultipageState();
    if (mpState && mpState.active) {
      // Check if the state is recent (within last 60 seconds — avoid stale resumes)
      const age = Date.now() - (mpState.timestamp || 0);
      if (age < 60000 && fieldCount > 0) {
        console.log("[FinApply] Auto-resuming multi-page fill after page reload");
        // Small delay to let the page fully render
        setTimeout(() => {
          startFillProcess();
        }, 2000);
        return;
      } else {
        // Stale state, clear it
        await clearMultipageState();
      }
    }

    // Re-check periodically for dynamically loaded forms (SPAs)
    let recheckCount = 0;
    const recheckInterval = setInterval(() => {
      recheckCount++;
      const newCount = countFormFields();
      fillState.fieldCount = newCount;

      if (newCount > 0) {
        sendMessage({ action: "PAGE_HAS_FIELDS", count: newCount });
      } else if (newCount === 0 && fillState.status === "idle") {
        sendMessage({ action: "PAGE_HAS_FIELDS", count: 0 });
      }

      if (recheckCount >= 12) {
        clearInterval(recheckInterval);
      }
    }, 5000);
  }

  // Run when DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
