import { memo } from 'react';
import { BookOpen } from 'lucide-react';

const ALGORITHM_STEPS = [
  'Find the middle element.',
  'Compare it with the target.',
  'If the target is greater, search the right half.',
  'If the target is smaller, search the left half.',
  'Repeat until the target is found or the search space becomes empty.',
];

export const ConceptCard = memo(function ConceptCard() {
  return (
    <section
      aria-labelledby="concept-card-heading"
      className="lm-learn-glass rounded-[28px] p-6 sm:p-8"
    >
      <div className="flex items-start gap-3.5 mb-4">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/90 bg-gradient-to-br from-[#EFF6FF] to-[#F3E8FF] text-[#4F46E5]"
          style={{
            boxShadow:
              '0 8px 18px -8px rgba(79, 70, 229, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
          }}
          aria-hidden="true"
        >
          <BookOpen className="h-5 w-5" strokeWidth={1.9} />
        </div>
        <div>
          <h2
            id="concept-card-heading"
            className="font-display text-[21px] sm:text-[24px] font-bold tracking-[-0.02em] text-[#1A142D]"
          >
            What is Binary Search?
          </h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#464166]">
            Binary Search is an efficient searching algorithm that works on a sorted array. It repeatedly checks the middle element and eliminates half of the remaining search space.
          </p>
        </div>
      </div>

      {/* Hairline divider */}
      <div className="my-6 h-px bg-[#1A142D]/8" />

      {/* 5 Numbered Steps */}
      <ol className="space-y-3" aria-label="Binary Search steps">
        {ALGORITHM_STEPS.map((step, idx) => (
          <li key={step} className="flex items-start gap-3.5">
            <span className="font-mono-math mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-white/80 text-[12px] font-semibold text-[#4F46E5] tabular-nums shadow-xs">
              {idx + 1}
            </span>
            <span className="text-[14.5px] sm:text-[15px] leading-relaxed text-[#251F42]">
              {step}
            </span>
          </li>
        ))}
      </ol>

      {/* Formula Strip */}
      <div className="mt-6 pt-5 border-t border-[#1A142D]/8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <span className="text-[13px] font-semibold text-[#534B6D]">
          Midpoint Formula
        </span>
        <code className="font-mono-math rounded-xl border border-white/90 bg-white/75 px-4 py-2 text-[14px] font-medium text-[#1E1B4B] shadow-xs">
          mid = low + (high - low) / 2
        </code>
      </div>
    </section>
  );
});
