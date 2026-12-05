import { memo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { StudyShowcaseStage } from './StudyShowcaseStage';
import { LiquidGlassCard } from './LiquidGlassCard';
import { LearnMateLogo } from './LearnMateLogo';
import { AuthForms, type AuthViewMode } from './AuthForms';
import { LIQUID_EASE, pageStageVariants } from '../animations/variants';

interface LoginPageProps {
  authMode: AuthViewMode;
  direction: number;
  onSwitchMode: (nextMode: AuthViewMode) => void;
  onLoginSuccess: (email: string) => void;
}

export const LoginPage = memo(function LoginPage({
  authMode,
  direction,
  onSwitchMode,
  onLoginSuccess,
}: LoginPageProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      key="auth-experience"
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
      transition={{ duration: 0.35, ease: LIQUID_EASE }}
      className="relative z-10 mx-auto w-full max-w-[1320px] flex-1 flex items-center px-4 py-6 sm:px-8 sm:py-10 lg:px-12 lg:py-12 focus:outline-none"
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
              onSwitchMode={onSwitchMode}
              onLoginSuccess={onLoginSuccess}
            />
          </LiquidGlassCard>

          {/* Quiet legal/context line below card */}
          <p className="mt-5 text-center text-[12.5px] text-[#534B6D]">
            LearnMate AI Student Portal · Protected by Google OAuth &amp; verified session tokens
          </p>
        </motion.div>
      </motion.div>
    </motion.main>
  );
});
