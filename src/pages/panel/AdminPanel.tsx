import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import { useAuth } from "../../auth/AuthProvider";
import { loadAdminStats } from "../../lib/papers";
import { formatBytes, loadR2Storage, type R2Storage } from "../../lib/submitPaper";
import {
  PanelCard,
  PanelError,
  PanelIntro,
  PanelLoading,
  PanelPage,
  PanelStat,
} from "./paperUi";
import RequestQueue from "./RequestQueue";

export default function AdminPanel() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<{
    total: number;
    pending: number;
    published: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [storage, setStorage] = useState<R2Storage | null>(null);

  useEffect(() => {
    loadAdminStats()
      .then(setStats)
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Stats load nahi hue")
      );
    loadR2Storage().then(setStorage);
  }, []);

  return (
    <PanelPage
      trail={[{ label: "Home", to: "/" }, { label: "Admin" }]}
      back="/"
    >
      <PanelIntro
        icon="shield"
        eyebrow={`Admin · ${profile?.display_name ?? "Admin"}`}
        title="Admin panel"
        lede="Papers, users aur options — sab yahin se. Koi dashboard nahi."
      >
        <div className="panelStats">
          <PanelStat label="Total papers" value={stats?.total ?? 0} />
          <PanelStat label="Pending" value={stats?.pending ?? 0} />
          <PanelStat label="Published" value={stats?.published ?? 0} />
        </div>
      </PanelIntro>

      {error ? (
        <PanelError message={error} />
      ) : !stats ? (
        <PanelLoading label="Admin data load ho raha hai…" />
      ) : (
        <div className="libGrid libGrid--courses panelHub">
          <PanelCard
            to="/admin/papers"
            icon="book"
            title="Papers dekho aur edit karo"
            meta={`${stats.total} papers · ${stats.pending} pending`}
            cta="Papers kholo"
          />
          <PanelCard
            to="/admin/new"
            icon="plus"
            title="Naya paper add karo"
            meta="PDF upload ya Drive link"
            cta="Add karo"
          />
          <PanelCard
            to="/admin/users"
            icon="users"
            title="Users aur roles"
            meta="Moderator ya admin banao"
            cta="Users kholo"
          />
          <PanelCard
            to="/admin/options"
            icon="settings"
            title="Course, year, sem, subject"
            meta="Library ke options add karo"
            cta="Options kholo"
          />
        </div>
      )}

      <RequestQueue />

      {storage && (
        <section className="r2Box" aria-labelledby="r2-title">
          <div className="r2Box_head">
            <h2 id="r2-title">
              <Icon name="grid" size={16} />
              R2 Storage
            </h2>
            <span className={`r2Box_badge${storage.blocked ? " is-full" : ""}`}>
              {storage.blocked ? "File upload band" : "File upload chalu"}
            </span>
          </div>

          <p className="r2Box_usage">
            <strong>
              {formatBytes(storage.usedBytes)} / {formatBytes(storage.capBytes)} used
            </strong>
            <span>
              Bucket {formatBytes(storage.tierBytes)} ka hai · file upload{" "}
              {formatBytes(storage.capBytes)} par band ho jayega
            </span>
          </p>

          <div
            className="r2Box_bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(
              100,
              Math.round((storage.usedBytes / Math.max(1, storage.capBytes)) * 100)
            )}
            aria-label="R2 storage usage"
          >
            <span
              style={{
                width: `${Math.min(
                  100,
                  Math.round((storage.usedBytes / Math.max(1, storage.capBytes)) * 100)
                )}%`,
              }}
            />
          </div>

          <div className="r2Box_counts">
            <span>
              <strong>{storage.pendingFiles}</strong> pending files
            </span>
            <span>
              <strong>{storage.approvedFiles}</strong> approved files
            </span>
            <span>
              <strong>{storage.deletedFiles}</strong> rejected files delete hui
            </span>
          </div>

          {storage.usedBytes / Math.max(1, storage.capBytes) >= 0.8 && (
            <p className="r2Box_warn">
              <Icon name="alert" size={16} />
              Storage 80% bhar gaya hai. File upload band hone wala hai.
            </p>
          )}

          {storage.error && <p className="r2Box_error">{storage.error}</p>}
        </section>
      )}

      <p className="libHint panelHint">
        <Icon name="lock" size={14} />
        Yeh page sirf admin ke liye hai. Baaki sab block hain.
      </p>
      <div className="panelFootLinks">
        <Link to="/" className="button button--ghost">
          <Icon name="home" size={16} />
          Home jao
        </Link>
      </div>
    </PanelPage>
  );
}
