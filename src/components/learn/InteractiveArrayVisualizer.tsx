import { memo, useCallback, useRef, type KeyboardEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Crosshair } from 'lucide-react';
import { LIQUID_EASE } from '../../animations/variants';

export const BINARY_SEARCH_ARRAY = [3, 8, 12, 17, 23, 31, 38, 42, 56];
export const BINARY_SEARCH_TARGET = 31;

interface InteractiveArrayVisualizerProps {
  selectedIndex: number | null;
  onSelectIndex: (index: number) => void;
}

const INITIAL_LOW = 0;
const INITIAL_HIGH = BINARY_SEARCH_ARRAY.length - 1;
const INITIAL_MID = Math.floor(INITIAL_LOW + (INITIAL_HIGH - INITIAL_LOW) / 2);

export const InteractiveArrayVisualizer = memo(function InteractiveArrayVisualizer({
  selectedIndex,
  onSelectIndex,
}: InteractiveArrayVisualizerProps) {
  const shouldReduceMotion = useReducedMotion();
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedValue =
    selectedIndex !== null ? BINARY_SEARCH_ARRAY[selectedIndex] : null;

  const handleCardKeyDown = useCallback(
    (idx: number, e: KeyboardEvent<HTMLButtonElement>) => {
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') {
        nextIdx = (idx + 1) % BINARY_SEARCH_ARRAY.length;
      } else if (e.key === 'ArrowLeft') {
        nextIdx = (idx - 1 + BINARY_SEARCH_ARRAY.length) % BINARY_SEARCH_ARRAY.length;
      } else if (e.key === 'Home') {
        nextIdx = 0;
      } else if (e.key === 'End') {
        nextIdx = BINARY_SEARCH_ARRAY.length - 1;
      }
      if (nextIdx !== null) {
        e.preventDefault();
        onSelectIndex(nextIdx);
        cardRefs.current[nextIdx]?.focus();
      }
    },
    [onSelectIndex]
  );

  return (
    <section
      aria-labelledby="array-visualizer-heading"
      className="lm-learn-glass rounded-[28px] p-6 sm:p-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <div>
          <h2
            id="array-visualizer-heading"
            className="font-display text-[21px] sm:text-[24px] font-bold tracking-[-0.02em] text-[#1A142D]"
          >
            Interactive Array Visualizer
          </h2>
          <p className="mt-1 text-[14px] text-[#534B6D]">
            Click or use arrow keys on any element card to inspect its index and value.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#1E1B4B] shrink-0">
          <Crosshair className="h-4 w-4 text-[#0369A1]" strokeWidth={2} aria-hidden="true" />
          <span>Target:</span>
          <span className="font-mono-math text-[15px] font-bold text-[#0369A1] tabular-nums">
            {BINARY_SEARCH_TARGET}
          </span>
        </div>
      </div>

      {/* Visual Legend (unboxed clean typographic legend with color + marker) */}
      <div
        className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pb-5 mb-6 border-b border-[#1A142D]/8 text-[12.5px] font-medium text-[#3B355B]"
        aria-label="Array pointer legend"
      >
        <div className="inline-flex items-center gap-2">
          <span
            className="h-3 w-3 rounded-[4px] bg-[#38BDF8] border border-[#0284C7]/40"
            aria-hidden="true"
          />
          <span>Low pointer (L)</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className="h-3 w-3 rounded-[4px] bg-[#8B5CF6] border border-[#6D28D9]/40"
            aria-hidden="true"
          />
          <span>High pointer (H)</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className="h-3 w-3 rounded-[4px] bg-[#4F46E5] border border-[#3730A3]/40"
            aria-hidden="true"
          />
          <span>Mid pointer (M)</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className="h-3 w-3 rounded-[4px] bg-[#0D9488] border border-[#0F766E]/40"
            aria-hidden="true"
          />
          <span>Target element (31)</span>
        </div>
      </div>

      {/* Responsive Array Cards Grid */}
      <div
        role="group"
        aria-label="Sorted array elements"
        className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2.5 sm:gap-3"
      >
        {BINARY_SEARCH_ARRAY.map((value, idx) => {
          const isLow = idx === INITIAL_LOW;
          const isHigh = idx === INITIAL_HIGH;
          const isMid = idx === INITIAL_MID;
          const isTarget = value === BINARY_SEARCH_TARGET;
          const isSelected = selectedIndex === idx;

          // Build clean pointer tags (unboxed short codes with >=4.5:1 contrast)
          const markers: Array<{ label: string; colorClass: string }> = [];
          if (isLow) markers.push({ label: 'L', colorClass: 'text-[#0369A1]' });
          if (isMid) markers.push({ label: 'M', colorClass: 'text-[#4338CA]' });
          if (isHigh) markers.push({ label: 'H', colorClass: 'text-[#6D28D9]' });
          if (isTarget) markers.push({ label: 'Target', colorClass: 'text-[#0F766E]' });

          let borderStyle = 'border-white/90';
          let ringStyle = '';
          if (isSelected) {
            borderStyle = 'border-[#4F46E5]';
            ringStyle = 'ring-3 ring-[#6366F1]/25';
          } else if (isMid) {
            borderStyle = 'border-[#6366F1]/65';
          } else if (isTarget) {
            borderStyle = 'border-[#14B8A6]/65';
          } else if (isLow) {
            borderStyle = 'border-[#38BDF8]/65';
          } else if (isHigh) {
            borderStyle = 'border-[#A78BFA]/65';
          }

          return (
            <motion.button
              key={`${idx}-${value}`}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => onSelectIndex(idx)}
              onKeyDown={(e) => handleCardKeyDown(idx, e)}
              aria-pressed={isSelected}
              aria-label={`Index ${idx}, value ${value}${
                isLow ? ', Low pointer' : ''
              }${isMid ? ', Mid pointer' : ''}${
                isHigh ? ', High pointer' : ''
              }${isTarget ? ', Target element' : ''}`}
              whileHover={shouldReduceMotion ? undefined : { y: -3 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              transition={{ duration: 0.16, ease: LIQUID_EASE }}
              className={`lm-learn-node relative flex flex-col items-center justify-between min-h-[86px] rounded-2xl px-2 py-3 cursor-pointer ${borderStyle} ${ringStyle} ${
                isSelected ? 'bg-white/95 -translate-y-0.5' : ''
              }`}
            >
              {/* Top pointer indicator text */}
              <div className="min-h-[16px] flex items-center justify-center gap-1">
                {markers.map((marker) => (
                  <span
                    key={marker.label}
                    className={`font-mono-math text-[10.5px] font-bold leading-none ${marker.colorClass}`}
                  >
                    {marker.label}
                  </span>
                ))}
              </div>

              {/* Element Value */}
              <span className="font-mono-math text-[20px] font-bold tracking-tight text-[#1A142D] tabular-nums my-1">
                {value}
              </span>

              {/* Index Label */}
              <span className="font-mono-math text-[11px] font-medium text-[#534B6D] tabular-nums">
                idx {idx}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Selected Element Feedback Strip */}
      <div
        aria-live="polite"
        className="mt-5 pt-4 border-t border-[#1A142D]/8 flex flex-wrap items-center justify-between gap-2 text-[14px]"
      >
        {selectedIndex !== null && selectedValue !== null ? (
          <>
            <div className="flex flex-wrap items-center gap-3 text-[#1A142D]">
              <span className="font-medium text-[#534B6D]">Selected element:</span>
              <span className="font-mono-math font-semibold tabular-nums">
                Index {selectedIndex}
              </span>
              <span className="text-[#5B527A]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-math font-semibold tabular-nums">
                Value {selectedValue}
              </span>
            </div>
            <span className="text-[13px] font-medium text-[#4338CA]">
              {selectedValue === BINARY_SEARCH_TARGET
                ? 'Matches target (31)'
                : selectedValue < BINARY_SEARCH_TARGET
                  ? `${selectedValue} < ${BINARY_SEARCH_TARGET} (less than target)`
                  : `${selectedValue} > ${BINARY_SEARCH_TARGET} (greater than target)`}
            </span>
          </>
        ) : (
          <p className="text-[#534B6D]">
            No element selected yet — click any card above to inspect its index and value.
          </p>
        )}
      </div>
    </section>
  );
});
