import { useState, type FormEvent } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  ArrowLeft,
  Check,
  Loader2,
  Info,
  AlertCircle,
} from 'lucide-react';
import { GlassInput } from './GlassInput';
import {
  LIQUID_EASE,
  authViewTransitionVariants,
} from '../animations/variants';
import {
  validateLoginForm,
  validateSignupForm,
  validateEmail,
  type ValidationErrors,
} from '../utils/validation';
import { useAuth } from '../contexts/AuthContext';

export type AuthViewMode = 'login' | 'signup' | 'forgot';

interface AuthFormsProps {
  mode: AuthViewMode;
  direction: number;
  onSwitchMode: (nextMode: AuthViewMode) => void;
  onLoginSuccess?: (email: string) => void;
}

interface PendingNotice {
  variant?: 'info' | 'error';
  title: string;
  detail: string;
}

function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function NoticeBanner({ notice }: { notice: PendingNotice | null }) {
  const shouldReduceMotion = useReducedMotion();
  const isError = notice?.variant === 'error';

  return (
    <AnimatePresence>
      {notice && (
        <motion.div
          role={isError ? 'alert' : 'status'}
          aria-live={isError ? 'assertive' : 'polite'}
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
          transition={{ duration: 0.25, ease: LIQUID_EASE }}
          className={`rounded-2xl border px-4 py-3.5 text-left shadow-sm backdrop-blur-md ${
            isError
              ? 'border-[#E11D48]/30 bg-white/85'
              : 'border-[#7C3AED]/25 bg-white/75'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {isError ? (
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]"
                strokeWidth={2}
                aria-hidden="true"
              />
            ) : (
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-[#6D28D9]"
                strokeWidth={2}
                aria-hidden="true"
              />
            )}
            <div className="text-[13px] leading-relaxed text-[#2D234A]">
              <p className={`font-semibold ${isError ? 'text-[#9F1239]' : 'text-[#1A142D]'}`}>
                {notice.title}
              </p>
              <p className={`mt-0.5 ${isError ? 'text-[#881337]' : 'text-[#534B6D]'}`}>
                {notice.detail}
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function GoogleSignInButton({
  isLoading,
  disabled,
  shouldReduceMotion,
  onClick,
}: {
  isLoading: boolean;
  disabled: boolean;
  shouldReduceMotion: boolean | null;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileHover={shouldReduceMotion ? undefined : { scale: 1.01 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.988 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className="lm-glass-button flex w-full min-h-[50px] items-center justify-center gap-3 rounded-2xl px-5 py-3 text-[14.5px] font-semibold cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed whitespace-nowrap"
    >
      {isLoading ? (
        <>
          <Loader2 className="h-[18px] w-[18px] animate-spin text-[#7C3AED]" aria-hidden="true" />
          <span>Connecting...</span>
        </>
      ) : (
        <>
          <GoogleGlyph />
          <span>Continue with Google</span>
        </>
      )}
    </motion.button>
  );
}

function focusFirstInvalidInput(fieldIds: Array<[string | undefined, string]>) {
  for (const [err, elementId] of fieldIds) {
    if (err) {
      document.getElementById(elementId)?.focus();
      return;
    }
  }
}

function formatGoogleAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in was cancelled before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    const currentHost =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'this domain';
    return `Domain "${currentHost}" is not authorized in Firebase Authentication yet. Add "${currentHost}" in Firebase Console -> Authentication -> Settings -> Authorized domains, or sign in with your student email and password.`;
  }
  if (code === 'auth/network-request-failed') {
    return 'Network connection error while contacting Google Sign-In. Please check your connection and retry.';
  }
  return err instanceof Error && err.message
    ? err.message
    : 'Unable to complete Google Sign-In. Please try again.';
}

export function AuthForms({ mode, direction, onSwitchMode, onLoginSuccess }: AuthFormsProps) {
  const shouldReduceMotion = useReducedMotion();
  const { signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth();

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Signup state
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Forgot password state
  const [resetEmail, setResetEmail] = useState('');

  // Shared UI feedback state
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [notice, setNotice] = useState<PendingNotice | null>(null);

  function switchView(nextMode: AuthViewMode) {
    setErrors({});
    setNotice(null);
    setIsSubmitting(false);
    setIsGoogleLoading(false);
    onSwitchMode(nextMode);
  }

  function clearFieldError(field: keyof ValidationErrors) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (notice) {
      setNotice(null);
    }
  }

  async function handleLoginSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting || isGoogleLoading) return;

    setNotice(null);
    const validationErrors = validateLoginForm({
      email: loginEmail,
      password: loginPassword,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      focusFirstInvalidInput([
        [validationErrors.email, 'login-email'],
        [validationErrors.password, 'login-password'],
      ]);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const student = await signInWithEmail(loginEmail.trim(), loginPassword);
      if (onLoginSuccess) {
        onLoginSuccess(student.email);
      }
    } catch (err) {
      setNotice({
        variant: 'error',
        title: 'Sign-in failed',
        detail:
          err instanceof Error
            ? err.message
            : 'Unable to verify your credentials. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSignupSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting || isGoogleLoading) return;

    setNotice(null);
    const validationErrors = validateSignupForm({
      fullName,
      email: signupEmail,
      password: signupPassword,
      confirmPassword,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      focusFirstInvalidInput([
        [validationErrors.fullName, 'signup-name'],
        [validationErrors.email, 'signup-email'],
        [validationErrors.password, 'signup-password'],
        [validationErrors.confirmPassword, 'signup-confirm-password'],
      ]);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const student = await signUpWithEmail(
        fullName.trim(),
        signupEmail.trim(),
        signupPassword
      );
      if (onLoginSuccess) {
        onLoginSuccess(student.email);
      }
    } catch (err) {
      setNotice({
        variant: 'error',
        title: 'Account creation failed',
        detail:
          err instanceof Error
            ? err.message
            : 'Unable to create your student account right now.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleForgotSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    setNotice(null);
    const emailError = validateEmail(resetEmail);
    if (emailError) {
      setErrors({ email: emailError });
      focusFirstInvalidInput([[emailError, 'reset-email']]);
      return;
    }

    setErrors({});
    setNotice({
      variant: 'info',
      title: 'Recovery guidance',
      detail:
        'If you signed in with Google, manage your password through your Google Account security settings. Otherwise, create a fresh student account or sign in with Google.',
    });
  }

  async function handleGoogleSignIn() {
    if (isSubmitting || isGoogleLoading) return;
    setNotice(null);
    setErrors({});
    setIsGoogleLoading(true);

    try {
      const student = await signInWithGoogle(rememberMe);
      if (onLoginSuccess) {
        onLoginSuccess(student.email);
      }
    } catch (err) {
      setNotice({
        variant: 'error',
        title: 'Google Sign-In failed',
        detail: formatGoogleAuthError(err),
      });
    } finally {
      setIsGoogleLoading(false);
    }
  }

  return (
    <AnimatePresence mode="wait" custom={direction}>
      {mode === 'login' && (
        <motion.div
          key="login-view"
          custom={direction}
          variants={shouldReduceMotion ? undefined : authViewTransitionVariants}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <div className="mb-7">
            <h1
              className="font-display text-[28px] sm:text-[32px] font-bold tracking-[-0.025em] text-[#1A142D] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Welcome Back!
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-[#534B6D]">
              Your journey towards understanding starts here.
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
            <GlassInput
              id="login-email"
              label="Student Email"
              type="email"
              autoComplete="email"
              placeholder="alex.rivera@university.edu"
              value={loginEmail}
              onChange={(e) => {
                setLoginEmail(e.target.value);
                clearFieldError('email');
              }}
              error={errors.email}
              icon={<Mail className="h-[18px] w-[18px]" strokeWidth={1.8} />}
            />

            <GlassInput
              id="login-password"
              label="Password"
              isPassword
              autoComplete="current-password"
              placeholder="Enter your password"
              value={loginPassword}
              onChange={(e) => {
                setLoginPassword(e.target.value);
                clearFieldError('password');
              }}
              error={errors.password}
              icon={<Lock className="h-[18px] w-[18px]" strokeWidth={1.8} />}
            />

            {/* Remember me & Forgot password row */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                role="checkbox"
                aria-checked={rememberMe}
                onClick={() => setRememberMe((prev) => !prev)}
                className="group inline-flex items-center gap-2.5 min-h-[44px] py-1 pr-2 text-[13.5px] font-medium text-[#42385E] hover:text-[#1A142D] transition-colors cursor-pointer"
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-[7px] border transition-all duration-150 ${
                    rememberMe
                      ? 'border-[#7C3AED] bg-gradient-to-br from-[#7C3AED] to-[#C026D3] text-white shadow-sm'
                      : 'border-[#B9B0D4] bg-white/70 text-transparent group-hover:border-[#8B5CF6]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                </span>
                <span>Remember me</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setResetEmail(loginEmail);
                  switchView('forgot');
                }}
                className="min-h-[44px] px-1 text-[13.5px] font-semibold text-[#6D28D9] hover:text-[#9333EA] transition-colors cursor-pointer whitespace-nowrap"
              >
                Forgot password?
              </button>
            </div>

            <NoticeBanner notice={notice} />

            {/* Primary Login CTA */}
            <motion.button
              type="submit"
              disabled={isSubmitting || isGoogleLoading}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.012 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="lm-gradient-cta flex w-full min-h-[52px] items-center justify-center gap-2.5 rounded-2xl px-6 py-3.5 text-[15px] font-semibold tracking-[-0.01em] cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
                  <span>Validating...</span>
                </>
              ) : (
                <>
                  <span>Login</span>
                  <ArrowRight className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                </>
              )}
            </motion.button>
          </form>

          {/* Subtle glass divider */}
          <div className="my-5 flex items-center gap-3.5" aria-hidden="true">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#1A142D]/12 to-[#1A142D]/12" />
            <span className="text-xs font-medium text-[#534B6D]">or</span>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#1A142D]/12 to-[#1A142D]/12" />
          </div>

          <GoogleSignInButton
            isLoading={isGoogleLoading}
            disabled={isSubmitting || isGoogleLoading}
            shouldReduceMotion={shouldReduceMotion}
            onClick={handleGoogleSignIn}
          />

          {/* Switch to Signup */}
          <div className="mt-6 text-center text-[14px] text-[#534B6D]">
            <span>New to LearnMate AI? </span>
            <button
              type="button"
              onClick={() => switchView('signup')}
              className="inline-flex items-center min-h-[44px] px-1 font-semibold text-[#6D28D9] hover:text-[#9333EA] underline decoration-[#6D28D9]/30 underline-offset-4 hover:decoration-[#9333EA] transition-colors cursor-pointer"
            >
              Create Student Account
            </button>
          </div>
        </motion.div>
      )}

      {mode === 'signup' && (
        <motion.div
          key="signup-view"
          custom={direction}
          variants={shouldReduceMotion ? undefined : authViewTransitionVariants}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <div className="mb-6">
            <h1
              className="font-display text-[28px] sm:text-[31px] font-bold tracking-[-0.025em] text-[#1A142D] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Create Student Account
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-[#534B6D]">
              Your journey towards understanding starts here.
            </p>
          </div>

          <form onSubmit={handleSignupSubmit} noValidate className="space-y-3.5">
            <GlassInput
              id="signup-name"
              label="Full Name"
              type="text"
              autoComplete="name"
              placeholder="Alex Rivera"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                clearFieldError('fullName');
              }}
              error={errors.fullName}
              icon={<User className="h-[18px] w-[18px]" strokeWidth={1.8} />}
            />

            <GlassInput
              id="signup-email"
              label="Student Email"
              type="email"
              autoComplete="email"
              placeholder="alex.rivera@university.edu"
              value={signupEmail}
              onChange={(e) => {
                setSignupEmail(e.target.value);
                clearFieldError('email');
              }}
              error={errors.email}
              icon={<Mail className="h-[18px] w-[18px]" strokeWidth={1.8} />}
            />

            <GlassInput
              id="signup-password"
              label="Password"
              isPassword
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={signupPassword}
              onChange={(e) => {
                setSignupPassword(e.target.value);
                clearFieldError('password');
              }}
              error={errors.password}
              hint="Minimum 8 characters with letters and numbers"
              icon={<Lock className="h-[18px] w-[18px]" strokeWidth={1.8} />}
            />

            <GlassInput
              id="signup-confirm-password"
              label="Confirm Password"
              isPassword
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearFieldError('confirmPassword');
              }}
              error={errors.confirmPassword}
              icon={<Lock className="h-[18px] w-[18px]" strokeWidth={1.8} />}
            />

            <div className="pt-1">
              <NoticeBanner notice={notice} />
            </div>

            <motion.button
              type="submit"
              disabled={isSubmitting || isGoogleLoading}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.012 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="lm-gradient-cta mt-2 flex w-full min-h-[52px] items-center justify-center gap-2.5 rounded-2xl px-6 py-3.5 text-[15px] font-semibold tracking-[-0.01em] cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <span>Create Account</span>
                  <ArrowRight className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                </>
              )}
            </motion.button>
          </form>

          <div className="my-4 flex items-center gap-3.5" aria-hidden="true">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#1A142D]/12 to-[#1A142D]/12" />
            <span className="text-xs font-medium text-[#534B6D]">or</span>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#1A142D]/12 to-[#1A142D]/12" />
          </div>

          <GoogleSignInButton
            isLoading={isGoogleLoading}
            disabled={isSubmitting || isGoogleLoading}
            shouldReduceMotion={shouldReduceMotion}
            onClick={handleGoogleSignIn}
          />

          <div className="mt-5 text-center text-[14px] text-[#534B6D]">
            <span>Already have an account? </span>
            <button
              type="button"
              onClick={() => switchView('login')}
              className="inline-flex items-center min-h-[44px] px-1 font-semibold text-[#6D28D9] hover:text-[#9333EA] underline decoration-[#6D28D9]/30 underline-offset-4 hover:decoration-[#9333EA] transition-colors cursor-pointer"
            >
              Login
            </button>
          </div>
        </motion.div>
      )}

      {mode === 'forgot' && (
        <motion.div
          key="forgot-view"
          custom={direction}
          variants={shouldReduceMotion ? undefined : authViewTransitionVariants}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <div className="mb-7">
            <h1
              className="font-display text-[28px] sm:text-[31px] font-bold tracking-[-0.025em] text-[#1A142D] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Reset Password
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-[#534B6D]">
              Enter your student email address and we will prepare your recovery link.
            </p>
          </div>

          <form onSubmit={handleForgotSubmit} noValidate className="space-y-5">
            <GlassInput
              id="reset-email"
              label="Student Email"
              type="email"
              autoComplete="email"
              placeholder="alex.rivera@university.edu"
              value={resetEmail}
              onChange={(e) => {
                setResetEmail(e.target.value);
                clearFieldError('email');
              }}
              error={errors.email}
              icon={<Mail className="h-[18px] w-[18px]" strokeWidth={1.8} />}
            />

            <NoticeBanner notice={notice} />

            <motion.button
              type="submit"
              disabled={isSubmitting}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.012 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="lm-gradient-cta flex w-full min-h-[52px] items-center justify-center gap-2.5 rounded-2xl px-6 py-3.5 text-[15px] font-semibold tracking-[-0.01em] cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
                  <span>Validating Email...</span>
                </>
              ) : (
                <>
                  <span>Send Reset Link</span>
                  <ArrowRight className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                </>
              )}
            </motion.button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => switchView('login')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-[14px] font-semibold text-[#6D28D9] hover:text-[#9333EA] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Back to Login</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
