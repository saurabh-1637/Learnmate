import { memo } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const LiquidBackground = memo(function LiquidBackground() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="lm-mesh-canvas pointer-events-none select-none" aria-hidden="true">
      {/* Slowly moving gradient blobs (GPU transform only) */}
      <motion.div
        className="absolute -top-[18%] -left-[10%] h-[58vw] max-h-[680px] w-[58vw] max-w-[680px] rounded-full opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(196, 181, 253, 0.56) 0%, rgba(233, 213, 255, 0.24) 48%, rgba(255, 255, 255, 0) 74%)',
          filter: 'blur(36px)',
        }}
        animate={
          shouldReduceMotion
            ? undefined
            : {
                x: [0, 36, -18, 0],
                y: [0, 24, 42, 0],
                scale: [1, 1.07, 0.96, 1],
              }
        }
        transition={{
          duration: 22,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      <motion.div
        className="absolute -top-[10%] -right-[12%] h-[54vw] max-h-[640px] w-[54vw] max-w-[640px] rounded-full opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(249, 168, 212, 0.48) 0%, rgba(252, 231, 243, 0.25) 50%, rgba(255, 255, 255, 0) 75%)',
          filter: 'blur(40px)',
        }}
        animate={
          shouldReduceMotion
            ? undefined
            : {
                x: [0, -40, 16, 0],
                y: [0, 34, -14, 0],
                scale: [1, 0.95, 1.06, 1],
              }
        }
        transition={{
          duration: 26,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      <motion.div
        className="hidden md:block absolute -bottom-[20%] left-[24%] h-[52vw] max-h-[620px] w-[52vw] max-w-[620px] rounded-full opacity-70"
        style={{
          background:
            'radial-gradient(circle, rgba(167, 139, 250, 0.36) 0%, rgba(244, 114, 182, 0.16) 46%, rgba(255, 255, 255, 0) 74%)',
          filter: 'blur(44px)',
        }}
        animate={
          shouldReduceMotion
            ? undefined
            : {
                x: [0, 28, -30, 0],
                y: [0, -28, 12, 0],
                scale: [1, 1.05, 0.97, 1],
              }
        }
        transition={{
          duration: 24,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Floating translucent 3D glass spheres (simplified on mobile) */}
      <motion.div
        className="lm-glass-sphere absolute top-[9%] left-[5%] h-16 w-16 md:h-24 md:w-24 opacity-80"
        animate={
          shouldReduceMotion
            ? undefined
            : {
                y: [0, -16, 0],
                x: [0, 8, 0],
                rotate: [0, 6, 0],
              }
        }
        transition={{
          duration: 11,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      <motion.div
        className="lm-glass-sphere hidden md:block absolute bottom-[12%] left-[44%] h-14 w-14 opacity-75"
        animate={
          shouldReduceMotion
            ? undefined
            : {
                y: [0, 14, 0],
                x: [0, -10, 0],
              }
        }
        transition={{
          duration: 9.5,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 1.2,
        }}
      />

      <motion.div
        className="lm-glass-sphere hidden sm:block absolute top-[14%] right-[7%] h-20 w-20 lg:h-28 lg:w-28 opacity-75"
        animate={
          shouldReduceMotion
            ? undefined
            : {
                y: [0, 18, 0],
                x: [0, -12, 0],
                rotate: [0, -8, 0],
              }
        }
        transition={{
          duration: 13,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 0.6,
        }}
      />

      <motion.div
        className="lm-glass-sphere hidden lg:block absolute bottom-[8%] right-[4%] h-12 w-12 opacity-65"
        animate={
          shouldReduceMotion
            ? undefined
            : {
                y: [0, -12, 0],
                x: [0, 6, 0],
              }
        }
        transition={{
          duration: 8.5,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 2,
        }}
      />
    </div>
  );
});
