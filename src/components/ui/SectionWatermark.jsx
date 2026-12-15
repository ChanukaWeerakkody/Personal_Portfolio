import { useEffect, useRef } from 'react';
import { useActiveSection } from '@/hooks/useActiveSection';
import { cn, prefersReducedMotion } from '@/lib/utils';

/* "CW." monogram, the same mark as the Logo component, as two CSS masks: solid and outline. */
const W = '585,327 648,327 698,462 722,327 752,327 795,462 850,327 918,327 835,548 770,548 737,430 672,548 612,548';
const C_ARC = 'M455.9 382.7A86 86 0 1 0 455.9 493.3';
const C_OUTLINE = 'M481.2 361.5A119 119 0 1 0 481.2 514.5L430.6 472.1A53 53 0 1 1 430.6 403.9Z';
const svg = (body) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="110 160 920 540">${body}</svg>`)}")`;

const BOUNDS = 'x="110" y="160" width="920" height="540"';
const MASKS = {
  '--wm-solid': svg(
    `<mask id="d" maskUnits="userSpaceOnUse" ${BOUNDS}><rect ${BOUNDS} fill="#fff"/><path d="${C_ARC}" stroke="#000" stroke-width="66" fill="none"/><polygon points="${W}"/></mask>`
    + `<mask id="w" maskUnits="userSpaceOnUse" ${BOUNDS}><rect ${BOUNDS} fill="#fff"/><circle cx="385" cy="431" r="254"/></mask>`
    + `<circle cx="385" cy="431" r="254" mask="url(#d)"/><polygon points="${W}" mask="url(#w)"/><circle cx="970" cy="505" r="48"/>`,
  ),
  '--wm-rim': svg(
    `<g fill="none" stroke="#000" stroke-width="5" stroke-linejoin="round"><circle cx="385" cy="431" r="254"/><path d="${C_OUTLINE}"/><polygon points="${W}"/><circle cx="970" cy="505" r="48"/></g>`,
  ),
};

const clamp = (v) => Math.max(-1, Math.min(1, v));

/**
 * Holographic brand mark projected behind every section except the hero.
 *
 * Four flat layers: two chromatic rims, the scanlined body and its white edge. Shimmer and scan are
 * CSS transform animations, which the compositor runs alone. Parallax is one rAF loop that eases
 * towards the pointer and scroll position and stops as soon as it settles, so an idle page costs no
 * main-thread time. All colours derive from `--accent`.
 */
export default function SectionWatermark() {
  const shown = useActiveSection() !== 'home';
  const root = useRef(null);

  useEffect(() => {
    if (!shown || prefersReducedMotion()) return undefined;
    const [stage, cool, warm] = ['stage', 'cool', 'warm'].map((n) => root.current.querySelector(`[data-wm="${n}"]`));
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const now = { x: 0, y: 0, s: 0 };
    const goal = { x: 0, y: 0, s: 0 };
    let frame = 0; let last = 0; let scrollY = window.scrollY;

    const tick = (t) => {
      const k = 1 - Math.exp(-Math.min(0.05, (t - last) / 1000) * 7);
      last = t;
      goal.s *= 1 - k * 0.6; // scroll energy decays, so the mark floats back to rest
      let moving = Math.abs(goal.s) > 0.004;
      for (const a in now) {
        now[a] += (goal[a] - now[a]) * k;
        if (Math.abs(goal[a] - now[a]) > 0.002) moving = true;
      }
      const { x, y, s } = now;
      stage.style.transform = `perspective(1200px) translate3d(${x * -14}px, ${y * -10 - s * 46}px, 0) rotateX(${y * -9 + s * 12}deg) rotateY(${x * 14}deg)`;
      // The rims sit at different depths: they separate as the plate tilts or the page moves.
      const dx = 4 + Math.abs(s) * 8;
      cool.style.transform = `translate3d(${x * 12 - dx}px, ${y * 8 - s * 10}px, 0)`;
      warm.style.transform = `translate3d(${x * -12 + dx}px, ${y * -8 + s * 10}px, 0)`;
      frame = moving ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
    const onScroll = () => {
      const y = window.scrollY;
      goal.s = clamp(goal.s + (y - scrollY) / 900);
      scrollY = y;
      kick();
    };
    const onMove = (e) => {
      goal.x = clamp((e.clientX / window.innerWidth) * 2 - 1);
      goal.y = clamp((e.clientY / window.innerHeight) * 2 - 1);
      kick();
    };
    if (fine) {
      // Touch devices keep the hologram's own shimmer but skip per-frame parallax while scrolling.
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('pointermove', onMove, { passive: true });
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
    };
  }, [shown]);

  return (
    <div ref={root} aria-hidden="true" className={cn('wm', shown && 'is-on')} style={MASKS}>
      <div data-wm="stage" className="wm-stage">
        <span data-wm="cool" className="wm-rim wm-cool" />
        <span data-wm="warm" className="wm-rim wm-warm" />
        <span className="wm-body"><i className="wm-sheen" /><i className="wm-scan" /></span>
        <span className="wm-rim wm-edge" />
      </div>
    </div>
  );
}
