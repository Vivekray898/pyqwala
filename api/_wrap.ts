import type { IncomingMessage, ServerResponse } from "node:http";
import { handleApiRequest } from "./_handler";

/**
 * Vercel mounts one function per file under /api. Every route file delegates to
 * the shared router in _handler.ts so dev (Vite middleware) and prod (Vercel)
 * run exactly the same code. Files prefixed with "_" are never mounted.
 */
export function wrap(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  return handleApiRequest(req, res);
}
