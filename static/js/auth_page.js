// File role: Controls `/auth` (`auth.html`) — switches between Sign In / Register tabs and submits credentials.

// `window.addEventListener("DOMContentLoaded", ...)` = browser command waiting until HTML finishes loading.
window.addEventListener("DOMContentLoaded", async () => {
  // Custom var `existingUser`: if already logged in, redirect straight to `/dashboard`.
  const existingUser = await initNav();
  if (existingUser) {
    window.location.href = "/dashboard";
    return;
  }

  // Custom vars below store references to HTML buttons, forms, and inputs looked up by `id` via `document.getElementById`:
  const tabLogin = document.getElementById("tab-login");
  const tabRegister = document.getElementById("tab-register");
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");

  const loginEmail = document.getElementById("login-email");
  const loginPassword = document.getElementById("login-password");

  const regName = document.getElementById("reg-name");
  const regEmail = document.getElementById("reg-email");
  const regPassword = document.getElementById("reg-password");
  const regConfirm = document.getElementById("reg-confirm");

  // Toggles active tab styling and shows either `#login-form` or `#register-form`.
  function switchTab(mode) {
    // Custom var `isLogin` (boolean); `.classList.toggle` & `.setAttribute` are built-in DOM commands.
    const isLogin = mode === "login";
    showMessage("auth-message", "");
    tabLogin.classList.toggle("active", isLogin);
    tabLogin.setAttribute("aria-selected", String(isLogin));
    tabRegister.classList.toggle("active", !isLogin);
    tabRegister.setAttribute("aria-selected", String(!isLogin));
    loginForm.classList.toggle("hidden", !isLogin);
    registerForm.classList.toggle("hidden", isLogin);
  }

  tabLogin.addEventListener("click", () => switchTab("login"));
  tabRegister.addEventListener("click", () => switchTab("register"));

  // Handles Sign In form submission (`POST /api/auth/login`).
  loginForm.addEventListener("submit", async (event) => {
    // `event.preventDefault()` = browser command stopping default full-page HTML form reload.
    event.preventDefault();
    showMessage("auth-message", "");

    // Custom vars: `email` & `password` read from `.value` of the two login inputs.
    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    if (!isValidEmail(email)) {
      showMessage("auth-message", "Please enter a valid email address.", true);
      // `.focus()` = browser command placing the user's cursor inside the invalid input.
      loginEmail.focus();
      return;
    }
    if (!password) {
      showMessage("auth-message", "Please enter your password.", true);
      loginPassword.focus();
      return;
    }

    try {
      await apiRequest("/api/auth/login", {
        method: "POST",
        body: { email, password },
      });
      window.location.href = "/dashboard";
    } catch (err) {
      showMessage("auth-message", err.message, true);
    }
  });

  // Handles Create Account form submission (`POST /api/auth/register`).
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("auth-message", "");

    // Custom vars: `name`, `email`, `password`, `confirmVal`, `selectedRoleEl` (checked radio via `.querySelector`), `role`.
    const name = regName.value.trim();
    const email = regEmail.value.trim();
    const password = regPassword.value;
    const confirmVal = regConfirm.value;
    const selectedRoleEl = registerForm.querySelector('input[name="role"]:checked');
    const role = selectedRoleEl ? selectedRoleEl.value : "seeker";

    if (name.length < 2 || name.length > 80) {
      showMessage("auth-message", "Name must be between 2 and 80 characters.", true);
      regName.focus();
      return;
    }
    if (!isValidEmail(email)) {
      showMessage("auth-message", "Please enter a valid email address.", true);
      regEmail.focus();
      return;
    }
    if (password.length < 8 || password.length > 100) {
      showMessage("auth-message", "Password must be at least 8 characters long.", true);
      regPassword.focus();
      return;
    }
    if (password !== confirmVal) {
      showMessage("auth-message", "Passwords do not match.", true);
      regConfirm.focus();
      return;
    }

    try {
      await apiRequest("/api/auth/register", {
        method: "POST",
        body: { name, email, password, role },
      });
      window.location.href = "/dashboard";
    } catch (err) {
      showMessage("auth-message", err.message, true);
    }
  });
});
