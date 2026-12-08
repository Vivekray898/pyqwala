import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Breadcrumbs, { BreadcrumbsBottom } from "../components/Breadcrumbs";
import Avatar from "../components/Avatar";
import Icon from "../components/Icon";
import RolePill from "../components/RolePill";
import { supabase, type Role } from "../lib/supabase";

type StaffRow = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  role: Role;
  created_at: string;
};

const AVATAR_COLORS = ["#4f46e5", "#0f766e", "#b45309", "#6a329f", "#62c46d", "#e06c75"];
const colorFor = (name: string) =>
  AVATAR_COLORS[
    [...name].reduce((hash, ch) => (hash * 31 + ch.charCodeAt(0)) >>> 0, 0) %
    AVATAR_COLORS.length
  ];

const memberSince = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { month: "long", year: "numeric" });

export default function Staff() {
  const trail = [
    { label: "Home", to: "/" },
    { label: "Community team", to: "/staff" },
  ];

  const [rows, setRows] = useState<StaffRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // One query: only real admin/moderator profiles, straight from Supabase.
    (async () => {
      // NOTE: no `banned` filter — guests lack SELECT on that column
      // (column-level grant on profiles), and it would fail the whole query.
      const { data, error: failure } = await supabase
        .from("profiles")
        .select("id,display_name,avatar_url,role,created_at")
        .in("role", ["admin", "moderator"])
        .order("role", { ascending: false })
        .order("created_at", { ascending: true });
      if (!alive) return;
      if (failure) {
        setError(failure.message);
        setRows([]);
        return;
      }
      setRows(data ?? []);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const loading = rows === null;

  return (
    <div className="page">
      <Breadcrumbs trail={trail} />

      <header className="pageHeader">
        <span className="eyebrow">
          <Icon name="shield" size={16} />
          PYQwala team
        </span>
        <h1>Community team</h1>
        <p>
          Students aur abhi pass-out hue log jo yeh library chalate hain.
          Submissions approve karte hain, requests clear karte hain, aur site
          ko saaf-suthra rakhte hain.
        </p>
      </header>

      {loading && (
        <div className="card noticeCard">
          <Icon name="shield" size={22} />
          <div>
            <strong>Team load ho rahi hai…</strong>
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="card noticeCard">
          <Icon name="shield" size={22} />
          <div>
            <strong>Data load nahi hua.</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {!loading && !error && rows.length === 0 && (
        <div className="card noticeCard">
          <Icon name="shield" size={22} />
          <div>
            <strong>Abhi koi team member nahi hai.</strong>
            <p>Admin ya moderator role milte hi profile yahan dikhega.</p>
          </div>
        </div>
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="staffGrid">
          {rows.map((row) => (
            <article className="card staffCard" key={row.id}>
              <Avatar
                name={row.display_name}
                src={row.avatar_url}
                color={colorFor(row.display_name)}
                size={56}
              />
              <div className="staffCard_body">
                <div className="staffCard_name">
                  <h2>{row.display_name}</h2>
                  <RolePill role={row.role} />
                </div>
                <span className="staffCard_since">{memberSince(row.created_at)}{" "}se member</span>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="twoCol twoCol--even">
        <div className="card infoCard">
          <h2>Moderators kya karte hain</h2>
          <ul className="tipsList">
            <li>Naye submissions check karte hain aur approve/reject karte hain.</li>
            <li>Report aaye to personal data aur copyrighted files hata dete hain.</li>
            <li>Requests queue clear rakhte hain — done ya delete, ek tap mein.</li>
            <li>Baar-baar nuksaan karne pe account suspend karte hain, likhe hue reason ke saath.</li>
          </ul>
        </div>
        <div className="card infoCard">
          <h2>Jo ye log nahi karte</h2>
          <ul className="tipsList">
            <li>Tumhari baat se disagree hone pe usse edit nahi karte.</li>
            <li>Private messages ya account credentials nahi padhte.</li>
            <li>Linked post check kiye bina report pe action nahi lete.</li>
          </ul>
          <Link to="/contact" className="textLink">
            Koi concern report karo <Icon name="arrow-right" size={15} />
          </Link>
        </div>
      </div>

      <BreadcrumbsBottom trail={trail} />
    </div>
  );
}
