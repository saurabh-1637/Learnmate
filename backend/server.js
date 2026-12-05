import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { logStartupConfigStatus } from './src/config.js';
import { createTutorRouter } from './src/routes.js';

dotenv.config();

const config = logStartupConfigStatus();
const app = express();

app.set('trust proxy', 1);

const allowedOrigins = new Set(
  [config.frontendUrl, config.appUrl].filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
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

app.use('/api', createTutorRouter());

app.use((err, _req, res, _next) => {
  if (err?.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'CORS origin denied.' });
  }
  console.error('Unhandled backend server error:', err?.message || 'Unknown error');
  return res.status(500).json({
    error: 'An unexpected server error occurred.',
  });
});

app.listen(config.port, () => {
  console.log(`LearnMate AI Tutor backend running on http://localhost:${config.port}`);
});
