import { useState, type FormEvent } from "react";
import { api } from "../api";
import { errorMessage, ErrorBanner } from "./Common";

export function AuthScreen({ onAuthenticated }: { onAuthenticated: () => Promise<void> }) {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "signUp") {
        await api.signUp({ name, email, password });
      } else {
        await api.signIn({ email, password });
      }
      await onAuthenticated();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand-mark">H</div>
        <h1>Honingbee</h1>
        <p className="muted">Honeytoken management platform</p>

        <div className="segmented">
          <button
            type="button"
            className={mode === "signIn" ? "active" : ""}
            onClick={() => {
              setMode("signIn");
              setError(null);
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === "signUp" ? "active" : ""}
            onClick={() => {
              setMode("signUp");
              setError(null);
            }}
          >
            Create account
          </button>
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={(event) => void submit(event)} className="stack">
          {mode === "signUp" && (
            <label className="field">
              <span>Name</span>
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
              />
            </label>
          )}
          <label className="field">
            <span>Email</span>
            <input
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              required
              type="password"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === "signUp" ? "new-password" : "current-password"}
            />
          </label>
          <button className="button button-primary" type="submit" disabled={busy}>
            {busy ? "Please wait…" : mode === "signUp" ? "Create account" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
