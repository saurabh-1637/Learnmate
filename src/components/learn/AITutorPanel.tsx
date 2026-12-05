import { memo, useState, useRef, useEffect, type FormEvent } from 'react';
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
import type {
  TutorResponseType,
  UnderstandingLabel,
} from '../../services/tutorApi';
import { LIQUID_EASE } from '../../animations/variants';

export interface TutorChatMessage {
  id: string;
  role: 'tutor' | 'learner';
  type?: TutorResponseType;
  message: string;
  turn?: number;
}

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

const TYPE_LABELS: Record<TutorResponseType, string> = {
  welcome: 'Welcome',
  hint: 'Progressive Hint',
  clarification: 'Clarification',
  summary: 'Evaluation Summary',
  redirect: 'Focus Redirect',
  solution: 'Worked Solution',
};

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
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isSending, understanding]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!runId || isComplete || isSending || isStarting) return;

    const toSend = draftMessage.trim();
    if (!toSend) {
      document.getElementById('tutor-chat-input')?.focus();
      return;
    }

    setDraftMessage('');
    await onSendMessage(toSend);
  }

  async function handleResetClick() {
    setDraftMessage('');
    await onStartNewRun();
  }

  const inputDisabled = !runId || isComplete || isSending || isStarting;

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

      {/* Chat Message Bubbles */}
      <div
        ref={chatScrollRef}
        role="log"
        aria-label="AI tutor conversation"
        aria-live="polite"
        className="py-4 space-y-3.5 min-h-[240px] max-h-[380px] overflow-y-auto pr-1 flex flex-col justify-start"
      >
        {isStarting && messages.length === 0 && (
          <div className="flex items-center gap-2 text-[13.5px] text-[#534B6D] py-4">
            <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5]" aria-hidden="true" />
            <span>Starting tutor session...</span>
          </div>
        )}

        {messages.map((item) => {
          if (item.role === 'learner') {
            return (
              <motion.div
                key={item.id}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: LIQUID_EASE }}
                className="flex justify-end"
              >
                <div className="max-w-[88%] rounded-2xl rounded-tr-md bg-gradient-to-br from-[#4F46E5] to-[#3B82F6] px-4 py-3 text-[13.5px] leading-relaxed text-white shadow-sm whitespace-pre-wrap break-words">
                  {item.message || '(empty message)'}
                </div>
              </motion.div>
            );
          }

          return (
            <motion.div
              key={item.id}
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: LIQUID_EASE }}
              className="flex flex-col items-start max-w-[95%]"
            >
              {item.type && item.type !== 'welcome' && (
                <span className="mb-1 text-[11px] font-semibold tracking-[0.02em] text-[#4338CA]">
                  {TYPE_LABELS[item.type]}
                </span>
              )}
              <div className="rounded-2xl rounded-tl-md border border-white/90 bg-white/85 px-4 py-3 text-[13.5px] leading-relaxed text-[#1A142D] shadow-xs whitespace-pre-wrap break-words">
                {item.message}
              </div>
            </motion.div>
          );
        })}

        {isSending && (
          <div className="flex items-start max-w-[90%]">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-md border border-white/90 bg-white/80 px-4 py-3 text-[13px] font-medium text-[#534B6D]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4F46E5]" aria-hidden="true" />
              <span>Evaluating your reasoning...</span>
            </div>
          </div>
        )}
      </div>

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
                    onClick={onRetryStart}
                    disabled={isStarting}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#4F46E5] hover:text-[#3730A3] cursor-pointer"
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
            onChange={(e) => setDraftMessage(e.target.value)}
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
          onClick={onShowSolution}
          disabled={!runId || isComplete || isSending || isStarting}
          className="lm-glass-button inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-[#1A142D] cursor-pointer whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed"
        >
          <Eye className="h-4 w-4 text-[#4F46E5]" strokeWidth={1.9} aria-hidden="true" />
          <span>Show Solution</span>
        </button>

        <button
          type="button"
          onClick={handleResetClick}
          disabled={isStarting || isSending}
          className="lm-glass-button inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-[#1A142D] cursor-pointer whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed"
        >
          <RotateCcw className="h-4 w-4 text-[#0284C7]" strokeWidth={1.9} aria-hidden="true" />
          <span>Start New Run</span>
        </button>
      </div>
    </aside>
  );
});
