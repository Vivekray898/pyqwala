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
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = "Paper bhejo — bina login ke - PYQwala";
  }, []);

  const fileSizeLabel = file
    ? `${Math.max(0.1, file.size / (1024 * 1024)).toFixed(1)} MB`
    : "";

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
    setDragOver(false);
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
            onChange={(event) => {
              pickFile(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
          <div
            className={`submitDrop${dragOver ? " is-over" : ""}${driveUrl.trim() ? " is-off" : ""}`}
            role="button"
            tabIndex={0}
            aria-label="PDF yahan daalo ya click karke chuno"
            aria-disabled={Boolean(driveUrl.trim())}
            onClick={(event) => {
              if (driveUrl.trim()) return;
              if ((event.target as HTMLElement).closest(".submitDrop_remove")) return;
              fileInput.current?.click();
            }}
            onKeyDown={(event) => {
              if (driveUrl.trim()) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                fileInput.current?.click();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              if (!driveUrl.trim()) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              if (!driveUrl.trim()) pickFile(event.dataTransfer.files?.[0] ?? null);
            }}
          >
            <Icon name="upload" size={26} />
            {file ? (
              <>
                <strong>Chuna gaya: {file.name}</strong>
                <span>{fileSizeLabel}</span>
                <button
                  type="button"
                  className="submitDrop_remove"
                  onClick={(event) => {
                    event.stopPropagation();
                    setFile(null);
                    setError(null);
                  }}
                >
                  <Icon name="close" size={14} />
                  Hatao
                </button>
              </>
            ) : (
              <>
                <strong>PDF yahan daalo ya click karke chuno</strong>
                <span>ya neeche Drive link paste karo</span>
              </>
            )}
          </div>
          <p className="submitBox_hint">Sirf PDF, max 5 MB</p>
        </div>

        {/* 1b. Drive link — full width, same style as the other inputs */}
        <div className="submitField">
          <label htmlFor="submit-drive">Drive link (agar file nahi hai to)</label>
          <input
            id="submit-drive"
            type="url"
            inputMode="url"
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
