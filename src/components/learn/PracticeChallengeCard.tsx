import { memo, useCallback, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Code2, Send, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { LIQUID_EASE } from '../../animations/variants';

interface PracticeChallengeCardProps {
  answer: string;
  isSubmitting: boolean;
  isRunComplete: boolean;
  isTutorReady: boolean;
  hasSubmitted: boolean;
  onChangeAnswer: (value: string) => void;
  onSubmitAnswer: (answer: string) => Promise<void>;
}

const GUIDING_QUESTIONS = [
  'What is the initial value of low?',
  'What is the initial value of high?',
  'What is the first middle index?',
  'What is the value at the middle index?',
  'Which half should be eliminated?',
];

export const PracticeChallengeCard = memo(function PracticeChallengeCard({
  answer,
  isSubmitting,
  isRunComplete,
  isTutorReady,
  hasSubmitted,
  onChangeAnswer,
  onSubmitAnswer,
}: PracticeChallengeCardProps) {
  const [validationError, setValidationError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const handleSubmit = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (isSubmitting || isRunComplete || !isTutorReady) return;

      if (!answer.trim()) {
        setValidationError('Please enter your step-by-step reasoning before submitting.');
        textareaRef.current?.focus();
        return;
      }

      if (answer.length > 1000) {
        setValidationError('Please keep your reasoning within 1000 characters.');
        textareaRef.current?.focus();
        return;
      }

      setValidationError('');
      await onSubmitAnswer(answer);
    },
    [answer, isRunComplete, isSubmitting, isTutorReady, onSubmitAnswer]
  );

  const handleTextareaChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => {
      onChangeAnswer(e.target.value);
      setValidationError((prev) => (prev ? '' : prev));
    },
    [onChangeAnswer]
  );

  return (
    <section
      aria-labelledby="practice-challenge-heading"
      className="lm-learn-glass rounded-[28px] p-6 sm:p-8"
    >
      <div className="flex items-start gap-3.5 mb-4">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/90 bg-gradient-to-br from-[#EFF6FF] to-[#EDE9FE] text-[#0284C7]"
          style={{
            boxShadow:
              '0 8px 18px -8px rgba(2, 132, 199, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
          }}
          aria-hidden="true"
        >
          <Code2 className="h-5 w-5" strokeWidth={1.9} />
        </div>
        <div>
          <h2
            id="practice-challenge-heading"
            className="font-display text-[21px] sm:text-[24px] font-bold tracking-[-0.02em] text-[#1A142D]"
          >
            Find the Target
          </h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#464166]">
            Given the sorted array below, use Binary Search to find target 31.
          </p>
        </div>
      </div>

      {/* Array & Target specification strip */}
      <div className="my-5 rounded-2xl border border-white/85 bg-white/60 px-4 py-3.5 font-mono-math text-[13.5px] sm:text-[14px] text-[#1E1B4B] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="overflow-x-auto">
          <span className="font-semibold text-[#534B6D]">Array:</span>{' '}
          <span className="tabular-nums">[3, 8, 12, 17, 23, 31, 38, 42, 56]</span>
        </div>
        <div className="shrink-0">
          <span className="font-semibold text-[#534B6D]">Target:</span>{' '}
          <span className="font-bold text-[#0369A1] tabular-nums">31</span>
        </div>
      </div>

      {/* Guiding questions */}
      <div className="mb-6">
        <p className="text-[13.5px] font-semibold text-[#2B2244] mb-3">
          Answer these guiding questions in your response:
        </p>
        <ul className="space-y-2 text-[14.5px] text-[#3B355B]">
          {GUIDING_QUESTIONS.map((question) => (
            <li key={question} className="flex items-start gap-2.5">
              <span
                className="mt-2 h-1.5 w-1.5 rounded-full bg-[#4F46E5] shrink-0"
                aria-hidden="true"
              />
              <span>{question}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Answer Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div>
          <label
            htmlFor="binary-search-answer"
            className="block text-[13px] font-semibold text-[#2B2244] mb-1.5"
          >
            Your Step-by-Step Answer
          </label>
          <textarea
            ref={textareaRef}
            id="binary-search-answer"
            rows={4}
            maxLength={1000}
            value={answer}
            disabled={isRunComplete || isSubmitting || !isTutorReady}
            onChange={handleTextareaChange}
            placeholder={
              isRunComplete
                ? 'This run is complete. Click Start New Run in the tutor panel to try again.'
                : !isTutorReady
                  ? 'Waiting for tutor session to connect...'
                  : 'Example: Initial low = 0, high = 8, first mid = 4 (value 23), eliminate left half...'
            }
            aria-invalid={Boolean(validationError)}
            aria-describedby={
              validationError
                ? 'challenge-answer-error'
                : answer.length >= 800
                  ? 'challenge-answer-count'
                  : undefined
            }
            className={`lm-glass-input w-full rounded-2xl px-4 py-3 text-[14.5px] leading-relaxed text-[#1A142D] placeholder:text-[#5B527A] resize-y min-h-[112px] disabled:opacity-70 ${
              validationError ? 'lm-glass-input--error' : ''
            }`}
          />
          {answer.length >= 800 && (
            <p
              id="challenge-answer-count"
              className="mt-1 text-right font-mono-math text-[11.5px] text-[#534B6D] tabular-nums"
            >
              {answer.length}/1000 characters
            </p>
          )}
        </div>

        <AnimatePresence mode="wait">
          {validationError && (
            <motion.p
              key="challenge-error"
              id="challenge-answer-error"
              role="alert"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: LIQUID_EASE }}
              className="flex items-center gap-1.5 text-[13px] font-medium text-[#BE123C]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{validationError}</span>
            </motion.p>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {hasSubmitted && !validationError && (
            <motion.div
              key="challenge-submitted-status"
              role="status"
              aria-live="polite"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: LIQUID_EASE }}
              className="flex items-start gap-2.5 rounded-2xl border border-[#3B82F6]/25 bg-white/75 px-4 py-3 text-[13px] text-[#1E1B4B]"
            >
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-[#2563EB]" strokeWidth={2} aria-hidden="true" />
              <span>
                Submitted to Your AI Learning Tutor — check the tutor panel for real-time evaluation.
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="pt-1">
          <motion.button
            type="submit"
            disabled={isSubmitting || isRunComplete || !isTutorReady}
            whileHover={shouldReduceMotion ? undefined : { scale: 1.012 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="lm-learn-cta inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-6 py-3 text-[14.5px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-65 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Evaluating...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>Submit Answer</span>
              </>
            )}
          </motion.button>
        </div>
      </form>
    </section>
  );
});
