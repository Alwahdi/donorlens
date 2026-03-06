import { useState, useEffect } from 'react';
import type { Variants } from 'framer-motion';

export const containerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07 } },
};

export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
  },
};

export const fadeInVariant: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.22 } },
};

/**
 * Returns `false` during SSR and the first client render (hydration),
 * then `true` after mount. Use as the `initial` prop on motion components
 * to prevent framer-motion from injecting inline styles that cause
 * hydration mismatches with Next.js SSR.
 *
 * Usage: <motion.div initial={motionReady && "hidden"} animate="visible">
 */
export function useMotionReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}
