import { useState, useEffect } from 'react';
import type { Variants } from 'framer-motion';

export const containerVariants: Variants = {
  hidden: {},
  visible: {},
};

export const itemVariants: Variants = {
  hidden: {},
  visible: {},
};

export const fadeInVariant: Variants = {
  hidden: {},
  visible: {},
};

export function useMotionReady(): boolean {
  return false;
}

export function usePrefersReducedMotion(): boolean {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mql.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);
  return prefersReducedMotion;
}
