import { memo, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import { LIQUID_EASE } from '../animations/variants';

interface GlassInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  id: string;
  label: string;
  icon: ReactNode;
  error?: string;
  hint?: string;
  isPassword?: boolean;
}

export const GlassInput = memo(function GlassInput({
  id,
  label,
  icon,
  error,
  hint,
  isPassword = false,
  className = '',
  type = 'text',
  ...rest
}: GlassInputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const resolvedType = isPassword ? (showPassword ? 'text' : 'password') : type;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={id}
        className="block text-[13px] font-semibold tracking-[-0.01em] text-[#2B2244]"
      >
        {label}
      </label>

      <motion.div
        animate={
          shouldReduceMotion
            ? undefined
            : {
                scale: isFocused ? 1.008 : 1,
              }
        }
        transition={{ duration: 0.18, ease: LIQUID_EASE }}
        className={`lm-glass-input relative flex items-center rounded-2xl px-3.5 min-h-[48px] ${
          error ? 'lm-glass-input--error' : ''
        }`}
      >
        <span
          className={`mr-2.5 flex items-center justify-center transition-colors duration-150 ${
            error
              ? 'text-[#E11D48]'
              : isFocused
                ? 'text-[#7C3AED]'
                : 'text-[#5B527A]'
          }`}
          aria-hidden="true"
        >
          {icon}
        </span>

        <input
          id={id}
          type={resolvedType}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? errorId : hint ? hintId : undefined
          }
          onFocus={(e) => {
            setIsFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            rest.onBlur?.(e);
          }}
          className="w-full bg-transparent py-3 text-[15px] font-medium text-[#1A142D] placeholder:text-[#645A82] placeholder:font-normal focus:outline-none"
          {...rest}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="ml-1 -mr-1.5 flex h-10 w-10 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#5B527A] transition-colors hover:bg-white/60 hover:text-[#1A142D]"
          >
            {showPassword ? (
              <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Eye className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
            )}
          </button>
        )}
      </motion.div>

      <AnimatePresence mode="wait">
        {error ? (
          <motion.p
            key="error"
            id={errorId}
            role="alert"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: LIQUID_EASE }}
            className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#BE123C] pt-0.5"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{error}</span>
          </motion.p>
        ) : hint ? (
          <p id={hintId} className="text-[12px] text-[#534B6D] pt-0.5">
            {hint}
          </p>
        ) : null}
      </AnimatePresence>
    </div>
  );
});
