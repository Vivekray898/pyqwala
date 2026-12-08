/**
 * PYQwala — anonymous paper / syllabus submissions.
 *
 * One self-contained serverless function, mounted at /api/*.
 * Runs the same way on Vercel (api/[...route].ts) and in the Vite dev server
 * (see vite.config.ts), so the browser talks to identical code everywhere.
 *
 * Secrets used (server-only, never sent to the browser):
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME
 *   SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_SUPABASE_URL,
 *   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 *
 * Routes
 *   POST /api/submit/prepare   validate + rate limit + dedupe, hand out a
 *                              presigned R2 PUT (file mode) or just OK (link)
 *   POST /api/request/create   one anonymous "mujhe yeh chahiye" row, no file
 *   POST /api/submit/create    insert the pending row, count it for the device
 *   POST /api/staff/moderate   approve (publish) / reject (delete + R2 cleanup)
 *   GET  /api/staff/storage    R2 usage + pending / approved / deleted counts
 *   GET  /api/staff/file       presigned GET for a pending PDF (staff only)
 *   GET  /api/files/:id        public redirect to a published PDF
 *   GET  /api/cron/expire      delete pending leftovers older than 30 days
 */

import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

// ------------------------------------------------------------
// limits — the whole free R2 bucket is protected by these numbers
// ------------------------------------------------------------

export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per PDF
export const STORAGE_CAP_BYTES = 8 * 1024 * 1024 * 1024; // 8 GB soft cap (2 GB buffer)
export const BUCKET_TIER_BYTES = 10 * 1024 * 1024 * 1024; // the free 10 GB tier
export const MAX_SUBMITS_PER_HOUR = 5;
export const MAX_FILE_UPLOADS_PER_DAY = 3;
export const MAX_REQUESTS_PER_HOUR = 5;
export const MAX_REQUESTS_PER_DAY = 15;
export const PENDING_TTL_DAYS = 30;

const PENDING_PREFIX = "pending-papers/";

// ------------------------------------------------------------
// env
// ------------------------------------------------------------

const ENV = (process.env ?? {}) as Record<string, string | undefined>;

function env(...names: string[]): string {
  for (const name of names) {
    const value = ENV[name];
    if (value && value.trim()) return value.trim();
  }
  return "";
}

const SUPABASE_URL = env("NEXT_PUBLIC_SUPABASE_URL", "VITE_SUPABASE_URL").replace(/\/+$/, "");
const SERVICE_KEY = env("SUPABASE_SERVICE_ROLE_KEY");
const ANON_KEY = env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY");

const R2_ACCOUNT = env("R2_ACCOUNT_ID");
const R2_KEY_ID = env("R2_ACCESS_KEY_ID");
const R2_SECRET = env("R2_SECRET_ACCESS_KEY");
const R2_BUCKET = env("R2_BUCKET_NAME");

function r2Ready(): boolean {
  return Boolean(R2_ACCOUNT && R2_KEY_ID && R2_SECRET && R2_BUCKET);
}

function dbReady(): boolean {
  return Boolean(SUPABASE_URL && SERVICE_KEY);
}

// ------------------------------------------------------------
// tiny helpers
// ------------------------------------------------------------

type Json = Record<string, unknown>;

class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function send(res: ServerResponse, status: number, body: Json | string): void {
  if (typeof body === "string") {
    res.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
    res.end(body);
    return;
  }
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(payload);
}

async function readJson(req: IncomingMessage): Promise<Json> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    total += buf.length;
    if (total > 64 * 1024) throw new HttpError(413, "too_big", "Request bahut bada hai");
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Json;
  } catch {
    throw new HttpError(400, "bad_json", "Request padh nahi paye");
  }
}

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// ------------------------------------------------------------
// Supabase (service role) — REST is enough, no client library here
// ------------------------------------------------------------

async function supabaseRest(
  path: string,
  init: { method?: string; body?: Json | Json[]; prefer?: string; headers?: Record<string, string> } = {}
): Promise<{ status: number; data: unknown; text: string }> {
  const url = `${SUPABASE_URL}/rest/v1/${path}`;
  const headers: Record<string, string> = {
    apikey: SERVICE_KEY,
    authorization: `Bearer ${SERVICE_KEY}`,
    "content-type": "application/json",
    ...(init.prefer ? { prefer: init.prefer } : {}),
    ...(init.headers ?? {}),
  };
  const response = await fetch(url, {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { status: response.status, data, text };
}

function rows(data: unknown): Json[] {
  return Array.isArray(data) ? (data as Json[]) : [];
}

async function currentUserRole(req: IncomingMessage): Promise<{ id: string; role: string } | null> {
  const header = String(req.headers.authorization ?? "");
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || !SUPABASE_URL || !ANON_KEY) return null;

  const who = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, authorization: `Bearer ${token}` },
  });
  if (!who.ok) return null;
  const user = (await who.json().catch(() => null)) as { id?: string } | null;
  if (!user?.id) return null;

  const profile = await supabaseRest(
    `profiles?select=role&id=eq.${encodeURIComponent(user.id)}&limit=1`
  );
  const row = rows(profile.data)[0];
  const role = typeof row?.role === "string" ? row.role : "user";
  if (role !== "admin" && role !== "moderator") return null;
  return { id: user.id, role };
}

// ------------------------------------------------------------
// Cloudflare R2 (S3 API, SigV4 signed by hand — no extra dependency)
// ------------------------------------------------------------

const R2_REGION = "auto";
const R2_SERVICE = "s3";

function r2Host(): string {
  return `${R2_ACCOUNT}.r2.cloudflarestorage.com`;
}

function hmac(key: crypto.BinaryLike, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function sha256Hex(value: string | Buffer): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function amzDates(): { amz: string; date: string } {
  const amz = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amz, date: amz.slice(0, 8) };
}

function signingKey(date: string): Buffer {
  return hmac(hmac(hmac(hmac(`AWS4${R2_SECRET}`, date), R2_REGION), R2_SERVICE), "aws4_request");
}

function encodeKey(key: string): string {
  return key
    .split("/")
    .map((part) => encodeURIComponent(part).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join("/");
}

/** Build a presigned URL the browser can use directly. */
function presign(method: "GET" | "PUT", key: string, expires = 900): string {
  const { amz, date } = amzDates();
  const scope = `${date}/${R2_REGION}/${R2_SERVICE}/aws4_request`;
  const path = `/${R2_BUCKET}/${encodeKey(key)}`;
  const params = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${R2_KEY_ID}/${scope}`,
    "X-Amz-Date": amz,
    "X-Amz-Expires": String(expires),
    "X-Amz-SignedHeaders": "host",
  });
  const canonicalQuery = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  const canonicalRequest = [
    method,
    path,
    canonicalQuery,
    `host:${r2Host()}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amz,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n");
  const signature = crypto.createHmac("sha256", signingKey(date)).update(stringToSign).digest("hex");
  return `https://${r2Host()}${path}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/** Signed request for the S3 verbs we need server side (list, delete). */
async function r2Request(
  method: "GET" | "DELETE",
  key = "",
  query: Record<string, string> = {}
): Promise<{ status: number; text: string }> {
  const { amz, date } = amzDates();
  const scope = `${date}/${R2_REGION}/${R2_SERVICE}/aws4_request`;
  const path = key ? `/${R2_BUCKET}/${encodeKey(key)}` : `/${R2_BUCKET}`;
  const canonicalQuery = Object.entries(query)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
  const payloadHash = sha256Hex("");
  const canonicalRequest = [
    method,
    path,
    canonicalQuery,
    `host:${r2Host()}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amz}\n`,
    "host;x-amz-content-sha256;x-amz-date",
    payloadHash,
  ].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amz, scope, sha256Hex(canonicalRequest)].join("\n");
  const signature = crypto.createHmac("sha256", signingKey(date)).update(stringToSign).digest("hex");
  const url = `https://${r2Host()}${path}${canonicalQuery ? `?${canonicalQuery}` : ""}`;
  const response = await fetch(url, {
    method,
    headers: {
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amz,
      authorization:
        `AWS4-HMAC-SHA256 Credential=${R2_KEY_ID}/${scope}, ` +
        `SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=${signature}`,
    },
  });
  return { status: response.status, text: await response.text() };
}

async function r2Delete(key: string): Promise<boolean> {
  if (!r2Ready() || !key) return false;
  const response = await r2Request("DELETE", key);
  return response.status === 200 || response.status === 204 || response.status === 204;
}

type R2Usage = { bytes: number; objects: number; truncated: boolean };

let usageCache: { at: number; value: R2Usage } | null = null;

async function r2Usage(force = false): Promise<R2Usage> {
  if (!force && usageCache && Date.now() - usageCache.at < 60_000) return usageCache.value;
  if (!r2Ready()) return { bytes: 0, objects: 0, truncated: false };

  let token = "";
  let bytes = 0;
  let objects = 0;
  for (let page = 0; page < 100; page += 1) {
    const query: Record<string, string> = { "list-type": "2", "max-keys": "1000" };
    if (token) query["continuation-token"] = token;
    const response = await r2Request("GET", "", query);
    if (response.status !== 200) break;

    for (const match of response.text.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const size = /<Size>(\d+)<\/Size>/.exec(match[1]);
      if (size) bytes += Number(size[1]);
      objects += 1;
    }
    const truncated = /<IsTruncated>true<\/IsTruncated>/.test(response.text);
    if (!truncated) break;
    const next = /<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(response.text);
    if (!next) break;
    token = next[1];
  }

  const value = { bytes, objects, truncated: false };
  usageCache = { at: Date.now(), value };
  return value;
}

// ------------------------------------------------------------
// validation shared by prepare + create
// ------------------------------------------------------------

type Submission = {
  // Simple submit: the student only sends a source + a title. Type and the
  // taxonomy fields are set later by a moderator/admin during approval.
  kind: "pyq" | "syllabus" | "notes" | null;
  mode: "file" | "drive";
  course: string;
  year: number | null;
  semester: number | null;
  subject: string;
  title: string;
  submitter: string;
  driveUrl: string;
  fileHash: string;
  fileName: string;
  fileSize: number;
  deviceId: string;
  honeypot: string;
};

const DRIVE_HOSTS = [
  "drive.google.com",
  "docs.google.com",
  "1drv.ms",
  "onedrive.live.com",
];

function parseSubmission(body: Json): Submission {
  // Kind is chosen by the moderator later — the student does not pick it.
  const kind =
    body.kind === "syllabus"
      ? "syllabus"
      : body.kind === "pyq"
        ? "pyq"
        : body.kind === "notes"
          ? "notes"
          : null;

  const mode = body.mode === "file" ? "file" : body.mode === "drive" ? "drive" : null;
  if (!mode) throw new HttpError(400, "bad_mode", "File ya link chuno");

  // Taxonomy fields are optional now; staff set them before approval.
  const course = str(body.course, 20);

  const semesterRaw = Number(body.semester);
  const semester =
    Number.isInteger(semesterRaw) && semesterRaw >= 1 && semesterRaw <= 8
      ? semesterRaw
      : null;

  const subject = str(body.subject, 80);

  let year: number | null = null;
  const parsedYear = Number(body.year);
  if (Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100) {
    year = parsedYear;
  }

  const title = str(body.title, 180);
  if (title.length < 3) {
    throw new HttpError(
      400,
      "bad_title",
      kind === "notes" ? "Note ka title likho" : "Paper ka title likho"
    );
  }

  const submitter = str(body.submitter, 60) || "Anonymous";
  const deviceId = str(body.deviceId, 64);
  if (deviceId.length < 8) throw new HttpError(400, "bad_device", "Phir se try karo");

  const driveUrl = str(body.driveUrl, 500);
  if (mode === "drive") {
    let ok = false;
    try {
      const parsed = new URL(driveUrl);
      ok = parsed.protocol === "https:" && DRIVE_HOSTS.includes(parsed.hostname.toLowerCase());
    } catch {
      ok = false;
    }
    if (!ok) throw new HttpError(400, "bad_link", "Sirf Google Drive ya OneDrive ka link daalo.");
  }

  const fileHash = str(body.fileHash, 128).toLowerCase();
  const fileName = str(body.fileName, 160);
  const fileSize = Number(body.fileSize);

  return {
    kind,
    mode,
    course,
    year,
    semester,
    subject,
    title,
    submitter,
    driveUrl: mode === "drive" ? driveUrl : "",
    fileHash,
    fileName,
    fileSize: Number.isFinite(fileSize) ? fileSize : 0,
    deviceId,
    honeypot: str(body.honeypot, 64),
  };
}

/**
 * Keep the course exactly as the catalog spells it (BA / BSc / BCom) so the
 * taxonomy trigger never creates a duplicate like "BCOM".
 */
async function resolveCourse(raw: string): Promise<string> {
  const found = await supabaseRest(
    `paper_courses?select=code&code=ilike.${encodeURIComponent(raw)}&limit=1`
  );
  const row = rows(found.data)[0];
  return typeof row?.code === "string" ? row.code : "";
}

async function resolveSubject(course: string, semester: number, raw: string): Promise<string> {
  const found = await supabaseRest(
    `paper_subjects?select=name&course=eq.${encodeURIComponent(course)}` +
      `&semester=eq.${semester}&name=ilike.${encodeURIComponent(raw)}&limit=1`
  );
  const row = rows(found.data)[0];
  return typeof row?.name === "string" ? row.name : raw;
}

async function countEvents(deviceId: string, windowMs: number, mode?: "file"): Promise<number> {
  const since = new Date(Date.now() - windowMs).toISOString();
  const modeFilter = mode ? `&mode=eq.${mode}` : "";
  const response = await supabaseRest(
    `submit_events?select=id&device_id=eq.${encodeURIComponent(deviceId)}&created_at=gte.${since}${modeFilter}`,
    { headers: { prefer: "count=exact", "range-unit": "items" } }
  );
  // select without count returns rows; use the array length as the count (small).
  return rows(response.data).length;
}

async function duplicateHash(hash: string): Promise<boolean> {
  if (!hash) return false;
  const response = await supabaseRest(
    `papers?select=id&file_hash=eq.${encodeURIComponent(hash)}&status=neq.rejected&limit=1`
  );
  return rows(response.data).length > 0;
}

/** Same PDF twice — the wording matches what the user is sending. */
function duplicateError(kind: Submission["kind"]): HttpError {
  return new HttpError(
    409,
    "duplicate",
    kind === "notes" ? "Ye note pehle se hai." : "Ye paper pehle se hai."
  );
}

// ------------------------------------------------------------
// route handlers
// ------------------------------------------------------------

async function handlePrepare(body: Json): Promise<Json> {
  const submission = parseSubmission(body);

  // Honeypot: a real student never fills the hidden field. Pretend all good,
  // write nothing — the bot sees a success and moves on.
  if (submission.honeypot) return { ok: true, skip: true };

  if (!dbReady()) throw new HttpError(500, "no_db", "Server setup adhura hai");

  const hourly = await countEvents(submission.deviceId, 60 * 60 * 1000);
  if (hourly >= MAX_SUBMITS_PER_HOUR) {
    throw new HttpError(429, "hour_limit", "Thodi der ruk ke phir try karo.");
  }

  if (submission.mode === "drive") {
    return { ok: true, mode: "drive" };
  }

  const daily = await countEvents(submission.deviceId, 24 * 60 * 60 * 1000, "file");
  if (daily >= MAX_FILE_UPLOADS_PER_DAY) {
    throw new HttpError(
      429,
      "day_limit",
      "Aaj ke 3 file upload ho gaye. Kal phir try karo, ya Drive link se bhejo."
    );
  }

  if (!submission.fileHash) {
    throw new HttpError(400, "no_hash", "File phir se chuno");
  }
  if (submission.fileSize <= 0 || submission.fileSize > MAX_FILE_BYTES) {
    throw new HttpError(
      413,
      "file_size",
      "File 5 MB se bada hai. Chhota PDF banao ya Drive link se bhejo."
    );
  }
  if (await duplicateHash(submission.fileHash)) {
    duplicateError(submission.kind)
  }

  if (!r2Ready()) {
    throw new HttpError(
      503,
      "no_storage",
      "File upload abhi band hai. Drive link se bhejo."
    );
  }
  const usage = await r2Usage();
  if (usage.bytes >= STORAGE_CAP_BYTES) {
    throw new HttpError(
      507,
      "storage_full",
      "Storage full ho gaya hai. Abhi sirf Drive link se bhejo, file upload band hai."
    );
  }

  const key = `${PENDING_PREFIX}${crypto.randomUUID()}-${crypto.randomBytes(4).toString("hex")}.pdf`;
  return {
    ok: true,
    mode: "file",
    key,
    uploadUrl: presign("PUT", key, 900),
    maxBytes: MAX_FILE_BYTES,
  };
}

async function handleCreate(body: Json): Promise<Json> {
  const submission = parseSubmission(body);
  if (submission.honeypot) return { ok: true, skip: true };
  if (!dbReady()) throw new HttpError(500, "no_db", "Server setup adhura hai");

  // The student no longer picks course/subject — staff sort it at approval.
  if (submission.course) {
    submission.course = await resolveCourse(submission.course);
  }
  if (submission.course && submission.subject && submission.semester) {
    submission.subject = await resolveSubject(
      submission.course,
      submission.semester,
      submission.subject
    );
  }

  // Limits are re-checked here so a paused/retried tab cannot slip past them.
  const hourly = await countEvents(submission.deviceId, 60 * 60 * 1000);
  if (hourly >= MAX_SUBMITS_PER_HOUR) {
    throw new HttpError(429, "hour_limit", "Thodi der ruk ke phir try karo.");
  }

  let storagePath: string | null = null;
  let provider = "supabase";
  if (submission.mode === "file") {
    const key = str(body.key, 300);
    if (!key.startsWith(PENDING_PREFIX)) {
      throw new HttpError(400, "bad_key", "File phir se bhejo");
    }
    if (await duplicateHash(submission.fileHash)) {
      duplicateError(submission.kind)
    }
    storagePath = key;
    provider = "r2";
  }

  const row = {
    course: submission.course || null,
    year: submission.kind === "syllabus" ? null : submission.year,
    semester: submission.semester,
    subject: submission.subject || null,
    title: submission.title,
    kind: submission.kind,
    type: submission.mode,
    storage_path: storagePath,
    drive_url: submission.mode === "drive" ? submission.driveUrl : null,
    status: "pending",
    created_by: null,
    submitter_name: submission.submitter,
    file_hash: submission.mode === "file" ? submission.fileHash : null,
    storage_provider: provider,
  };

  const inserted = await supabaseRest("papers?select=id,created_at", {
    method: "POST",
    body: row,
    prefer: "return=representation",
  });
  if (inserted.status >= 400) {
    throw new HttpError(500, "insert_failed", "Save nahi hua. Phir se try karo.");
  }
  const saved = rows(inserted.data)[0];

  await supabaseRest("submit_events", {
    method: "POST",
    body: { device_id: submission.deviceId, kind: submission.kind, mode: submission.mode },
    prefer: "return=minimal",
  });

  return { ok: true, id: saved?.id ?? null };
}

const REQUEST_TYPES = ["pyq", "syllabus", "notes", "other", "general"] as const;

async function handleRequestCreate(body: Json): Promise<Json> {
  // Honeypot first — bots get a fake success, nothing is written.
  if (str(body.honeypot, 100)) return { ok: true, skip: true };
  if (!dbReady()) throw new HttpError(500, "no_db", "Server setup adhura hai");

  // The form is detail-first now — type is optional and defaults to "general".
  const type = str(body.type, 20) || "general";
  if (!REQUEST_TYPES.includes(type as (typeof REQUEST_TYPES)[number])) {
    throw new HttpError(400, "bad_type", "Kya chahiye — PYQ, Syllabus, Notes ya Dusra?");
  }

  const device = str(body.deviceId, 80);
  if (!device) throw new HttpError(400, "no_device", "Page refresh karke phir se try karo");

  // Requests are cheap, so the limits are generous — but bots are bots.
  const hourly = await countRequests(device, 60 * 60 * 1000);
  if (hourly >= MAX_REQUESTS_PER_HOUR) {
    throw new HttpError(429, "hour_limit", "Thodi der ruk ke phir try karo.");
  }
  const daily = await countRequests(device, 24 * 60 * 60 * 1000);
  if (daily >= MAX_REQUESTS_PER_DAY) {
    throw new HttpError(429, "day_limit", "Aaj ke requests ho gaye. Kal phir try karo.");
  }

  const message = str(body.message, 1000);
  if (message.length < 3) {
    throw new HttpError(400, "short_message", "Detail me likho, kya chahiye?");
  }

  const course = str(body.course, 20).toUpperCase();
  const yearRaw = Number(body.year);
  const year = Number.isInteger(yearRaw) && yearRaw >= 2010 && yearRaw <= 2030 ? yearRaw : null;
  const semRaw = Number(body.semester);
  const semester = Number.isInteger(semRaw) && semRaw >= 1 && semRaw <= 6 ? semRaw : null;
  const subject = str(body.subject, 80) || null;
  const name = str(body.name, 60) || "Anonymous";

  const inserted = await supabaseRest("requests?select=id,created_at", {
    method: "POST",
    body: {
      type,
      course: course || null,
      year,
      semester,
      subject,
      message,
      name,
      status: "pending",
      device_id: device,
    },
    prefer: "return=representation",
  });
  if (inserted.status >= 400) {
    throw new HttpError(500, "insert_failed", "Save nahi hua. Phir se try karo.");
  }
  const saved = rows(inserted.data)[0];
  return { ok: true, id: saved?.id ?? null };
}

async function countRequests(device: string, windowMs: number): Promise<number> {
  const since = new Date(Date.now() - windowMs).toISOString();
  const response = await supabaseRest(
    `requests?select=id&device_id=eq.${encodeURIComponent(device)}&created_at=gte.${since}`,
    { headers: { prefer: "count=exact", "range-unit": "items" } }
  );
  return rows(response.data).length;
}

async function handleModerate(req: IncomingMessage, body: Json): Promise<Json> {
  const staff = await currentUserRole(req);
  if (!staff) throw new HttpError(403, "forbidden", "Sirf moderator ya admin kar sakta hai");

  const paperId = str(body.paperId, 64);
  const action = str(body.action, 20);
  const reason = str(body.reason, 240);
  if (!paperId) throw new HttpError(400, "bad_paper", "Paper nahi mila");
  if (action !== "approve" && action !== "reject" && action !== "delete") {
    throw new HttpError(400, "bad_action", "Action galat hai");
  }

  const found = await supabaseRest(
    `papers?select=id,title,kind,course,year,semester,subject,type,storage_path,storage_provider,status,created_by&id=eq.${encodeURIComponent(paperId)}&limit=1`
  );
  const paper = rows(found.data)[0];
  if (!paper) throw new HttpError(404, "not_found", "Paper nahi mila");

  // RLS keeps moderators out of published papers for delete; this endpoint
  // runs on the service key, so the same rule is enforced here explicitly.
  if (action !== "approve" && paper.status === "published" && staff.role !== "admin") {
    throw new HttpError(
      403,
      "forbidden",
      "Published paper sirf admin delete kar sakta hai. 'Admin review' flag use karo."
    );
  }

  if (action === "approve") {
    // A pending paper can go live only once staff have sorted it — the
    // service key bypasses RLS, so this rule is enforced here explicitly.
    const unsorted =
      !paper.kind ||
      !paper.course ||
      paper.semester == null ||
      !paper.subject ||
      ((paper.kind === "pyq" || paper.kind === "notes") && paper.year == null);
    if (unsorted) {
      throw new HttpError(
        400,
        "unsorted",
        "Pehle type, course, semester aur subject set karo."
      );
    }
    const updated = await supabaseRest(`papers?id=eq.${encodeURIComponent(paperId)}`, {
      method: "PATCH",
      body: { status: "published" },
      prefer: "return=minimal",
    });
    if (updated.status >= 400) throw new HttpError(500, "approve_failed", "Approve nahi hua");
    await supabaseRest("mod_log", {
      method: "POST",
      body: {
        actor_id: staff.id,
        action: "paper_approved",
        target_type: "paper",
        target_id: paperId,
        detail: String(paper.title ?? ""),
      },
      prefer: "return=minimal",
    });
    return { ok: true, status: "published", kind: paper.kind };
  }

  // Reject / hard delete: the R2 object goes away in the same action, then the row.
  const storagePath = typeof paper.storage_path === "string" ? paper.storage_path : "";
  let fileDeleted = false;
  if (paper.storage_provider === "r2" && storagePath) {
    fileDeleted = await r2Delete(storagePath);
  }
  const hardDelete = action === "delete";
  if (reason) {
    await supabaseRest("paper_rejections", {
      method: "POST",
      body: { paper_id: paperId, reason, created_by: staff.id },
      prefer: "return=minimal",
    });
  }
  await supabaseRest("mod_log", {
    method: "POST",
    body: {
      actor_id: staff.id,
      action: hardDelete ? "paper_deleted" : "paper_rejected",
      target_type: "paper",
      target_id: paperId,
      detail: reason || String(paper.title ?? ""),
    },
    prefer: "return=minimal",
  });
  const deleted = await supabaseRest(`papers?id=eq.${encodeURIComponent(paperId)}`, {
    method: "DELETE",
    prefer: "return=minimal",
  });
  if (deleted.status >= 400) throw new HttpError(500, "reject_failed", "Reject nahi hua");
  return { ok: true, status: hardDelete ? "deleted" : "rejected", fileDeleted };
}

/** A logged-in user may withdraw only their own pending submission. */
async function handleWithdraw(req: IncomingMessage, body: Json): Promise<Json> {
  const header = String(req.headers.authorization ?? "");
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || !SUPABASE_URL || !ANON_KEY) {
    throw new HttpError(401, "unauthorized", "Login karke try karo");
  }
  const who = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, authorization: `Bearer ${token}` },
  });
  const user = (await who.json().catch(() => null)) as { id?: string } | null;
  if (!who.ok || !user?.id) throw new HttpError(401, "unauthorized", "Login karke try karo");

  const paperId = str(body.paperId, 64);
  if (!paperId) throw new HttpError(400, "bad_paper", "Paper nahi mila");

  const found = await supabaseRest(
    `papers?select=id,title,type,storage_path,storage_provider,status,created_by&id=eq.${encodeURIComponent(paperId)}&limit=1`
  );
  const paper = rows(found.data)[0];
  if (!paper) throw new HttpError(404, "not_found", "Paper nahi mila");
  if (paper.created_by !== user.id) {
    throw new HttpError(403, "forbidden", "Sirf apna submission hata sakte ho");
  }
  if (paper.status !== "pending") {
    throw new HttpError(
      403,
      "forbidden",
      "Approved paper wapas nahi le sakte. Admin se baat karo."
    );
  }

  const storagePath = typeof paper.storage_path === "string" ? paper.storage_path : "";
  if (paper.storage_provider === "r2" && storagePath) await r2Delete(storagePath);
  await supabaseRest(`papers?id=eq.${encodeURIComponent(paperId)}`, {
    method: "DELETE",
    prefer: "return=minimal",
  });
  return { ok: true };
}

async function handleStorage(req: IncomingMessage): Promise<Json> {
  const staff = await currentUserRole(req);
  if (!staff) throw new HttpError(403, "forbidden", "Sirf staff dekh sakta hai");

  const usage = await r2Usage(true);
  const [pending, approved, rejections] = await Promise.all([
    supabaseRest("papers?select=id&status=eq.pending&storage_provider=eq.r2", {
      headers: { prefer: "count=exact", "range-unit": "items" },
    }),
    supabaseRest("papers?select=id&status=eq.published&storage_provider=eq.r2", {
      headers: { prefer: "count=exact", "range-unit": "items" },
    }),
    supabaseRest("mod_log?select=id&action=eq.paper_rejected", {
      headers: { prefer: "count=exact", "range-unit": "items" },
    }),
  ]);

  return {
    ok: true,
    usedBytes: usage.bytes,
    capBytes: STORAGE_CAP_BYTES,
    tierBytes: BUCKET_TIER_BYTES,
    pendingFiles: rows(pending.data).length,
    approvedFiles: rows(approved.data).length,
    deletedFiles: rows(rejections.data).length,
    blocked: usage.bytes >= STORAGE_CAP_BYTES,
  };
}

async function handleStaffFile(req: IncomingMessage, url: URL): Promise<Json> {
  const staff = await currentUserRole(req);
  if (!staff) throw new HttpError(403, "forbidden", "Sirf staff dekh sakta hai");
  const paperId = url.searchParams.get("paperId") ?? "";
  const found = await supabaseRest(
    `papers?select=id,storage_path,storage_provider&id=eq.${encodeURIComponent(paperId)}&limit=1`
  );
  const paper = rows(found.data)[0];
  if (!paper) throw new HttpError(404, "not_found", "Paper nahi mila");
  if (paper.storage_provider !== "r2" || typeof paper.storage_path !== "string") {
    throw new HttpError(400, "not_r2", "Yeh file R2 par nahi hai");
  }
  return { ok: true, url: presign("GET", paper.storage_path, 900) };
}

async function handlePublicFile(url: URL, paperId: string, res: ServerResponse): Promise<void> {
  const found = await supabaseRest(
    `papers?select=id,storage_path,storage_provider,status&id=eq.${encodeURIComponent(paperId)}&limit=1`
  );
  const paper = rows(found.data)[0];
  if (!paper) {
    send(res, 404, { ok: false, error: "not_found" });
    return;
  }
  if (paper.status !== "published") {
    send(res, 403, { ok: false, error: "not_public" });
    return;
  }
  if (paper.storage_provider !== "r2" || typeof paper.storage_path !== "string") {
    send(res, 400, { ok: false, error: "not_r2" });
    return;
  }
  const target = presign("GET", paper.storage_path, 3600);
  res.writeHead(302, { location: target, "cache-control": "no-store" });
  res.end();
}

async function handleExpire(): Promise<Json> {
  if (!dbReady()) throw new HttpError(500, "no_db", "Server setup adhura hai");
  const cutoff = new Date(Date.now() - PENDING_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const stale = await supabaseRest(
    `papers?select=id,storage_path,storage_provider&status=eq.pending&created_at=lt.${cutoff}&limit=50`
  );
  let removed = 0;
  for (const paper of rows(stale.data)) {
    const id = String(paper.id);
    if (paper.storage_provider === "r2" && typeof paper.storage_path === "string") {
      await r2Delete(paper.storage_path);
    }
    await supabaseRest("mod_log", {
      method: "POST",
      body: {
        action: "paper_expired",
        target_type: "paper",
        target_id: id,
        detail: `${PENDING_TTL_DAYS} din tak approve nahi hua`,
      },
      prefer: "return=minimal",
    });
    await supabaseRest(`papers?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      prefer: "return=minimal",
    });
    removed += 1;
  }
  return { ok: true, removed };
}

// ------------------------------------------------------------
// router
// ------------------------------------------------------------

export async function handleApiRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = (req.method ?? "GET").toUpperCase();

  try {
    if (path === "/api/submit/prepare" && method === "POST") {
      send(res, 200, await handlePrepare(await readJson(req)));
      return;
    }
    if (path === "/api/submit/create" && method === "POST") {
      send(res, 200, await handleCreate(await readJson(req)));
      return;
    }
    if (path === "/api/request/create" && method === "POST") {
      send(res, 200, await handleRequestCreate(await readJson(req)));
      return;
    }
    if (path === "/api/paper/withdraw" && method === "POST") {
      send(res, 200, await handleWithdraw(req, await readJson(req)));
      return;
    }

    if (path === "/api/staff/moderate" && method === "POST") {
      send(res, 200, await handleModerate(req, await readJson(req)));
      return;
    }
    if (path === "/api/staff/storage" && method === "GET") {
      send(res, 200, await handleStorage(req));
      return;
    }
    if (path === "/api/staff/file" && method === "GET") {
      send(res, 200, await handleStaffFile(req, url));
      return;
    }
    if (path.startsWith("/api/files/") && method === "GET") {
      await handlePublicFile(url, decodeURIComponent(path.slice("/api/files/".length)), res);
      return;
    }
    if (path === "/api/cron/expire" && (method === "GET" || method === "POST")) {
      // Vercel Cron sends `Authorization: Bearer $CRON_SECRET` when the env var
      // exists. When it does not, the sweep is still safe to run by hand: it
      // only deletes anonymous pending rows older than 30 days.
      const secret = env("CRON_SECRET");
      if (secret) {
        const header = String(req.headers.authorization ?? "");
        const key = url.searchParams.get("key") ?? "";
        if (header !== `Bearer ${secret}` && key !== secret) {
          send(res, 401, { ok: false, error: "unauthorized" });
          return;
        }
      }
      send(res, 200, await handleExpire());
      return;
    }
    send(res, 404, { ok: false, error: "not_found" });
  } catch (cause) {
    if (cause instanceof HttpError) {
      send(res, cause.status, { ok: false, error: cause.code, message: cause.message });
      return;
    }
    console.error("api error", cause);
    send(res, 500, { ok: false, error: "server_error", message: "Kuch galat ho gaya. Phir se try karo." });
  }
}
