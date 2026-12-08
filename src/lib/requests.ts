/**
 * Requests — browser side.
 *
 * "Mujhe yeh chahiye" — one anonymous row in public.requests. No login,
 * no file upload, no discussion. The row goes in through /api/request/create
 * (honeypot + device rate limits, same pattern as paper submits) and shows
 * up only in the moderator / admin queue.
 */

import { supabase } from "./supabase";

export type RequestType = "pyq" | "syllabus" | "notes" | "other" | "general";

export type RequestRow = {
  id: string;
  type: RequestType;
  course: string | null;
  year: number | null;
  semester: number | null;
  subject: string | null;
  message: string;
  name: string | null;
  status: "pending" | "done";
  created_at: string;
};

export type RequestInput = {
  type?: RequestType;
  course?: string | null;
  year?: number | null;
  semester?: number | null;
  subject?: string | null;
  message: string;
  name: string;
  honeypot?: string;
};

export class RequestError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

type ApiFailure = { error?: string; message?: string };

export async function submitRequest(input: RequestInput): Promise<void> {
  const response = await fetch("/api/request/create", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ...input,
      deviceId: deviceId(),
    }),
  });
  if (!response.ok) {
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
    throw new RequestError(code, message);
  }
}

/** The same anonymous browser id the paper submit flow uses. */
function deviceId(): string {
  const KEY = "pyqwala.device.id";
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved && saved.length >= 8) return saved;
    const fresh =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    window.localStorage.setItem(KEY, fresh);
    return fresh;
  } catch {
    return `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
}

// ------------------------------------------------------------
// staff side — the queue (RLS lets admin/moderator read these)
// ------------------------------------------------------------

export async function loadPendingRequests(limit = 50): Promise<RequestRow[]> {
  const { data, error } = await supabase
    .from("requests")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as RequestRow[];
}

export async function loadRequestCount(): Promise<number> {
  const { count, error } = await supabase
    .from("requests")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** One tap: the material is on the site now, request is closed. */
export async function markRequestDone(id: string): Promise<void> {
  const { error } = await supabase
    .from("requests")
    .update({ status: "done" })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteRequest(id: string): Promise<void> {
  const { error } = await supabase.from("requests").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
