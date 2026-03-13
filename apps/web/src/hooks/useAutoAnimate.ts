import { useEffect, useRef } from 'react';
import autoAnimate, { AutoAnimateOptions, AutoAnimationPlugin } from '@formkit/auto-animate';

export function useAutoAnimate<T extends HTMLElement>(
  options?: Partial<AutoAnimateOptions> | AutoAnimationPlugin
) {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (ref.current) {
      const cleanup = autoAnimate(ref.current, options);
      return () => {
        cleanup?.disable();
      };
    }
  }, [options]);

  return ref;
}
