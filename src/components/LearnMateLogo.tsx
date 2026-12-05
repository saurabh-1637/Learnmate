import { motion, useReducedMotion } from 'motion/react';

interface LearnMateLogoProps {
  size?: 'sm' | 'md';
}

export function LearnMateLogo({ size = 'md' }: LearnMateLogoProps) {
  const shouldReduceMotion = useReducedMotion();
  const boxSize = size === 'sm' ? 'h-9 w-9 rounded-[11px]' : 'h-11 w-11 rounded-[14px]';
  const titleClass = size === 'sm' ? 'text-lg' : 'text-[22px]';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <motion.div
        whileHover={shouldReduceMotion ? undefined : { scale: 1.05, rotate: -2 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
        className={`relative flex items-center justify-center ${boxSize} shrink-0 overflow-hidden`}
        style={{
          background:
            'linear-gradient(135deg, rgba(109, 40, 217, 0.94) 0%, rgba(168, 85, 247, 0.9) 52%, rgba(236, 72, 153, 0.88) 100%)',
          boxShadow:
            '0 10px 24px -6px rgba(124, 58, 237, 0.42), inset 0 1.5px 0 rgba(255, 255, 255, 0.65), inset 0 -1px 0 rgba(255, 255, 255, 0.2)',
        }}
        aria-hidden="true"
      >
        {/* Subtle refractive top sheen */}
        <span
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(160deg, rgba(255, 255, 255, 0.45) 0%, rgba(255, 255, 255, 0) 54%)',
          }}
        />
        {/* Clean open-book + prism geometric glyph */}
        <svg
          width={size === 'sm' ? 20 : 24}
          height={size === 'sm' ? 20 : 24}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative z-10"
        >
          <path
            d="M12 6.2C10.1 4.9 7.6 4.5 4.8 4.9C4.3 5 4 5.4 4 5.9V16.8C4 17.4 4.5 17.9 5.1 17.8C7.7 17.4 10 17.8 12 19C14 17.8 16.3 17.4 18.9 17.8C19.5 17.9 20 17.4 20 16.8V5.9C20 5.4 19.7 5 19.2 4.9C16.4 4.5 13.9 4.9 12 6.2Z"
            stroke="white"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="rgba(255,255,255,0.16)"
          />
          <path
            d="M12 6.2V19"
            stroke="white"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M12 3.2L13.2 4.4L12 5.6L10.8 4.4L12 3.2Z"
            fill="white"
            fillOpacity="0.92"
          />
        </svg>
      </motion.div>

      <div className="flex flex-col">
        <span
          className={`font-display ${titleClass} font-bold tracking-[-0.025em] text-[#1A142D] leading-none whitespace-nowrap`}
        >
          LearnMate <span className="font-semibold text-[#7C3AED]">AI</span>
        </span>
      </div>
    </div>
  );
}
