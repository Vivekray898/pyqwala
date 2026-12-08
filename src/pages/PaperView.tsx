import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Icon from "../components/Icon";
import { useAuth } from "../auth/AuthProvider";
import {
  isPlaceholder,
  kindLabel,
  loadPaper,
  loadSavedIds,
  savePaper,
  paperFileUrl,
  statusLabel,
  subjectPath,
  semesterLabel,
  unsavePaper,
  type Paper,
} from "../lib/papers";

function Paths({ paper }: { paper: Paper }) {
  const isPyq = paper.kind === "pyq";
  const root = isPyq ? "/pyqs" : "/syllabus";
  const subjectTo = subjectPath(paper);
  const crumb = [
    { label: "Home", to: "/" },
    { label: isPyq ? "PYQs" : "Syllabus", to: root },
    { label: paper.course, to: `${root}/${paper.course.toLowerCase()}` },
    ...(isPyq && paper.year
      ? [
          {
            label: String(paper.year),
            to: `/pyqs/${paper.course.toLowerCase()}/${paper.year}`,
          },
        ]
      : []),
    {
      label: semesterLabel(paper.semester),
      to: isPyq
        ? `/pyqs/${paper.course.toLowerCase()}/${paper.year}/sem-${paper.semester}`
        : `/syllabus/${paper.course.toLowerCase()}/sem-${paper.semester}`,
    },
    { label: paper.subject, to: subjectTo },
    { label: isPyq ? "Paper" : "Syllabus", to: "#" },
  ];
  return { subjectTo, crumb };
}

/** File papers yahin khulte hain — built-in PDF viewer + download. */
export default function PaperView() {
  const { paperId } = useParams<{ paperId: string }>();
  const { session } = useAuth();
  const [paper, setPaper] = useState<Paper | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError(null);
    setPaper(null);
    setFileUrl(null);
    setFileError(null);

    (async () => {
      try {
        const row = await loadPaper(paperId ?? "");
        if (!alive) return;
        setPaper(row);
        if (!row) {
          setLoading(false);
          return;
        }
        if (row.type === "file") {
          try {
            const url = await paperFileUrl(row);
            if (alive) setFileUrl(url);
          } catch (error) {
            if (alive) {
              setFileError(
                error instanceof Error ? error.message : "PDF link nahi bana"
              );
            }
          }
        }
        if (alive) setLoading(false);
      } catch (error) {
        if (!alive) return;
        setLoadError(
          error instanceof Error ? error.message : "Paper load nahi hua"
        );
        setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [paperId]);

  useEffect(() => {
    if (paper) document.title = `${paper.title} - PYQwala`;
  }, [paper]);

  useEffect(() => {
    if (!session?.user.id || !paper || paper.status !== "published") return;
    loadSavedIds(session.user.id).then((ids) => setSaved(ids.has(paper.id)));
  }, [session?.user.id, paper]);

  if (loading) {
    return (
      <div className="libPage" aria-busy="true">
        <div className="libLoading">
          <span className="libEmpty_icon">
            <Icon name="book" size={26} />
          </span>
          <h1>Paper khul raha hai…</h1>
          <p>PDF ready kar rahe hain.</p>
          <span className="skeleton skeleton--title" />
          <span className="skeleton" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="libPage">
        <div className="libEmpty">
          <span className="libEmpty_icon">
            <Icon name="alert" size={30} />
          </span>
          <h1>Paper load nahi hua</h1>
          <p>{loadError}</p>
          <Link to="/pyqs" className="button button--primary">
            PYQs kholo
          </Link>
        </div>
      </div>
    );
  }

  if (!paper) {
    return (
      <div className="libPage">
        <div className="libEmpty">
          <span className="libEmpty_icon">
            <Icon name="compass" size={30} />
          </span>
          <h1>Yeh paper nahi mila</h1>
          <p>Link purana lag raha hai. Library se phir se kholo.</p>
          <Link to="/pyqs" className="button button--primary">
            PYQs kholo
          </Link>
        </div>
      </div>
    );
  }

  const { subjectTo, crumb } = Paths({ paper });
  const isDrive = paper.type === "drive";
  const isSyllabus = paper.kind === "syllabus";

  async function toggleSaved() {
    const target = paper;
    if (!target || !session?.user.id || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (saved) {
        await unsavePaper(session.user.id, target.id);
        setSaved(false);
      } else {
        await savePaper(session.user.id, target.id);
        setSaved(true);
      }
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Save nahi ho paya"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="libPage">
      <nav className="libCrumbs" aria-label="Breadcrumb">
        {crumb.map((entry, index) => {
          const last = index === crumb.length - 1;
          return (
            <span key={`${entry.to}-${index}`} className="libCrumbs_item">
              {last ? (
                <span aria-current="page">{entry.label}</span>
              ) : (
                <Link to={entry.to}>{entry.label}</Link>
              )}
              {!last && <Icon name="chevron-right" size={13} />}
            </span>
          );
        })}
      </nav>

      <div className="libActions">
        <Link to={subjectTo} className="button button--ghost">
          <Icon name="arrow-left" size={17} />
          Wapas jao
        </Link>
        <Link to="/" className="button button--ghost">
          <Icon name="home" size={17} />
          Home
        </Link>
      </div>

      <header className="libIntro libIntro--paper">
        <span className="eyebrow">
          <Icon name={isDrive ? "external" : "book"} size={16} />
          {paper.course} · {semesterLabel(paper.semester)} · {paper.subject}
        </span>
        <h1>{paper.title}</h1>
        <div className="libTagRow">
          <span className="libTag">{isDrive ? "Google Drive" : "PDF"}</span>
          <span className="libTag">{kindLabel(paper.kind)}</span>
          {paper.status !== "published" && (
            <span className="libTag libTag--warn">{statusLabel(paper.status)}</span>
          )}
          {isPlaceholder(paper.drive_url) && (
            <span className="libTag libTag--warn">PLACEHOLDER link</span>
          )}
          {session && paper.status === "published" && (
            <button
              type="button"
              className={`button button--ghost button--sm libSaveBtn${
                saved ? " is-saved" : ""
              }`}
              onClick={toggleSaved}
              aria-pressed={saved}
              disabled={saving}
            >
              <Icon name="bookmark" size={16} />
              {saving ? "Ruk jao…" : saved ? "Saved hai" : "Save karo"}
            </button>
          )}
        </div>
        {saveError && <p className="libHint">{saveError}</p>}
        {paper.status === "pending" && (
          <p className="libHint">Yeh paper abhi review mein hai.</p>
        )}
      </header>

      {isDrive ? (
        <div className="libOpen">
          {isPlaceholder(paper.drive_url) || !paper.drive_url ? (
            <>
              <p>
                Is {isSyllabus ? "syllabus" : "paper"} ka real Drive link abhi
                add nahi hua. Jald aa jayega.
              </p>
              <p className="libHint">
                Yeh placeholder hai, isliye hum dead link nahi khol rahe.
              </p>
              <Link to={subjectTo} className="button button--primary">
                Wapas subject pe jao
              </Link>
            </>
          ) : (
            <>
              <p>
                Yeh {isSyllabus ? "syllabus" : "paper"} Google Drive par hai.
                Naye tab mein khulega.
              </p>
              <a
                href={paper.drive_url}
                target="_blank"
                rel="noopener noreferrer"
                className="button button--primary button--lg"
              >
                Drive par kholo
                <Icon name="external" size={17} />
              </a>
            </>
          )}
        </div>
      ) : fileError ? (
        <div className="libEmpty">
          <span className="libEmpty_icon">
            <Icon name="alert" size={30} />
          </span>
          <h2>PDF nahi khuli</h2>
          <p>{fileError}</p>
          <Link to={subjectTo} className="button button--primary">
            Wapas subject pe jao
          </Link>
        </div>
      ) : fileUrl ? (
        <>
          <div className="pdfActions">
            <a href={fileUrl} download={paper.title} className="button button--primary">
              Download karo
              <Icon name="arrow-right" size={17} />
            </a>
            <a
              href={fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="button button--ghost"
            >
              Naye tab mein kholo
              <Icon name="external" size={16} />
            </a>
          </div>
          <div className="pdfShell">
            <iframe src={fileUrl} title={paper.title} className="pdfFrame" />
          </div>
          <p className="libHint">
            PDF nahi dikh raha? Upar &ldquo;Naye tab mein kholo&rdquo; pe tap karo.
          </p>
        </>
      ) : (
        <div className="libLoading">
          <h2>PDF ready ho rahi hai…</h2>
          <span className="skeleton" />
        </div>
      )}
    </div>
  );
}
