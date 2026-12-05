import {
  memo,
  useCallback,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Bot,
  Send,
  Eye,
  RotateCcw,
  Loader2,
  AlertCircle,
  Award,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import type { UnderstandingLabel } from '../../services/tutorApi';
import { LIQUID_EASE } from '../../animations/variants';
import { TutorMessageList, type TutorChatMessage } from './TutorMessageList';

export type { TutorChatMessage };

interface AITutorPanelProps {
  runId: string | null;
  messages: TutorChatMessage[];
  turn: number;
  hintsUsed: number;
  isComplete: boolean;
  understanding: UnderstandingLabel;
  nextStep: string | null;
  isStarting: boolean;
  isSending: boolean;
  error: string | null;
  onSendMessage: (message: string) => Promise<void>;
  onShowSolution: () => Promise<void>;
  onStartNewRun: () => Promise<void>;
  onRetryStart: () => Promise<void>;
}

export const AITutorPanel = memo(function AITutorPanel({
  runId,
  messages,
  turn,
  hintsUsed,
  isComplete,
  understanding,
  nextStep,
  isStarting,
  isSending,
  error,
  onSendMessage,
  onShowSolution,
  onStartNewRun,
  onRetryStart,
}: AITutorPanelProps) {
  const [draftMessage, setDraftMessage] = useState('');
  const shouldReduceMotion = useReducedMotion();

  const isRequestInFlight = isStarting || isSending;
  const inputDisabled = !runId || isComplete || isRequestInFlight;

  const submitDraft = useCallback(async () => {
    if (inputDisabled) return;

    const toSend = draftMessage.trim();
    if (!toSend) {
      document.getElementById('tutor-chat-input')?.focus();
      return;
    }

    setDraftMessage('');
    await onSendMessage(toSend);
  }, [draftMessage, inputDisabled, onSendMessage]);

  const handleSubmit = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      await submitDraft();
    },
    [submitDraft]
  );

  const handleInputKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && (inputDisabled || !draftMessage.trim())) {
        e.preventDefault();
      }
    },
    [draftMessage, inputDisabled]
  );

  const handleDraftChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setDraftMessage(e.target.value);
  }, []);

  const handleShowSolutionClick = useCallback(async () => {
    if (inputDisabled) return;
    await onShowSolution();
  }, [inputDisabled, onShowSolution]);

  const handleResetClick = useCallback(async () => {
    if (isRequestInFlight) return;
    setDraftMessage('');
    await onStartNewRun();
  }, [isRequestInFlight, onStartNewRun]);

  const handleRetryClick = useCallback(async () => {
    if (isRequestInFlight) return;
    await onRetryStart();
  }, [isRequestInFlight, onRetryStart]);

  return (
    <aside
      aria-labelledby="ai-tutor-heading"
      className="lm-learn-glass rounded-[28px] p-6 sm:p-7 flex flex-col"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#1A142D]/8">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/90 bg-gradient-to-br from-[#EFF6FF] to-[#EDE9FE] text-[#4F46E5]"
            style={{
              boxShadow:
                '0 8px 18px -8px rgba(79, 70, 229, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
            }}
            aria-hidden="true"
          >
            <Bot className="h-5 w-5" strokeWidth={1.9} />
          </div>
          <div>
            <h2
              id="ai-tutor-heading"
              className="font-display text-[19px] font-bold tracking-[-0.02em] text-[#1A142D]"
            >
              Your AI Learning Tutor
            </h2>
          </div>
        </div>
      </div>

      {/* Authoritative Server Counters */}
      <div className="flex items-center justify-between gap-4 py-3.5 border-b border-[#1A142D]/8 text-[13px] font-medium text-[#534B6D]">
        <div className="flex items-center gap-1.5">
          <span>Hints:</span>
          <span className="font-mono-math font-semibold text-[#1A142D] tabular-nums">
            {hintsUsed}/2
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span>Turns:</span>
          <span className="font-mono-math font-semibold text-[#1A142D] tabular-nums">
            {turn}/3
          </span>
        </div>
      </div>

      {/* Chat Message Bubbles (memoized to prevent re-renders while typing) */}
      <TutorMessageList
        messages={messages}
        isStarting={isStarting}
        isSending={isSending}
        understanding={understanding}
      />

      {/* Assessment & Next Step Summary when run is complete */}
      <AnimatePresence>
        {isComplete && (understanding || nextStep) && (
          <motion.div
            key="run-summary-card"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: LIQUID_EASE }}
            className="mb-4 rounded-2xl border border-[#4F46E5]/25 bg-white/80 p-4 space-y-2 text-[13px]"
          >
            {understanding && (
              <div className="flex items-center gap-2 text-[#1A142D]">
                <Award className="h-4 w-4 shrink-0 text-[#4F46E5]" strokeWidth={2} aria-hidden="true" />
                <span>
                  <span className="text-[#534B6D]">Understanding:</span>{' '}
                  <strong className="font-semibold text-[#1E1B4B]">
                    {understanding}
                  </strong>
                </span>
              </div>
            )}
            {nextStep && (
              <div className="flex items-start gap-2 text-[#464166]">
                <ArrowRight className="h-4 w-4 mt-0.5 shrink-0 text-[#0284C7]" strokeWidth={2} aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-[#1A142D]">Next step:</strong>{' '}
                  {nextStep}
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Real API / Network Error Banner (Never fakes AI output) */}
      <AnimatePresence>
        {error && (
          <motion.div
            key="tutor-error-banner"
            role="alert"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: LIQUID_EASE }}
            className="mb-3.5 rounded-2xl border border-[#E11D48]/30 bg-white/85 px-3.5 py-3 text-[12.5px] text-[#9F1239]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-[#E11D48]" strokeWidth={2} aria-hidden="true" />
              <div className="flex-1 space-y-2">
                <p className="leading-relaxed font-medium">{error}</p>
                {!runId && (
                  <button
                    type="button"
                    onClick={handleRetryClick}
                    disabled={isRequestInFlight}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#4F46E5] hover:text-[#3730A3] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry connection</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Chat Input & Send Button */}
      <form onSubmit={handleSubmit} className="space-y-1.5">
        <div className="flex items-center gap-2">
          <label htmlFor="tutor-chat-input" className="sr-only">
            Explain your Binary Search reasoning
          </label>
          <input
            id="tutor-chat-input"
            type="text"
            maxLength={1000}
            value={draftMessage}
            onChange={handleDraftChange}
            onKeyDown={handleInputKeyDown}
            disabled={inputDisabled}
            placeholder={
              isComplete
                ? 'Run complete — start a new run'
                : !runId
                  ? 'Waiting for tutor connection...'
                  : 'Explain your step-by-step reasoning...'
            }
            className="lm-glass-input w-full min-h-[46px] rounded-2xl px-4 py-2.5 text-[14px] text-[#1A142D] placeholder:text-[#5B527A] disabled:opacity-65 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={inputDisabled || !draftMessage.trim()}
            aria-label="Send message to AI tutor"
            className="lm-learn-cta flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        </div>
        {draftMessage.length >= 800 && (
          <p className="text-right font-mono-math text-[11px] text-[#534B6D] tabular-nums">
            {draftMessage.length}/1000 characters
          </p>
        )}
      </form>

      {/* Action Buttons: Show Solution & Start New Run */}
      <div className="mt-4 pt-4 border-t border-[#1A142D]/8 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleShowSolutionClick}
          disabled={inputDisabled}
          className="lm-glass-button inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-[#1A142D] cursor-pointer whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed"
        >
          <Eye className="h-4 w-4 text-[#4F46E5]" strokeWidth={1.9} aria-hidden="true" />
          <span>Show Solution</span>
        </button>

        <button
          type="button"
          onClick={handleResetClick}
          disabled={isRequestInFlight}
          className="lm-glass-button inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-[#1A142D] cursor-pointer whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed"
        >
          <RotateCcw className="h-4 w-4 text-[#0284C7]" strokeWidth={1.9} aria-hidden="true" />
          <span>Start New Run</span>
        </button>
      </div>
    </aside>
  );
});
