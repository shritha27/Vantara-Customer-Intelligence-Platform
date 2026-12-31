import type { Variants, Transition } from 'motion/react';

export const VANTARA_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const pageTransition: Transition = {
  duration: 0.32,
  ease: VANTARA_EASE,
};

export const drawerSpring: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 34,
  mass: 0.9,
};

export const navPillSpring: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 36,
};

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.34, ease: VANTARA_EASE } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18, ease: VANTARA_EASE } },
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.04,
    },
  },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: VANTARA_EASE },
  },
};
