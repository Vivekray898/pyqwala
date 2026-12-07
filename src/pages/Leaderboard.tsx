import { useEffect, useState } from "react";
import Breadcrumbs, { BreadcrumbsBottom } from "../components/Breadcrumbs";
import Avatar from "../components/Avatar";
import Icon from "../components/Icon";
import { supabase, type Role } from "../lib/supabase";

type CountBucket = { count: number };

type LeaderRow = {
  id: string;
  display_name: string;
  role: Role;
  created_at: string;
  topics: CountBucket[];
  replies: CountBucket[];
  papers: CountBucket[];
};

type Entry = {
  id: string;
  name: string;
  role: Role;
  threads: number;
  replies: number;
  papers: number;
};

const MEDALS = ["1", "2", "3"];

const AVATAR_COLORS = ["#4f46e5", "#0f766e", "#b45309", "#6a329f", "#62c46d", "#e06c75"];
const colorFor = (name: string) =>
  AVATAR_COLORS[
    [...name].reduce((hash, ch) => (hash * 31 + ch.charCodeAt(0)) >>> 0, 0) %
    AVATAR_COLORS.length
  ];

const countOf = (buckets?: CountBucket[]) => buckets?.[0]?.count ?? 0;

const roleLabel = (role: Role) =>
  role === "admin" ? "Admin" : role === "moderator" ? "Moderator" : "Member";

export default function Leaderboard() {
  const trail = [
    { label: "Home", to: "/" },
    { label: "Leaderboard", to: "/leaderboard" },
  ];

  const [rows, setRows] = useState<Entry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // One query: profiles with server-side counts of real activity.
    (async () => {
      // NOTE: no `banned` filter here — guests only have column-level SELECT
      // on (id, display_name, avatar_url, role, created_at), and referencing
      // `banned` would fail the whole query for logged-out visitors.
      const { data, error: failure } = await supabase
        .from("profiles")
        .select(
          "id,display_name,role,created_at,topics!topics_author_id_fkey(count),replies!replies_author_id_fkey(count),papers!papers_created_by_fkey(count)",
        )
        .order("created_at", { ascending: true });
      if (!alive) return;
      if (failure) {
        setError(failure.message);
        setRows([]);
        return;
      }
      const ranked = ((data ?? []) as LeaderRow[])
        .map((row) => ({
          id: row.id,
          name: row.display_name,
          role: row.role,
          threads: countOf(row.topics),
          replies: countOf(row.replies),
          papers: countOf(row.papers),
        }))
        .map((entry) => ({
          ...entry,
          total: entry.threads + entry.replies + entry.papers,
        }))
        .sort(
          (a, b) =>
            b.total - a.total ||
            b.replies - a.replies ||
            b.threads - a.threads ||
            a.name.localeCompare(b.name),
        )
        // Only members with real activity belong on a leaderboard.
        .filter((entry) => entry.total > 0);
      setRows(ranked);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const top = (rows ?? []).slice(0, 3);
  const rest = (rows ?? []).slice(3);
  const loading = rows === null;

  return (
    <div className="page">
      <Breadcrumbs trail={trail} />

      <header className="pageHeader">
        <span className="eyebrow">
          <Icon name="spark" size={16} />
          Is semester ka
        </span>
        <h1>Sabse zyada help karne wale</h1>
        <p>
          Threads, replies aur approved papers ke real count se rank. Koi prize
          nahi — bas thank you.
        </p>
      </header>

      {loading && (
        <div className="card noticeCard">
          <Icon name="spark" size={22} />
          <div>
            <strong>Leaderboard load ho raha hai…</strong>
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

      {!loading && !error && top.length === 0 && (
        <div className="card noticeCard">
          <Icon name="spark" size={22} />
          <div>
            <strong>Abhi koi top member nahi hai.</strong>
            <p>
              Jaise hi koi thread shuru karega, reply dega ya paper approve
              hoga, leaderboard yahan dikhega.
            </p>
          </div>
        </div>
      )}

      {!loading && !error && top.length > 0 && (
        <>
          <div className="podium">
            {top.map((entry, index) => (
              <div className={`card podiumCard podiumCard--${index + 1}`} key={entry.id}>
                <span className="podiumRank">{MEDALS[index]}</span>
                <Avatar name={entry.name} color={colorFor(entry.name)} size={64} />
                <h2>{entry.name}</h2>
                <span className="podiumRole">{roleLabel(entry.role)}</span>
                <div className="podiumStats">
                  <div>
                    <strong>{entry.threads}</strong>
                    <span>threads</span>
                  </div>
                  <div>
                    <strong>{entry.replies.toLocaleString()}</strong>
                    <span>replies</span>
                  </div>
                  <div>
                    <strong>{entry.papers}</strong>
                    <span>papers</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="card leaderTable">
            <div className="leaderRow leaderRow--head">
              <span>Rank</span>
              <span>Member</span>
              <span>Threads</span>
              <span>Replies</span>
              <span>Papers</span>
            </div>
            {rest.map((entry, index) => (
              <div className="leaderRow" key={entry.id}>
                <span className="leaderRank">{index + 4}</span>
                <span className="leaderMember">
                  <Avatar name={entry.name} color={colorFor(entry.name)} size={32} />
                  <strong>{entry.name}</strong>
                </span>
                <span>{entry.threads}</span>
                <span>{entry.replies.toLocaleString()}</span>
                <span>{entry.papers}</span>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="noticeCard">
        <Icon name="heart" size={22} />
        <div>
          <strong>Yahan sirf real data dikhta hai.</strong>
          <p>
            Ranks seedha Supabase ke real counts se aate hain — threads, replies
            aur approved papers. Koi fake number nahi.
          </p>
        </div>
      </div>

      <BreadcrumbsBottom trail={trail} />
    </div>
  );
}
