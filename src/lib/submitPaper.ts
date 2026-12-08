/**
 * Anonymous paper / syllabus submissions — browser side.
 *
 * Nothing here needs an account. A file goes straight from the browser to
 * Cloudflare R2 through a short-lived presigned URL, so the 5 MB PDF never
 * travels through the app server. The row itself is written by /api/submit/*
 * as pending, and stays invisible until a moderator approves it.
 */

import { supabase } from "./supabase";
import type { PaperKind } from "./papers";

export const MAX_SUBMIT_BYTES = 5 * 1024 * 1024;
export const DRIVE_HOSTS = ["drive.google.com", "docs.google.com", "1drv.ms", "onedrive.live.com"];

const DEVICE_KEY = "pyqwala.device.id";

export class SubmitError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

/** A random, anonymous id for this browser — no fingerprinting, no IP. */
export function deviceId(): string {
  if (typeof window === "undefined") return "";
  try {
    const saved = window.localStorage.getItem(DEVICE_KEY);
    if (saved && saved.length >= 8) return saved;
    const fresh =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    window.localStorage.setItem(DEVICE_KEY, fresh);
    return fresh;
  } catch {
    return `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
}

export function isDriveHost(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && DRIVE_HOSTS.includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function isPdf(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

/** SHA-256 of the file, used to reject the same PDF twice. */
export async function fileFingerprint(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** "English 5th sem.pdf" → "English 5th Sem" (editable afterwards). */
export function titleFromFileName(name: string): string {
  const base = name.replace(/\.pdf$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
  return base.slice(0, 120) || "Paper";
}

export type SubmitInput = {
  // Simple submit — type and taxonomy are sorted by staff at approval time.
  kind?: PaperKind | null;
  mode: "file" | "drive";
  course?: string;
  year?: number | null;
  semester?: number | null;
  subject?: string;
  title: string;
  submitter: string;
  driveUrl?: string;
  file?: File | null;
  honeypot?: string;
  onProgress?: (percent: number) => void;
};

type ApiFailure = { ok?: false; error?: string; message?: string };

async function readFailure(response: Response): Promise<SubmitError> {
  let body: ApiFailure | null = null;
  try {
    body = (await response.json()) as ApiFailure;
  } catch {
    body = null;
  }
  const code = typeof body?.error === "string" ? body.error : "unknown";
  const message =
    typeof body?.message === "string" && body.message
      ? body.message
      : "Kuch galat ho gaya. Thodi der baad try karo.";
  return new SubmitError(code, message);
}

async function api(path: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await readFailure(response);
  return (await response.json()) as Record<string, unknown>;
}

function uploadWithProgress(
  url: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url, true);
    request.setRequestHeader("content-type", "application/pdf");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new SubmitError("upload_failed", "Upload fail ho gaya. Phir se try karo."));
    };
    request.onerror = () =>
      reject(new SubmitError("upload_failed", "Upload fail ho gaya. Phir se try karo."));
    request.onabort = () =>
      reject(new SubmitError("upload_failed", "Upload ruk gaya. Phir se try karo."));
    request.send(file);
  });
}

/**
 * Prepare → (upload to R2) → create. One call from the page, three steps here.
 * Returns the new pending paper id (null for the honeypot silent drop).
 */
export async function submitPaper(input: SubmitInput): Promise<{ id: string | null }> {
  const file = input.file ?? null;
  if (input.mode === "file") {
    if (!file) throw new SubmitError("no_file", "Pehle PDF chuno.");
    if (!isPdf(file)) throw new SubmitError("not_pdf", "Sirf PDF file upload karo, max 5 MB.");
    if (file.size > MAX_SUBMIT_BYTES) {
      throw new SubmitError(
        "file_size",
        "File 5 MB se bada hai. Chhota PDF banao ya Drive link se bhejo."
      );
    }
  }

  const base: Record<string, unknown> = {
    kind: input.kind ?? null,
    mode: input.mode,
    course: input.course ?? "",
    year: input.kind === "syllabus" ? null : (input.year ?? null),
    semester: input.semester ?? null,
    subject: input.subject ?? "",
    title: input.title,
    submitter: input.submitter,
    driveUrl: input.mode === "drive" ? (input.driveUrl ?? "") : "",
    deviceId: deviceId(),
    honeypot: input.honeypot ?? "",
  };

  if (input.mode === "drive") {
    if (!isDriveHost(input.driveUrl ?? "")) {
      throw new SubmitError("bad_link", "Sirf Google Drive ya OneDrive ka link daalo.");
    }
    const done = await api("/api/submit/prepare", base);
    if (done.skip) return { id: null };
    const created = await api("/api/submit/create", base);
    return { id: typeof created.id === "string" ? created.id : null };
  }

  const fingerprint = await fileFingerprint(file as File);
  const prepared = await api("/api/submit/prepare", {
    ...base,
    fileHash: fingerprint,
    fileSize: (file as File).size,
    fileName: (file as File).name,
  });
  if (prepared.skip) return { id: null };

  const uploadUrl = typeof prepared.uploadUrl === "string" ? prepared.uploadUrl : "";
  const key = typeof prepared.key === "string" ? prepared.key : "";
  if (!uploadUrl || !key) throw new SubmitError("no_upload", "Upload link nahi bana. Phir se try karo.");

  await uploadWithProgress(uploadUrl, file as File, input.onProgress);

  const created = await api("/api/submit/create", {
    ...base,
    key,
    fileHash: fingerprint,
    fileSize: (file as File).size,
    fileName: (file as File).name,
  });
  return { id: typeof created.id === "string" ? created.id : null };
}

// ------------------------------------------------------------
// staff side
// ------------------------------------------------------------

export type R2Storage = {
  usedBytes: number;
  capBytes: number;
  tierBytes: number;
  pendingFiles: number;
  approvedFiles: number;
  deletedFiles: number;
  blocked: boolean;
  error?: string;
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  return `${Math.max(1, Math.round(bytes / (1024 * 1024)))} MB`;
}

async function staffToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}

export async function loadR2Storage(): Promise<R2Storage> {
  try {
    const token = await staffToken();
    const response = await fetch("/api/staff/storage", {
      headers: token ? { authorization: `Bearer ${token}` } : {},
      cache: "no-store",
    });
    if (!response.ok) {
      const failure = await readFailure(response);
      return {
        usedBytes: 0,
        capBytes: 8 * 1024 * 1024 * 1024,
        tierBytes: 10 * 1024 * 1024 * 1024,
        pendingFiles: 0,
        approvedFiles: 0,
        deletedFiles: 0,
        blocked: false,
        error: failure.message,
      };
    }
    const body = (await response.json()) as Partial<R2Storage> & { ok?: boolean };
    return {
      usedBytes: Number(body.usedBytes ?? 0),
      capBytes: Number(body.capBytes ?? 8 * 1024 * 1024 * 1024),
      tierBytes: Number(body.tierBytes ?? 10 * 1024 * 1024 * 1024),
      pendingFiles: Number(body.pendingFiles ?? 0),
      approvedFiles: Number(body.approvedFiles ?? 0),
      deletedFiles: Number(body.deletedFiles ?? 0),
      blocked: Boolean(body.blocked),
    };
  } catch {
    return {
      usedBytes: 0,
      capBytes: 8 * 1024 * 1024 * 1024,
      tierBytes: 10 * 1024 * 1024 * 1024,
      pendingFiles: 0,
      approvedFiles: 0,
      deletedFiles: 0,
      blocked: false,
      error: "Storage stats nahi mile.",
    };
  }
}

export async function moderateSubmission(
  paperId: string,
  action: "approve" | "reject" | "delete",
  reason?: string
): Promise<void> {
  const token = await staffToken();
  const response = await fetch("/api/staff/moderate", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ paperId, action, reason: reason ?? "" }),
  });
  if (!response.ok) throw await readFailure(response);
}

/** A logged-in user withdraws their OWN pending submission. */
export async function withdrawOwnSubmission(paperId: string): Promise<void> {
  const token = await staffToken();
  const response = await fetch("/api/paper/withdraw", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ paperId }),
  });
  if (!response.ok) throw await readFailure(response);
}

/** A 15-minute link to a pending PDF, for staff eyes only. */
export async function staffPaperFileUrl(paperId: string): Promise<string> {
  const token = await staffToken();
  const response = await fetch(`/api/staff/file?paperId=${encodeURIComponent(paperId)}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
    cache: "no-store",
  });
  if (!response.ok) throw await readFailure(response);
  const body = (await response.json()) as { url?: string };
  if (!body.url) throw new SubmitError("no_url", "PDF link nahi bana.");
  return body.url;
}
