import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { MotionConfig, AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { LiquidBackground } from './components/LiquidBackground';
import { type AuthViewMode } from './components/AuthForms';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import type { DashboardTab } from './components/DashboardTopNav';
import { LIQUID_EASE } from './animations/variants';

const LoginPage = lazy(() =>
  import('./components/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const StudentDashboard = lazy(() =>
  import('./components/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const BinarySearchPage = lazy(() =>
  import('./components/BinarySearchPage').then((m) => ({ default: m.BinarySearchPage }))
);

type AppRoute = '/' | '/dashboard' | '/learn/binary-search';

function resolveRouteFromPath(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/learn/binary-search') return '/learn/binary-search';
  if (normalized === '/dashboard') return '/dashboard';
  return '/';
}

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="relative z-10 flex flex-1 items-center justify-center p-8"
    >
      <div className="lm-liquid-glass rounded-2xl px-6 py-4 text-[14px] font-semibold text-[#2B2244]">
        Loading workspace...
      </div>
    </div>
  );
}

function AppShell() {
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRouteFromPath(window.location.pathname)
  );
  const [studentEmail, setStudentEmail] = useState('');
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('home');
  const [authMode, setAuthMode] = useState<AuthViewMode>('login');
  const [direction, setDirection] = useState(1);
  const shouldReduceMotion = useReducedMotion();
  const { user, authReady, logout } = useAuth();

  useEffect(() => {
    function handlePopState() {
      setRoute(resolveRouteFromPath(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Enforce client-side route protection once auth readiness settles
  useEffect(() => {
    if (!authReady) return;
    if (!user && route !== '/') {
      if (window.location.pathname !== '/') {
        window.history.replaceState({}, '', '/');
      }
      setRoute('/');
    } else if (user && route === '/') {
      setStudentEmail(user.email);
      setDashboardTab('home');
      if (window.location.pathname !== '/dashboard') {
        window.history.replaceState({}, '', '/dashboard');
      }
      setRoute('/dashboard');
    }
  }, [authReady, user, route]);

  const handleSwitchMode = useCallback(
    (nextMode: AuthViewMode) => {
      if (nextMode === 'signup' || (authMode === 'login' && nextMode === 'forgot')) {
        setDirection(1);
      } else {
        setDirection(-1);
      }
      setAuthMode(nextMode);
    },
    [authMode]
  );

  const handleLoginSuccess = useCallback(
    (email: string) => {
      setStudentEmail(email);
      setDashboardTab('home');
      navigate('/dashboard');
    },
    [navigate]
  );

  const handleLogout = useCallback(async () => {
    await logout();
    setStudentEmail('');
    setAuthMode('login');
    setDirection(-1);
    navigate('/');
  }, [logout, navigate]);

  const handleOpenBinarySearch = useCallback(() => {
    navigate('/learn/binary-search');
  }, [navigate]);

  const handleNavigateDashboardFromLearn = useCallback(
    (tab: DashboardTab = 'home') => {
      setDashboardTab(tab);
      navigate('/dashboard');
    },
    [navigate]
  );

  const effectiveRoute: AppRoute = user ? route : '/';

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen w-full overflow-x-hidden flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[#1A142D] focus:shadow-lg"
        >
          Skip to main content
        </a>

        {/* Animated ambient liquid mesh + floating glass spheres */}
        <LiquidBackground />

        <AnimatePresence mode="wait">
          {effectiveRoute === '/' && (
            <Suspense fallback={<RouteLoadingFallback />}>
              <LoginPage
                authMode={authMode}
                direction={direction}
                onSwitchMode={handleSwitchMode}
                onLoginSuccess={handleLoginSuccess}
              />
            </Suspense>
          )}

          {effectiveRoute === '/dashboard' && (
            <motion.div
              key="dashboard-experience"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.35, ease: LIQUID_EASE }}
              className="relative z-10 flex-1 flex flex-col"
            >
              <Suspense fallback={<RouteLoadingFallback />}>
                <StudentDashboard
                  key={dashboardTab}
                  studentEmail={user?.email || studentEmail}
                  initialTab={dashboardTab}
                  onOpenBinarySearch={handleOpenBinarySearch}
                  onLogout={handleLogout}
                />
              </Suspense>
            </motion.div>
          )}

          {effectiveRoute === '/learn/binary-search' && (
            <motion.div
              key="binary-search-experience"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.35, ease: LIQUID_EASE }}
              className="relative z-10 flex-1 flex flex-col"
            >
              <Suspense fallback={<RouteLoadingFallback />}>
                <BinarySearchPage
                  onNavigateDashboard={handleNavigateDashboardFromLearn}
                />
              </Suspense>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
