import type { IncomingMessage, ServerResponse } from "node:http";

/** Tiny probe so we can tell "function not deployed" from "route misconfigured". */
export default function handler(_req: IncomingMessage, res: ServerResponse): void {
  res.statusCode = 200;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ ok: true, fn: "health" }));
}
