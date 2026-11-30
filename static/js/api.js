const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
