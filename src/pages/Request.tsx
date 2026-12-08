import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Breadcrumbs from "../components/Breadcrumbs";
import Icon from "../components/Icon";
import { loadPaperMeta, type PaperCatalog } from "../lib/papers";
import { submitRequest, RequestError, type RequestType } from "../lib/requests";

const YEAR_MIN = 2020;
const YEAR_MAX = 2026;

// The subject picker always works, even when the requested material does not
// exist in the catalog yet — that is exactly what a request is for. Common
// NBU subjects are the base; whatever the library already has is merged in.
const BASE_SUBJECTS = [
  "Arabic",
  "Bengali",
  "Botany",
  "Chemistry",
  "Computer Science",
  "Economics",
  "Education",
  "English",
  "Geography",
  "Hindi",
  "History",
  "Home Science",
  "Mathematics",
  "Music",
  "Philosophy",
  "Physical Education",
  "Physics",
  "Political Science",
  "Persian",
  "Sanskrit",
  "Sociology",
  "Statistics",
  "Urdu",
  "Zoology",
];

const TYPE_OPTIONS: { value: RequestType; icon: "book" | "cap" | "pen" | "help"; label: string; sub: string }[] = [
  { value: "pyq", icon: "book", label: "PYQ", sub: "Purana question paper" },
  { value: "syllabus", icon: "cap", label: "Syllabus", sub: "Semester ka syllabus" },
  { value: "notes", icon: "pen", label: "Notes", sub: "Class notes ya study material" },
  { value: "other", icon: "help", label: "Dusra", sub: "Kuch aur jo chahiye" },
];

const COURSE_OPTIONS = [
  { code: "BA", name: "BA" },
  { code: "BSC", name: "BSc" },
  { code: "BCOM", name: "BCom" },
];

export default function Request() {
  const [type, setType] = useState<RequestType | null>(null);
  const [course, setCourse] = useState("");
  const [year, setYear] = useState<number | null>(null);
  const [semester, setSemester] = useState<number | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const [catalog, setCatalog] = useState<PaperCatalog | null>(null);

  useEffect(() => {
    document.title = "Request karo — bina login ke - PYQwala";
  }, []);

  useEffect(() => {
    let alive = true;
    loadPaperMeta()
      .then((meta) => {
        if (!alive) return;
        setCatalog({
          courses: meta.courses,
          years: meta.years,
          semesters: meta.semesters,
          subjects: meta.subjects,
        });
      })
      .catch(() => {
        /* the static subject list still works without the catalog */
      });
  }, []);

  const years = useMemo(
    () => Array.from({ length: YEAR_MAX - YEAR_MIN + 1 }, (_, index) => YEAR_MIN + index),
    []
  );
  const semesters = useMemo(() => [1, 2, 3, 4, 5, 6], []);

  const subjects = useMemo(() => {
    const names = new Set(BASE_SUBJECTS);
    if (catalog) {
      for (const item of catalog.subjects) names.add(item.name);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [catalog]);

  const ready =
    Boolean(type) &&
    message.trim().length >= 3 &&
    (type !== "pyq" || (Boolean(course) && year !== null && semester !== null && Boolean(subject)));

  function chooseType(next: RequestType) {
    setType(next);
    setError(null);
    if (next === "other") {
      setCourse("");
      setYear(null);
      setSemester(null);
      setSubject("");
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!ready || busy || !type) return;
    setBusy(true);
    setError(null);
    try {
      await submitRequest({
        type,
        course: course || null,
        year,
        semester,
        subject: subject || null,
        message: message.trim(),
        name: name.trim(),
        honeypot,
      });
      setSent(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) {
      setError(
        cause instanceof RequestError
          ? cause.message
          : "Kuch galat ho gaya. Thodi der baad try karo."
      );
    } finally {
      setBusy(false);
    }
  }

  const trail = [
    { label: "Home", to: "/" },
    { label: "Request", to: "/request" },
  ];

  if (sent) {
    return (
      <section className="submitPage">
        <Breadcrumbs trail={trail} />
        <div className="submitDone">
          <span className="submitDone_badge">
            <Icon name="check" size={26} />
          </span>
          <h1>Shukriya!</h1>
          <p>
            Tumhari request mil gayi. Admin dekhega aur paper milte hi site pe
            daal dega.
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
              setType(null);
              setCourse("");
              setYear(null);
              setSemester(null);
              setSubject("");
              setMessage("");
              setName("");
            }}
          >
            Ek aur request bhejo
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="submitPage">
      <Breadcrumbs trail={trail} />

      <div className="submitHead">
        <span className="submitHead_kicker">
          <Icon name="help" size={16} />
          Bina login ke
        </span>
        <h1>Request karo</h1>
        <p>
          Paper, syllabus ya notes nahi mila? Yahan likh do — admin dekhega aur
          milte hi site pe daal dega. Koi discussion nahi, seedha request.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Step 1 — kya chahiye */}
        <div className="submitStep">
          <span className="submitStep_no">1</span>
          <h2>Kya chahiye?</h2>
          <div className="submitCards">
            {TYPE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`submitCard${type === option.value ? " is-on" : ""}`}
                onClick={() => chooseType(option.value)}
                aria-pressed={type === option.value}
              >
                <span className="submitCard_icon">
                  <Icon name={option.icon} size={22} />
                </span>
                <span className="submitCard_text">
                  <strong>{option.label}</strong>
                  <span>{option.sub}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Step 2 — kaunsa course / year / sem / subject */}
        {type && type !== "other" && (
          <div className="submitStep">
            <span className="submitStep_no">2</span>
            <h2>Kaunsa course?</h2>
            <div className="submitCards">
              {COURSE_OPTIONS.map((option) => (
                <button
                  key={option.code}
                  type="button"
                  className={`submitCard${course === option.code ? " is-on" : ""}`}
                  onClick={() => {
                    setCourse(option.code);
                    setError(null);
                  }}
                  aria-pressed={course === option.code}
                >
                  <span className="submitCard_icon">
                    <Icon name="cap" size={22} />
                  </span>
                  <span className="submitCard_text">
                    <strong>{option.name}</strong>
                  </span>
                </button>
              ))}
            </div>

            <h2>Kaunsa year? {type !== "pyq" && <span className="submitStep_optional">(optional)</span>}</h2>
            <div className="submitChips submitChips--years">
              {years.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`submitChip${year === item ? " is-on" : ""}`}
                  onClick={() => {
                    setYear(year === item ? null : item);
                    setError(null);
                  }}
                  aria-pressed={year === item}
                >
                  {item}
                </button>
              ))}
            </div>

            <h2>Kaunsa sem?</h2>
            <div className="submitChips">
              {semesters.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`submitChip${semester === item ? " is-on" : ""}`}
                  onClick={() => {
                    setSemester(semester === item ? null : item);
                    setError(null);
                  }}
                  aria-pressed={semester === item}
                >
                  {item}
                  {item === 1 ? "st" : item === 2 ? "nd" : item === 3 ? "rd" : "th"} Sem
                </button>
              ))}
            </div>

            <h2>Kaunsa subject? <span className="submitStep_optional">(optional)</span></h2>
            <div className="submitChips submitChips--subjects">
              {subjects.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`submitChip${subject === item ? " is-on" : ""}`}
                  onClick={() => {
                    setSubject(subject === item ? "" : item);
                    setError(null);
                  }}
                  aria-pressed={subject === item}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 3 — detail + naam */}
        <div className="submitStep">
          <span className="submitStep_no">{type && type !== "other" ? "3" : "2"}</span>
          <h2>Detail me likho</h2>
          <div className="field">
            <textarea
              rows={4}
              value={message}
              maxLength={1000}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Jaise: 5th Sem Education ka 2024 ka paper chahiye"
              aria-label="Detail me likho"
              required
            />
          </div>

          <h2>Tumhara naam <span className="submitStep_optional">(optional hai)</span></h2>
          <div className="field">
            <input
              type="text"
              value={name}
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
              placeholder="Naam nahi dena hai to khali chhodo — Anonymous rahega"
              aria-label="Tumhara naam (optional)"
            />
          </div>

          {/* honeypot — bots fill this, students never see it */}
          <input
            type="text"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hpField"
          />

          {error && (
            <p className="formError" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="button button--primary submitBigButton"
            disabled={!ready || busy}
          >
            <Icon name="check" size={18} />
            {busy ? "Bhej rahe hain…" : "Request bhejo"}
          </button>
          <p className="libHint">
            <Icon name="lock" size={14} />
            Login ki zaroorat nahi. Email, phone ya password kuch nahi maangte.
          </p>
        </div>
      </form>
    </section>
  );
}
