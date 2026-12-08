import { useEffect, useState } from "react";
import Icon from "../../components/Icon";
import { useAuth } from "../../auth/AuthProvider";
import {
  kindLabel,
  loadPendingPapers,
  semesterLabel,
  type AdminPaperRow,
  type PaperKind,
} from "../../lib/papers";
import { moderateSubmission, staffPaperFileUrl } from "../../lib/submitPaper";

type Props = {
  /** Tell the parent a paper left the queue, so counters can update. */
  onDone?: (paper: AdminPaperRow, action: "approve" | "reject" | "delete") => void;
  compact?: boolean;
};

/**
 * "⏳ Approval ke liye pending" — the queue for anonymous submissions.
 * Shared by /moderator and /admin/papers so both see the same cards, the same
 * PYQ/Syllabus filter and the same big Approve / Reject buttons.
 */
export default function PendingSubmissions({ onDone, compact = false }: Props) {
  const { session, loading: authLoading } = useAuth();
  const [kind, setKind] = useState<PaperKind | "all">("all");
  const [papers, setPapers] = useState<AdminPaperRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);

  // Pending rows are staff-only under RLS, so the first fetch must wait for the
  // session to come back from storage — otherwise the queue looks empty.
  useEffect(() => {
    if (authLoading) return;
    if (!session) {
      setPapers([]);
      setTotal(0);
      return;
    }
    let alive = true;
    setPapers(null);
    setError(null);
    loadPendingPapers(0, true, kind === "all" ? undefined : kind)
      .then((page) => {
        if (!alive) return;
        setPapers(page.papers);
        setTotal(page.total);
      })
      .catch((cause) => {
        if (!alive) return;
        setError(cause instanceof Error ? cause.message : "Pending queue load nahi hui");
      });
    return () => {
      alive = false;
    };
  }, [kind, authLoading, session?.user.id]);

  async function loadMore() {
    if (!papers || papers.length >= total || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await loadPendingPapers(
        papers.length,
        false,
        kind === "all" ? undefined : kind
      );
      setPapers((current) => [...(current ?? []), ...page.papers]);
      setTotal(page.total);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Queue load nahi hui");
    } finally {
      setLoadingMore(false);
    }
  }

  function drop(id: string) {
    setPapers((current) => (current ?? []).filter((row) => row.id !== id));
    setTotal((current) => Math.max(0, current - 1));
  }

  async function run(
    paper: AdminPaperRow,
    action: "approve" | "reject" | "delete"
  ) {
    setBusyId(paper.id);
    setError(null);
    try {
      await moderateSubmission(paper.id, action, action === "reject" ? reason : "");
      drop(paper.id);
      setRejectingId(null);
      setReason("");
      onDone?.(paper, action);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Action nahi hua");
    } finally {
      setBusyId(null);
    }
  }

  async function openFile(paper: AdminPaperRow) {
    setError(null);
    try {
      if (paper.type === "drive") {
        window.open(paper.drive_url ?? "", "_blank", "noopener");
        return;
      }
      if (paper.storage_provider === "r2") {
        const url = await staffPaperFileUrl(paper.id);
        window.open(url, "_blank", "noopener");
        return;
      }
      window.open(`/paper/${paper.id}`, "_blank", "noopener");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "PDF nahi khula");
    }
  }

  return (
    <section className="pendingBlock" aria-labelledby="pending-title">
      <div className="pendingBlock_head">
        <h2 id="pending-title">⏳ Approval ke liye pending</h2>
        <span className="pendingBlock_count">{total}</span>
      </div>

      <div className="chipRow pendingBlock_filter">
        <button
          type="button"
          className={`chip${kind === "all" ? " is-active" : ""}`}
          onClick={() => setKind("all")}
        >
          Sab
        </button>
        <button
          type="button"
          className={`chip${kind === "pyq" ? " is-active" : ""}`}
          onClick={() => setKind("pyq")}
        >
          PYQ
        </button>
        <button
          type="button"
          className={`chip${kind === "syllabus" ? " is-active" : ""}`}
          onClick={() => setKind("syllabus")}
        >
          Syllabus
        </button>
        <button
          type="button"
          className={`chip${kind === "notes" ? " is-active" : ""}`}
          onClick={() => setKind("notes")}
        >
          Notes
        </button>
      </div>

      {error && <p className="formError">{error}</p>}

      {!papers ? (
        <p className="pendingBlock_empty">Queue load ho rahi hai…</p>
      ) : papers.length === 0 ? (
        <p className="pendingBlock_empty">
          Abhi kuch pending nahi hai. Naya submission aate hi yahan dikhega.
        </p>
      ) : (
        <div className="pendingList">
          {papers.map((paper) => (
            <article className="pendingCard" key={paper.id}>
              <div className="pendingCard_tags">
                <span className={`pendingKind pendingKind--${paper.kind}`}>
                  {kindLabel(paper.kind)}
                </span>
                <span className="libTag">{paper.type === "file" ? "📄 PDF" : "🔗 Drive"}</span>
                <span className="pendingCard_date">
                  {new Date(paper.created_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>

              <strong className="pendingCard_title">{paper.title}</strong>

              <dl className="pendingCard_meta">
                <div>
                  <dt>Type</dt>
                  <dd>{kindLabel(paper.kind)}</dd>
                </div>
                <div>
                  <dt>Course</dt>
                  <dd>{paper.course}</dd>
                </div>
                {paper.year ? (
                  <div>
                    <dt>Year</dt>
                    <dd>{paper.year}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Semester</dt>
                  <dd>{semesterLabel(paper.semester)}</dd>
                </div>
                <div>
                  <dt>Subject</dt>
                  <dd>{paper.subject}</dd>
                </div>
                <div>
                  <dt>Bheja</dt>
                  <dd>{paper.submitter_name?.trim() || "Anonymous"}</dd>
                </div>
              </dl>

              <div className={`pendingCard_actions${compact ? " is-compact" : ""}`}>
                <button
                  type="button"
                  className="pendingAction pendingAction--view"
                  onClick={() => void openFile(paper)}
                  disabled={busyId === paper.id}
                >
                  <Icon name="eye" size={16} />
                  {paper.type === "file" ? "PDF dekho" : "Link kholo"}
                </button>
                <button
                  type="button"
                  className="pendingAction pendingAction--ok"
                  onClick={() => void run(paper, "approve")}
                  disabled={busyId === paper.id}
                >
                  <Icon name="check" size={16} />
                  ✅ Approve karo
                </button>
                <button
                  type="button"
                  className="pendingAction pendingAction--no"
                  onClick={() => {
                    setRejectingId(rejectingId === paper.id ? null : paper.id);
                    setReason("");
                  }}
                  disabled={busyId === paper.id}
                >
                  <Icon name="close" size={16} />
                  ❌ Reject karo
                </button>
                <button
                  type="button"
                  className="pendingAction pendingAction--del"
                  onClick={() => {
                    if (window.confirm(`"${paper.title}" ko hamesha ke liye delete karna hai?`)) {
                      void run(paper, "delete");
                    }
                  }}
                  disabled={busyId === paper.id}
                >
                  <Icon name="trash" size={16} />
                  Delete
                </button>
              </div>

              {rejectingId === paper.id && (
                <div className="pendingReject">
                  <label className="field">
                    <span className="field_label">Reason (optional, Hinglish)</span>
                    <input
                      className="input"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Jaise: Blurry scan hai, phir se bhejo"
                      maxLength={240}
                      autoFocus
                    />
                  </label>
                  <div className="pendingReject_actions">
                    <button
                      type="button"
                      className="button button--danger"
                      onClick={() => void run(paper, "reject")}
                      disabled={busyId === paper.id}
                    >
                      Reject pakka karo
                    </button>
                    <button
                      type="button"
                      className="button button--ghost"
                      onClick={() => setRejectingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                  <p className="pendingReject_hint">
                    Reject karne pe file R2 se turant delete ho jayegi.
                  </p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {papers && papers.length < total && (
        <div className="panelFootLinks">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => void loadMore()}
            disabled={loadingMore}
          >
            {loadingMore ? "Load ho raha hai…" : "Aur pending papers"}
          </button>
        </div>
      )}
    </section>
  );
}
