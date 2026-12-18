import { useState, useEffect } from "react";
import { connectSignals } from "./signals";
import { Button } from "./Button";

function LoginForm({ first, brand, api }) {
  const [error, setError] = useState("");
  return (
    <div className="login card">
      <div className="contents" dangerouslySetInnerHTML={{ __html: brand }} />
      <h2>
        {first ? "Create agency administrator" : "Sign in to your workspace"}
      </h2>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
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
          <input name="name" type="text" autoComplete="username" required />
        </label>
        <label>
          Password{first ? " · 10+ characters" : ""}
          <input
            name="password"
            type="password"
            autoComplete={first ? "new-password" : "current-password"}
            required
          />
        </label>
        <p id="notice" role="alert">
          {error}
        </p>
        <Button>{first ? "Create account" : "Sign in"}</Button>
      </form>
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
