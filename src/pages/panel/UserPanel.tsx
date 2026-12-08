import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import { useAuth } from "../../auth/AuthProvider";
import {
  kindLabel,
  loadMySubmissions,
  loadRejectionReasons,
  loadSavedPapers,
  semesterMeta,
  unsavePaper,
  type Paper,
  type SavedPaper,
} from "../../lib/papers";
import { withdrawOwnSubmission } from "../../lib/submitPaper";
import {
  PanelError,
  PanelIntro,
  PanelLoading,
  PanelPage,
  PanelStat,
  StatusPill,
} from "./paperUi";

export default function UserPanel() {
  const { session, profile, signOut } = useAuth();
  const [saved, setSaved] = useState<SavedPaper[] | null>(null);
  const [mine, setMine] = useState<Paper[] | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.user.id) return;
    let alive = true;
    Promise.all([
      loadSavedPapers(session.user.id),
      loadMySubmissions(session.user.id),
    ])
      .then(async ([savedRows, myRows]) => {
        if (!alive) return;
        setSaved(savedRows);
        setMine(myRows);
        const rejected = myRows
          .filter((paper) => paper.status === "rejected")
          .map((paper) => paper.id);
        setReasons(await loadRejectionReasons(rejected));
      })
      .catch((cause) => {
        if (!alive) return;
        setError(cause instanceof Error ? cause.message : "Panel load nahi hua");
      });
    return () => {
      alive = false;
    };
  }, [session?.user.id]);

  async function removeSaved(paperId: string) {
    if (!session?.user.id) return;
    setRemoving(paperId);
    try {
      await unsavePaper(session.user.id, paperId);
      setSaved((current) =>
        (current ?? []).filter((row) => row.paper_id !== paperId)
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Hata nahi paya");
    } finally {
      setRemoving(null);
    }
  }

  const pending = mine?.filter((paper) => paper.status === "pending").length ?? 0;

  async function withdraw(paper: Paper) {
    setWithdrawing(paper.id);
    setError(null);
    try {
      await withdrawOwnSubmission(paper.id);
      setMine((current) => (current ?? []).filter((row) => row.id !== paper.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Withdraw nahi hua");
    } finally {
      setWithdrawing(null);
    }
  }

  const myStatusLabel = (status: Paper["status"]) =>
    status === "pending"
      ? "Pending - admin check kar raha hai"
      : status === "published"
        ? "Approved - site pe live hai"
        : "Rejected";

  return (
    <PanelPage
      trail={[{ label: "Home", to: "/" }, { label: "Tumhara panel" }]}
      back="/"
    >
      <PanelIntro
        icon="user"
        eyebrow={`Tumhara panel · ${profile?.display_name ?? "Member"}`}
        title="Tumhare papers"
        lede="Saved papers aur jo tumne bheje hain — sab yahin. Naya paper bhejne ke liye ek button."
      >
        <div className="panelStats">
          <PanelStat label="Saved" value={saved?.length ?? 0} />
          <PanelStat label="Submitted" value={mine?.length ?? 0} />
          <PanelStat label="Pending" value={pending} />
        </div>
        <div className="panelQuickActions">
          <Link to="/panel/submit" className="button button--primary">
            <Icon name="plus" size={17} />
            Naya paper bhejo
          </Link>
          <Link to="/pyqs" className="button button--ghost">
            <Icon name="book" size={17} />
            PYQs kholo
          </Link>
        </div>
      </PanelIntro>

      {error ? (
        <PanelError message={error} />
      ) : !saved || !mine ? (
        <PanelLoading label="Tumhara panel load ho raha hai…" />
      ) : (
        <>
          <section className="panelSection">
            <div className="panelSection_head">
              <h2>Submitted papers</h2>
              <span>{mine.length}</span>
            </div>
            {mine.length === 0 ? (
              <div className="panelEmptyRow">
                <Icon name="send" size={22} />
                <div>
                  <strong>Abhi kuch submit nahi kiya</strong>
                  <span>Pehla paper bhejo, moderator check karega.</span>
                </div>
                <Link to="/panel/submit" className="button button--primary button--sm">
                  Paper bhejo
                </Link>
              </div>
            ) : (
              <div className="panelList">
                {mine.map((paper) => (
                  <article className="panelPaper" key={paper.id}>
                    <div className="panelPaper_main">
                      <div className="panelPaper_tags">
                        <StatusPill
                          status={paper.status}
                          label={myStatusLabel(paper.status)}
                        />
                        <span className="libTag">{kindLabel(paper.kind)}</span>
                        <span className="libTag">
                          {paper.type === "file" ? "PDF" : "Drive"}
                        </span>
                      </div>
                      <strong>{paper.title}</strong>
                      <span className="panelPaper_meta">
                        {paper.course ?? "—"}
                        {paper.year ? ` · ${paper.year}` : ""} ·{" "}
                        {semesterMeta(paper.semester)} · {paper.subject ?? "—"}
                      </span>
                      {paper.status === "rejected" && reasons[paper.id] && (
                        <span className="panelReason">
                          Reason: {reasons[paper.id]}
                        </span>
                      )}
                    </div>
                    <div className="panelPaperActions">
                      <Link
                        to={`/paper/${paper.id}`}
                        className="button button--ghost button--sm"
                      >
                        <Icon name="eye" size={15} />
                        Dekho
                      </Link>
                      {paper.status === "pending" && (
                        <button
                          type="button"
                          className="button button--ghost button--sm panelDanger"
                          onClick={() => void withdraw(paper)}
                          disabled={withdrawing === paper.id}
                        >
                          <Icon name="trash" size={15} />
                          Withdraw
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="panelSection">
            <div className="panelSection_head">
              <h2>Saved papers</h2>
              <span>{saved.length}</span>
            </div>
            {saved.length === 0 ? (
              <div className="panelEmptyRow">
                <Icon name="bookmark" size={22} />
                <div>
                  <strong>Koi paper saved nahi</strong>
                  <span>Paper kholo aur &ldquo;Save karo&rdquo; pe tap karo.</span>
                </div>
                <Link to="/pyqs" className="button button--ghost button--sm">
                  Papers dekho
                </Link>
              </div>
            ) : (
              <div className="panelList">
                {saved.map((row) => {
                  if (!row.paper) return null;
                  return (
                    <article className="panelPaper" key={row.paper_id}>
                      <div className="panelPaper_main">
                        <div className="panelPaper_tags">
                          <span className="libTag">
                            {row.paper.kind === "pyq" ? "PYQ" : "Syllabus"}
                          </span>
                          <span className="libTag">
                            {row.paper.type === "file" ? "PDF" : "Drive"}
                          </span>
                        </div>
                        <strong>{row.paper.title}</strong>
                        <span className="panelPaper_meta">
                          {row.paper.course ?? "—"}
                          {row.paper.year ? ` · ${row.paper.year}` : ""} ·{" "}
                          {semesterMeta(row.paper.semester)} ·{" "}
                          {row.paper.subject ?? "—"}
                        </span>
                      </div>
                      <div className="panelPaperActions">
                        <Link
                          to={`/paper/${row.paper.id}`}
                          className="button button--ghost button--sm"
                        >
                          <Icon name="eye" size={15} />
                          Kholo
                        </Link>
                        <button
                          type="button"
                          className="button button--ghost button--sm"
                          onClick={() => void removeSaved(row.paper_id)}
                          disabled={removing === row.paper_id}
                        >
                          <Icon name="close" size={15} />
                          Hatao
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      <div className="panelFootLinks">
        <Link to="/" className="button button--ghost">
          <Icon name="home" size={16} />
          Home jao
        </Link>
        <button
          type="button"
          className="button button--ghost"
          onClick={() => void signOut()}
        >
          <Icon name="logout" size={16} />
          Logout
        </button>
      </div>
    </PanelPage>
  );
}
