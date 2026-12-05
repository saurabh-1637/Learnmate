import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import {
  createRun,
  resetRun,
  processLearnerMessage,
  revealSolution,
  getHealthStatus,
  TutorConfigError,
  TutorApiError,
} from './src/tutor.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;

const allowedOrigins = new Set(
  [
    process.env.FRONTEND_URL,
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
  ].filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / curl / Vite proxy requests without Origin header or allowlisted origins
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin not allowed by CORS'));
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
  })
);

app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_req, res) => {
  res.json(getHealthStatus());
});

app.post('/api/tutor/start', (_req, res) => {
  const session = createRun();
  res.status(201).json(session);
});

app.post('/api/tutor/reset', (req, res) => {
  const runId = typeof req.body?.runId === 'string' ? req.body.runId.trim() : undefined;
  const session = resetRun(runId);
  res.json(session);
});

app.post('/api/tutor/message', async (req, res, next) => {
  try {
    const runId = typeof req.body?.runId === 'string' ? req.body.runId.trim() : '';
    if (!runId) {
      return res.status(400).json({ error: 'runId is required.' });
    }

    const message = typeof req.body?.message === 'string' ? req.body.message : '';
    const result = await processLearnerMessage(runId, message);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.post('/api/tutor/solution', async (req, res, next) => {
  try {
    const runId = typeof req.body?.runId === 'string' ? req.body.runId.trim() : '';
    if (!runId) {
      return res.status(400).json({ error: 'runId is required.' });
    }

    const result = await revealSolution(runId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  if (err instanceof TutorConfigError || err instanceof TutorApiError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  if (err?.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'CORS origin denied.' });
  }
  return res.status(500).json({
    error: 'Unexpected server error while processing tutor request.',
  });
});

app.listen(PORT, () => {
  console.log(`LearnMate AI Tutor backend running on http://localhost:${PORT}`);
});
