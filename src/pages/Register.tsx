import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import GoogleButton from "../components/GoogleButton";
import Icon from "../components/Icon";
import { useAuth } from "../auth/AuthProvider";

/** Registration is Google-only — the same flow signs existing members in. */
export default function Register() {
  const { session, profile, signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const google = async () => {
    setBusy(true);
    setError(null);
    const failure = await signInWithGoogle();
    if (failure) setError(failure);
    setBusy(false);
  };

  if (session && profile) return <Navigate to="/panel" replace />;

  return (
    <AuthShell>
      <div className="authCard">
        <span className="authEyebrow">Ek minute mein join karo</span>
        <h1>Apna account banao</h1>
        <p className="authCard_lede">
          Google se ek click. Naam aur photo khud aa jayegi, naya password yaad
          rakhne ki tension nahi.
        </p>

        <GoogleButton label="Google se continue karo" busy={busy} onClick={google} />

        {error && <p className="formError">{error}</p>}

        <ul className="authBenefits">
          <li>
            <span className="authBenefitIcon">
              <Icon name="bookmark" size={17} />
            </span>
            <div>
              <strong>Jo kaam ka hai wo save karo</strong>
              <p>Exams se pehle papers save karo aur ek jagah rakho.</p>
            </div>
          </li>
          <li>
            <span className="authBenefitIcon">
              <Icon name="upload" size={17} />
            </span>
            <div>
              <strong>Paper bhejo, request karo</strong>
              <p>Apne submissions track karo aur requests ka status dekho.</p>
            </div>
          </li>
          <li>
            <span className="authBenefitIcon">
              <Icon name="shield" size={17} />
            </span>
            <div>
              <strong>Students khud moderate karte hain</strong>
              <p>Real log submissions aur requests clean rakhte hain.</p>
            </div>
          </li>
        </ul>

        <p className="authSwitch">
          Pehle se ho? <Link to="/login">Login karo</Link>
        </p>

        <p className="authFinePrint">
          Email/password se sign-up band hai. Join karne ka matlab hai ki tum{" "}
          <Link to="/guidelines">community rules</Link> maante ho.
        </p>
      </div>
    </AuthShell>
  );
}
