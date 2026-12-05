import { memo, useCallback, useRef, useState, type ReactNode, type MouseEvent } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from 'motion/react';
import { SPRING_TILT } from '../animations/variants';

interface LiquidGlassCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  enableTilt?: boolean;
}

export const LiquidGlassCard = memo(function LiquidGlassCard({
  children,
  className = '',
  maxTilt = 4.5,
  enableTilt = true,
}: LiquidGlassCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const smoothX = useSpring(mouseX, SPRING_TILT);
  const smoothY = useSpring(mouseY, SPRING_TILT);

  const rotateX = useTransform(smoothY, [0, 1], [maxTilt, -maxTilt]);
  const rotateY = useTransform(smoothX, [0, 1], [-maxTilt, maxTilt]);

  const sheenX = useTransform(smoothX, [0, 1], ['0%', '100%']);
  const sheenY = useTransform(smoothY, [0, 1], ['0%', '100%']);
  const sheenBackground = useTransform(
    [sheenX, sheenY],
    ([x, y]) =>
      `radial-gradient(480px circle at ${x} ${y}, rgba(255, 255, 255, 0.52), rgba(233, 213, 255, 0.14) 38%, transparent 70%)`
  );

  const tiltActive = enableTilt && !shouldReduceMotion;

  const handleMouseEnter = useCallback(() => {
    if (tiltActive) setIsHovered(true);
  }, [tiltActive]);

  const handleMouseMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (!tiltActive || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      mouseX.set(px);
      mouseY.set(py);
    },
    [tiltActive, mouseX, mouseY]
  );

  const handleMouseLeave = useCallback(() => {
    if (!tiltActive) return;
    setIsHovered(false);
    mouseX.set(0.5);
    mouseY.set(0.5);
  }, [tiltActive, mouseX, mouseY]);

  return (
    <div style={{ perspective: 1200 }} className="w-full">
      <motion.div
        ref={cardRef}
        onMouseEnter={tiltActive ? handleMouseEnter : undefined}
        onMouseMove={tiltActive ? handleMouseMove : undefined}
        onMouseLeave={tiltActive ? handleMouseLeave : undefined}
        style={
          tiltActive
            ? {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
            : undefined
        }
        className={`lm-liquid-glass rounded-[28px] sm:rounded-[34px] overflow-hidden ${className}`}
      >
        {tiltActive && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
            style={{
              opacity: isHovered ? 0.55 : 0,
              background: sheenBackground,
            }}
          />
        )}

        <div className="relative z-10">{children}</div>
      </motion.div>
    </div>
  );
});
