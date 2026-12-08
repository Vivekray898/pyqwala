import { useEffect, useState } from "react";
import Icon from "../../components/Icon";
import { useAuth } from "../../auth/AuthProvider";
import {
  bulkApprovePapers,
  kindLabel,
  loadAdminStats,
  loadPendingPapers,
  patchPaperMeta,
  semesterMeta,
  type AdminPaperRow,
  type PaperKind,
} from "../../lib/papers";
import { moderateSubmission, staffPaperFileUrl } from "../../lib/submitPaper";

type Props = {
  /** Tell the parent a paper left the queue, so counters can update. */
  onDone?: (paper: AdminPaperRow, action: "approve" | "reject" | "delete") => void;
  compact?: boolean;
  /** Admin-only extra power: tick cards and approve them in one go. */
  allowBulk?: boolean;
};

/**
 * "⏳ Approval ke liye pending" — the queue for anonymous submissions.
 * Shared by /moderator and /admin/papers so both see the same cards, the same
 * PYQ/Syllabus/Notes filter, the same big Approve / Reject buttons, inline
 * metadata edit and title/subject search. Bulk approve is admin-only.
 */
export default function PendingSubmissions({
  onDone,
  compact = false,
  allowBulk = false,
}: Props) {
  const { session, loading: authLoading } = useAuth();
  const [kind, setKind] = useState<PaperKind | "all" | "unsorted">("all");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [papers, setPapers] = useState<AdminPaperRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<{
    pyq: number;
    syllabus: number;
    notes: number;
    unsorted: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    kind: PaperKind | "";
    title: string;
    course: string;
    year: string;
    semester: string;
    subject: string;
  }>({ kind: "", title: "", course: "", year: "", semester: "", subject: "" });
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!session) return;
    let alive = true;
    loadAdminStats()
      .then((stats) => {
        if (!alive) return;
        setCounts({
          pyq: stats.pendingPyq,
          syllabus: stats.pendingSyllabus,
          notes: stats.pendingNotes,
          unsorted: stats.pendingUnsorted,
        });
      })
      .catch(() => {
        /* counts are cosmetic; the queue itself still works */
      });
    return () => {
      alive = false;
    };
  }, [session?.user.id]);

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
    loadPendingPapers(0, true, kind === "all" ? undefined : kind, search)
      .then((page) => {
        if (!alive) return;
        setPapers(page.papers);
        setTotal(page.total);
        setChecked(new Set());
      })
      .catch((cause) => {
        if (!alive) return;
        setError(cause instanceof Error ? cause.message : "Pending queue load nahi hui");
      });
    return () => {
      alive = false;
    };
  }, [kind, search, authLoading, session?.user.id]);

  async function loadMore() {
    if (!papers || papers.length >= total || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await loadPendingPapers(
        papers.length,
        false,
        kind === "all" ? undefined : kind,
        search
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

  function startEdit(paper: AdminPaperRow) {
    setEditingId(paper.id);
    setDraft({
      kind: paper.kind ?? "",
      title: paper.title,
      course: paper.course ?? "",
      year: paper.year ? String(paper.year) : "",
      semester: paper.semester ? String(paper.semester) : "",
      subject: paper.subject ?? "",
    });
  }

  async function saveEdit(paper: AdminPaperRow) {
    setBusyId(paper.id);
    setError(null);
    const next = {
      kind: (draft.kind || paper.kind) as PaperKind,
      title: draft.title.trim(),
      course: draft.course.trim(),
      year: draft.year ? Number(draft.year) : null,
      semester: draft.semester ? Number(draft.semester) : null,
      subject: draft.subject.trim(),
    };
    try {
      await patchPaperMeta(paper.id, next);
      setPapers((current) =>
        (current ?? []).map((row) => (row.id === paper.id ? { ...row, ...next } : row))
      );
      setEditingId(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Edit save nahi hua");
    } finally {
      setBusyId(null);
    }
  }

  function toggleChecked(id: string) {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function approveChecked() {
    const ids = [...checked];
    if (ids.length === 0) return;
    setBulkBusy(true);
    setError(null);
    try {
      await bulkApprovePapers(ids);
      setPapers((current) => (current ?? []).filter((row) => !ids.includes(row.id)));
      setTotal((current) => Math.max(0, current - ids.length));
      setChecked(new Set());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Bulk approve nahi hua");
    } finally {
      setBulkBusy(false);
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

      {counts && (
        <p className="pendingBlock_counts">
          Pending: {counts.pyq} PYQ, {counts.syllabus} Syllabus, {counts.notes} Notes
          {counts.unsorted > 0 ? `, ${counts.unsorted} set nahi kiya` : ""}
        </p>
      )}

      <label className="panelSearch pendingBlock_search">
        <Icon name="search" size={18} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Title ya subject dhundo…"
          aria-label="Pending papers search karo"
        />
      </label>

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
        <button
          type="button"
          className={`chip${kind === "unsorted" ? " is-active" : ""}`}
          onClick={() => setKind("unsorted")}
        >
          Set nahi kiya
        </button>
      </div>

      {allowBulk && papers && papers.length > 0 && (
        <div className="pendingBulk">
          <button
            type="button"
            className="button button--primary button--sm"
            onClick={() => void approveChecked()}
            disabled={bulkBusy || checked.size === 0}
          >
            <Icon name="check" size={15} />
            {checked.size > 0 ? `${checked.size} approve karo` : "Select karo"}
          </button>
        </div>
      )}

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
              {allowBulk && (
                <label className="pendingCard_pick">
                  <input
                    type="checkbox"
                    checked={checked.has(paper.id)}
                    onChange={() => toggleChecked(paper.id)}
                    aria-label={`${paper.title} select karo`}
                  />
                </label>
              )}
              <div className="pendingCard_tags">
                <span
                  className={`pendingKind pendingKind--${paper.kind ?? "unsorted"}`}
                >
                  {kindLabel(paper.kind)}
                </span>
                <span className="libTag">{paper.type === "file" ? "PDF" : "Drive"}</span>
                <span className="pendingCard_date">
                  {new Date(paper.created_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>

              {editingId === paper.id ? (
                <div className="pendingEdit">
                  <div className="field">
                    <span className="field_label">Type</span>
                    <div className="chipRow">
                      {(["pyq", "syllabus", "notes"] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          className={`chip${draft.kind === option ? " is-active" : ""}`}
                          onClick={() => setDraft({ ...draft, kind: option })}
                          aria-pressed={draft.kind === option}
                        >
                          {kindLabel(option)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="field">
                    <span className="field_label">Title</span>
                    <input
                      className="input"
                      value={draft.title}
                      onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                      maxLength={180}
                    />
                  </label>
                  <div className="pendingEdit_row">
                    <label className="field">
                      <span className="field_label">Course</span>
                      <input
                        className="input"
                        value={draft.course}
                        onChange={(event) => setDraft({ ...draft, course: event.target.value })}
                        maxLength={40}
                      />
                    </label>
                    <label className="field">
                      <span className="field_label">Year (blank = syllabus / abhi set nahi)</span>
                      <input
                        className="input"
                        type="number"
                        value={draft.year}
                        onChange={(event) => setDraft({ ...draft, year: event.target.value })}
                        min={2000}
                        max={2100}
                      />
                    </label>
                    <label className="field">
                      <span className="field_label">Semester (1–8)</span>
                      <input
                        className="input"
                        type="number"
                        value={draft.semester}
                        onChange={(event) => setDraft({ ...draft, semester: event.target.value })}
                        min={1}
                        max={8}
                      />
                    </label>
                  </div>
                  <label className="field">
                    <span className="field_label">Subject</span>
                    <input
                      className="input"
                      value={draft.subject}
                      onChange={(event) => setDraft({ ...draft, subject: event.target.value })}
                      maxLength={80}
                    />
                  </label>
                  <div className="pendingReject_actions">
                    <button
                      type="button"
                      className="button button--primary button--sm"
                      onClick={() => void saveEdit(paper)}
                      disabled={busyId === paper.id}
                    >
                      Save karo
                    </button>
                    <button
                      type="button"
                      className="button button--ghost button--sm"
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div>
              <strong className="pendingCard_title">{paper.title}</strong>

              <dl className="pendingCard_meta">
                <div>
                  <dt>Type</dt>
                  <dd>{kindLabel(paper.kind)}</dd>
                </div>
                <div>
                  <dt>Course</dt>
                  <dd>{paper.course ?? "Set nahi hua"}</dd>
                </div>
                {paper.year ? (
                  <div>
                    <dt>Year</dt>
                    <dd>{paper.year}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Semester</dt>
                  <dd>{semesterMeta(paper.semester)}</dd>
                </div>
                <div>
                  <dt>Subject</dt>
                  <dd>{paper.subject ?? "Set nahi hua"}</dd>
                </div>
                <div>
                  <dt>Bheja</dt>
                  <dd>{paper.submitter_name?.trim() || "Anonymous"}</dd>
                </div>
              </dl>
                </div>
              )}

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
                  Approve karo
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
                  Reject karo
                </button>
                {editingId === paper.id ? null : (
                  <button
                    type="button"
                    className="pendingAction pendingAction--edit"
                    onClick={() => startEdit(paper)}
                    disabled={busyId === paper.id}
                  >
                    <Icon name="edit" size={16} />
                    Edit
                  </button>
                )}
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
