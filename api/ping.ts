import type { IncomingMessage, ServerResponse } from "node:http";

// Diagnostic: Node-runtime function with zero local imports. If this 500s on
// prod, the Node runtime itself is broken; if it 200s, shared-import tracing
// (_handler.ts) is the problem.
export default function handler(_req: IncomingMessage, res: ServerResponse): void {
  res.statusCode = 200;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ ok: true, fn: "ping-node" }));
}
