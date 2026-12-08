import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import GoogleButton from "../components/GoogleButton";
import { useAuth } from "../auth/AuthProvider";

export default function Login() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { session, profile, signInWithGoogle } = useAuth();

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search);
    const description =
      hash.get("error_description") ?? query.get("error_description");
    const code = hash.get("error") ?? query.get("error");
    if (code) setError(description ?? `Google login fail hua (${code})`);
  }, []);

  if (session && profile) return <Navigate to="/panel" replace />;

  const google = async () => {
    setBusy(true);
    setError(null);
    const failure = await signInWithGoogle();
    if (failure) setError(failure);
    setBusy(false);
  };

  return (
    <AuthShell>
      <div className="authCard">
        <span className="authEyebrow">Wapas aa gaye!</span>
        <h1>Login karo</h1>
        <p className="authCard_lede">
          Library kholne ke liye login ki zaroorat nahi. Login sirf paper bhejne,
          requests track karne aur saved papers ke liye hai — sab tumhari space
          me wait kar rahe hain.
        </p>

        <GoogleButton label="Google se login karo" busy={busy} onClick={google} />

        {error && <p className="formError">{error}</p>}

        <p className="authFinePrint">
          Aage badhne ka matlab hai ki tum <Link to="/guidelines">community rules</Link>{" "}
          aur <Link to="/privacy">privacy note</Link> se agree karte ho.
        </p>
      </div>
    </AuthShell>
  );
}
