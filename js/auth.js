/* NEXUS optional account sign-in (Supabase Auth). */
(function () {
    const config = window.NEXUS_SUPABASE_CONFIG;
    const supabaseLibrary = window.supabase;
    const button = document.getElementById("account-button");
    const modal = document.getElementById("auth-modal");
    const closeButton = document.getElementById("auth-close");
    const form = document.getElementById("auth-form");
    const emailInput = document.getElementById("auth-email");
    const passwordInput = document.getElementById("auth-password");
    const submitButton = document.getElementById("auth-submit");
    const modeButton = document.getElementById("auth-mode-toggle");
    const googleButton = document.getElementById("auth-google");
    const signOutButton = document.getElementById("auth-signout");
    const message = document.getElementById("auth-message");
    const formArea = document.getElementById("auth-form-area");
    const signedInArea = document.getElementById("auth-signed-in");
    const signedInEmail = document.getElementById("auth-user-email");
    const title = document.getElementById("auth-title");
    const subtitle = document.getElementById("auth-subtitle");

    if (!button || !modal || !form) return;

    let client = null;
    let mode = "signin";
    let currentUser = null;

    function showMessage(text, type) {
        message.textContent = text || "";
        message.dataset.type = type || "info";
        message.hidden = !text;
    }

    function setBusy(busy) {
        submitButton.disabled = busy;
        googleButton.disabled = busy;
        submitButton.textContent = busy ? "Please wait…" : (mode === "signup" ? "Create account" : "Sign in");
    }

    function updateMode() {
        const signingUp = mode === "signup";
        title.textContent = signingUp ? "Create your NEXUS account" : "Welcome back";
        subtitle.textContent = signingUp
            ? "Create an account to unlock synced NEXUS features."
            : "Sign in to your NEXUS account. You can keep browsing without an account.";
        submitButton.textContent = signingUp ? "Create account" : "Sign in";
        modeButton.textContent = signingUp ? "Already have an account? Sign in" : "New to NEXUS? Create an account";
    }

    function updateAccount(user) {
        currentUser = user || null;
        if (currentUser) {
            const email = currentUser.email || "NEXUS member";
            button.textContent = (email.charAt(0) || "N").toUpperCase();
            button.setAttribute("aria-label", "Account: " + email);
            button.title = email;
            formArea.hidden = true;
            signedInArea.hidden = false;
            signedInEmail.textContent = email;
        } else {
            button.textContent = "C";
            button.setAttribute("aria-label", "Sign in to NEXUS");
            button.title = "Sign in";
            formArea.hidden = false;
            signedInArea.hidden = true;
        }
    }

    function openModal() {
        showMessage("");
        modal.hidden = false;
        document.body.classList.add("auth-modal-open");
        if (currentUser) {
            formArea.hidden = true;
            signedInArea.hidden = false;
        } else {
            formArea.hidden = false;
            signedInArea.hidden = true;
            updateMode();
        }
    }

    function closeModal() {
        modal.hidden = true;
        document.body.classList.remove("auth-modal-open");
        showMessage("");
    }

    button.addEventListener("click", openModal);
    closeButton.addEventListener("click", closeModal);
    modal.addEventListener("click", event => {
        if (event.target === modal) closeModal();
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !modal.hidden) closeModal();
    });

    modeButton.addEventListener("click", () => {
        mode = mode === "signin" ? "signup" : "signin";
        showMessage("");
        updateMode();
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (!client) {
            showMessage("Authentication is not configured. Please try again later.", "error");
            return;
        }

        const email = emailInput.value.trim();
        const password = passwordInput.value;
        if (!email || !password) {
            showMessage("Enter your email and password.", "error");
            return;
        }

        setBusy(true);
        showMessage("");
        try {
            if (mode === "signup") {
                const { data, error } = await client.auth.signUp({
                    email,
                    password,
                    options: { emailRedirectTo: window.location.origin + window.location.pathname }
                });
                if (error) throw error;
                if (data.session) {
                    showMessage("Your account is ready. You're signed in.", "success");
                    updateAccount(data.user);
                } else {
                    showMessage("Account created. Check your email for the confirmation link, then return to NEXUS and sign in.", "success");
                }
            } else {
                const { data, error } = await client.auth.signInWithPassword({ email, password });
                if (error) throw error;
                updateAccount(data.user);
                showMessage("You're signed in.", "success");
            }
        } catch (error) {
            showMessage(error.message || "Something went wrong. Please try again.", "error");
        } finally {
            setBusy(false);
        }
    });

    googleButton.addEventListener("click", async () => {
        if (!client) return showMessage("Authentication is not configured yet.", "error");
        try {
            const { error } = await client.auth.signInWithOAuth({
                provider: "google",
                options: { redirectTo: window.location.origin + window.location.pathname }
            });
            if (error) throw error;
        } catch (error) {
            showMessage(error.message || "Google sign-in is not configured yet in Supabase.", "error");
        }
    });

    signOutButton.addEventListener("click", async () => {
        if (!client) return;
        const { error } = await client.auth.signOut();
        if (error) showMessage(error.message, "error");
        else {
            updateAccount(null);
            mode = "signin";
            updateMode();
            showMessage("You've signed out.", "success");
        }
    });

    if (!config || !config.url || !config.publishableKey || !supabaseLibrary || !supabaseLibrary.createClient) {
        button.title = "Sign-in setup incomplete";
        return;
    }

    client = supabaseLibrary.createClient(config.url, config.publishableKey);
    client.auth.getSession().then(({ data, error }) => {
        if (!error) updateAccount(data.session ? data.session.user : null);
    });
    client.auth.onAuthStateChange((_event, session) => updateAccount(session ? session.user : null));

    window.Nexus = window.Nexus || {};
    window.Nexus.auth = {
        getUser: () => currentUser,
        signOut: () => client.auth.signOut(),
        open: openModal
    };
})();
