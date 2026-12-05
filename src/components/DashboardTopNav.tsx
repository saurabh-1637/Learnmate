import { memo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { LogOut, User } from 'lucide-react';
import { LearnMateLogo } from './LearnMateLogo';
import { LIQUID_EASE } from '../animations/variants';
import { sanitizeSafeHttpsUrl } from '../firebase';

export type DashboardTab = 'home' | 'learn' | 'progress' | 'profile';

interface DashboardTopNavProps {
  activeTab: DashboardTab | 'binary-search';
  studentEmail: string;
  studentName?: string;
  photoUrl?: string;
  onSelectTab: (tab: DashboardTab) => void;
  onLogout: () => void;
}

const TOP_NAV_ITEMS: Array<{ id: DashboardTab; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'learn', label: 'My Learning' },
  { id: 'progress', label: 'Progress' },
];

function getStudentInitials(email: string, name?: string): string {
  const source = (name || '').trim() || email.split('@')[0] || 'Student';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export const DashboardTopNav = memo(function DashboardTopNav({
  activeTab,
  studentEmail,
  studentName,
  photoUrl,
  onSelectTab,
  onLogout,
}: DashboardTopNavProps) {
  const shouldReduceMotion = useReducedMotion();
  const initials = getStudentInitials(studentEmail, studentName);
  const safePhotoUrl = sanitizeSafeHttpsUrl(photoUrl);

  return (
    <motion.header
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.48, ease: LIQUID_EASE }}
      className="relative z-20 mx-auto w-full max-w-[1320px] px-4 pt-4 sm:px-8 sm:pt-6 lg:px-12"
    >
      <div className="lm-topbar-glass flex items-center justify-between gap-4 md:gap-8 rounded-[22px] px-4 py-3 sm:px-6 sm:py-3.5">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="text-left rounded-xl focus-visible:outline-2 focus-visible:outline-[#7C3AED] cursor-pointer shrink-0"
          aria-label="LearnMate AI Home"
        >
          <LearnMateLogo size="sm" />
        </button>

        {/* Zone 2: Clean text navigation links */}
        <nav
          aria-label="Primary dashboard navigation"
          className="hidden md:flex items-center gap-7"
        >
          {TOP_NAV_ITEMS.map((item) => {
            const isActive =
              activeTab === item.id ||
              (item.id === 'learn' && activeTab === 'binary-search');

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 text-[14.5px] font-semibold tracking-[-0.01em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#6D28D9]'
                    : 'text-[#534B6D] hover:text-[#1A142D]'
                }`}
              >
                <span>{item.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="topNavUnderline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Student avatar & Logout */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            aria-label="Student profile"
            aria-current={activeTab === 'profile' ? 'page' : undefined}
            title={studentEmail || studentName || 'Student profile'}
            className={`relative flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center overflow-hidden rounded-full border transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'border-[#7C3AED]/60 bg-gradient-to-br from-[#7C3AED]/20 to-[#EC4899]/20 text-[#5B21B6] shadow-sm'
                : 'border-white/85 bg-white/70 text-[#2B2244] hover:bg-white/90'
            }`}
            style={{
              boxShadow:
                '0 6px 16px -6px rgba(88, 52, 138, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
            }}
          >
            {safePhotoUrl ? (
              <img
                src={safePhotoUrl}
                alt={studentName || 'Student avatar'}
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : initials ? (
              <span className="font-display text-xs font-bold tracking-wide">
                {initials}
              </span>
            ) : (
              <User className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
            )}
          </button>

          <motion.button
            type="button"
            onClick={onLogout}
            whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="lm-glass-button inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl px-3.5 sm:px-4 py-2 text-[13.5px] font-semibold text-[#1A142D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="h-4 w-4 text-[#6D28D9]" strokeWidth={1.9} aria-hidden="true" />
            <span>Logout</span>
          </motion.button>
        </div>
      </div>
    </motion.header>
  );
});
