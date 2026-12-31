const API_URL = "http://localhost:3000/api/auth";

const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

const message = document.getElementById("authMessage");

// ============================
// SWITCH FORMS
// ============================

function switchForm(mode) {

    const isLogin = mode === "login";

    loginForm.hidden = !isLogin;
    registerForm.hidden = isLogin;

    loginTab.classList.toggle("active", isLogin);
    registerTab.classList.toggle("active", !isLogin);

    message.textContent = "";
    message.className = "";

    document.querySelectorAll(
        "#loginPassword, #registerPassword, #confirmPassword"
    ).forEach(input => {
        input.value = "";
        input.type = "password";
    });

    document.querySelectorAll(".toggle-password")
        .forEach(button => {
            button.textContent = "Show";
        });
}

loginTab.addEventListener("click", () => {
    switchForm("login");
});

registerTab.addEventListener("click", () => {
    switchForm("register");
});

document.getElementById("goRegister")
    .addEventListener("click", () => {
        switchForm("register");
    });

document.getElementById("goLogin")
    .addEventListener("click", () => {
        switchForm("login");
    });

// ============================
// SHOW / HIDE PASSWORD
// ============================

document.querySelectorAll(".toggle-password")
    .forEach(button => {

        button.addEventListener("click", () => {

            const input = document.getElementById(
                button.dataset.target
            );

            const isHidden = input.type === "password";

            input.type = isHidden ? "text" : "password";

            button.textContent = isHidden ? "Hide" : "Show";
        });
    });

// ============================
// DISPLAY MESSAGE
// ============================

function showMessage(text, type) {

    message.textContent = text;
    message.className = type;
}

// ============================
// LOGIN
// ============================

loginForm.addEventListener("submit", async event => {

    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();

    const password = document.getElementById("loginPassword").value;

    const submitButton = loginForm.querySelector(
        'button[type="submit"]'
    );

    if (!email || !password) {

        showMessage("Please fill in all fields.", "error");
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Signing In...";

    try {

        const response = await fetch(`${API_URL}/login`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {

            showMessage(data.message, "error");
            return;
        }

        // Save Authentication

        localStorage.setItem("ghaym-token", data.token);

        localStorage.setItem(
            "ghaym-user",
            JSON.stringify(data.user)
        );

        showMessage(
            "Login successful! Welcome back.",
            "success"
        );

        loginForm.reset();

        setTimeout(() => {

            window.location.href = "index.html";

        }, 1000);

    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to connect to the server.",
            "error"
        );

    } finally {

        submitButton.disabled = false;
        submitButton.textContent = "Sign In →";
    }
});

// ============================
// REGISTER
// ============================

registerForm.addEventListener("submit", async event => {

    event.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();

    const email = document.getElementById("registerEmail").value.trim();

    const password = document.getElementById("registerPassword").value;

    const confirmPassword = document.getElementById("confirmPassword").value;

    const submitButton = registerForm.querySelector(
        'button[type="submit"]'
    );

    if (!fullName || !email || !password || !confirmPassword) {

        showMessage("Please fill in all fields.", "error");
        return;
    }

    if (password.length < 8) {

        showMessage(
            "Password must contain at least 8 characters.",
            "error"
        );

        return;
    }

    if (password !== confirmPassword) {

        showMessage("Passwords do not match.", "error");
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Creating Account...";

    try {

        const response = await fetch(`${API_URL}/register`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                fullName,
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {

            showMessage(data.message, "error");
            return;
        }

        registerForm.reset();

        switchForm("login");

        document.getElementById("loginEmail").value = email;

        showMessage(
            "Account created successfully! You can now log in.",
            "success"
        );

    } catch (error) {

        console.error(error);

        showMessage(
            "Unable to connect to the server.",
            "error"
        );

    } finally {

        submitButton.disabled = false;
        submitButton.textContent = "Create Account →";
    }
});
// ============================
// ACCOUNT PROFILE & LOGOUT
// ============================

const accountProfile = document.getElementById("accountProfile");
const authTabs = document.querySelector(".auth-tabs");

function clearSession() {

    localStorage.removeItem("ghaym-token");
    localStorage.removeItem("ghaym-user");
}

function getSession() {

    try {

        const token = localStorage.getItem("ghaym-token");

        const user = JSON.parse(
            localStorage.getItem("ghaym-user")
        );

        if (!token || !user) {
            return null;
        }

        // Check token expiration

        const payload = token.split(".")[1];

        const decoded = JSON.parse(
            atob(
                payload
                    .replace(/-/g, "+")
                    .replace(/_/g, "/")
            )
        );

        if (!decoded.exp || decoded.exp * 1000 <= Date.now()) {

            clearSession();

            return null;
        }

        return user;

    } catch {

        clearSession();

        return null;
    }
}

// Display Account

function displayAccount() {

    const user = getSession();

    if (!user) {

        accountProfile.hidden = true;
        authTabs.hidden = false;

        switchForm("login");

        return;
    }

    loginForm.hidden = true;
    registerForm.hidden = true;
    authTabs.hidden = true;

    accountProfile.hidden = false;

    document.getElementById("accountName").value =
        user.fullName || "";

    document.getElementById("accountEmail").value =
        user.email || "";
}

// Logout

document.getElementById("logoutBtn")
    .addEventListener("click", () => {

        clearSession();

        displayAccount();

        showMessage(
            "You have been logged out successfully.",
            "success"
        );
    });

// Initialize Account

displayAccount();

window.addEventListener("pageshow", displayAccount);