import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon, { type IconName } from "../../components/Icon";
import { useAuth } from "../../auth/AuthProvider";
import {
  catalogFor,
  cleanDriveUrl,
  createPaper,
  isPdfFile,
  isPlaceholder,
  kindLabel,
  loadPaperMeta,
  removeStoredFile,
  semesterLabel,
  statusLabel,
  updatePaper,
  uploadPaperFile,
  type Paper,
  type PaperKind,
  type PaperLibraryMeta,
  type PaperStatus,
  type PaperType,
} from "../../lib/papers";

type Crumb = { label: string; to?: string };

type PanelRole = "user" | "admin" | "moderator";

const roleCopy: Record<
  PanelRole,
  { eyebrow: string; title: string; lede: string; back: string }
> = {
  user: {
    eyebrow: "Tumhara panel",
    title: "Paper bhejo",
    lede: "Form bharo. Moderator check karega, phir public pe aa jayega.",
    back: "/panel",
  },
  admin: {
    eyebrow: "Admin panel",
    title: "Paper add karo",
    lede: "Course, year, sem, subject chuno. PDF ya Drive link daalo.",
    back: "/admin/papers",
  },
  moderator: {
    eyebrow: "Moderator panel",
    title: "Paper edit karo",
    lede: "Details theek karo. Approve karne par public pe dikhega.",
    back: "/moderator",
  },
};

export function PanelPage({
  trail,
  back,
  children,
  actions,
}: {
  trail: Crumb[];
  back: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="libPage panelPage">
      <nav className="libCrumbs" aria-label="Breadcrumb">
        {trail.map((crumb, index) => {
          const last = index === trail.length - 1;
          return (
            <span key={`${crumb.label}-${index}`} className="libCrumbs_item">
              {last || !crumb.to ? (
                <span aria-current={last ? "page" : undefined}>{crumb.label}</span>
              ) : (
                <Link to={crumb.to}>{crumb.label}</Link>
              )}
              {!last && <Icon name="chevron-right" size={13} />}
            </span>
          );
        })}
      </nav>
      <div className="libActions">
        <Link to={back} className="button button--ghost">
          <Icon name="arrow-left" size={17} />
          Wapas jao
        </Link>
        <Link to="/" className="button button--ghost">
          <Icon name="home" size={17} />
          Home
        </Link>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function PanelIntro({
  icon,
  eyebrow,
  title,
  lede,
  children,
}: {
  icon: IconName;
  eyebrow: string;
  title: string;
  lede?: string;
  children?: ReactNode;
}) {
  return (
    <header className="libIntro panelIntro">
      <span className="eyebrow">
        <Icon name={icon} size={16} />
        {eyebrow}
      </span>
      <h1>{title}</h1>
      {lede && <p>{lede}</p>}
      {children}
    </header>
  );
}

export function PanelLoading({ label = "Load ho raha hai…" }: { label?: string }) {
  return (
    <div className="libLoading">
      <span className="libEmpty_icon">
        <Icon name="clock" size={26} />
      </span>
      <h1>{label}</h1>
      <p>Ek second.</p>
      <span className="skeleton skeleton--title" />
      <span className="skeleton" />
    </div>
  );
}

export function PanelError({ message }: { message: string }) {
  return (
    <div className="libEmpty">
      <span className="libEmpty_icon">
        <Icon name="alert" size={30} />
      </span>
      <h1>Kuch galat ho gaya</h1>
      <p>{message}</p>
      <button
        type="button"
        className="button button--primary"
        onClick={() => window.location.reload()}
      >
        Phir try karo
      </button>
    </div>
  );
}

export function statusTone(status: PaperStatus): string {
  if (status === "published") return "is-approved";
  if (status === "rejected") return "is-rejected";
  if (status === "pending") return "is-pending";
  return "is-draft";
}

export function StatusPill({
  status,
  label,
}: {
  status: PaperStatus;
  label?: string;
}) {
  return (
    <span className={`panelStatus ${statusTone(status)}`}>
      {label ?? statusLabel(status)}
    </span>
  );
}

export function PanelCard({
  to,
  icon,
  title,
  meta,
  cta,
  onClick,
  disabled,
}: {
  to?: string;
  icon: IconName;
  title: string;
  meta: string;
  cta: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const inner = (
    <>
      <span className="libCard_icon">
        <Icon name={icon} size={24} />
      </span>
      <span className="libCard_body">
        <strong>{title}</strong>
        <span>{meta}</span>
      </span>
      <span className="panelCard_cta">
        {cta}
        <Icon name="arrow-right" size={18} />
      </span>
    </>
  );
  if (to) {
    return (
      <Link to={to} className="libCard libCard--big panelCard">
        {inner}
      </Link>
    );
  }
  return (
    <button
      type="button"
      className="libCard libCard--big panelCard"
      onClick={onClick}
      disabled={disabled}
    >
      {inner}
    </button>
  );
}

export function PanelStat({ label, value }: { label: string; value: number }) {
  return (
    <span className="panelStat">
      <strong>{value}</strong>
      <span>{label}</span>
    </span>
  );
}

// ------------------------------------------------------------
// form primitives
// ------------------------------------------------------------

function Chip({
  active,
  children,
  onClick,
  disabled,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`chip${active ? " is-active" : ""}`}
      onClick={onClick}
      aria-pressed={active}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="field panelField">
      <span className="field_label">{label}</span>
      {children}
      {hint && <span className="field_hint">{hint}</span>}
    </div>
  );
}

// ------------------------------------------------------------
// the one paper form
// ------------------------------------------------------------

export function PaperForm({
  role,
  paper,
}: {
  role: PanelRole;
  paper?: Paper;
}) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [catalog, setCatalog] = useState<PaperLibraryMeta | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [kind, setKind] = useState<PaperKind>(paper?.kind ?? "pyq");
  const [course, setCourse] = useState(paper?.course ?? "BA");
  const [year, setYear] = useState<number | null>(paper?.year ?? 2025);
  const [semester, setSemester] = useState(paper?.semester ?? 5);
  const [subject, setSubject] = useState(paper?.subject ?? "English");
  const [title, setTitle] = useState(paper?.title ?? "");
  const [type, setType] = useState<PaperType>(paper?.type ?? "file");
  const [status, setStatus] = useState<PaperStatus>(
    paper?.status ?? (role === "user" ? "pending" : "published")
  );
  const [driveUrl, setDriveUrl] = useState(paper?.drive_url ?? "");
  const [newFile, setNewFile] = useState<File | null>(null);
  const [customSubject, setCustomSubject] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    loadPaperMeta(true)
      .then((data) => {
        if (!alive) return;
        setCatalog(data);
      })
      .catch((cause) => {
        if (!alive) return;
        setCatalogError(
          cause instanceof Error ? cause.message : "Options load nahi hue"
        );
      });
    return () => {
      alive = false;
    };
  }, []);

  const courses = catalog?.courses ?? [];
  const years = catalog?.years ?? [];
  const semesters = catalog?.semesters ?? [];
  const subjectOptions = useMemo(
    () =>
      catalog
        ? catalogFor(catalog, course, semester)
        : [],
    [catalog, course, semester]
  );

  useEffect(() => {
    if (customSubject || subjectOptions.length === 0) return;
    if (!subjectOptions.some((entry) => entry === subject)) {
      setSubject(subjectOptions[0]);
    }
  }, [subjectOptions, subject, customSubject]);

  useEffect(() => {
    if (role === "user") return;
    if (!paper || paper.kind !== kind) setYear(year ?? years[0]?.year ?? 2025);
    // Only re-default when the kind changes, never while the admin is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const copy = roleCopy[role];
  const isSyllabus = kind === "syllabus";
  const existingFile = paper?.storage_path ?? null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!session?.user.id) {
      setError("Pehle login karo");
      return;
    }
    if (title.trim().length < 3) {
      setError("Paper ka title likho");
      return;
    }
    if (subject.trim().length < 2) {
      setError("Subject likho");
      return;
    }
    if (!isSyllabus && !year) {
      setError("Year chuno");
      return;
    }
    if (courses.length === 0) {
      setError("Pehle course add karo");
      return;
    }

    let nextPath = existingFile;
    let nextDrive: string | null = null;
    if (type === "drive") {
      const clean = cleanDriveUrl(driveUrl);
      if (!clean) {
        setError("Google Drive ya OneDrive ka https link daalo");
        return;
      }
      nextDrive = clean;
      nextPath = null;
    } else if (newFile) {
      if (!isPdfFile(newFile)) {
        setError("Sirf PDF file chuno");
        return;
      }
    } else if (!existingFile) {
      setError("PDF upload karo ya Drive link daalo");
      return;
    }

    setBusy(true);
    try {
      if (type === "file" && newFile) {
        nextPath = await uploadPaperFile(newFile, {
          course,
          year: isSyllabus ? null : year,
          semester,
          subject: subject.trim(),
          kind,
        });
      }

      const draft = {
        course: course.trim(),
        year: isSyllabus ? null : year,
        semester,
        subject: subject.trim(),
        title: title.trim(),
        kind,
        type,
        status: role === "user" ? ("pending" as PaperStatus) : status,
        storagePath: nextPath,
        driveUrl: nextDrive,
      };

      if (paper) {
        await updatePaper(paper.id, draft);
        if (
          paper.storage_path &&
          (paper.storage_path !== nextPath || paper.type !== "file")
        ) {
          await removeStoredFile(paper.storage_path);
        }
      } else {
        await createPaper(draft, session.user.id);
      }

      if (role === "admin") navigate("/admin/papers");
      else if (role === "moderator") navigate("/moderator");
      else navigate("/panel");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Save nahi hua");
      if (type === "file" && newFile && nextPath && nextPath !== existingFile) {
        await removeStoredFile(nextPath);
      }
    } finally {
      setBusy(false);
    }
  }

  if (catalogError) return <PanelError message={catalogError} />;
  if (!catalog) return <PanelLoading label="Options load ho rahe hain…" />;

  const fileLabel = newFile
    ? newFile.name
    : existingFile
      ? "Purani PDF lagi hui hai"
      : "PDF chuno";

  return (
    <form className="panelForm" onSubmit={submit}>
      <div className="panelForm_top">
        <Field label="Yeh kya hai?">
          <div className="chipRow">
            <Chip active={kind === "pyq"} onClick={() => setKind("pyq")}>
              PYQ
            </Chip>
            <Chip active={kind === "syllabus"} onClick={() => setKind("syllabus")}>
              Syllabus
            </Chip>
            <Chip active={kind === "notes"} onClick={() => setKind("notes")}>
              Notes
            </Chip>
          </div>
        </Field>
        {role !== "user" && (
          <Field label="Status">
            <div className="chipRow">
              <Chip
                active={status === "published"}
                onClick={() => setStatus("published")}
              >
                Published
              </Chip>
              <Chip active={status === "pending"} onClick={() => setStatus("pending")}>
                Pending
              </Chip>
              <Chip active={status === "draft"} onClick={() => setStatus("draft")}>
                Draft
              </Chip>
            </div>
          </Field>
        )}
      </div>

      <div className="panelForm_grid">
        <Field label="Course">
          <div className="chipRow">
            {courses.map((entry) => (
              <Chip
                key={entry.code}
                active={course === entry.code}
                onClick={() => {
                  setCourse(entry.code);
                  setCustomSubject(false);
                }}
              >
                {entry.name}
              </Chip>
            ))}
          </div>
        </Field>

        {!isSyllabus && (
          <Field label="Year">
            <div className="chipRow">
              {years.map((entry) => (
                <Chip
                  key={entry.year}
                  active={year === entry.year}
                  onClick={() => setYear(entry.year)}
                >
                  {entry.year}
                </Chip>
              ))}
            </div>
          </Field>
        )}

        <Field label="Semester">
          <div className="chipRow">
            {semesters.map((entry) => (
              <Chip
                key={entry.number}
                active={semester === entry.number}
                onClick={() => {
                  setSemester(entry.number);
                  setCustomSubject(false);
                }}
              >
                {semesterLabel(entry.number)}
              </Chip>
            ))}
          </div>
        </Field>

        <Field
          label="Subject"
          hint={
            customSubject || subjectOptions.length === 0
              ? "Naya subject DB mein apne aap add ho jayega."
              : undefined
          }
        >
          <div className="chipRow">
            {subjectOptions.map((entry) => (
              <Chip
                key={entry}
                active={!customSubject && subject === entry}
                onClick={() => {
                  setSubject(entry);
                  setCustomSubject(false);
                }}
              >
                {entry}
              </Chip>
            ))}
            <button
              type="button"
              className={`chip chip--ghost${
                customSubject || subjectOptions.length === 0 ? " is-active" : ""
              }`}
              onClick={() => {
                setCustomSubject(true);
                setSubject("");
              }}
            >
              <Icon name="plus" size={14} />
              Naya
            </button>
          </div>
          {(customSubject || subjectOptions.length === 0) && (
            <input
              className="input panelInput"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Subject ka naam, jaise English"
              maxLength={80}
            />
          )}
        </Field>
      </div>

      <Field label="Paper ka title">
        <input
          className="input panelInput"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Jaise: English 2025 paper"
          maxLength={180}
        />
      </Field>

      <Field label="Paper kaise khulega?">
        <div className="chipRow">
          <Chip active={type === "file"} onClick={() => setType("file")}>
            <Icon name="book" size={15} />
            PDF upload
          </Chip>
          <Chip active={type === "drive"} onClick={() => setType("drive")}>
            <Icon name="external" size={15} />
            Drive / OneDrive link
          </Chip>
        </div>
      </Field>

      {type === "file" ? (
        <div className="panelDrop">
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            hidden
            onChange={(event) => setNewFile(event.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            className="panelDrop_btn"
            onClick={() => fileRef.current?.click()}
          >
            <Icon name="book" size={24} />
            <strong>{fileLabel}</strong>
            <span>Sirf PDF, 25 MB tak</span>
          </button>
          {existingFile && !newFile && (
            <p className="field_hint">Nayi file chuno to purani replace ho jayegi.</p>
          )}
          {newFile && (
            <button
              type="button"
              className="chip chip--ghost"
              onClick={() => setNewFile(null)}
            >
              File hatao
            </button>
          )}
        </div>
      ) : (
        <Field
          label="Drive / OneDrive link"
          hint="Google Drive ho ya OneDrive — https link paste karo."
        >
          <input
            className="input panelInput"
            type="url"
            value={driveUrl}
            onChange={(event) => setDriveUrl(event.target.value)}
            placeholder="https://drive.google.com/file/d/..."
          />
          {isPlaceholder(driveUrl) && (
            <span className="field_hint">Placeholder link public pe nahi khulega.</span>
          )}
        </Field>
      )}

      {error && <p className="formError">{error}</p>}

      <div className="panelFormActions">
        <button type="submit" className="button button--primary" disabled={busy}>
          {busy
            ? "Save ho raha hai…"
            : role === "user"
              ? "Moderator ko bhejo"
              : "Save karo"}
        </button>
        <Link to={copy.back} className="button button--ghost">
          Cancel karo
        </Link>
      </div>
      <p className="libHint">
        {role === "user"
          ? "Bhejne ke baad status Pending rahega. Approve hone par public pe dikhega."
          : "Save karte hi public library update ho jayegi."}
      </p>
    </form>
  );
}
