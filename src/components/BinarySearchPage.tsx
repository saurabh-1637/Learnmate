import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { LearnMateLogo } from './LearnMateLogo';
import { ConceptCard } from './learn/ConceptCard';
import { InteractiveArrayVisualizer } from './learn/InteractiveArrayVisualizer';
import { PracticeChallengeCard } from './learn/PracticeChallengeCard';
import { AITutorPanel, type TutorChatMessage } from './learn/AITutorPanel';
import type { DashboardTab } from './DashboardTopNav';
import {
  startTutorRun,
  sendTutorMessage,
  requestTutorSolution,
  resetTutorRun,
  TutorRequestError,
  type UnderstandingLabel,
} from '../services/tutorApi';
import { LIQUID_EASE } from '../animations/variants';
import { useAuth } from '../contexts/AuthContext';

interface BinarySearchPageProps {
  onNavigateDashboard: (tab?: DashboardTab) => void;
}

const NAV_LINKS: Array<{ id: DashboardTab; label: string; isCurrent?: boolean }> = [
  { id: 'home', label: 'Dashboard' },
  { id: 'learn', label: 'Learn', isCurrent: true },
  { id: 'progress', label: 'Progress' },
  { id: 'profile', label: 'Profile' },
];

export function BinarySearchPage({ onNavigateDashboard }: BinarySearchPageProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [practiceAnswer, setPracticeAnswer] = useState('');
  const [hasSubmittedChallenge, setHasSubmittedChallenge] = useState(false);

  // Authoritative tutor run state from backend
  const [runId, setRunId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TutorChatMessage[]>([]);
  const [turn, setTurn] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [understanding, setUnderstanding] = useState<UnderstandingLabel>(null);
  const [nextStep, setNextStep] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);

  const shouldReduceMotion = useReducedMotion();
  const { recordSessionCompleted } = useAuth();
  const inFlightRef = useRef(false);

  const initRun = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsStarting(true);
    setTutorError(null);
    try {
      const session = await startTutorRun();
      setRunId(session.runId);
      setTurn(session.turn);
      setHintsUsed(session.hintsUsed);
      setIsComplete(session.isComplete);
      setUnderstanding(session.understanding);
      setNextStep(session.nextStep);
      setMessages([
        {
          id: `welcome-${session.runId}`,
          role: 'tutor',
          type: 'welcome',
          message: session.message,
          turn: 0,
        },
      ]);
    } catch (err) {
      setRunId(null);
      setMessages([]);
      setTutorError(
        err instanceof Error
          ? err.message
          : 'Unable to start the AI tutor session.'
      );
    } finally {
      inFlightRef.current = false;
      setIsStarting(false);
    }
  }, []);

  useEffect(() => {
    void initRun();
  }, [initRun]);

  const handleSendMessage = useCallback(
    async (messageText: string): Promise<boolean> => {
      if (!runId || isComplete || isSending || isStarting || inFlightRef.current) {
        return false;
      }

      inFlightRef.current = true;
      setTutorError(null);
      const optimisticLearnerId = `learner-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: optimisticLearnerId,
          role: 'learner',
          message: messageText,
        },
      ]);
      setIsSending(true);

      try {
        const response = await sendTutorMessage(runId, messageText);
        setTurn(response.turn);
        setHintsUsed(response.hintsUsed);
        setIsComplete(response.isComplete);
        setUnderstanding(response.understanding);
        setNextStep(response.nextStep);
        setMessages((prev) => [
          ...prev,
          {
            id: `tutor-${response.turn}-${Date.now()}`,
            role: 'tutor',
            type: response.type,
            message: response.message,
            turn: response.turn,
          },
        ]);
        if (response.isComplete && response.understanding) {
          void recordSessionCompleted({
            sessionId: runId,
            turnsUsed: response.turn,
            hintsUsed: response.hintsUsed,
            understandingLevel: response.understanding,
          });
        }
        return true;
      } catch (err) {
        // Roll back optimistic learner message if the request failed before consuming a turn
        setMessages((prev) => prev.filter((item) => item.id !== optimisticLearnerId));
        if (err instanceof TutorRequestError && err.status === 409) {
          setIsComplete(true);
        }
        setTutorError(
          err instanceof Error
            ? err.message
            : 'Failed to receive response from the AI tutor.'
        );
        return false;
      } finally {
        inFlightRef.current = false;
        setIsSending(false);
      }
    },
    [runId, isComplete, isSending, isStarting, recordSessionCompleted]
  );

  const handlePracticeSubmit = useCallback(
    async (answerText: string) => {
      const succeeded = await handleSendMessage(answerText);
      setHasSubmittedChallenge(succeeded);
    },
    [handleSendMessage]
  );

  const handleShowSolution = useCallback(async () => {
    if (!runId || isComplete || isSending || isStarting || inFlightRef.current) return;

    inFlightRef.current = true;
    setTutorError(null);
    setIsSending(true);
    try {
      const response = await requestTutorSolution(runId);
      setTurn(response.turn);
      setHintsUsed(response.hintsUsed);
      setIsComplete(response.isComplete);
      setUnderstanding(response.understanding);
      setNextStep(response.nextStep);
      setMessages((prev) => [
        ...prev,
        {
          id: `solution-${Date.now()}`,
          role: 'tutor',
          type: response.type,
          message: response.message,
          turn: response.turn,
        },
      ]);
      if (response.isComplete && response.understanding) {
        void recordSessionCompleted({
          sessionId: runId,
          turnsUsed: response.turn,
          hintsUsed: response.hintsUsed,
          understandingLevel: response.understanding,
        });
      }
    } catch (err) {
      if (err instanceof TutorRequestError && err.status === 409) {
        setIsComplete(true);
      }
      setTutorError(
        err instanceof Error
          ? err.message
          : 'Failed to retrieve the worked solution.'
      );
    } finally {
      inFlightRef.current = false;
      setIsSending(false);
    }
  }, [runId, isComplete, isSending, isStarting, recordSessionCompleted]);

  const handleStartNewRun = useCallback(async () => {
    if (isSending || inFlightRef.current) return;

    inFlightRef.current = true;
    setSelectedIndex(null);
    setPracticeAnswer('');
    setHasSubmittedChallenge(false);
    setTutorError(null);
    setIsStarting(true);

    try {
      const session = await resetTutorRun(runId);
      setRunId(session.runId);
      setTurn(session.turn);
      setHintsUsed(session.hintsUsed);
      setIsComplete(session.isComplete);
      setUnderstanding(session.understanding);
      setNextStep(session.nextStep);
      setMessages([
        {
          id: `welcome-${session.runId}`,
          role: 'tutor',
          type: 'welcome',
          message: session.message,
          turn: 0,
        },
      ]);
    } catch (err) {
      setTutorError(
        err instanceof Error
          ? err.message
          : 'Failed to reset the tutor run.'
      );
    } finally {
      inFlightRef.current = false;
      setIsStarting(false);
    }
  }, [isSending, runId]);

  const handleSelectIndex = useCallback((idx: number) => {
    setSelectedIndex(idx);
  }, []);

  const handleNavigateHome = useCallback(() => {
    onNavigateDashboard('home');
  }, [onNavigateDashboard]);

  const handleChangeAnswer = useCallback((value: string) => {
    setPracticeAnswer(value);
    setHasSubmittedChallenge(false);
  }, []);

  const handleTutorSendMessage = useCallback(
    async (msg: string) => {
      await handleSendMessage(msg);
    },
    [handleSendMessage]
  );

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden flex flex-col">
      {/* Subtle light-blue & lavender ambient atmosphere layered cleanly over liquid mesh */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(85% 65% at 15% 12%, rgba(224, 242, 254, 0.55) 0%, rgba(224, 242, 254, 0) 60%), radial-gradient(75% 65% at 88% 22%, rgba(237, 233, 254, 0.5) 0%, rgba(237, 233, 254, 0) 58%)',
        }}
      />

      {/* Top Navigation */}
      <motion.header
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: LIQUID_EASE }}
        className="relative z-20 mx-auto w-full max-w-[1320px] px-4 pt-4 sm:px-8 sm:pt-6 lg:px-12"
      >
        <div className="lm-topbar-glass flex items-center justify-between gap-2 sm:gap-4 md:gap-8 rounded-[22px] px-3 py-3 sm:px-6 sm:py-3.5">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={handleNavigateHome}
            className="text-left rounded-xl cursor-pointer shrink-0"
            aria-label="LearnMate AI Dashboard"
          >
            <LearnMateLogo size="sm" />
          </button>

          {/* Zone 2: Navigation Links */}
          <nav
            aria-label="Learning page navigation"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_LINKS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  if (!item.isCurrent) {
                    onNavigateDashboard(item.id);
                  }
                }}
                aria-current={item.isCurrent ? 'page' : undefined}
                className={`relative py-2 text-[14.5px] font-semibold tracking-[-0.01em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  item.isCurrent
                    ? 'text-[#4F46E5]'
                    : 'text-[#534B6D] hover:text-[#1A142D]'
                }`}
              >
                <span>{item.label}</span>
                {item.isCurrent && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#4F46E5] to-[#38BDF8]" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Back to Dashboard Button */}
          <div className="flex items-center shrink-0">
            <motion.button
              type="button"
              onClick={handleNavigateHome}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="lm-glass-button inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[44px] rounded-xl px-2.5 sm:px-4 py-2 text-[12.5px] sm:text-[13.5px] font-semibold text-[#1A142D] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 text-[#4F46E5] shrink-0" strokeWidth={2} aria-hidden="true" />
              <span className="sm:hidden">Dashboard</span>
              <span className="hidden sm:inline">Back to Dashboard</span>
            </motion.button>
          </div>
        </div>

        {/* Compact Mobile Nav Strip (only visible below md) */}
        <nav
          aria-label="Mobile learning navigation"
          className="mt-3 flex md:hidden items-center justify-between gap-1 rounded-2xl border border-white/80 bg-white/55 px-2 py-1.5 backdrop-blur-md"
        >
          {NAV_LINKS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                if (!item.isCurrent) {
                  onNavigateDashboard(item.id);
                }
              }}
              aria-current={item.isCurrent ? 'page' : undefined}
              className={`flex-1 min-h-[40px] rounded-xl px-2 py-1.5 text-[12.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                item.isCurrent
                  ? 'bg-white/90 text-[#4F46E5] shadow-xs'
                  : 'text-[#534B6D] hover:text-[#1A142D]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </motion.header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 mx-auto w-full max-w-[1320px] flex-1 px-4 pt-6 pb-14 sm:px-8 sm:pt-8 sm:pb-16 lg:px-12 focus:outline-none"
      >
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: LIQUID_EASE }}
          className="space-y-7 sm:space-y-8"
        >
          {/* Page Title */}
          <header className="max-w-2xl">
            <h1
              className="font-display text-[30px] sm:text-[38px] lg:text-[42px] font-bold tracking-[-0.028em] text-[#1A142D] leading-[1.14]"
              style={{ textWrap: 'balance' }}
            >
              Let&apos;s Master Binary Search
            </h1>
            <p className="mt-2.5 text-[15.5px] sm:text-[16.5px] leading-relaxed text-[#464166]">
              Understand the logic. Solve the problem. Build confidence.
            </p>
          </header>

          {/* Responsive Two-Column Learning Layout */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 items-start">
            {/* Left Primary Learning Flow */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-6">
              <ConceptCard />

              <InteractiveArrayVisualizer
                selectedIndex={selectedIndex}
                onSelectIndex={handleSelectIndex}
              />

              <PracticeChallengeCard
                answer={practiceAnswer}
                isSubmitting={isSending}
                isRunComplete={isComplete}
                isTutorReady={Boolean(runId) && !isStarting}
                hasSubmitted={hasSubmittedChallenge}
                onChangeAnswer={handleChangeAnswer}
                onSubmitAnswer={handlePracticeSubmit}
              />
            </div>

            {/* Right Sticky AI Tutor Panel */}
            <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-6">
              <AITutorPanel
                runId={runId}
                messages={messages}
                turn={turn}
                hintsUsed={hintsUsed}
                isComplete={isComplete}
                understanding={understanding}
                nextStep={nextStep}
                isStarting={isStarting}
                isSending={isSending}
                error={tutorError}
                onSendMessage={handleTutorSendMessage}
                onShowSolution={handleShowSolution}
                onStartNewRun={handleStartNewRun}
                onRetryStart={initRun}
              />
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
