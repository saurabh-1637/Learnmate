import { z } from 'zod';
import { DEFAULT_RATE_LIMIT_MAX, DEFAULT_SERVER_PORT } from './constants.js';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(DEFAULT_SERVER_PORT),
  FRONTEND_URL: z.string().trim().default('http://localhost:5173'),
  APP_URL: z.string().trim().optional(),
  DATABASE_URL: z.string().trim().optional(),
  DB_SSL: z.enum(['true', 'false']).optional(),
  GEMINI_API_KEY: z.string().trim().optional(),
  GEMINI_MODEL: z.string().trim().optional(),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(DEFAULT_RATE_LIMIT_MAX),
});

function parseAllowedOrigins(frontendUrlRaw, appUrlRaw) {
  const parts = String(frontendUrlRaw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const origin of parts) {
    const valid = z.string().url().safeParse(origin);
    if (!valid.success) {
      throw new Error(
        `Invalid server environment configuration: FRONTEND_URL contains invalid URL (${origin}).`
      );
    }
  }

  if (appUrlRaw && appUrlRaw !== 'MY_APP_URL') {
    const validApp = z.string().url().safeParse(appUrlRaw);
    if (validApp.success) {
      parts.push(appUrlRaw);
    }
  }

  return Array.from(new Set(parts));
}

function isPlaceholderDatabaseUrl(url) {
  if (!url) return true;
  if (url.includes('your-neon-host.neon.tech')) return true;
  return !/^postgres(ql)?:\/\//i.test(url);
}

function isPlaceholderApiKey(key) {
  if (!key) return true;
  return key === 'your_api_key_here' || key === 'MY_GEMINI_API_KEY';
}

function isPlaceholderModel(model) {
  return model === 'your_supported_model_name';
}

const DEPRECATED_GEMINI_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

function resolveGeminiModel(rawModel) {
  const trimmed = String(rawModel || '').trim();
  if (!trimmed || isPlaceholderModel(trimmed)) {
    return trimmed ? '' : 'gemini-4-hydrogen';
  }
  if (DEPRECATED_GEMINI_MODELS.has(trimmed.toLowerCase())) {
    return 'gemini-4-hydrogen';
  }
  return trimmed;
}

export function validateConfig(rawEnv = process.env) {
  const parsed = EnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid server environment configuration: ${issues.join('; ')}`);
  }

  const data = parsed.data;
  const allowedOrigins = parseAllowedOrigins(data.FRONTEND_URL, data.APP_URL);
  const dbConfigured = !isPlaceholderDatabaseUrl(data.DATABASE_URL);
  const apiKeyConfigured = !isPlaceholderApiKey(data.GEMINI_API_KEY);
  const modelValid = !isPlaceholderModel(data.GEMINI_MODEL || '');
  const resolvedModel = resolveGeminiModel(data.GEMINI_MODEL);

  return {
    port: data.PORT,
    frontendUrl: allowedOrigins[0] || 'http://localhost:5173',
    allowedOrigins,
    appUrl: data.APP_URL || '',
    databaseUrl: dbConfigured ? data.DATABASE_URL : '',
    dbSsl: data.DB_SSL,
    geminiApiKey: apiKeyConfigured ? data.GEMINI_API_KEY : '',
    geminiModel: modelValid ? resolvedModel : '',
    rateLimitMax: data.RATE_LIMIT_MAX,
    status: {
      dbConfigured,
      apiKeyConfigured,
      modelConfigured: Boolean(modelValid && resolvedModel),
    },
  };
}

let cachedStartupWarningsLogged = false;

export function logStartupConfigStatus() {
  const cfg = validateConfig(process.env);
  if (!cachedStartupWarningsLogged) {
    cachedStartupWarningsLogged = true;
    if (!cfg.status.dbConfigured) {
      console.warn(
        '[startup] DATABASE_URL is not configured. Using in-memory mock store for tutor sessions.'
      );
    }
    if (!cfg.status.apiKeyConfigured) {
      console.warn(
        '[startup] GEMINI_API_KEY is not configured. AI evaluation endpoints will return 503 until configured.'
      );
    }
    if (process.env.GEMINI_MODEL === 'your_supported_model_name') {
      console.warn(
        '[startup] GEMINI_MODEL is set to placeholder value. Set a supported Gemini model name.'
      );
    } else if (
      process.env.GEMINI_MODEL &&
      DEPRECATED_GEMINI_MODELS.has(process.env.GEMINI_MODEL.trim().toLowerCase())
    ) {
      console.warn(
        `[startup] GEMINI_MODEL="${process.env.GEMINI_MODEL}" is deprecated. Falling back to gemini-4-hydrogen.`
      );
    }
    if (
      process.env.NODE_ENV === 'production' &&
      cfg.allowedOrigins.some((origin) => /localhost|127\.0\.0\.1/i.test(origin))
    ) {
      console.warn(
        '[startup] FRONTEND_URL includes localhost in production mode. Set FRONTEND_URL to your deployed frontend origin.'
      );
    }
  }
  return cfg;
}
