import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getFirebaseAdminAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FIREBASE_CONFIG_PATH = path.resolve(__dirname, '../../firebase-applet-config.json');

// Ephemeral fallback secret for server-issued password session tokens when AUTH_SESSION_SECRET is unset
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32);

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

// In-memory store for server-hashed student email/password accounts
const passwordAccounts = new Map();

function hashPassword(password, existingSalt = null) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  const candidateHex = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(originalHex, 'hex');
  const b = Buffer.from(candidateHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export function issueSessionToken(user) {
  const payload = {
    uid: user.uid,
    email: user.email,
    name: user.displayName,
    provider: user.provider || 'password',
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
  if (typeof token !== 'string' || !token.startsWith('lm_')) {
    return null;
  }
  const body = token.slice(3);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0) return null;

  const encodedPayload = body.slice(0, dotIdx);
  const providedSig = body.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) return null;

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
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return {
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

export function registerPasswordAccount({ fullName, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (passwordAccounts.has(normalizedEmail)) {
    return { error: 'An account with this email already exists. Please sign in instead.', status: 409 };
  }

  const uid = `pwd_${crypto.randomUUID().replace(/-/g, '')}`;
  const passwordHash = hashPassword(password);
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

export function authenticatePasswordAccount({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const account = passwordAccounts.get(normalizedEmail);
  if (!account || !verifyPassword(password, account.passwordHash)) {
    return { error: 'Invalid student email or password.', status: 401 };
  }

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
  if (!token || typeof token !== 'string') {
    return null;
  }

  // 1. Check server-issued HMAC session token
  if (token.startsWith('lm_')) {
    return verifySessionToken(token);
  }

  // 2. Verify Firebase ID Token (Google Sign-In) using projectId-only Admin Auth
  const adminAuth = getConfiguredFirebaseAdminAuth();
  if (!adminAuth) {
    return null;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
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

    req.user = verifiedUser;
    return next();
  };
}

export function clearPasswordAccountsForTesting() {
  passwordAccounts.clear();
}
