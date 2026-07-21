import { useState } from "react";
import { useAuth } from "./auth";

export function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app active">
      <div className="login-wrap">
        <div className="login-logo" aria-hidden="true">&#128214;</div>
        <h1>Logbook Magang</h1>
        <p className="login-sub">FPK Creative</p>
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@email.com" required />
          <label htmlFor="password">Kata Sandi</label>
          <input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="********" required />
          {error && <p className="field-error" style={{ display: "block", textAlign: "center" }}>{error}</p>}
          <button className="btn btn-accent btn-block" type="submit" disabled={loading}>
            {loading ? "Memuat..." : "Masuk"}
          </button>
        </form>
        <p className="login-hint">Gunakan akun sample dari README</p>
      </div>
    </div>
  );
}
