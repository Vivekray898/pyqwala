import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The anonymous-submission API lives in `api/_handler.ts`, which Vercel
 * serves as a serverless function. This plugin runs the exact same handler in
 * the Vite dev server so localhost and production behave identically.
 */
function apiRoutes(): Plugin {
  let handler: Promise<
    (req: IncomingMessage, res: ServerResponse) => Promise<void>
  > | null = null;

  return {
    name: 'pyqwala-api-routes',
    apply: 'serve',
    configureServer(server) {
      // Server-only keys (R2, service role) are not part of `import.meta.env`;
      // read the env files into process.env for the handler instead.
      const loaded = loadEnv(server.config.mode, process.cwd(), '');
      for (const [key, value] of Object.entries(loaded)) {
        if (!process.env[key]) process.env[key] = value;
      }

      server.middlewares.use((req, res, next) => {
        const url = req.url ?? '';
        if (!url.startsWith('/api/')) {
          next();
          return;
        }
        if (!handler) {
          handler = import('./api/_handler.ts').then((module) => module.handleApiRequest);
        }
        handler
          .then((run) => run(req, res))
          .catch((cause) => {
            console.error('[api] handler failed', cause);
            if (!res.headersSent) res.statusCode = 500;
            res.end(JSON.stringify({ ok: false, error: 'server_error' }));
          });
      });
      server.watcher.on('change', (file) => {
        if (file.includes(`${path.sep}api${path.sep}`)) handler = null;
      });
      if (fs.existsSync(path.resolve(process.cwd(), 'api'))) {
        server.config.logger.info('  ➜  API:      /api/* (local serverless)');
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), apiRoutes()],
  // The Supabase keys in .env.local use the NEXT_PUBLIC_ prefix; expose that
  // namespace alongside VITE_ so the browser client can read them. The
  // SUPABASE_SERVICE_ROLE_KEY and R2_* keys have no public prefix and never
  // reach the bundle.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  server: { host: '127.0.0.1', port: 5173 },
});
