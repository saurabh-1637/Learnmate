import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { validateConfig } from './config.js';
import {
  authenticatePasswordAccount,
  createAuthMiddleware,
  registerPasswordAccount,
  revokeSessionToken,
} from './auth.js';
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

const MessageRequestSchema = z
  .object({
    runId: z.string().uuid('Invalid runId format. Expected a valid UUID.'),
    message: z
      .string({ error: 'Message must be a string.' })
      .max(1000, 'Message cannot exceed 1000 characters.'),
  })
  .strict();

const RunIdRequestSchema = z
  .object({
    runId: z.string().uuid('Invalid runId format. Expected a valid UUID.'),
  })
  .strict();

const ResetRequestSchema = z
  .object({
    runId: z.string().uuid('Invalid runId format. Expected a valid UUID.').optional(),
  })
  .strict();

const SignupSchema = z
  .object({
    fullName: z
      .string({ error: 'Full name is required.' })
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name cannot exceed 100 characters.'),
    email: z
      .string({ error: 'Student email is required.' })
      .trim()
      .email('Please enter a valid student email address.')
      .max(254, 'Email address is too long.'),
    password: z
      .string({ error: 'Password is required.' })
      .min(8, 'Password must be at least 8 characters long.')
      .max(128, 'Password cannot exceed 128 characters.')
      .refine(
        (val) => /[a-zA-Z]/.test(val) && /\d/.test(val),
        'Password must include at least one letter and one number.'
      ),
  })
  .strict();

const LoginSchema = z
  .object({
    email: z
      .string({ error: 'Student email is required.' })
      .trim()
      .email('Please enter a valid student email address.')
      .max(254, 'Email address is too long.'),
    password: z
      .string({ error: 'Password is required.' })
      .min(1, 'Password is required.')
      .max(128, 'Password cannot exceed 128 characters.'),
  })
  .strict();

export function createTutorRouter(options = {}) {
  const router = express.Router();
  const cfg = validateConfig(process.env);
  const evaluateFn = options.evaluateFn;
  const requireAuth = createAuthMiddleware({
    requireAuth: options.requireAuth !== false,
  });

  const authRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: options.authRateLimitMax ?? 15,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: (_req, res) => {
      res.status(429).json({
        error: 'Too many authentication attempts. Please wait a minute and try again.',
      });
    },
  });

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

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    next();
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

  router.use('/auth', authRateLimiter);

  router.post('/auth/signup', async (req, res, next) => {
    try {
      const parsed = SignupSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid registration details.',
        });
      }

      const result = await registerPasswordAccount(parsed.data);
      if ('error' in result) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.status(201).json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/auth/login', async (req, res, next) => {
    try {
      const parsed = LoginSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid login credentials.',
        });
      }

      const result = await authenticatePasswordAccount(parsed.data);
      if ('error' in result) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/auth/logout', requireAuth, (req, res) => {
    if (req.token && req.token.startsWith('lm_')) {
      revokeSessionToken(req.token);
    }
    return res.json({ ok: true });
  });

  router.get('/auth/me', requireAuth, (req, res) => {
    return res.json({ user: req.user });
  });

  router.use('/tutor', tutorRateLimiter, requireAuth);

  router.post('/tutor/start', async (req, res, next) => {
    try {
      const ownerUid = options.requireAuth === false ? null : req.user.uid;
      const session = await createRun(ownerUid);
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

      const ownerUid = options.requireAuth === false ? null : req.user.uid;
      const session = await resetRun(parsed.data.runId, ownerUid);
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

      const ownerUid = options.requireAuth === false ? null : req.user.uid;
      const result = evaluateFn
        ? await processLearnerMessage(parsed.data.runId, parsed.data.message, evaluateFn, ownerUid)
        : await processLearnerMessage(parsed.data.runId, parsed.data.message, undefined, ownerUid);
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

      const ownerUid = options.requireAuth === false ? null : req.user.uid;
      const result = evaluateFn
        ? await revealSolution(parsed.data.runId, evaluateFn, ownerUid)
        : await revealSolution(parsed.data.runId, undefined, ownerUid);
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
