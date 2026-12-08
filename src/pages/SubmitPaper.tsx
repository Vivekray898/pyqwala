import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import {
  COURSE_ORDER,
  kindLabel,
  loadPaperMeta,
  semesterLabel,
  semesterNames,
  sortCourses,
  type PaperCatalog,
  type PaperKind,
} from "../lib/papers";
import {
  MAX_SUBMIT_BYTES,
  SubmitError,
  isDriveHost,
  isPdf,
  submitPaper,
  titleFromFileName,
} from "../lib/submitPaper";

type Mode = "file" | "drive";

const YEAR_MIN = 2020;
const YEAR_MAX = 2026;

/**
 * One screen, four taps, no account.
 * Step 1 kind → Step 2 file or link → Step 3 course / year / semester /
 * subject / title → Step 4 name → submit.
 */
export default function SubmitPaperPage() {
  const [kind, setKind] = useState<PaperKind | null>(null);
  const [mode, setMode] = useState<Mode | null>(null);
  const [course, setCourse] = useState("");
  const [year, setYear] = useState<number | null>(null);
  const [semester, setSemester] = useState<number | null>(null);
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [name, setName] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const [catalog, setCatalog] = useState<PaperCatalog | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Paper bhejo — bina login ke - PYQwala";
  }, []);

  useEffect(() => {
    let alive = true;
    loadPaperMeta()
      .then((meta) => {
        if (!alive) return;
        setCatalog({
          courses: sortCourses(meta.courses),
          years: meta.years,
          semesters: meta.semesters,
          subjects: meta.subjects,
        });
      })
      .catch(() => {
        if (alive) setCatalogError("Course list load nahi hui. Page refresh karo.");
      });
    return () => {
      alive = false;
    };
  }, []);

  const courses = useMemo(() => {
    const list = catalog?.courses ?? [];
    const known = COURSE_ORDER.map((code) => list.find((item) => item.code === code)).filter(
      (item): item is { code: string; name: string } => Boolean(item)
    );
    const extra = list.filter(
      (item) => !COURSE_ORDER.includes(item.code as (typeof COURSE_ORDER)[number])
    );
    return [...known, ...extra];
  }, [catalog]);

  // The form always offers the same choices: 2020 → 2026 and 1st → 6th sem.
  const years = useMemo(
    () => Array.from({ length: YEAR_MAX - YEAR_MIN + 1 }, (_, index) => YEAR_MIN + index),
    []
  );
  const semesters = useMemo(() => [1, 2, 3, 4, 5, 6], []);

  const subjects = useMemo(() => {
    if (!catalog || !course || !semester) return [];
    const names = catalog.subjects
      .filter((item) => item.course === course && item.semester === semester)
      .map((item) => item.name);
    return [...new Set(names)].sort((a, b) => a.localeCompare(b));
  }, [catalog, course, semester]);

  const ready =
    Boolean(kind) &&
    Boolean(mode) &&
    Boolean(course) &&
    (kind === "syllabus" || year !== null) &&
    semester !== null &&
    Boolean(subject) &&
    title.trim().length >= 3 &&
    (mode === "file" ? Boolean(file) : isDriveHost(driveUrl));

  const heading =
    kind === "syllabus"
      ? "Syllabus bhejo — bina login ke"
      : kind === "notes"
        ? "Notes bhejo — bina login ke"
        : "PYQ bhejo — bina login ke";

  function chooseKind(next: PaperKind) {
    setKind(next);
    setError(null);
    if (next === "syllabus") setYear(null);
  }

  function chooseMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  function pickFile(picked: File | null) {
    setError(null);
    if (!picked) {
      setFile(null);
      return;
    }
    if (!isPdf(picked)) {
      setFile(null);
      setError("Sirf PDF file upload karo, max 5 MB.");
      return;
    }
    if (picked.size > MAX_SUBMIT_BYTES) {
      setFile(null);
      setError("File 5 MB se bada hai. Chhota PDF banao ya Drive link se bhejo.");
      return;
    }
    setFile(picked);
    if (!title.trim() || title === "Paper") setTitle(titleFromFileName(picked.name));
  }

  async function handleSubmit() {
    if (!ready || busy || !kind || !mode || !course || semester === null) return;
    setBusy(true);
    setError(null);
    setProgress(0);
    try {
      await submitPaper({
        kind,
        mode,
        course,
        year: kind === "syllabus" ? null : year,
        semester,
        subject,
        title: title.trim(),
        submitter: name.trim(),
        driveUrl,
        file,
        honeypot,
        onProgress: setProgress,
      });
      setSent(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) {
      const message =
        cause instanceof SubmitError
          ? cause.message
          : "Kuch galat ho gaya. Thodi der baad try karo.";
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <section className="submitPage">
        <div className="submitDone">
          <span className="submitDone_badge">
            <Icon name="check" size={26} />
          </span>
          <h1>Shukriya!</h1>
          <p>
            {kind === "notes"
              ? "Shukriya! Tumhara note mil gaya. Admin check karke approve karega, uske baad site pe dikhega."
              : "Tumhara paper mil gaya. Admin check karke approve karega, uske baad site pe dikhega."}
          </p>
          <Link to="/" className="submitBigButton">
            <Icon name="home" size={18} />
            Home pe wapas jao
          </Link>
          <button
            type="button"
            className="submitLinkButton"
            onClick={() => {
              setSent(false);
              setKind(null);
              setMode(null);
              setCourse("");
              setYear(null);
              setSemester(null);
              setSubject("");
              setTitle("");
              setDriveUrl("");
              setFile(null);
            }}
          >
            Ek aur {kind === "notes" ? "note" : "paper"} bhejo
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="submitPage">
      <div className="submitHead">
        <span className="submitHead_kicker">
          <Icon name="cap" size={16} />
          Bina login ke
        </span>
        <h1>{heading}</h1>
        <p>
          Login ki zarurat nahi. PDF chuno ya Drive link daalo — admin check karke
          approve karega.
        </p>
      </div>

      {/* Step 1 — PYQ ya Syllabus */}
      <div className="submitStep">
        <span className="submitStep_no">1</span>
        <h2>Kya bhejna hai?</h2>
        <div className="submitCards">
          <button
            type="button"
            className={`submitCard${kind === "pyq" ? " is-on" : ""}`}
            onClick={() => chooseKind("pyq")}
            aria-pressed={kind === "pyq"}
          >
            <span className="submitCard_icon">
              <Icon name="book" size={22} />
            </span>
            <span className="submitCard_text">
              <strong>PYQ</strong>
              <span>Purana question paper</span>
            </span>
          </button>
          <button
            type="button"
            className={`submitCard${kind === "syllabus" ? " is-on" : ""}`}
            onClick={() => chooseKind("syllabus")}
            aria-pressed={kind === "syllabus"}
          >
            <span className="submitCard_icon">
              <Icon name="cap" size={22} />
            </span>
            <span className="submitCard_text">
              <strong>Syllabus</strong>
              <span>Semester ka syllabus</span>
            </span>
          </button>
          <button
            type="button"
            className={`submitCard${kind === "notes" ? " is-on" : ""}`}
            onClick={() => chooseKind("notes")}
            aria-pressed={kind === "notes"}
          >
            <span className="submitCard_icon">
              <Icon name="pen" size={22} />
            </span>
            <span className="submitCard_text">
              <strong>Notes</strong>
              <span>Class notes ya study material</span>
            </span>
          </button>
        </div>
      </div>

      {kind && (
        <div className="submitStep">
          <span className="submitStep_no">2</span>
          <h2>Kaise bhejoge?</h2>
          <div className="submitCards">
            <button
              type="button"
              className={`submitCard${mode === "file" ? " is-on" : ""}`}
              onClick={() => chooseMode("file")}
              aria-pressed={mode === "file"}
            >
              <span className="submitCard_icon">
                <Icon name="upload" size={22} />
              </span>
              <span className="submitCard_text">
                <strong>PDF upload</strong>
                <span>Max 5 MB · phone se bhi</span>
              </span>
            </button>
            <button
              type="button"
              className={`submitCard${mode === "drive" ? " is-on" : ""}`}
              onClick={() => chooseMode("drive")}
              aria-pressed={mode === "drive"}
            >
              <span className="submitCard_icon">
              <Icon name="link" size={22} />
            </span>
              <span className="submitCard_text">
                <strong>Drive link</strong>
                <span>Google Drive ya OneDrive</span>
              </span>
            </button>
          </div>

          {mode === "file" && (
            <div className="submitFile">
              <input
                ref={fileInput}
                id="submit-file"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(event) => pickFile(event.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                className="submitFile_pick"
                onClick={() => fileInput.current?.click()}
              >
                {file ? file.name : "PDF chuno"}
              </button>
              <p className="submitFile_hint">
                Sirf PDF, max 5 MB. Naam se title khud bhar jayega.
              </p>
            </div>
          )}

          {mode === "drive" && (
            <div className="submitField">
              <label htmlFor="submit-drive">Drive ya OneDrive link</label>
              <input
                id="submit-drive"
                type="url"
                inputMode="url"
                placeholder="https://drive.google.com/file/d/..."
                value={driveUrl}
                onChange={(event) => setDriveUrl(event.target.value)}
                onBlur={() => {
                  if (driveUrl.trim() && !isDriveHost(driveUrl)) {
                    setError("Sirf Google Drive ya OneDrive ka link daalo.");
                  }
                }}
              />
              {driveUrl.trim() && !isDriveHost(driveUrl) && (
                <p className="submitField_error">
                  Sirf Google Drive ya OneDrive ka link daalo.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {kind && mode && (
        <div className="submitStep">
          <span className="submitStep_no">3</span>
          <h2>{kind === "notes" ? "Note ka detail" : "Paper ka detail"}</h2>

          <div className="submitField">
            <label>Course</label>
            <div className="submitChips">
              {courses.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  className={`submitChip${course === item.code ? " is-on" : ""}`}
                  onClick={() => {
                    setCourse(item.code);
                    setSemester(null);
                    setSubject("");
                    setError(null);
                  }}
                  aria-pressed={course === item.code}
                >
                  {item.name || item.code}
                </button>
              ))}
            </div>
            {courses.length === 0 && (
              <p className="submitField_hint">
                {catalogError ?? "Course list load ho rahi hai…"}
              </p>
            )}
          </div>

          {kind !== "syllabus" && (
            <div className="submitField">
              <label>Year</label>
              <div className="submitChips submitChips--years">
                {years.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`submitChip${year === item ? " is-on" : ""}`}
                    onClick={() => setYear(item)}
                    aria-pressed={year === item}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="submitField">
            <label>Semester</label>
            <div className="submitChips">
              {semesters.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`submitChip${semester === item ? " is-on" : ""}`}
                  onClick={() => {
                    setSemester(item);
                    setSubject("");
                    setError(null);
                  }}
                  aria-pressed={semester === item}
                >
                  {semesterLabel(item).replace(" Sem", "")}
                </button>
              ))}
            </div>
          </div>

          <div className="submitField">
            <label htmlFor="submit-subject">Subject</label>
            {course && semester ? (
              subjects.length > 0 ? (
                <div className="submitChips submitChips--subjects">
                  {subjects.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`submitChip${subject === item ? " is-on" : ""}`}
                      onClick={() => {
                        setSubject(item);
                        if (!title.trim()) {
                          setTitle(
                            `${item} · ${kindLabel(kind)} · ${semesterNames[semester - 1] ?? ""}`.trim()
                          );
                        }
                      }}
                      aria-pressed={subject === item}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  id="submit-subject"
                  type="text"
                  placeholder="Subject ka naam likho"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  maxLength={80}
                />
              )
            ) : (
              <p className="submitField_hint">Pehle course aur semester chuno.</p>
            )}
          </div>

          <div className="submitField">
            <label htmlFor="submit-title">
              {kind === "notes" ? "Note ka title" : "Paper ka title"}
            </label>
            <input
              id="submit-title"
              type="text"
              placeholder="Jaise: English 5th Sem 2023"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={180}
            />
            <p className="submitField_hint">
              File ke naam se apne aap bhara hai. Badalna ho to badal do.
            </p>
          </div>
        </div>
      )}

      {kind && mode && course && semester !== null && subject && (
        <div className="submitStep">
          <span className="submitStep_no">4</span>
          <h2>Tumhara naam (optional)</h2>
          <div className="submitField">
            <input
              id="submit-name"
              type="text"
              placeholder="Khaali chhodo to Anonymous"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={60}
            />
            <p className="submitField_hint">Naam chhodo to “Anonymous” likha jayega.</p>
          </div>
        </div>
      )}

      {/* Honeypot — hidden from people, tempting for bots. */}
      <div className="submitTrap" aria-hidden="true">
        <label htmlFor="submit-website">Website</label>
        <input
          id="submit-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
        />
      </div>

      {error && (
        <p className="submitError" role="alert">
          {error}
        </p>
      )}

      {kind && mode && (
        <div className="submitAction">
          <button
            type="button"
            className="submitBigButton"
            disabled={!ready || busy}
            onClick={handleSubmit}
          >
            {busy
              ? mode === "file" && progress > 0
                ? `Upload ho raha hai… ${progress}%`
                : "Bhej rahe hain…"
              : "Submit karo"}
          </button>
          <p className="submitAction_note">
            Admin check karega. Approve hone ke baad hi site pe dikhega.
          </p>
        </div>
      )}
    </section>
  );
}
