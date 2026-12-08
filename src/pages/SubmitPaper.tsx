import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import {
  MAX_SUBMIT_BYTES,
  SubmitError,
  isDriveHost,
  isPdf,
  submitPaper,
  titleFromFileName,
} from "../lib/submitPaper";

type Mode = "file" | "drive";

/**
 * One card, one screen, three fields. The student drops a PDF or pastes a
 * Drive link, writes what the paper is in their own words, and submits.
 * Type (PYQ / Syllabus / Notes) and course / year / semester / subject are
 * set later by a moderator or admin during approval.
 */
export default function SubmitPaperPage() {
  const [file, setFile] = useState<File | null>(null);
  const [driveUrl, setDriveUrl] = useState("");
  const [title, setTitle] = useState("");
  const [name, setName] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = "Paper bhejo — bina login ke - PYQwala";
  }, []);

  // File OR link — never both. A file wins; typing a link drops the file.
  const mode: Mode | null = file
    ? "file"
    : driveUrl.trim() && isDriveHost(driveUrl)
      ? "drive"
      : null;
  const ready = Boolean(mode) && title.trim().length >= 3;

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
    setDriveUrl("");
    if (!title.trim() || title === "Paper") setTitle(titleFromFileName(picked.name));
  }

  function writeLink(value: string) {
    setError(null);
    setDriveUrl(value);
    if (value.trim()) setFile(null);
  }

  async function handleSubmit() {
    if (!ready || busy || !mode) return;
    setBusy(true);
    setError(null);
    setProgress(0);
    try {
      await submitPaper({
        mode,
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

  function reset() {
    setFile(null);
    setDriveUrl("");
    setTitle("");
    setName("");
    setError(null);
    setProgress(0);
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
            Tumhara paper mil gaya. Admin check karke approve karega, uske baad
            site pe dikhega.
          </p>
          <Link to="/" className="submitBigButton">
            <Icon name="home" size={18} />
            Home pe wapas jao
          </Link>
          <button type="button" className="submitLinkButton" onClick={reset}>
            Ek aur paper bhejo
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
        <h1>Paper bhejo — bina login ke</h1>
        <p>
          Login ki zarurat nahi. PDF chuno ya Drive link daalo — admin check
          karke approve karega.
        </p>
      </div>

      <div className="submitSimple">
        {/* 1. File ya link — one box, both options inside it */}
        <div className="submitBox">
          <input
            ref={fileInput}
            id="submit-file"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => pickFile(event.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            className="submitDrop"
            onClick={() => fileInput.current?.click()}
            disabled={Boolean(driveUrl.trim())}
            aria-label="PDF yahan daalo ya click karke chuno"
          >
            <Icon name="upload" size={26} />
            <strong>{file ? file.name : "PDF yahan daalo ya click karke chuno"}</strong>
            {file ? (
              <span>Dusri file chuni ho to phir se click karo</span>
            ) : (
              <span>Ya neeche Drive link paste karo</span>
            )}
          </button>
          <p className="submitBox_hint">Sirf PDF, max 5 MB · ya Drive link paste karo</p>
          <input
            type="url"
            inputMode="url"
            aria-label="Google Drive / OneDrive link paste karo"
            placeholder="Google Drive / OneDrive link paste karo"
            value={driveUrl}
            disabled={Boolean(file)}
            onChange={(event) => writeLink(event.target.value)}
            onBlur={() => {
              if (driveUrl.trim() && !isDriveHost(driveUrl)) {
                setError("Sirf Google Drive ya OneDrive ka link daalo.");
              }
            }}
          />
          {driveUrl.trim() && !isDriveHost(driveUrl) && (
            <p className="submitField_error">Sirf Google Drive ya OneDrive ka link daalo.</p>
          )}
        </div>

        {/* 2. Paper ka detail — one line, user ke shabdon mein */}
        <div className="submitField">
          <label htmlFor="submit-title">Paper ka naam likho</label>
          <input
            id="submit-title"
            type="text"
            placeholder="Jaise: BA 5th Sem English 2025 ka paper"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={180}
          />
          <p className="submitField_hint">
            Course, semester, subject — sab ek line mein likh do. Type admin
            baad mein set karega.
          </p>
        </div>

        {/* 3. Tumhara naam — optional */}
        <div className="submitField">
          <label htmlFor="submit-name">Tumhara naam (optional hai)</label>
          <input
            id="submit-name"
            type="text"
            placeholder="Naam nahi dena hai to khali chhodo — Anonymous rahega"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
          />
        </div>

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

        <div className="submitAction">
          <button
            type="button"
            className="submitBigButton"
            disabled={!ready || busy}
            onClick={handleSubmit}
          >
            {busy ? (
              mode === "file" && progress > 0 ? (
                `Upload ho raha hai… ${progress}%`
              ) : (
                "Bhej rahe hain…"
              )
            ) : (
              <>
                <Icon name="check" size={18} />
                Submit karo
              </>
            )}
          </button>
          <p className="submitAction_note">
            Admin check karega. Approve hone ke baad hi site pe dikhega.
          </p>
        </div>
      </div>
    </section>
  );
}
