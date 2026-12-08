import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { ROLE_RANK } from "../lib/supabase";
import Avatar from "./Avatar";
import Icon from "./Icon";
import RolePill from "./RolePill";

export default function UserMenu() {
  const { session, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!session || !profile) return null;

  const isMod = ROLE_RANK[profile.role] >= ROLE_RANK.moderator;
  const isAdmin = profile.role === "admin";

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <div className="userMenu" ref={root}>
      <button
        type="button"
        className="userMenu_trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${profile.display_name} ka account menu`}
        onClick={() => setOpen((value) => !value)}
      >
        {profile.avatar_url ? (
          <img className="avatar avatar--32" src={profile.avatar_url} alt="" />
        ) : (
          <Avatar name={profile.display_name} color="#4f46e5" size={32} />
        )}
        <span className="userMenu_name">{profile.display_name}</span>
        <Icon name="chevron-down" size={16} className="userMenu_chevron" />
      </button>

      {open && (
        <div className="userMenu_panel" role="menu">
          <div className="userMenu_head">
            {profile.avatar_url ? (
              <img className="avatar avatar--38" src={profile.avatar_url} alt="" />
            ) : (
              <Avatar name={profile.display_name} color="#4f46e5" size={38} />
            )}
            <div className="userMenu_identity">
              <strong>{profile.display_name}</strong>
              <small>{session.user.email}</small>
            </div>
            <RolePill role={profile.role} />
          </div>

          {profile.banned && (
            <div className="userMenu_notice">
              <Icon name="alert" size={16} />
              Tumhara account suspend hai.
            </div>
          )}

          <Link to="/panel" role="menuitem">
            <Icon name="user" size={18} />
            Tumhari space
          </Link>
          <Link to="/request" role="menuitem">
            <Icon name="help" size={18} />
            Request karo
          </Link>

          {isMod && (
            <>
              <div className="userMenu_sep" />
              <Link to="/moderator" role="menuitem">
                <Icon name="shield" size={18} />
                Moderation queue
              </Link>
            </>
          )}
          {isAdmin && (
            <Link to="/admin" role="menuitem">
              <Icon name="settings" size={18} />
              Admin panel
            </Link>
          )}

          <div className="userMenu_sep" />
          <button
            type="button"
            role="menuitem"
            className="userMenu_signout"
            onClick={handleSignOut}
          >
            <Icon name="logout" size={18} />
            Logout karo
          </button>
        </div>
      )}
    </div>
  );
}
