import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getFirebaseAdminAuth } from 'firebase-admin/auth';

const scryptAsync = promisify(crypto.scrypt);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FIREBASE_CONFIG_PATH = path.resolve(__dirname, '../../firebase-applet-config.json');

// Ephemeral fallback secret for server-issued password session tokens when AUTH_SESSION_SECRET is unset
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32);

// Constant dummy hash used to equalize timing when an account email is not found
const DUMMY_PASSWORD_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

const MAX_PASSWORD_ACCOUNTS = 10000;
const MAX_REVOKED_TOKENS = 5000;
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_BEARER_TOKEN_LENGTH = 4096;

function getSessionSecret() {
  const configured = process.env.AUTH_SESSION_SECRET;
  if (configured && configured.length >= 16) {
    return Buffer.from(configured, 'utf8');
  }
  return EPHEMERAL_SESSION_SECRET;
}

let cachedAdminAuth = null;
let adminInitAttempted = false;

function getConfiguredFirebaseAdminAuth() {
  if (cachedAdminAuth) return cachedAdminAuth;
  if (adminInitAttempted) return null;
  adminInitAttempted = true;

  try {
    if (!fs.existsSync(FIREBASE_CONFIG_PATH)) return null;
    const raw = fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8');
    const cfg = JSON.parse(raw);
    const projectId = typeof cfg?.projectId === 'string' ? cfg.projectId.trim() : '';
    if (!projectId || projectId === 'remixed-project-id') {
      return null;
    }

    const app = getApps().length ? getApp() : initializeApp({ projectId });
    cachedAdminAuth = getFirebaseAdminAuth(app);
    return cachedAdminAuth;
  } catch (err) {
    console.warn('Firebase Admin Auth initialization skipped:', err?.message || 'Unknown error');
    return null;
  }
}

// Bounded in-memory stores for password accounts, failed login throttling, and revoked tokens
const passwordAccounts = new Map();
const failedLoginTracker = new Map();
const revokedTokens = new Map();

function pruneRevokedTokens(now = Date.now()) {
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now || revokedTokens.size > MAX_REVOKED_TOKENS) {
      revokedTokens.delete(jti);
    } else {
      break;
    }
  }
}

function pruneFailedLogins(now = Date.now()) {
  if (failedLoginTracker.size <= MAX_PASSWORD_ACCOUNTS) return;
  for (const [email, entry] of failedLoginTracker.entries()) {
    if (entry.lockedUntil <= now) {
      failedLoginTracker.delete(email);
    }
    if (failedLoginTracker.size <= MAX_PASSWORD_ACCOUNTS) break;
  }
}

async function hashPasswordAsync(password, existingSalt = null) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derivedBuf = await scryptAsync(password, salt, 64);
  return `${salt}:${Buffer.from(derivedBuf).toString('hex')}`;
}

async function verifyPasswordAsync(password, storedHash) {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  const candidateBuf = Buffer.from(await scryptAsync(password, salt, 64));
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (originalBuf.length !== candidateBuf.length) return false;
  return crypto.timingSafeEqual(originalBuf, candidateBuf);
}

export function issueSessionToken(user) {
  const payload = {
    jti: crypto.randomUUID(),
    uid: user.uid,
    email: user.email,
    name: user.displayName,
    provider: user.provider || 'password',
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `lm_${encodedPayload}.${signature}`;
}

export function verifySessionToken(token) {
  if (
    typeof token !== 'string' ||
    token.length > MAX_BEARER_TOKEN_LENGTH ||
    !token.startsWith('lm_')
  ) {
    return null;
  }
  const body = token.slice(3);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0) return null;

  const encodedPayload = body.slice(0, dotIdx);
  const providedSig = body.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig || providedSig.includes('.')) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string'
    ) {
      return null;
    }
    const now = Date.now();
    if (now > parsed.exp) {
      return null;
    }
    if (revokedTokens.has(parsed.jti)) {
      return null;
    }
    return {
      jti: parsed.jti,
      exp: parsed.exp,
      uid: parsed.uid,
      email: typeof parsed.email === 'string' ? parsed.email : '',
      displayName: typeof parsed.name === 'string' ? parsed.name : 'Student',
      provider: typeof parsed.provider === 'string' ? parsed.provider : 'password',
      emailVerified: true,
    };
  } catch {
    return null;
  }
}

export function revokeSessionToken(token) {
  const verified = verifySessionToken(token);
  if (!verified || !verified.jti) return false;
  pruneRevokedTokens();
  revokedTokens.set(verified.jti, verified.exp);
  return true;
}

export async function registerPasswordAccount({ fullName, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (passwordAccounts.has(normalizedEmail)) {
    return { error: 'An account with this email already exists. Please sign in instead.', status: 409 };
  }

  if (passwordAccounts.size >= MAX_PASSWORD_ACCOUNTS) {
    const oldestKey = passwordAccounts.keys().next().value;
    if (oldestKey) passwordAccounts.delete(oldestKey);
  }

  const uid = `pwd_${crypto.randomUUID().replace(/-/g, '')}`;
  const passwordHash = await hashPasswordAsync(password);
  const account = {
    uid,
    email: normalizedEmail,
    displayName: fullName.trim(),
    passwordHash,
    provider: 'password',
  };
  passwordAccounts.set(normalizedEmail, account);

  const user = {
    uid: account.uid,
    email: account.email,
    displayName: account.displayName,
    provider: 'password',
    emailVerified: true,
  };
  return {
    user,
    token: issueSessionToken(user),
  };
}

export async function authenticatePasswordAccount({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const now = Date.now();
  const tracker = failedLoginTracker.get(normalizedEmail);

  if (tracker && tracker.lockedUntil > now) {
    return {
      error: 'Too many failed sign-in attempts for this account. Please wait a few minutes and try again.',
      status: 429,
    };
  }

  const account = passwordAccounts.get(normalizedEmail);
  // Always execute scrypt verification to prevent timing-based email enumeration
  const targetHash = account ? account.passwordHash : DUMMY_PASSWORD_HASH;
  const passwordMatches = await verifyPasswordAsync(password, targetHash);

  if (!account || !passwordMatches) {
    pruneFailedLogins(now);
    const prevCount =
      tracker && tracker.lockedUntil > 0 && tracker.lockedUntil <= now
        ? 0
        : (tracker?.count || 0);
    const nextCount = prevCount + 1;
    failedLoginTracker.set(normalizedEmail, {
      count: nextCount,
      lockedUntil: nextCount >= MAX_FAILED_LOGIN_ATTEMPTS ? now + LOGIN_LOCKOUT_MS : 0,
    });
    return { error: 'Invalid student email or password.', status: 401 };
  }

  failedLoginTracker.delete(normalizedEmail);

  const user = {
    uid: account.uid,
    email: account.email,
    displayName: account.displayName,
    provider: 'password',
    emailVerified: true,
  };
  return {
    user,
    token: issueSessionToken(user),
  };
}

export async function verifyBearerToken(token) {
  if (!token || typeof token !== 'string' || token.length > MAX_BEARER_TOKEN_LENGTH) {
    return null;
  }

  // 1. Check server-issued HMAC session token
  if (token.startsWith('lm_')) {
    const parsed = verifySessionToken(token);
    if (!parsed) return null;
    return {
      uid: parsed.uid,
      email: parsed.email,
      displayName: parsed.displayName,
      provider: parsed.provider,
      emailVerified: parsed.emailVerified,
    };
  }

  // 2. Verify Firebase ID Token (Google Sign-In) using projectId-only Admin Auth
  const adminAuth = getConfiguredFirebaseAdminAuth();
  if (!adminAuth) {
    return null;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token, true);
    if (!decoded || !decoded.uid) {
      return null;
    }
    if (decoded.email_verified !== true) {
      return null;
    }
    return {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      displayName:
        typeof decoded.name === 'string' && decoded.name.trim()
          ? decoded.name.trim()
          : (decoded.email || 'Student').split('@')[0],
      provider: decoded.firebase?.sign_in_provider || 'google.com',
      emailVerified: true,
    };
  } catch {
    return null;
  }
}

export function createAuthMiddleware(options = {}) {
  const enabled = options.requireAuth !== false;

  return async function requireAuth(req, res, next) {
    if (!enabled) {
      req.user = {
        uid: 'test-student',
        email: 'test@learnmate.ai',
        displayName: 'Test Student',
        provider: 'test',
        emailVerified: true,
      };
      return next();
    }

    const authHeader = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader);
    const token = match ? match[1].trim() : '';

    if (!token) {
      return res.status(401).json({
        error: 'Authentication required. Please sign in with Google or your student account.',
      });
    }

    const verifiedUser = await verifyBearerToken(token);
    if (!verifiedUser) {
      return res.status(401).json({
        error: 'Your session has expired or is invalid. Please sign in again.',
      });
    }

    req.token = token;
    req.user = verifiedUser;
    return next();
  };
}

export function clearPasswordAccountsForTesting() {
  passwordAccounts.clear();
  failedLoginTracker.clear();
  revokedTokens.clear();
}
