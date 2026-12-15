import { useEffect, useRef } from 'react';
import { useInView } from 'framer-motion';
import { prefersReducedMotion } from '@/lib/utils';

/** Counts up once in view. Writes to the text node directly rather than re-rendering every frame. */
export default function CountUp({ to, suffix = '', duration = 1200 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView) return undefined;
    const el = ref.current;
    if (prefersReducedMotion()) { el.textContent = `${to}${suffix}`; return undefined; }
    let raf; const start = performance.now();
    const tick = (now) => {
      const p = Math.min(Math.max(now - start, 0) / duration, 1);
      el.textContent = `${Math.round(to * (1 - (1 - p) ** 3))}${suffix}`;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, suffix, duration]);
  return <span ref={ref} className="tabular-nums" />;
}
