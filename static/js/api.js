const STATUS_BADGE_MAP = {
  open: "badge badge-ok",
  pending: "badge badge-warn",
  interview: "badge badge-student",
  accepted: "badge badge-ok",
  rejected: "badge badge-expired",
  closed: "badge badge-job",
  expired: "badge badge-expired",
};

function isValidEmail(rawEmail) {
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

function statusBadgeClass(status) {
  return STATUS_BADGE_MAP[status] || "badge badge-job";
}

function validateApplication(contactEmail, availability, pitch) {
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

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined && text !== null) {
    el.textContent = String(text);
  }
  return el;
}

function createButton(label, className, onClick) {
  const btn = createEl("button", className, label);
  btn.type = "button";
  if (typeof onClick === "function") {
    btn.addEventListener("click", onClick);
  }
  return btn;
}

function createField(labelText, inputElement) {
  const wrapper = createEl("div", "form-group");
  const label = createEl("label", "", labelText);
  if (inputElement && inputElement.id) {
    label.setAttribute("for", inputElement.id);
  }
  wrapper.appendChild(label);
  wrapper.appendChild(inputElement);
  return wrapper;
}

async function apiRequest(url, options = {}) {
  const fetchOptions = {
    method: options.method || "GET",
    credentials: "same-origin",
    headers: {},
  };

  if (options.body !== undefined) {
    fetchOptions.headers["Content-Type"] = "application/json";
    fetchOptions.body = JSON.stringify(options.body);
  }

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

function showMessage(elementId, text, isError = true) {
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

async function initNav() {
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
