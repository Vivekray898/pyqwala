import type { ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { ROLE_RANK, type Role } from "../lib/supabase";
import Icon from "../components/Icon";

function PanelLoading() {
  return (
    <div className="container">
      <div className="emptyState">
        <div className="emptyState_icon">
          <Icon name="clock" size={24} />
        </div>
        <h1>Ek second…</h1>
        <p>Session check kar rahe hain aur profile load ho rahi hai.</p>
        <div className="skeleton skeleton--title" />
      </div>
    </div>
  );
}

function ProfileUnavailable({ message }: { message: string | null }) {
  const { refreshProfile, signOut } = useAuth();
  return (
    <div className="container">
      <div className="emptyState">
        <div className="emptyState_icon">
          <Icon name="alert" size={24} />
        </div>
        <h1>Profile load nahi hui</h1>
        <p>
          Tum logged in ho, par profile wapas nahi aayi. Zyada tar yeh thodi der
          ka network issue hota hai.
        </p>
        {message && <p className="formError">{message}</p>}
        <div className="emptyState_actions">
          <button
            type="button"
            className="button button--primary"
            onClick={() => void refreshProfile()}
          >
            Phir try karo
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => void signOut()}
          >
            Logout
          </button>
          <Link to="/" className="button button--ghost">
            Home pe wapas jao
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Any signed-in member. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, profile, loading, profileError } = useAuth();
  if (loading) return <PanelLoading />;
  if (!session) return <Navigate to="/login" replace />;
  if (!profile) return <ProfileUnavailable message={profileError} />;
  return <>{children}</>;
}

/** Signed in with at least the given role — otherwise bounced to /panel. */
export function RequireRole({
  min,
  children,
}: {
  min: Role;
  children: ReactNode;
}) {
  const { session, profile, loading, profileError } = useAuth();
  if (loading) return <PanelLoading />;
  if (!session) return <Navigate to="/login" replace />;
  if (!profile) return <ProfileUnavailable message={profileError} />;
  if (ROLE_RANK[profile.role] < ROLE_RANK[min]) {
    return (
      <div className="container">
        <div className="emptyState">
          <div className="emptyState_icon">
            <Icon name="lock" size={24} />
          </div>
          <h1>Yeh page tumhare liye nahi hai</h1>
          <p>
            {min === "admin"
              ? "Yeh section sirf admin ke liye hai. Moderator ya user isse nahi khol sakte."
              : "Yeh section sirf moderator aur admin ke liye hai."}{" "}
            Agar lagta hai ki yeh galti se hai, to admin se baat karo.
          </p>
          <div className="emptyState_actions">
            <Link to="/" className="button button--primary">
              Home pe jao
            </Link>
            <Link to="/panel" className="button button--ghost">
              Mera panel
            </Link>
          </div>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
