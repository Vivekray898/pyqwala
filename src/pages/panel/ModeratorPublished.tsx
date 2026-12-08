import { useEffect, useState } from "react";
import Icon from "../../components/Icon";
import {
  flagPaperForAdmin,
  kindLabel,
  loadStaffPublishedPapers,
  semesterMeta,
  setPaperStatus,
  type AdminPaperRow,
} from "../../lib/papers";
import { PanelError, PanelLoading } from "./paperUi";

/**
 * Published papers for moderators. RLS does not let a moderator delete a
 * published paper, so the only actions here are "wapas pending pe bhejo"
 * (unpublish) and the "Admin review" flag for the admin to delete.
 */
export default function ModeratorPublished({
  onChanged,
}: {
  onChanged?: () => void;
}) {
  const [papers, setPapers] = useState<AdminPaperRow[] | null>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let alive = true;
    loadStaffPublishedPapers(search)
      .then((rows) => {
        if (alive) setPapers(rows);
      })
      .catch((cause) => {
        if (alive) {
          setError(cause instanceof Error ? cause.message : "Papers load nahi hue");
        }
      });
    return () => {
      alive = false;
    };
  }, [search]);

  async function act(
    paper: AdminPaperRow,
    action: "unpublish" | "flag" | "unflag"
  ) {
    setBusyId(paper.id);
    setError(null);
    try {
      if (action === "unpublish") {
        await setPaperStatus(paper.id, "pending");
        setPapers((current) => (current ?? []).filter((row) => row.id !== paper.id));
        onChanged?.();
      } else {
        await flagPaperForAdmin(paper.id, action === "flag");
        setPapers((current) =>
          (current ?? []).map((row) =>
            row.id === paper.id
              ? { ...row, needs_admin_review: action === "flag" }
              : row
          )
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Action nahi hua");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="panelSection" aria-labelledby="mod-published-title">
      <div className="panelSection_head">
        <h2 id="mod-published-title">Published papers</h2>
        <span>{papers?.length ?? "…"}</span>
      </div>
      <p className="panelHint">
        Galat publish hua paper? Wapas pending pe bhejo, ya admin ke liye flag karo.
        Published paper delete sirf admin kar sakta hai.
      </p>

      <label className="panelSearch">
        <Icon name="search" size={18} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Published paper dhundo…"
          aria-label="Published papers search karo"
        />
      </label>

      {error && <PanelError message={error} />}
      {!papers ? (
        <PanelLoading label="Papers load ho rahe hain…" />
      ) : papers.length === 0 ? (
        <p className="panelEmptyRow">
          <Icon name="book" size={20} />
          <span>Koi published paper nahi mila.</span>
        </p>
      ) : (
        <div className="panelList">
          {papers.map((paper) => (
            <article className="panelPaper" key={paper.id}>
              <div className="panelPaper_main">
                <div className="panelPaper_tags">
                  <span className="libTag">{kindLabel(paper.kind)}</span>
                  {paper.needs_admin_review && (
                    <span className="libTag libTag--flag">Admin review chahiye</span>
                  )}
                </div>
                <strong>{paper.title}</strong>
                <span className="panelPaper_meta">
                  {paper.course ?? "—"}
                  {paper.year ? ` · ${paper.year}` : ""} ·{" "}
                  {semesterMeta(paper.semester)} ·{" "}
                  {paper.subject ?? "—"}
                </span>
              </div>
              <div className="panelPaperActions">
                <button
                  type="button"
                  className="button button--ghost button--sm"
                  onClick={() => void act(paper, "unpublish")}
                  disabled={busyId === paper.id}
                >
                  <Icon name="chevron-left" size={15} />
                  Wapas pending
                </button>
                {paper.needs_admin_review ? (
                  <button
                    type="button"
                    className="button button--ghost button--sm"
                    onClick={() => void act(paper, "unflag")}
                    disabled={busyId === paper.id}
                  >
                    <Icon name="flag" size={15} />
                    Flag hatao
                  </button>
                ) : (
                  <button
                    type="button"
                    className="button button--ghost button--sm"
                    onClick={() => void act(paper, "flag")}
                    disabled={busyId === paper.id}
                  >
                    <Icon name="flag" size={15} />
                    Admin review chahiye
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
