import { memo, useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Loader2 } from 'lucide-react';
import type { TutorResponseType, UnderstandingLabel } from '../../services/tutorApi';
import { LIQUID_EASE } from '../../animations/variants';

export interface TutorChatMessage {
  id: string;
  role: 'tutor' | 'learner';
  type?: TutorResponseType;
  message: string;
  turn?: number;
}

interface TutorMessageListProps {
  messages: TutorChatMessage[];
  isStarting: boolean;
  isSending: boolean;
  understanding: UnderstandingLabel;
}

const TYPE_LABELS: Record<TutorResponseType, string> = {
  welcome: 'Welcome',
  hint: 'Progressive Hint',
  clarification: 'Clarification',
  summary: 'Evaluation Summary',
  redirect: 'Focus Redirect',
  solution: 'Worked Solution',
};

export const TutorMessageList = memo(function TutorMessageList({
  messages,
  isStarting,
  isSending,
  understanding,
}: TutorMessageListProps) {
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isSending, understanding]);

  return (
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
  );
});
