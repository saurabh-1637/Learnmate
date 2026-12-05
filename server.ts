import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { logStartupConfigStatus } from './backend/src/config.js';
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

async function startServer() {
  logStartupConfigStatus();

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Mount AI Tutor API routes directly on the same server
  app.use('/api', createTutorRouter());

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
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
