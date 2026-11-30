// File role: Shared frontend helpers loaded on all 3 pages (email/form checks, safe DOM builders, `fetch` wrapper, navbar).

// Custom constant `STATUS_BADGE_MAP`: maps status strings to CSS badge class names defined in `style.css`.
const STATUS_BADGE_MAP = {
  open: "badge badge-ok",
  pending: "badge badge-warn",
  interview: "badge badge-student",
  accepted: "badge badge-ok",
  rejected: "badge badge-expired",
  closed: "badge badge-job",
  expired: "badge badge-expired",
};

// Checks email format using plain JS string methods (matches backend `_require_email` rules).
function isValidEmail(rawEmail) {
  // Custom vars: `rawEmail` (input), `email` (trimmed), `parts` (split array), `local` & `domain`.
  // JS built-ins: `typeof`, `.trim()`, `.includes()`, `.split()`, `.startsWith()`, `.endsWith()`.
  if (typeof rawEmail !== "string") {
    return false;
  }
  const email = rawEmail.trim();
  if (!email || email.length > 120) {
    return false;
  }
  if (email.includes(" ") || email.includes("\t") || email.includes("\n")) {
    return false;
  }
  const parts = email.split("@");
  if (parts.length !== 2) {
    return false;
  }
  const local = parts[0];
  const domain = parts[1];
  if (!local || !domain || !domain.includes(".")) {
    return false;
  }
  if (domain.startsWith(".") || domain.endsWith(".") || domain.includes("..")) {
    return false;
  }
  return true;
}

// Looks up the CSS badge class for a status string (defaults to `"badge badge-job"` if unknown).
function statusBadgeClass(status) {
  return STATUS_BADGE_MAP[status] || "badge badge-job";
}

// Validates seeker application fields; returns an error message string if invalid, or `null` if valid.
function validateApplication(contactEmail, availability, pitch) {
  // `contactEmail`, `availability`, `pitch` = custom string parameters passed in from the form.
  if (!isValidEmail(contactEmail)) {
    return "Please enter a valid contact email address.";
  }
  if (availability.length < 3 || availability.length > 150) {
    return "Availability must be between 3 and 150 characters.";
  }
  if (pitch.length < 10 || pitch.length > 1000) {
    return "Pitch must be between 10 and 1000 characters.";
  }
  return null;
}

// Safe DOM helper: creates an HTML tag and assigns `.textContent` so user text is NEVER parsed as executable HTML (XSS-safe).
function createEl(tag, className, text) {
  // Custom vars: `tag` (e.g. "div"), `className` (CSS class), `text` (plain text), `el` (new DOM node).
  // Browser DOM commands: `document.createElement()`, `el.className`, `el.textContent`.
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined && text !== null) {
    el.textContent = String(text);
  }
  return el;
}

// Helper: builds a `<button type="button">` with CSS class `className` and wires up its `"click"` handler `onClick`.
function createButton(label, className, onClick) {
  // Custom var `btn`: button element; `.type` & `.addEventListener("click", ...)` are browser DOM commands.
  const btn = createEl("button", className, label);
  btn.type = "button";
  if (typeof onClick === "function") {
    btn.addEventListener("click", onClick);
  }
  return btn;
}

// Helper: wraps a `<label>` + input element inside a `<div class="form-group">`, linking `for` to `inputElement.id`.
function createField(labelText, inputElement) {
  // Custom vars: `wrapper` (container div), `label` (label node); `.setAttribute` & `.appendChild` = DOM commands.
  const wrapper = createEl("div", "form-group");
  const label = createEl("label", "", labelText);
  if (inputElement && inputElement.id) {
    label.setAttribute("for", inputElement.id);
  }
  wrapper.appendChild(label);
  wrapper.appendChild(inputElement);
  return wrapper;
}

// Shared HTTP helper: sends JSON requests to Flask (with session cookie) and throws `Error` on 4xx/5xx responses.
async function apiRequest(url, options = {}) {
  // Custom var `fetchOptions`: config object passed into browser's built-in `fetch(url, fetchOptions)`.
  // `method`, `credentials: "same-origin"`, `headers`, and `body` are standard browser `fetch` option keys.
  const fetchOptions = {
    method: options.method || "GET",
    credentials: "same-origin",
    headers: {},
  };

  if (options.body !== undefined) {
    fetchOptions.headers["Content-Type"] = "application/json";
    // `JSON.stringify` = built-in JS command converting a JS object into a JSON string.
    fetchOptions.body = JSON.stringify(options.body);
  }

  // Custom vars: `response` (HTTP reply from Flask), `payload` (parsed JSON body), `err` (JS Error object).
  const response = await fetch(url, fetchOptions);
  let payload = {};
  try {
    payload = await response.json();
  } catch (parseErr) {
    payload = {};
  }

  if (!response.ok) {
    const err = new Error(payload.error || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return payload;
}

// Shows or hides an alert banner (`elementId`) with green success or red error styling.
function showMessage(elementId, text, isError = true) {
  // Custom var `el`: target alert element found via browser's `document.getElementById`; `.classList` edits CSS classes.
  const el = document.getElementById(elementId);
  if (!el) {
    return;
  }
  if (!text) {
    el.textContent = "";
    el.classList.add("hidden");
    return;
  }
  el.textContent = text;
  el.classList.remove("hidden", "alert-error", "alert-success");
  el.classList.add(isError ? "alert-error" : "alert-success");
}

// Checks `/api/auth/me` on page load, updates top navbar links/buttons, and returns `currentUser` (or `null`).
async function initNav() {
  // Custom vars: `dashLink`, `userBadge`, `authLink`, `logoutBtn` hold navbar DOM elements; `currentUser` = user object.
  const dashLink = document.getElementById("nav-dashboard");
  const userBadge = document.getElementById("nav-user-badge");
  const authLink = document.getElementById("nav-auth-link");
  const logoutBtn = document.getElementById("nav-logout-btn");

  let currentUser = null;
  try {
    const data = await apiRequest("/api/auth/me");
    currentUser = data.user || null;
  } catch (err) {
    currentUser = null;
  }

  if (currentUser) {
    if (dashLink) dashLink.classList.remove("hidden");
    if (userBadge) {
      userBadge.textContent = `${currentUser.name} (${currentUser.role})`;
      userBadge.classList.remove("hidden");
    }
    if (authLink) authLink.classList.add("hidden");
    if (logoutBtn) {
      logoutBtn.classList.remove("hidden");
      logoutBtn.addEventListener("click", async () => {
        try {
          await apiRequest("/api/auth/logout", { method: "POST" });
        } catch (logoutErr) {
          // Proceed to home page regardless
        }
        // `window.location.href` = browser command to navigate to another URL.
        window.location.href = "/";
      });
    }
  } else {
    if (dashLink) dashLink.classList.add("hidden");
    if (userBadge) userBadge.classList.add("hidden");
    if (authLink) authLink.classList.remove("hidden");
    if (logoutBtn) logoutBtn.classList.add("hidden");
  }

  return currentUser;
}
