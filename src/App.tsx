import { useState, useEffect } from 'react';
import { MotionConfig, AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { LiquidBackground } from './components/LiquidBackground';
import { StudyShowcaseStage } from './components/StudyShowcaseStage';
import { LiquidGlassCard } from './components/LiquidGlassCard';
import { LearnMateLogo } from './components/LearnMateLogo';
import { AuthForms, type AuthViewMode } from './components/AuthForms';
import { StudentDashboard } from './components/StudentDashboard';
import { BinarySearchPage } from './components/BinarySearchPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import type { DashboardTab } from './components/DashboardTopNav';
import { LIQUID_EASE, pageStageVariants } from './animations/variants';

type AppRoute = '/' | '/dashboard' | '/learn/binary-search';

function resolveRouteFromPath(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/learn/binary-search') return '/learn/binary-search';
  if (normalized === '/dashboard') return '/dashboard';
  return '/';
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

  function navigate(nextRoute: AppRoute) {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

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

  function handleSwitchMode(nextMode: AuthViewMode) {
    if (nextMode === 'signup' || (authMode === 'login' && nextMode === 'forgot')) {
      setDirection(1);
    } else {
      setDirection(-1);
    }
    setAuthMode(nextMode);
  }

  function handleLoginSuccess(email: string) {
    setStudentEmail(email);
    setDashboardTab('home');
    navigate('/dashboard');
  }

  async function handleLogout() {
    await logout();
    setStudentEmail('');
    setAuthMode('login');
    setDirection(-1);
    navigate('/');
  }

  function handleOpenBinarySearch() {
    navigate('/learn/binary-search');
  }

  function handleNavigateDashboardFromLearn(tab: DashboardTab = 'home') {
    setDashboardTab(tab);
    navigate('/dashboard');
  }

  const effectiveRoute: AppRoute = user ? route : '/';

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen w-full overflow-x-hidden flex flex-col">
        {/* Animated ambient liquid mesh + floating glass spheres */}
        <LiquidBackground />

        <AnimatePresence mode="wait">
          {effectiveRoute === '/' && (
            <motion.main
              key="auth-experience"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.35, ease: LIQUID_EASE }}
              className="relative z-10 mx-auto w-full max-w-[1320px] flex-1 flex items-center px-4 py-6 sm:px-8 sm:py-10 lg:px-12 lg:py-12"
            >
              <motion.div
                variants={shouldReduceMotion ? undefined : pageStageVariants}
                initial="hidden"
                animate="visible"
                className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12 xl:gap-16"
              >
                {/* Left Side (Desktop & Tablet showcase): 3D study illustration + floating glass objects */}
                <div className="hidden md:block md:mx-auto md:w-full md:max-w-[540px] lg:max-w-none lg:col-span-6 xl:col-span-7">
                  <StudyShowcaseStage />
                </div>

                {/* Right Side (Mobile full-bleed / Tablet centered / Desktop split): Liquid Glass Auth Panel */}
                <motion.div
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.72, delay: 0.08, ease: LIQUID_EASE }}
                  className="w-full max-w-[500px] mx-auto lg:max-w-none lg:col-span-6 xl:col-span-5"
                >
                  <LiquidGlassCard className="p-6 sm:p-9 xl:p-10">
                    {/* Brand Lockup inside panel */}
                    <div className="mb-7 flex items-center justify-between gap-4">
                      <LearnMateLogo size="md" />
                    </div>

                    {/* Login / Signup / Forgot Password views */}
                    <AuthForms
                      mode={authMode}
                      direction={direction}
                      onSwitchMode={handleSwitchMode}
                      onLoginSuccess={handleLoginSuccess}
                    />
                  </LiquidGlassCard>

                  {/* Quiet legal/context line below card */}
                  <p className="mt-5 text-center text-[12.5px] text-[#6A6186]">
                    LearnMate AI Student Portal · Protected by Google OAuth &amp; verified session tokens
                  </p>
                </motion.div>
              </motion.div>
            </motion.main>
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
              <StudentDashboard
                key={dashboardTab}
                studentEmail={user?.email || studentEmail}
                initialTab={dashboardTab}
                onOpenBinarySearch={handleOpenBinarySearch}
                onLogout={handleLogout}
              />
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
              <BinarySearchPage
                onNavigateDashboard={handleNavigateDashboardFromLearn}
              />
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
