import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  FRONTEND_URL: z
    .string()
    .trim()
    .url('FRONTEND_URL must be a valid http/https URL.')
    .default('http://localhost:5173'),
  APP_URL: z.string().trim().optional(),
  DATABASE_URL: z.string().trim().optional(),
  DB_SSL: z.enum(['true', 'false']).optional(),
  GEMINI_API_KEY: z.string().trim().optional(),
  GEMINI_MODEL: z.string().trim().optional(),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(30),
});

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

export function validateConfig(rawEnv = process.env) {
  const parsed = EnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid server environment configuration: ${issues.join('; ')}`);
  }

  const data = parsed.data;
  const dbConfigured = !isPlaceholderDatabaseUrl(data.DATABASE_URL);
  const apiKeyConfigured = !isPlaceholderApiKey(data.GEMINI_API_KEY);
  const modelValid = !isPlaceholderModel(data.GEMINI_MODEL || '');

  return {
    port: data.PORT,
    frontendUrl: data.FRONTEND_URL,
    appUrl: data.APP_URL || '',
    databaseUrl: dbConfigured ? data.DATABASE_URL : '',
    dbSsl: data.DB_SSL,
    geminiApiKey: apiKeyConfigured ? data.GEMINI_API_KEY : '',
    geminiModel:
      modelValid && data.GEMINI_MODEL ? data.GEMINI_MODEL : modelValid ? 'gemini-4-hydrogen' : '',
    rateLimitMax: data.RATE_LIMIT_MAX,
    status: {
      dbConfigured,
      apiKeyConfigured,
      modelConfigured: Boolean(modelValid && data.GEMINI_MODEL),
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
        '[startup] DATABASE_URL is not configured. Database-backed tutor endpoints will return 503 until configured.'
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
    }
  }
  return cfg;
}
