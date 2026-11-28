import type { Transition, Variants } from 'motion/react';

/**
 * Sprout Centralized Motion Design System
 * Organic, fluid, calm, and physical motion tokens.
 */

export const easeOrganic = [0.16, 1, 0.3, 1] as const;
export const easeOutQuad = [0.25, 0.46, 0.45, 0.94] as const;
export const easeInQuad = [0.32, 0, 0.67, 0] as const;
export const easeCelebration = [0.34, 1.56, 0.64, 1] as const;

export const transitions = {
  instant: { duration: 0.12, ease: easeOrganic },
  micro: { duration: 0.2, ease: easeOrganic },
  ui: { duration: 0.28, ease: easeOrganic },
  smooth: { duration: 0.4, ease: easeOrganic },
  entrance: { duration: 0.5, ease: easeOrganic },
  celebration: { duration: 0.8, ease: easeCelebration },
  spring: { type: 'spring' as const, stiffness: 380, damping: 28 },
  springSoft: { type: 'spring' as const, stiffness: 220, damping: 24 },
  springBouncy: { type: 'spring' as const, stiffness: 450, damping: 20 },
} satisfies Record<string, Transition>;

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: transitions.smooth },
  exit: { opacity: 0, y: -8, transition: transitions.ui },
};

export const staggerContainer = (staggerChildren = 0.06, delayChildren = 0.04): Variants => ({
  initial: {},
  animate: {
    transition: {
      staggerChildren,
      delayChildren,
    },
  },
});

export const staggerItem: Variants = {
  initial: { opacity: 0, y: 14, scale: 0.98 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: transitions.ui,
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: -6,
    transition: transitions.micro,
  },
};

export const modalVariants = {
  backdrop: {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: 0.24 } },
    exit: { opacity: 0, transition: { duration: 0.18 } },
  } satisfies Variants,
  dialog: {
    initial: { opacity: 0, scale: 0.92, y: 24 },
    animate: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: transitions.springSoft,
    },
    exit: {
      opacity: 0,
      scale: 0.96,
      y: 12,
      transition: { duration: 0.18, ease: easeInQuad },
    },
  } satisfies Variants,
};

export const cardHover: Variants = {
  rest: { y: 0, scale: 1, transition: transitions.micro },
  hover: { y: -2, scale: 1.005, transition: transitions.micro },
  tap: { scale: 0.985, transition: transitions.instant },
};
