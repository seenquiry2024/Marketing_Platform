import { useState, useEffect } from "react";
import { connectSignals } from "./signals";
import { Button } from "./Button";

const QUICK_ROLES = [
  {
    persona: "founder",
    badge: "Founder",
    title: "Founder · Start Smart",
    subtitle: "Executive Command Center",
    description:
      "All clients, revenue pipeline, approvals, Meta publishing & team logins.",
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
    badge: "Team",
    title: "Creative Team",
    subtitle: "Designers, Editors & Copywriters",
    description:
      "Production queue for drafts, revisions, creative assets, tasks & planner.",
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
    badge: "Client",
    title: "Client Portal",
    subtitle: "Isolated Brand Workspace",
    description:
      "Deliverable sign-offs, threaded agency chat, calendar & PDF reports.",
    accent: "client",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="M9 12l2 2 4-4" />
      </svg>
    ),
  },
];

function LoginForm({ first, brand, api }) {
  const [error, setError] = useState("");
  const [busyRole, setBusyRole] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function handleQuickLogin(persona) {
    setError("");
    setBusyRole(persona);
    try {
      await api("quick-login", { persona });
      location.reload();
    } catch (e) {
      setError(e.message);
      setBusyRole("");
    }
  }

  return (
    <div className="login-shell">
      <div className="login-grid">
        {/* Left Apple Glass Hero + Quick Role Access */}
        <section className="login-hero glass-panel">
          <div className="login-hero-top">
            <div
              className="contents"
              dangerouslySetInnerHTML={{ __html: brand }}
            />
            <span className="hero-pill">Marketing Command Center</span>
          </div>

          <h1 className="hero-title">
            Plan, approve, and publish — effortlessly.
          </h1>
          <p className="hero-copy">
            One unified workspace for Start Smart founders, creative teams, and
            clients — with role-isolated dashboards and automated Instagram &amp;
            Facebook scheduling.
          </p>

          <div className="quick-section">
            <div className="quick-header">
              <span>Quick role login</span>
              <small>One-click workspace preview</small>
            </div>
            <div
              className="quick-roles"
              role="group"
              aria-label="Quick role login"
            >
              {QUICK_ROLES.map((role) => (
                <button
                  key={role.persona}
                  type="button"
                  className={`quick-role-btn ${role.accent}`}
                  disabled={!!busyRole}
                  onClick={() => handleQuickLogin(role.persona)}
                >
                  <span className="quick-role-icon">{role.icon}</span>
                  <span className="quick-role-body">
                    <span className="quick-role-top">
                      <strong>{role.title}</strong>
                      <span className="quick-role-badge">{role.badge}</span>
                    </span>
                    <span className="quick-role-sub">{role.subtitle}</span>
                    <small>
                      {busyRole === role.persona
                        ? "Signing into workspace…"
                        : role.description}
                    </small>
                  </span>
                  <span className="quick-role-arrow" aria-hidden="true">
                    {busyRole === role.persona ? "…" : "→"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right Frosted Glass Credentials Card */}
        <section className="login card glass-panel">
          <div className="login-card-head">
            <span className="login-kicker">
              {first ? "Initial Setup" : "Workspace Sign In"}
            </span>
            <h2>
              {first
                ? "Create agency administrator"
                : "Sign in with credentials"}
            </h2>
            <p>
              {first
                ? "Set up your primary administrator account or use a quick role login on the left."
                : "Enter your Start Smart username and password to continue."}
            </p>
          </div>

          <form
            onSubmit={async (event) => {
              event.preventDefault();
              setError("");
              try {
                await api(
                  first ? "setup" : "login",
                  Object.fromEntries(new FormData(event.currentTarget)),
                );
                location.reload();
              } catch (e) {
                setError(e.message);
              }
            }}
          >
            <label>
              Username
              <input
                name="name"
                type="text"
                placeholder="e.g. Agency or Maya"
                autoComplete="username"
                required
              />
            </label>
            <label>
              Password{first ? " · 10+ characters" : ""}
              <div className="password-field">
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password"
                  autoComplete={first ? "new-password" : "current-password"}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            {error ? (
              <p id="notice" role="alert" className="login-alert">
                {error}
              </p>
            ) : (
              <p id="notice" role="alert" />
            )}

            <Button disabled={!!busyRole}>
              {first ? "Create account" : "Sign in"}
            </Button>
          </form>

          <div className="login-footer-note">
            <span>JWT HttpOnly Sessions</span>
            <span>·</span>
            <span>Role-Isolated Access</span>
            <span>·</span>
            <span>Meta Auto-Publish</span>
          </div>
        </section>
      </div>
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
