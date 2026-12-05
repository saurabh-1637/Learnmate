import type { Variants, Transition } from 'motion/react';

export const LIQUID_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SPRING_TACTILE: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 30,
  mass: 0.85,
};

export const SPRING_TILT: Transition = {
  stiffness: 180,
  damping: 26,
  mass: 0.7,
};

export const pageStageVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 22,
    scale: 0.985,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.7,
      ease: LIQUID_EASE,
      staggerChildren: 0.08,
    },
  },
};

export const panelItemVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 14,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
      ease: LIQUID_EASE,
    },
  },
};

export const authViewTransitionVariants: Variants = {
  initial: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 20 : -20,
    scale: 0.985,
    filter: 'blur(6px)',
  }),
  animate: {
    opacity: 1,
    x: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: {
      duration: 0.38,
      ease: LIQUID_EASE,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -18 : 18,
    scale: 0.985,
    filter: 'blur(6px)',
    transition: {
      duration: 0.24,
      ease: LIQUID_EASE,
    },
  }),
};
