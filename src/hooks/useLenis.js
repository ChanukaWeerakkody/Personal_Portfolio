import { useEffect } from 'react';
import { prefersReducedMotion } from '@/lib/utils';

/**
 * Smooth wheel scrolling for mouse users. Touch devices keep native scrolling, which already runs on
 * the compositor, and reduced-motion users are left alone. The frame loop only lives while scrolling.
 */
export function useLenis() {
  useEffect(() => {
    if (prefersReducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    let lenis; let raf = 0; let cancelled = false; let idle = 0;
    const loop = (time) => {
      lenis.raf(time);
      idle = lenis.isScrolling ? 0 : idle + 1;
      raf = idle < 30 ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      idle = 0;
      if (raf || !lenis) return;
      lenis.time = performance.now(); // otherwise the pause would count as one huge time step
      raf = requestAnimationFrame(loop);
    };
    import('lenis').then(({ default: Lenis }) => {
      if (cancelled) return;
      lenis = new Lenis({ lerp: 0.14 });
      window.addEventListener('wheel', wake, { passive: true, capture: true });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('wheel', wake, { capture: true });
      lenis?.destroy();
    };
  }, []);
}
