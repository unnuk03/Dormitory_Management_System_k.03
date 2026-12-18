import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import net from 'node:net';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

function resolveBackendTarget(rawTarget?: string): {
  target: string;
  host: string;
  port: number;
} {
  const candidate = rawTarget?.trim() || 'http://localhost:5193';
  try {
    const parsed = new URL(candidate);
    const defaultPort = parsed.protocol === 'https:' ? 443 : 80;
    const port = parsed.port ? Number(parsed.port) : defaultPort;
    return {
      target: candidate,
      host: parsed.hostname,
      port: Number.isFinite(port) && port > 0 ? port : defaultPort,
    };
  } catch {
    return {
      target: 'http://localhost:5193',
      host: 'localhost',
      port: 5193,
    };
  }
}

function isBackendReachable(host: string, port: number, timeoutMs = 250): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (reachable: boolean, socket?: net.Socket) => {
      if (settled) return;
      settled = true;
      if (socket && !socket.destroyed) {
        socket.destroy();
      }
      resolve(reachable);
    };

    const socket = net.createConnection({host, port});
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true, socket));
    socket.once('timeout', () => finish(false, socket));
    socket.once('error', () => finish(false, socket));
  });
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backend = resolveBackendTarget(
    process.env.VITE_API_TARGET || env.VITE_API_TARGET || process.env.BACKEND_API_URL || env.BACKEND_API_URL
  );

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: backend.target,
          changeOrigin: true,
          secure: false,
          async bypass(req, res) {
            const reachable = await isBackendReachable(backend.host, backend.port);
            if (!reachable && res && !res.writableEnded) {
              res.statusCode = 503;
              res.setHeader('Content-Type', 'application/problem+json; charset=utf-8');
              res.end(
                JSON.stringify({
                  status: 503,
                  title: 'Service Unavailable',
                  detail: 'Сервер API недоступен.',
                  errorCode: 'API_UNAVAILABLE',
                })
              );
              return req.url ?? '/api';
            }
          },
        },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
