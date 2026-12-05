import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  auth,
  googleProvider,
  recordCompletedFirestoreSession,
  sanitizeSafeHttpsUrl,
  syncGoogleUserProfile,
  type StudentLearningProfile,
} from '../firebase';
import {
  loginWithPassword,
  logoutSession,
  setAuthTokenProvider,
  signupWithPassword,
} from '../services/tutorApi';

export interface AuthenticatedStudent {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  provider: 'google.com' | 'password';
  emailVerified: boolean;
}

interface AuthContextValue {
  user: AuthenticatedStudent | null;
  authReady: boolean;
  profile: StudentLearningProfile;
  signInWithGoogle: (rememberMe?: boolean) => Promise<AuthenticatedStudent>;
  signInWithEmail: (email: string, password: string) => Promise<AuthenticatedStudent>;
  signUpWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<AuthenticatedStudent>;
  logout: () => Promise<void>;
  recordSessionCompleted: (params: {
    sessionId: string;
    turnsUsed: number;
    hintsUsed: number;
    understandingLevel: 'Demonstrated Understanding' | 'Developing' | 'Getting Started';
  }) => Promise<void>;
}

const DEFAULT_PROFILE: StudentLearningProfile = {
  currentTopic: 'Binary Search',
  learningStatus: 'Not Started',
  practiceSessions: 0,
  displayName: 'Student',
  photoUrl: '',
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthenticatedStudent | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<StudentLearningProfile>(DEFAULT_PROFILE);

  // Server-issued Bearer token held strictly in memory (never in localStorage/sessionStorage)
  const memoryTokenRef = useRef<string | null>(null);
  const profileRef = useRef<StudentLearningProfile>(DEFAULT_PROFILE);
  profileRef.current = profile;

  const getToken = useCallback(async (): Promise<string | null> => {
    if (auth.currentUser) {
      try {
        return await auth.currentUser.getIdToken();
      } catch {
        return null;
      }
    }
    return memoryTokenRef.current;
  }, []);

  useEffect(() => {
    setAuthTokenProvider(getToken);
    return () => setAuthTokenProvider(null);
  }, [getToken]);

  useEffect(() => {
    const isJsdom =
      typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
    if (isJsdom) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        memoryTokenRef.current = null;
        const safePhoto = sanitizeSafeHttpsUrl(firebaseUser.photoURL);
        const student: AuthenticatedStudent = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName:
            firebaseUser.displayName ||
            (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Student'),
          photoUrl: safePhoto,
          provider: 'google.com',
          emailVerified: Boolean(firebaseUser.emailVerified),
        };
        setUser(student);
        try {
          const synced = await syncGoogleUserProfile(firebaseUser);
          setProfile(synced);
        } catch (err) {
          console.error('Failed to sync Google user profile:', err);
          setProfile({
            ...DEFAULT_PROFILE,
            displayName: student.displayName,
            photoUrl: safePhoto,
          });
        }
      } else if (!memoryTokenRef.current) {
        setUser(null);
        setProfile(DEFAULT_PROFILE);
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(
    async (rememberMe = true): Promise<AuthenticatedStudent> => {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      const credential = await signInWithPopup(auth, googleProvider);
      const fbUser = credential.user;

      if (!fbUser.emailVerified) {
        await signOut(auth);
        throw new Error('Your Google account email must be verified to sign in.');
      }

      memoryTokenRef.current = null;
      const safePhoto = sanitizeSafeHttpsUrl(fbUser.photoURL);
      const student: AuthenticatedStudent = {
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName:
          fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'Student'),
        photoUrl: safePhoto,
        provider: 'google.com',
        emailVerified: true,
      };
      setUser(student);

      try {
        const synced = await syncGoogleUserProfile(fbUser);
        setProfile(synced);
      } catch (err) {
        console.error('Profile sync warning:', err);
      }

      return student;
    },
    []
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthenticatedStudent> => {
      const result = await loginWithPassword(email, password);
      memoryTokenRef.current = result.token;
      const student: AuthenticatedStudent = {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
        photoUrl: '',
        provider: 'password',
        emailVerified: result.user.emailVerified,
      };
      setUser(student);
      setProfile({
        ...DEFAULT_PROFILE,
        displayName: student.displayName,
      });
      return student;
    },
    []
  );

  const signUpWithEmail = useCallback(
    async (
      fullName: string,
      email: string,
      password: string
    ): Promise<AuthenticatedStudent> => {
      const result = await signupWithPassword(fullName, email, password);
      memoryTokenRef.current = result.token;
      const student: AuthenticatedStudent = {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
        photoUrl: '',
        provider: 'password',
        emailVerified: result.user.emailVerified,
      };
      setUser(student);
      setProfile({
        ...DEFAULT_PROFILE,
        displayName: student.displayName,
      });
      return student;
    },
    []
  );

  const logout = useCallback(async () => {
    if (memoryTokenRef.current) {
      await logoutSession();
    }
    memoryTokenRef.current = null;
    setUser(null);
    setProfile(DEFAULT_PROFILE);
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

  const recordSessionCompleted = useCallback(
    async (params: {
      sessionId: string;
      turnsUsed: number;
      hintsUsed: number;
      understandingLevel: 'Demonstrated Understanding' | 'Developing' | 'Getting Started';
    }) => {
      const nextCount = profileRef.current.practiceSessions + 1;

      setProfile((prev) => ({
        ...prev,
        practiceSessions: prev.practiceSessions + 1,
        learningStatus:
          params.understandingLevel === 'Demonstrated Understanding'
            ? 'Completed'
            : prev.learningStatus === 'Completed'
              ? 'Completed'
              : 'In Progress',
      }));

      if (user?.provider === 'google.com' && auth.currentUser) {
        try {
          await recordCompletedFirestoreSession({
            uid: user.uid,
            sessionId: params.sessionId,
            turnsUsed: params.turnsUsed,
            hintsUsed: params.hintsUsed,
            understandingLevel: params.understandingLevel,
            nextSessionCount: nextCount,
          });
        } catch (err) {
          console.error('Failed to persist session to Firestore:', err);
        }
      }
    },
    [user]
  );

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      profile,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      logout,
      recordSessionCompleted,
    }),
    [
      user,
      authReady,
      profile,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      logout,
      recordSessionCompleted,
    ]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
