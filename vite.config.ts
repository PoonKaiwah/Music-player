import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Lightweight CORS proxy middleware for Web preview mode.
 * Electron desktop mode bypasses browser CORS via main-process IPC,
 * while Web dev/preview uses `/api/proxy?url=<encoded>` so iTunes,
 * Radio Browser, Navidrome, and custom APIs work seamlessly in browsers.
 */
function sonoraProxyPlugin(): Plugin {
  const attachProxy = (middlewares: {
    use: (path: string, handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
  }) => {
    middlewares.use('/api/proxy', async (req, res, next) => {
      try {
        const parsedUrl = new URL(req.url || '', 'http://localhost');
        const target = parsedUrl.searchParams.get('url');
        if (!target || !/^https?:\/\//i.test(target)) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Invalid or missing target url parameter' }));
          return;
        }

        const forwardHeaders: Record<string, string> = {
          'User-Agent': 'SonoraMusicPlayer/1.0 (https://github.com/PoonKaiwah/Music-player)',
          Accept: req.headers.accept || 'application/json, */*',
        };
        if (req.headers.range) {
          forwardHeaders.Range = String(req.headers.range);
        }

        const upstream = await fetch(target, {
          method: req.method || 'GET',
          headers: forwardHeaders,
          redirect: 'follow',
        });

        res.statusCode = upstream.status;
        const contentType = upstream.headers.get('content-type');
        if (contentType) res.setHeader('Content-Type', contentType);
        const contentRange = upstream.headers.get('content-range');
        if (contentRange) res.setHeader('Content-Range', contentRange);
        const acceptRanges = upstream.headers.get('accept-ranges');
        if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
        res.setHeader('Access-Control-Allow-Origin', '*');

        if (!upstream.body) {
          res.end();
          return;
        }

        const buf = Buffer.from(await upstream.arrayBuffer());
        res.setHeader('Content-Length', String(buf.byteLength));
        res.end(buf);
      } catch (err) {
        if (!res.headersSent) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: 'Upstream proxy request failed',
              detail: err instanceof Error ? err.message : String(err),
            }),
          );
        } else {
          next();
        }
      }
    });
  };

  return {
    name: 'sonora-cors-proxy',
    configureServer(server) {
      attachProxy(server.middlewares);
    },
    configurePreviewServer(server) {
      attachProxy(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), sonoraProxyPlugin()],
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
