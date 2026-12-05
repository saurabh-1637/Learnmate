import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { logStartupConfigStatus, validateConfig } from './backend/src/config.js';
import { createTutorRouter } from './backend/src/routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load root .env and optional backend/.env without overriding runtime secrets
// Keep backend/.env's PORT separate from the unified server's PORT (3000)
dotenv.config();
const backendEnvPath = path.resolve(__dirname, 'backend/.env');
if (fs.existsSync(backendEnvPath)) {
  const parsedBackendEnv = dotenv.parse(fs.readFileSync(backendEnvPath, 'utf8'));
  for (const [key, value] of Object.entries(parsedBackendEnv)) {
    if (key === 'PORT') {
      if (!process.env.BACKEND_PORT && value) {
        process.env.BACKEND_PORT = value;
      }
      continue;
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

const resolvedBackendPort = process.env.BACKEND_PORT || '5001';
if (!process.env.BACKEND_URL) {
  process.env.BACKEND_URL = `http://localhost:${resolvedBackendPort}`;
}

const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self' https://apis.google.com https://*.firebaseapp.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https://lh3.googleusercontent.com https://*.googleusercontent.com",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://accounts.google.com wss://*.firebaseio.com",
  "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function isAllowedApiOrigin(req: express.Request, allowedOriginsSet: Set<string>): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (allowedOriginsSet.has(origin)) return true;

  const forwardedHost = req.headers['x-forwarded-host'];
  const hostHeader = Array.isArray(forwardedHost)
    ? forwardedHost[0]
    : forwardedHost || req.headers.host;

  if (hostHeader) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === hostHeader) return true;
    } catch {
      return false;
    }
  }
  return false;
}

async function startServer() {
  logStartupConfigStatus();
  const cfg = validateConfig(process.env);
  const allowedOriginsSet = new Set(cfg.allowedOrigins);

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.set('query parser', 'simple');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    if (isProduction) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader('Content-Security-Policy', PRODUCTION_CSP);
    }
    next();
  });

  // Enforce same-origin / allowlisted Origin protection on API endpoints
  app.use('/api', (req, res, next) => {
    if (!isAllowedApiOrigin(req, allowedOriginsSet)) {
      return res.status(403).json({ error: 'CORS origin denied.' });
    }
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  // Mount AI Tutor API routes directly on the same server
  app.use('/api', createTutorRouter());

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const hashedAssetsDir = path.join(distDir, 'assets');

    // Immutable long-term caching for Vite-hashed JS/CSS/font bundles
    if (fs.existsSync(hashedAssetsDir)) {
      app.use(
        '/assets',
        express.static(hashedAssetsDir, {
          maxAge: '1y',
          immutable: true,
        })
      );
    }

    app.use(
      express.static(distDir, {
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );

    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LearnMate AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LearnMate AI server:', err?.message || err);
  process.exit(1);
});
