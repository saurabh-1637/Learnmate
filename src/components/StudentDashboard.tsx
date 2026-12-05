import { useCallback, useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Clock,
  Layers,
  GraduationCap,
  Code2,
  Lightbulb,
  Sparkles,
  User,
  LogOut,
  CheckCircle2,
  CircleDashed,
  Activity,
  ShieldCheck,
} from 'lucide-react';
import { DashboardTopNav, type DashboardTab } from './DashboardTopNav';
import { FloatingBottomNav } from './FloatingBottomNav';
import { LiquidGlassCard } from './LiquidGlassCard';
import { LIQUID_EASE } from '../animations/variants';
import { useAuth } from '../contexts/AuthContext';
import { sanitizeSafeHttpsUrl } from '../firebase';

interface StudentDashboardProps {
  studentEmail: string;
  initialTab?: DashboardTab;
  onOpenBinarySearch: () => void;
  onLogout: () => void;
}

type DashboardView = DashboardTab;

const LEARNING_STEPS = [
  {
    number: '01',
    title: 'Understand the Concept',
    description:
      'Build clear mental models of sorted intervals and midpoint comparisons before writing code.',
    icon: BookOpen,
    iconTint: 'text-[#6D28D9]',
  },
  {
    number: '02',
    title: 'Solve the Practice Problem',
    description:
      'Work through structured challenges at your own pace with immediate boundary feedback.',
    icon: Code2,
    iconTint: 'text-[#9333EA]',
  },
  {
    number: '03',
    title: 'Get Guided AI Hints',
    description:
      'Unlock thoughtful, step-by-step conceptual prompts whenever you want clarity.',
    icon: Lightbulb,
    iconTint: 'text-[#DB2777]',
  },
];

const ARRAY_PREVIEW = [2, 7, 11, 16, 23, 31, 45];

export function StudentDashboard({
  studentEmail,
  initialTab = 'home',
  onOpenBinarySearch,
  onLogout,
}: StudentDashboardProps) {
  const [activeView, setActiveView] = useState<DashboardView>(initialTab);
  const [hoveredArrayIdx, setHoveredArrayIdx] = useState<number>(3);
  const shouldReduceMotion = useReducedMotion();
  const { user, profile } = useAuth();

  const resolvedEmail = user?.email || studentEmail;
  const resolvedName = user?.displayName || profile.displayName || 'Student';
  const safePhotoUrl = sanitizeSafeHttpsUrl(user?.photoUrl || profile.photoUrl);
  const learningStatus = profile.learningStatus || 'Not Started';
  const practiceSessions = profile.practiceSessions ?? 0;

  const overviewCards = useMemo(
    () => [
      {
        id: 'topic',
        label: 'Current Learning Topic',
        value: profile.currentTopic || 'Binary Search',
        icon: BookOpen,
        accentClass: 'text-[#6D28D9]',
      },
      {
        id: 'status',
        label: 'Learning Status',
        value: learningStatus,
        icon: CircleDashed,
        accentClass: 'text-[#9333EA]',
      },
      {
        id: 'sessions',
        label: 'Practice Sessions',
        value: String(practiceSessions),
        icon: Activity,
        accentClass: 'text-[#DB2777]',
        isNumeric: true,
      },
    ],
    [profile.currentTopic, learningStatus, practiceSessions]
  );

  const handleSelectTab = useCallback((tab: DashboardTab) => {
    setActiveView(tab);
  }, []);

  const handleStartLearning = useCallback(() => {
    onOpenBinarySearch();
  }, [onOpenBinarySearch]);

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden flex flex-col">
      {/* Top Navigation */}
      <DashboardTopNav
        activeTab={activeView}
        studentEmail={resolvedEmail}
        studentName={resolvedName}
        photoUrl={safePhotoUrl}
        onSelectTab={handleSelectTab}
        onLogout={onLogout}
      />

      {/* Main Content Container */}
      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 mx-auto w-full max-w-[1320px] flex-1 px-4 pt-6 pb-28 sm:px-8 sm:pt-8 sm:pb-32 lg:px-12 focus:outline-none"
      >
        <AnimatePresence mode="wait">
          {activeView === 'home' && (
            <motion.div
              key="dashboard-home"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: LIQUID_EASE }}
              className="space-y-7 sm:space-y-9"
            >
              {/* 2. Welcome Section */}
              <section aria-labelledby="welcome-heading" className="pt-1">
                <h1
                  id="welcome-heading"
                  className="font-display text-[30px] sm:text-[38px] lg:text-[42px] font-bold tracking-[-0.028em] text-[#1A142D] leading-[1.14]"
                  style={{ textWrap: 'balance' }}
                >
                  Welcome back, Student!
                </h1>
                <p className="mt-2.5 max-w-2xl text-[15.5px] sm:text-[16.5px] leading-relaxed text-[#534B6D]">
                  Every problem you solve brings you closer to understanding.
                </p>
              </section>

              {/* 3. Learning Overview */}
              <section aria-label="Learning Overview">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
                  {overviewCards.map((card, index) => {
                    const Icon = card.icon;
                    return (
                      <motion.div
                        key={card.id}
                        initial={
                          shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.45,
                          delay: 0.05 * index,
                          ease: LIQUID_EASE,
                        }}
                      >
                        <LiquidGlassCard
                          maxTilt={3}
                          className="p-5 sm:p-6 h-full"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="text-[13px] font-medium text-[#534B6D]">
                                {card.label}
                              </p>
                              <p
                                className={`font-display mt-2 text-[22px] sm:text-[25px] font-bold tracking-[-0.02em] text-[#1A142D] ${
                                  card.isNumeric ? 'tabular-nums' : ''
                                }`}
                              >
                                {card.value}
                              </p>
                            </div>
                            <div
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/85 bg-white/65 ${card.accentClass}`}
                              style={{
                                boxShadow:
                                  '0 8px 20px -8px rgba(88, 52, 138, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
                              }}
                              aria-hidden="true"
                            >
                              <Icon className="h-5 w-5" strokeWidth={1.85} />
                            </div>
                          </div>
                        </LiquidGlassCard>
                      </motion.div>
                    );
                  })}
                </div>
              </section>

              {/* 4. Featured Learning Card */}
              <section aria-labelledby="featured-topic-heading">
                <LiquidGlassCard maxTilt={2.2} className="p-6 sm:p-8 lg:p-10">
                  <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
                    {/* Left content column */}
                    <div className="lg:col-span-7 space-y-5">
                      <p className="text-[13px] font-semibold tracking-[0.01em] text-[#6D28D9]">
                        Recommended Starting Module
                      </p>

                      <div>
                        <h2
                          id="featured-topic-heading"
                          className="font-display text-[26px] sm:text-[32px] font-bold tracking-[-0.025em] text-[#1A142D] leading-tight"
                          style={{ textWrap: 'balance' }}
                        >
                          Master Binary Search
                        </h2>
                        <p className="mt-2.5 max-w-xl text-[15.5px] leading-relaxed text-[#534B6D]">
                          Learn how to find elements efficiently using a sorted array.
                        </p>
                      </div>

                      {/* Clean unboxed metadata row */}
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-1 text-[13.5px] text-[#352C50]">
                        <div className="inline-flex items-center gap-2">
                          <GraduationCap
                            className="h-4 w-4 text-[#7C3AED] shrink-0"
                            strokeWidth={1.9}
                            aria-hidden="true"
                          />
                          <span>
                            <span className="text-[#534B6D]">Difficulty:</span>{' '}
                            <strong className="font-semibold text-[#1A142D]">
                              Beginner
                            </strong>
                          </span>
                        </div>

                        <span className="hidden sm:inline text-[#C4B5FD]" aria-hidden="true">
                          ·
                        </span>

                        <div className="inline-flex items-center gap-2">
                          <Layers
                            className="h-4 w-4 text-[#9333EA] shrink-0"
                            strokeWidth={1.9}
                            aria-hidden="true"
                          />
                          <span>
                            <span className="text-[#534B6D]">Topic:</span>{' '}
                            <strong className="font-semibold text-[#1A142D]">
                              Data Structures and Algorithms
                            </strong>
                          </span>
                        </div>

                        <span className="hidden sm:inline text-[#C4B5FD]" aria-hidden="true">
                          ·
                        </span>

                        <div className="inline-flex items-center gap-2">
                          <Clock
                            className="h-4 w-4 text-[#DB2777] shrink-0"
                            strokeWidth={1.9}
                            aria-hidden="true"
                          />
                          <span>
                            <span className="text-[#534B6D]">Estimated duration:</span>{' '}
                            <strong className="font-semibold text-[#1A142D]">
                              10 minutes
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="pt-2">
                        <motion.button
                          type="button"
                          onClick={handleStartLearning}
                          whileHover={shouldReduceMotion ? undefined : { scale: 1.015 }}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                          className="lm-gradient-cta inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-2xl px-7 py-3.5 text-[15px] font-semibold tracking-[-0.01em] cursor-pointer whitespace-nowrap"
                        >
                          <span>Start Learning</span>
                          <ArrowRight className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                        </motion.button>
                      </div>
                    </div>

                    {/* Right interactive sorted-array schematic */}
                    <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[#1A142D]/8 pt-6 lg:pt-0 lg:pl-8">
                      <div className="py-1">
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <span className="text-[12.5px] font-semibold text-[#352C50]">
                            Interactive Array Preview
                          </span>
                          <span className="font-mono-math text-[12px] font-medium text-[#6D28D9]">
                            O(log n)
                          </span>
                        </div>

                        <div
                          className="grid grid-cols-7 gap-1.5 sm:gap-2"
                          role="group"
                          aria-label="Sorted array example"
                        >
                          {ARRAY_PREVIEW.map((num, idx) => {
                            const isSelected = hoveredArrayIdx === idx;
                            return (
                              <button
                                key={num}
                                type="button"
                                aria-pressed={isSelected}
                                aria-label={`Index ${idx}, value ${num}`}
                                onMouseEnter={() => setHoveredArrayIdx(idx)}
                                onFocus={() => setHoveredArrayIdx(idx)}
                                onClick={() => setHoveredArrayIdx(idx)}
                                className={`flex flex-col items-center justify-center min-h-[54px] rounded-xl border transition-all duration-150 cursor-pointer ${
                                  isSelected
                                    ? 'border-[#7C3AED]/60 bg-gradient-to-br from-[#7C3AED] to-[#C026D3] text-white shadow-md -translate-y-0.5'
                                    : 'border-white/85 bg-white/75 text-[#1A142D] hover:bg-white'
                                }`}
                              >
                                <span className="font-mono-math text-[13.5px] font-semibold tabular-nums">
                                  {num}
                                </span>
                                <span
                                  className={`font-mono-math text-[10px] mt-0.5 tabular-nums ${
                                    isSelected ? 'text-white/90' : 'text-[#534B6D]'
                                  }`}
                                >
                                  [{idx}]
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div
                          aria-live="polite"
                          className="mt-4 flex items-center justify-between text-[12px] text-[#534B6D]"
                        >
                          <span>Inspecting index {hoveredArrayIdx}</span>
                          <span className="font-mono-math font-medium text-[#1A142D] tabular-nums">
                            value = {ARRAY_PREVIEW[hoveredArrayIdx]}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </LiquidGlassCard>
              </section>

              {/* 5. How You Will Learn & 6. Recent Activity */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-7 items-stretch">
                {/* How You Will Learn */}
                <section
                  aria-labelledby="how-learn-heading"
                  className="lg:col-span-8 flex flex-col"
                >
                  <div className="mb-4">
                    <h2
                      id="how-learn-heading"
                      className="font-display text-[20px] sm:text-[22px] font-bold tracking-[-0.02em] text-[#1A142D]"
                    >
                      How You Will Learn
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 flex-1">
                    {LEARNING_STEPS.map((step) => {
                      const Icon = step.icon;
                      return (
                        <LiquidGlassCard
                          key={step.number}
                          maxTilt={3}
                          className="p-5 sm:p-6 h-full"
                        >
                          <div className="flex flex-col h-full">
                            <div className="flex items-center justify-between gap-3 mb-4">
                              <div
                                className={`flex h-10 w-10 items-center justify-center rounded-xl border border-white/85 bg-white/75 ${step.iconTint}`}
                                style={{
                                  boxShadow:
                                    '0 8px 18px -8px rgba(88, 52, 138, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
                                }}
                                aria-hidden="true"
                              >
                                <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                              </div>
                              <span className="font-mono-math text-[12px] font-medium text-[#5B527A] tabular-nums">
                                {step.number}
                              </span>
                            </div>

                            <h3 className="font-display text-[17px] font-semibold tracking-[-0.015em] text-[#1A142D] leading-snug">
                              {step.title}
                            </h3>
                            <p className="mt-2 text-[13.5px] leading-relaxed text-[#534B6D]">
                              {step.description}
                            </p>
                          </div>
                        </LiquidGlassCard>
                      );
                    })}
                  </div>
                </section>

                {/* 6. Recent Activity (Empty State) */}
                <section
                  aria-labelledby="recent-activity-heading"
                  className="lg:col-span-4 flex flex-col"
                >
                  <div className="mb-4">
                    <h2
                      id="recent-activity-heading"
                      className="font-display text-[20px] sm:text-[22px] font-bold tracking-[-0.02em] text-[#1A142D]"
                    >
                      Recent Activity
                    </h2>
                  </div>

                  <LiquidGlassCard
                    maxTilt={3}
                    className="p-6 flex-1 flex flex-col justify-center"
                  >
                    <div className="flex flex-col items-center text-center py-4">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/85 bg-white/70 text-[#7C3AED] mb-4"
                        style={{
                          boxShadow:
                            '0 10px 22px -8px rgba(88, 52, 138, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
                        }}
                        aria-hidden="true"
                      >
                        <Compass className="h-5 w-5" strokeWidth={1.85} />
                      </div>
                      <p className="font-display text-[17px] font-semibold text-[#1A142D]">
                        {practiceSessions > 0
                          ? `${practiceSessions} Practice ${practiceSessions === 1 ? 'Session' : 'Sessions'} Completed`
                          : 'Your learning journey starts here!'}
                      </p>
                      <p className="mt-1.5 max-w-xs text-[13.5px] leading-relaxed text-[#534B6D]">
                        {practiceSessions > 0
                          ? `Current status: ${learningStatus} on ${profile.currentTopic || 'Binary Search'}.`
                          : 'Completed topics and practice sessions will appear here once you begin.'}
                      </p>
                    </div>
                  </LiquidGlassCard>
                </section>
              </div>
            </motion.div>
          )}

          {activeView === 'learn' && (
            <motion.div
              key="dashboard-learn"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: LIQUID_EASE }}
              className="space-y-6"
            >
              <div>
                <h1 className="font-display text-[30px] sm:text-[36px] font-bold tracking-[-0.025em] text-[#1A142D]">
                  My Learning
                </h1>
                <p className="mt-2 text-[15.5px] text-[#534B6D]">
                  Focus on one core concept at a time for lasting mastery.
                </p>
              </div>

              <LiquidGlassCard maxTilt={2.5} className="p-6 sm:p-9">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-2.5 max-w-xl">
                    <p className="text-[13px] font-semibold text-[#6D28D9]">
                      Current Module · {learningStatus}
                    </p>
                    <h2 className="font-display text-[26px] font-bold text-[#1A142D]">
                      Master Binary Search
                    </h2>
                    <p className="text-[15px] leading-relaxed text-[#534B6D]">
                      Learn how to find elements efficiently using a sorted array.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1 text-[13px] font-medium text-[#534B6D]">
                      <span>Beginner</span>
                      <span aria-hidden="true">·</span>
                      <span>Data Structures and Algorithms</span>
                      <span aria-hidden="true">·</span>
                      <span>10 minutes</span>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    onClick={handleStartLearning}
                    whileHover={shouldReduceMotion ? undefined : { scale: 1.015 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                    className="lm-gradient-cta inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2.5 rounded-2xl px-7 py-3.5 text-[15px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <span>Start Learning</span>
                    <ArrowRight className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                  </motion.button>
                </div>
              </LiquidGlassCard>
            </motion.div>
          )}

          {activeView === 'progress' && (
            <motion.div
              key="dashboard-progress"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: LIQUID_EASE }}
              className="space-y-6"
            >
              <div>
                <h1 className="font-display text-[30px] sm:text-[36px] font-bold tracking-[-0.025em] text-[#1A142D]">
                  Progress
                </h1>
                <p className="mt-2 text-[15.5px] text-[#534B6D]">
                  Your authentic learning milestones will be recorded here as you practice.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
                {overviewCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <LiquidGlassCard key={card.id} maxTilt={3} className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-[13px] font-medium text-[#534B6D]">
                            {card.label}
                          </p>
                          <p
                            className={`font-display mt-2 text-[24px] font-bold text-[#1A142D] ${
                              card.isNumeric ? 'tabular-nums' : ''
                            }`}
                          >
                            {card.value}
                          </p>
                        </div>
                        <div className={`flex h-11 w-11 items-center justify-center rounded-2xl border border-white/85 bg-white/65 ${card.accentClass}`}>
                          <Icon className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                        </div>
                      </div>
                    </LiquidGlassCard>
                  );
                })}
              </div>

              <LiquidGlassCard enableTilt={false} className="p-8 sm:p-10">
                <div className="flex flex-col items-center text-center max-w-md mx-auto py-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/85 bg-white/70 text-[#7C3AED] mb-4">
                    <Sparkles className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                  </div>
                  <h2 className="font-display text-[19px] font-semibold text-[#1A142D]">
                    {practiceSessions > 0
                      ? `${profile.currentTopic || 'Binary Search'} · ${learningStatus}`
                      : 'Your learning journey starts here!'}
                  </h2>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#534B6D]">
                    {practiceSessions > 0
                      ? `You have completed ${practiceSessions} practice ${practiceSessions === 1 ? 'session' : 'sessions'}. Keep refining your step-by-step reasoning!`
                      : 'No practice sessions have been completed yet. Start your first topic to begin tracking real progress.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleStartLearning}
                    className="lm-gradient-cta mt-6 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-6 py-2.5 text-[14px] font-semibold cursor-pointer"
                  >
                    <span>{practiceSessions > 0 ? 'Continue Binary Search' : 'Start Binary Search'}</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </LiquidGlassCard>
            </motion.div>
          )}

          {activeView === 'profile' && (
            <motion.div
              key="dashboard-profile"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: LIQUID_EASE }}
              className="space-y-6 max-w-2xl"
            >
              <div>
                <h1 className="font-display text-[30px] sm:text-[36px] font-bold tracking-[-0.025em] text-[#1A142D]">
                  Student Profile
                </h1>
                <p className="mt-2 text-[15.5px] text-[#534B6D]">
                  Manage your LearnMate AI session and study preferences.
                </p>
              </div>

              <LiquidGlassCard maxTilt={2.5} className="p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#1A142D]/8">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/85 bg-gradient-to-br from-[#7C3AED]/15 to-[#EC4899]/15 text-[#6D28D9]">
                    {safePhotoUrl ? (
                      <img
                        src={safePhotoUrl}
                        alt={resolvedName}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <User className="h-7 w-7" strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-[20px] font-bold text-[#1A142D]">
                      {resolvedName !== 'Student' ? resolvedName : 'Student Account'}
                    </h2>
                    <p className="mt-0.5 text-[14.5px] text-[#534B6D] truncate">
                      {resolvedEmail || 'student@learnmate.ai'}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6D28D9]">
                      <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      <span>
                        {user?.provider === 'google.com'
                          ? 'Verified via Google Sign-In'
                          : 'Verified Student Session'}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="py-6 space-y-4 text-[14.5px]">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#534B6D]">Current Learning Topic</span>
                    <span className="font-semibold text-[#1A142D]">
                      {profile.currentTopic || 'Binary Search'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#534B6D]">Learning Status</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1A142D]">
                      <CheckCircle2 className="h-4 w-4 text-[#7C3AED]" strokeWidth={1.9} aria-hidden="true" />
                      <span>{profile.learningStatus || 'Not Started'}</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#534B6D]">Practice Sessions</span>
                    <span className="font-semibold text-[#1A142D] tabular-nums">
                      {profile.practiceSessions ?? 0}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#1A142D]/8 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveView('home')}
                    className="lm-glass-button min-h-[44px] rounded-xl px-4 py-2 text-[14px] font-semibold cursor-pointer"
                  >
                    Back to Home
                  </button>

                  <button
                    type="button"
                    onClick={onLogout}
                    className="lm-glass-button inline-flex items-center gap-2 min-h-[44px] rounded-xl px-4 py-2 text-[14px] font-semibold text-[#BE123C] cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              </LiquidGlassCard>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* 7. Floating Bottom Navigation */}
      <FloatingBottomNav
        activeTab={activeView}
        onSelectTab={handleSelectTab}
      />
    </div>
  );
}
