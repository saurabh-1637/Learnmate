import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface StudentLearningProfile {
  currentTopic: string;
  learningStatus: 'Not Started' | 'In Progress' | 'Completed';
  practiceSessions: number;
  displayName: string;
  photoUrl: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function sanitizeSafeHttpsUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim().slice(0, 500);
  if (!trimmed.startsWith('https://')) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString().slice(0, 500) : '';
  } catch {
    return '';
  }
}

function clampString(value: string, maxLen: number, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export async function syncGoogleUserProfile(user: User): Promise<StudentLearningProfile> {
  if (!VALID_ID_REGEX.test(user.uid)) {
    throw new Error('Invalid user identifier format.');
  }

  const profilePath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/info`;
  const profileRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  const safeDisplayName = clampString(
    user.displayName || (user.email ? user.email.split('@')[0] : 'Student'),
    100,
    'Student'
  );
  const safePhotoUrl = sanitizeSafeHttpsUrl(user.photoURL);
  const safeEmail = clampString(user.email || '', 254, '');
  const providerId = clampString(
    user.providerData?.[0]?.providerId || 'google.com',
    64,
    'google.com'
  );

  let existingSnap;
  try {
    existingSnap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const batch = writeBatch(db);
  let resultProfile: StudentLearningProfile;

  if (existingSnap.exists()) {
    const existingData = existingSnap.data();
    const currentTopic =
      typeof existingData.currentTopic === 'string' && existingData.currentTopic.trim()
        ? existingData.currentTopic.slice(0, 80)
        : 'Binary Search';
    const learningStatus =
      existingData.learningStatus === 'In Progress' || existingData.learningStatus === 'Completed'
        ? existingData.learningStatus
        : 'Not Started';
    const practiceSessions =
      typeof existingData.practiceSessions === 'number' && existingData.practiceSessions >= 0
        ? Math.min(100000, Math.floor(existingData.practiceSessions))
        : 0;

    batch.update(profileRef, {
      displayName: safeDisplayName,
      photoUrl: safePhotoUrl,
      updatedAt: serverTimestamp(),
    });

    if (safeEmail) {
      batch.set(
        privateRef,
        {
          uid: user.uid,
          email: safeEmail,
          emailVerified: Boolean(user.emailVerified),
          providerId,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    resultProfile = {
      displayName: safeDisplayName,
      photoUrl: safePhotoUrl,
      currentTopic,
      learningStatus,
      practiceSessions,
    };
  } else {
    batch.set(profileRef, {
      uid: user.uid,
      displayName: safeDisplayName,
      photoUrl: safePhotoUrl,
      currentTopic: 'Binary Search',
      learningStatus: 'Not Started',
      practiceSessions: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (safeEmail) {
      batch.set(privateRef, {
        uid: user.uid,
        email: safeEmail,
        emailVerified: Boolean(user.emailVerified),
        providerId,
        updatedAt: serverTimestamp(),
      });
    }

    resultProfile = {
      displayName: safeDisplayName,
      photoUrl: safePhotoUrl,
      currentTopic: 'Binary Search',
      learningStatus: 'Not Started',
      practiceSessions: 0,
    };
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${profilePath} | ${privatePath}`);
  }

  return resultProfile;
}

export async function recordCompletedFirestoreSession(params: {
  uid: string;
  sessionId: string;
  turnsUsed: number;
  hintsUsed: number;
  understandingLevel: 'Demonstrated Understanding' | 'Developing' | 'Getting Started';
  nextSessionCount: number;
}): Promise<void> {
  if (!VALID_ID_REGEX.test(params.uid) || !VALID_ID_REGEX.test(params.sessionId)) {
    return;
  }

  const profileRef = doc(db, 'users', params.uid);
  const sessionRef = doc(db, 'users', params.uid, 'sessions', params.sessionId);
  const sessionPath = `users/${params.uid}/sessions/${params.sessionId}`;

  const turns = Math.max(0, Math.min(3, Math.floor(params.turnsUsed)));
  const hints = Math.max(0, Math.min(2, Math.floor(params.hintsUsed)));
  const nextCount = Math.max(0, Math.min(100000, Math.floor(params.nextSessionCount)));
  const nextStatus =
    params.understandingLevel === 'Demonstrated Understanding' ? 'Completed' : 'In Progress';

  const batch = writeBatch(db);
  batch.set(sessionRef, {
    id: params.sessionId,
    uid: params.uid,
    topic: 'Binary Search',
    status: 'completed',
    turnsUsed: turns,
    hintsUsed: hints,
    understandingLevel: params.understandingLevel,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(profileRef, {
    currentTopic: 'Binary Search',
    learningStatus: nextStatus,
    practiceSessions: nextCount,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sessionPath);
  }
}
