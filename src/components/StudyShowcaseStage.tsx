import { memo, useRef, useState, type MouseEvent } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from 'motion/react';
import { BookOpen } from 'lucide-react';
import { LIQUID_EASE, SPRING_TILT } from '../animations/variants';

const STUDY_ILLUSTRATION_URL =
  '/src/assets/images/student_liquid_glass_study_1796446992749.jpg';

export const StudyShowcaseStage = memo(function StudyShowcaseStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [imageError, setImageError] = useState(false);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const smoothX = useSpring(mouseX, SPRING_TILT);
  const smoothY = useSpring(mouseY, SPRING_TILT);

  const rotateX = useTransform(smoothY, [0, 1], [3.5, -3.5]);
  const rotateY = useTransform(smoothX, [0, 1], [-3.5, 3.5]);

  const floatSlowX = useTransform(smoothX, [0, 1], [-10, 10]);
  const floatSlowY = useTransform(smoothY, [0, 1], [-10, 10]);
  const floatDeepX = useTransform(smoothX, [0, 1], [14, -14]);
  const floatDeepY = useTransform(smoothY, [0, 1], [12, -12]);

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (shouldReduceMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    mouseX.set(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
    mouseY.set(Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)));
  }

  function handleMouseLeave() {
    mouseX.set(0.5);
    mouseY.set(0.5);
  }

  return (
    <motion.section
      aria-label="LearnMate AI Spatial Study Showcase"
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.75, ease: LIQUID_EASE }}
      className="relative flex flex-col justify-center h-full"
      style={{ perspective: 1300 }}
    >
      <div
        ref={stageRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="relative w-full"
      >
        {/* Main 3D glass showcase frame */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : {
                  rotateX,
                  rotateY,
                  transformStyle: 'preserve-3d',
                }
          }
          className="lm-liquid-glass relative rounded-[32px] p-3.5 xl:p-4 overflow-visible"
        >
          <div className="relative overflow-hidden rounded-[22px] aspect-[4/3] lg:aspect-[1/1] bg-gradient-to-br from-[#EFE9FC] via-[#FBF5FC] to-[#E6DCFA]">
            {!imageError ? (
              <img
                src={STUDY_ILLUSTRATION_URL}
                alt="3D illustration of a university student studying on a laptop surrounded by floating frosted glass books, prisms, and orbital atoms"
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="h-full w-full object-cover object-center select-none"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
                <div className="lm-glass-artifact flex h-24 w-24 items-center justify-center rounded-3xl mb-5">
                  <BookOpen className="h-11 w-11 text-[#7C3AED]" strokeWidth={1.6} />
                </div>
                <p className="font-display text-xl font-semibold text-[#1A142D]">
                  Spatial Study Workspace
                </p>
                <p className="mt-2 max-w-xs text-sm text-[#534B6D]">
                  Interactive concept exploration built for focused understanding.
                </p>
              </div>
            )}

            {/* Contrast scrim for editorial caption */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5"
              style={{
                background:
                  'linear-gradient(to top, rgba(24, 16, 44, 0.74) 0%, rgba(24, 16, 44, 0.28) 54%, rgba(24, 16, 44, 0) 100%)',
              }}
            />

            <div className="absolute inset-x-0 bottom-0 p-6 xl:p-8 text-white">
              <p className="text-[13px] font-medium text-white/85">
                Spatial Learning Companion
              </p>
              <h2
                className="font-display mt-1.5 text-2xl xl:text-[28px] font-semibold tracking-tight leading-snug text-white max-w-md"
                style={{ textWrap: 'balance' }}
              >
                Where complex ideas become effortlessly clear.
              </h2>
            </div>
          </div>

          {/* Floating 3D Glass Educational Sculpture 1: Faceted Glass Prism (Top Left) */}
          <motion.div
            aria-hidden="true"
            style={
              shouldReduceMotion
                ? undefined
                : { x: floatDeepX, y: floatDeepY }
            }
            animate={
              shouldReduceMotion
                ? undefined
                : {
                    y: [0, -10, 0],
                    rotate: [-4, 4, -4],
                  }
            }
            transition={{
              duration: 7.5,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="lm-glass-artifact hidden xl:flex items-center justify-center absolute -top-6 -left-6 h-16 w-16 rounded-[20px] z-20"
          >
            <svg width="34" height="34" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M17 3L29.5 11.5V22.5L17 31L4.5 22.5V11.5L17 3Z"
                fill="url(#prismGrad)"
                fillOpacity="0.45"
                stroke="rgba(124, 58, 237, 0.65)"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M17 3V31M4.5 11.5L17 18.5L29.5 11.5"
                stroke="rgba(255, 255, 255, 0.9)"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <defs>
                <linearGradient id="prismGrad" x1="4.5" y1="3" x2="29.5" y2="31" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#A78BFA" />
                  <stop offset="1" stopColor="#F472B6" />
                </linearGradient>
              </defs>
            </svg>
          </motion.div>

          {/* Floating 3D Glass Educational Sculpture 2: Orbital Atom Ring (Top Right) */}
          <motion.div
            aria-hidden="true"
            style={
              shouldReduceMotion
                ? undefined
                : { x: floatSlowX, y: floatSlowY }
            }
            animate={
              shouldReduceMotion
                ? undefined
                : {
                    y: [0, 11, 0],
                    rotate: [3, -3, 3],
                  }
            }
            transition={{
              duration: 8.8,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: 0.8,
            }}
            className="lm-glass-artifact hidden lg:flex items-center justify-center absolute top-8 -right-6 h-16 w-16 rounded-full z-20"
          >
            <svg width="34" height="34" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
              <ellipse
                cx="17"
                cy="17"
                rx="13"
                ry="5.5"
                transform="rotate(32 17 17)"
                stroke="rgba(124, 58, 237, 0.7)"
                strokeWidth="1.4"
              />
              <ellipse
                cx="17"
                cy="17"
                rx="13"
                ry="5.5"
                transform="rotate(-32 17 17)"
                stroke="rgba(219, 39, 119, 0.65)"
                strokeWidth="1.4"
              />
              <circle cx="17" cy="17" r="3.2" fill="url(#atomCore)" />
              <defs>
                <linearGradient id="atomCore" x1="13.8" y1="13.8" x2="20.2" y2="20.2" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#7C3AED" />
                  <stop offset="1" stopColor="#EC4899" />
                </linearGradient>
              </defs>
            </svg>
          </motion.div>

          {/* Floating 3D Glass Educational Sculpture 3: Glass Open Book (Bottom Right) */}
          <motion.div
            aria-hidden="true"
            style={
              shouldReduceMotion
                ? undefined
                : { x: floatSlowX, y: floatDeepY }
            }
            animate={
              shouldReduceMotion
                ? undefined
                : {
                    y: [0, -8, 0],
                  }
            }
            transition={{
              duration: 6.8,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: 1.4,
            }}
            className="lm-glass-artifact hidden xl:flex items-center justify-center absolute -bottom-5 right-10 h-14 w-14 rounded-2xl z-20"
          >
            <BookOpen className="h-6 w-6 text-[#7C3AED]" strokeWidth={1.7} />
          </motion.div>
        </motion.div>
      </div>
    </motion.section>
  );
});
