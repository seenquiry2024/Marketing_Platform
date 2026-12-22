import { useState, useEffect } from "react";
import { connectSignals } from "./signals";
import { Button } from "./Button";

const QUICK_ROLES = [
  {
    persona: "founder",
    title: "Founder",
    subtitle: "All clients & executive overview",
    accent: "founder",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 20h18" />
        <path d="M5 20V8l7-4 7 4v12" />
        <path d="M9 20v-6h6v6" />
      </svg>
    ),
  },
  {
    persona: "team",
    title: "Creative Team",
    subtitle: "Designers, editors & production",
    accent: "team",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19l7-7 3 3-7 7-3-3z" />
        <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
        <path d="M2 2l7.586 7.586" />
        <circle cx="11" cy="11" r="2" />
      </svg>
    ),
  },
  {
    persona: "client",
    title: "Client Portal",
    subtitle: "Approvals, chat & reports",
    accent: "client",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="M9 12l2 2 4-4" />
      </svg>
    ),
  },
];

function EyeIcon({ visible }) {
  if (visible) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
        <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
        <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
        <path d="m2 2 20 20" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function ThemeIcon({ dark }) {
  if (dark) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function LoginForm({ first, brand, api }) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyRole, setBusyRole] = useState("");
  const [forgotMode, setForgotMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === "dark",
  );

  function toggleTheme() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("smartTheme", next);
    setDark(next === "dark");
  }

  async function handleQuickLogin(persona) {
    setError("");
    setSuccess("");
    setBusyRole(persona);
    try {
      await api("quick-login", { persona });
      try {
        for (const k of Object.keys(sessionStorage))
          if (k.startsWith("smartTaskBrief")) sessionStorage.removeItem(k);
      } catch {}
      location.reload();
    } catch (e) {
      setError(e.message);
      setBusyRole("");
    }
  }

  return (
    <div className="login-shell">
      <button
        type="button"
        className="login-theme-btn"
        onClick={toggleTheme}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        title={dark ? "Switch to light mode" : "Switch to dark mode"}
      >
        <ThemeIcon dark={dark} />
        <span>{dark ? "Light" : "Dark"}</span>
      </button>

      <div className="login-ambient" aria-hidden="true">
        <span className="orb orb-1" />
        <span className="orb orb-2" />
        <span className="orb orb-3" />
      </div>

      <section className="apple-login-card login">
        <div className="apple-login-header">
          <div
            className="apple-brand-lockup contents"
            dangerouslySetInnerHTML={{ __html: brand }}
          />
          <h1>
            {forgotMode
              ? "Reset Password"
              : first
                ? "Set up Start Smart"
                : "Sign in to Start Smart"}
          </h1>
          <p>
            {forgotMode
              ? "Enter your account email and choose a new password."
              : first
                ? "Create your administrator account or continue with a role below."
                : "Use your workspace credentials or choose a quick role."}
          </p>
        </div>

        {forgotMode ? (
          <form
            className="apple-login-form"
            onSubmit={async (event) => {
              event.preventDefault();
              setError("");
              setSuccess("");
              const data = Object.fromEntries(new FormData(event.currentTarget));
              if (data.password !== data.confirmPassword) {
                setError("Passwords do not match.");
                return;
              }
              if (String(data.password || "").length < 10) {
                setError("New password must be at least 10 characters.");
                return;
              }
              try {
                const res = await api("reset-password", data);
                setSuccess(
                  res?.message ||
                    "Password updated. Sign in with your new password.",
                );
                setForgotMode(false);
                setShowNewPassword(false);
                setShowConfirmPassword(false);
              } catch (e) {
                setError(e.message);
              }
            }}
          >
            <div className="apple-field-group">
              <div className="apple-field">
                <label className="sr" htmlFor="reset-email">
                  Email or username
                </label>
                <input
                  id="reset-email"
                  name="email"
                  type="text"
                  placeholder="Email or username"
                  autoComplete="email"
                  required
                />
              </div>
              <div className="apple-field password-field">
                <label className="sr" htmlFor="reset-password">
                  New password
                </label>
                <input
                  id="reset-password"
                  name="password"
                  type={showNewPassword ? "text" : "password"}
                  placeholder="New password (10+ characters)"
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle eye-toggle"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={
                    showNewPassword ? "Hide new password" : "Show new password"
                  }
                  title={
                    showNewPassword ? "Hide new password" : "Show new password"
                  }
                >
                  <EyeIcon visible={showNewPassword} />
                </button>
              </div>
              <div className="apple-field password-field">
                <label className="sr" htmlFor="reset-confirm">
                  Reconfirm new password
                </label>
                <input
                  id="reset-confirm"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Reconfirm new password"
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle eye-toggle"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  title={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                >
                  <EyeIcon visible={showConfirmPassword} />
                </button>
              </div>
            </div>

            {error ? (
              <p id="notice" role="alert" className="login-alert">
                {error}
              </p>
            ) : (
              <p id="notice" role="alert" />
            )}

            <Button className="apple-submit-btn">Update Password</Button>

            <div className="forgot-row">
              <button
                type="button"
                className="forgot-link"
                onClick={() => {
                  setError("");
                  setForgotMode(false);
                }}
              >
                ← Back to Sign In
              </button>
            </div>
          </form>
        ) : (
          <form
            className="apple-login-form"
            onSubmit={async (event) => {
              event.preventDefault();
              setError("");
              setSuccess("");
              try {
                await api(
                  first ? "setup" : "login",
                  Object.fromEntries(new FormData(event.currentTarget)),
                );
                try {
                  for (const k of Object.keys(sessionStorage))
                    if (k.startsWith("smartTaskBrief"))
                      sessionStorage.removeItem(k);
                } catch {}
                location.reload();
              } catch (e) {
                setError(e.message);
              }
            }}
          >
            <div className="apple-field-group">
              <div className="apple-field">
                <label className="sr" htmlFor="login-username">
                  Username
                </label>
                <input
                  id="login-username"
                  name="name"
                  type="text"
                  placeholder="Username or email"
                  autoComplete="username"
                  required
                />
              </div>
              <div className="apple-field password-field">
                <label className="sr" htmlFor="login-password">
                  Password
                </label>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder={first ? "Password (10+ characters)" : "Password"}
                  autoComplete={first ? "new-password" : "current-password"}
                  required
                />
                <button
                  type="button"
                  className="password-toggle eye-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>
            </div>

            {!first && (
              <div className="forgot-row">
                <button
                  type="button"
                  className="forgot-link"
                  onClick={() => {
                    setError("");
                    setSuccess("");
                    setForgotMode(true);
                  }}
                >
                  Forgot password?
                </button>
              </div>
            )}

            {success && (
              <p role="status" className="login-success">
                {success}
              </p>
            )}

            {error ? (
              <p id="notice" role="alert" className="login-alert">
                {error}
              </p>
            ) : (
              <p id="notice" role="alert" />
            )}

            <Button className="apple-submit-btn" disabled={!!busyRole}>
              {first ? "Create Account" : "Continue"}
            </Button>
          </form>
        )}

        <div className="apple-divider">
          <span>Quick Role Access</span>
        </div>

        <div
          className="apple-role-list quick-roles"
          role="group"
          aria-label="Quick role login"
        >
          {QUICK_ROLES.map((role) => (
            <button
              key={role.persona}
              type="button"
              className={`apple-role-row quick-role-btn ${role.accent}`}
              disabled={!!busyRole}
              onClick={() => handleQuickLogin(role.persona)}
            >
              <span className="apple-role-icon">{role.icon}</span>
              <span className="apple-role-text">
                <strong>{role.title}</strong>
                <small>
                  {busyRole === role.persona ? "Signing in…" : role.subtitle}
                </small>
              </span>
              <span className="apple-chevron" aria-hidden="true">
                {busyRole === role.persona ? "…" : "›"}
              </span>
            </button>
          ))}
        </div>

        <div className="apple-login-footer">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span>Private · Encrypted · Role-Isolated</span>
        </div>
      </section>
    </div>
  );
}

export default function App() {
  const [login, setLogin] = useState(null);

  useEffect(() => {
    window.startSmartLogin = (first, brand, api) =>
      setLogin({ first, brand, api });
    if (!document.getElementById("workflow-runtime")) {
      const script = document.createElement("script");
      script.id = "workflow-runtime";
      script.src = "/workspace.js";
      connectSignals()
        .catch(() => {})
        .finally(() => {
          if (!document.getElementById(script.id)) {
            document.body.appendChild(script);
          }
        });
    }
  }, []);

  return (
    <>
      <aside hidden={!!login} style={login ? { display: "none" } : undefined} />
      <main style={login ? { margin: 0 } : undefined}>
        {login ? (
          <LoginForm {...login} />
        ) : (
          <>
            <header className="between" />
            <div id="body" />
          </>
        )}
      </main>
      <dialog />
    </>
  );
}
