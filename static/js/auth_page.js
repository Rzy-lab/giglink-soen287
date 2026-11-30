window.addEventListener("DOMContentLoaded", async () => {
  const existingUser = await initNav();
  if (existingUser) {
    window.location.href = "/dashboard";
    return;
  }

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

  function switchTab(mode) {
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

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("auth-message", "");

    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    if (!isValidEmail(email)) {
      showMessage("auth-message", "Please enter a valid email address.", true);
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

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("auth-message", "");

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
