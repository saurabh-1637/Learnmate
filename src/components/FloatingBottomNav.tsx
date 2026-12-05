import { motion, useReducedMotion } from 'motion/react';
import { Home, BookOpen, BarChart3, User } from 'lucide-react';
import type { DashboardTab } from './DashboardTopNav';
import { LIQUID_EASE } from '../animations/variants';

interface FloatingBottomNavProps {
  activeTab: DashboardTab | 'binary-search';
  onSelectTab: (tab: DashboardTab) => void;
}

const DOCK_ITEMS: Array<{
  id: DashboardTab;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'learn', label: 'Learn', icon: BookOpen },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: User },
];

export function FloatingBottomNav({
  activeTab,
  onSelectTab,
}: FloatingBottomNavProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.nav
      aria-label="Floating bottom navigation"
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.15, ease: LIQUID_EASE }}
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-auto max-w-[calc(100vw-1.5rem)]"
    >
      <div className="lm-floating-dock flex items-center gap-1 sm:gap-2 rounded-full p-1.5 sm:p-2">
        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeTab === item.id ||
            (item.id === 'learn' && activeTab === 'binary-search');

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex items-center justify-center gap-2 min-h-[44px] rounded-full px-3.5 sm:px-5 py-2 text-[13px] sm:text-[13.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'text-[#5B21B6]'
                  : 'text-[#534B6D] hover:text-[#1A142D]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="bottomDockActiveSurface"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className="absolute inset-0 rounded-full bg-white/85 border border-white shadow-sm"
                  style={{
                    boxShadow:
                      '0 6px 18px -6px rgba(109, 40, 217, 0.2), inset 0 1px 0 rgba(255, 255, 255, 1)',
                  }}
                />
              )}

              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 ${
                  isActive ? 'text-[#7C3AED]' : 'text-[#6E648C]'
                }`}
                strokeWidth={isActive ? 2.1 : 1.85}
                aria-hidden="true"
              />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>
    </motion.nav>
  );
}
