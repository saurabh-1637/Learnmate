import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { validateConfig } from './config.js';
import {
  createRun,
  resetRun,
  processLearnerMessage,
  revealSolution,
  getHealthStatus,
  TutorConfigError,
  TutorApiError,
  DatabaseUnavailableError,
} from './tutor.js';

const MessageRequestSchema = z.object({
  runId: z.string().uuid('Invalid runId format. Expected a valid UUID.'),
  message: z
    .string({ error: 'Message must be a string.' })
    .max(1000, 'Message cannot exceed 1000 characters.'),
});

const RunIdRequestSchema = z.object({
  runId: z.string().uuid('Invalid runId format. Expected a valid UUID.'),
});

const ResetRequestSchema = z.object({
  runId: z.string().uuid('Invalid runId format. Expected a valid UUID.').optional(),
});

export function createTutorRouter(options = {}) {
  const router = express.Router();
  const cfg = validateConfig(process.env);
  const evaluateFn = options.evaluateFn;

  const tutorRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: options.rateLimitMax ?? cfg.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: (_req, res) => {
      res.status(429).json({
        error: 'Too many tutor requests. Please wait a moment before trying again.',
      });
    },
  });

  router.use(express.json({ limit: '32kb' }));

  // Handle malformed JSON bodies cleanly without leaking stack traces
  router.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON request payload.' });
    }
    return next(err);
  });

  router.get('/health', async (_req, res) => {
    const status = await getHealthStatus();
    return res.status(status.healthy ? 200 : 503).json({
      status: status.status,
      service: status.service,
      database: status.database,
      apiKeyConfigured: status.apiKeyConfigured,
      modelConfigured: status.modelConfigured,
    });
  });

  router.use('/tutor', tutorRateLimiter);

  router.post('/tutor/start', async (_req, res, next) => {
    try {
      const session = await createRun();
      return res.status(201).json(session);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/tutor/reset', async (req, res, next) => {
    try {
      const parsed = ResetRequestSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid reset request.',
        });
      }

      const session = await resetRun(parsed.data.runId);
      return res.json(session);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/tutor/message', async (req, res, next) => {
    try {
      const parsed = MessageRequestSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid message request.',
        });
      }

      const result = evaluateFn
        ? await processLearnerMessage(parsed.data.runId, parsed.data.message, evaluateFn)
        : await processLearnerMessage(parsed.data.runId, parsed.data.message);
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/tutor/solution', async (req, res, next) => {
    try {
      const parsed = RunIdRequestSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid solution request.',
        });
      }

      const result = evaluateFn
        ? await revealSolution(parsed.data.runId, evaluateFn)
        : await revealSolution(parsed.data.runId);
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  router.use((err, _req, res, _next) => {
    if (
      err instanceof DatabaseUnavailableError ||
      err instanceof TutorConfigError ||
      err instanceof TutorApiError
    ) {
      return res.status(err.statusCode).json({ error: err.message });
    }

    console.error('Unhandled tutor router error:', err?.message || 'Unknown error');
    return res.status(500).json({
      error: 'An unexpected server error occurred. Please try again.',
    });
  });

  return router;
}
