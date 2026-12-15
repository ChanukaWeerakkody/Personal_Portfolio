import { useLayoutEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/utils';

export const NAME = 'CHANUKA';
export const WORD = 'PORTFOLIO';

// Seconds. Beats were read frame by frame from the reference video.
const END = 4;
const SWAP_AT = 2.35;
const SWAP_STEP = 0.1;
const STARS_AT = 3.75;
const GATHER_AT = 4.35;
const CHROME_AT = 4.6;

const OUT = 'cubic-bezier(.2,.8,.2,1)';
const IN = 'cubic-bezier(.6,0,.9,.5)';
const IN_OUT = 'cubic-bezier(.65,0,.3,1)';

/** Animate `el` along absolute-time keys: [seconds, styles, easing to the next key]. */
const track = (el, keys) => {
  const full = [...keys];
  if (full[0][0] > 0) full.unshift([0, full[0][1]]);
  if (full.at(-1)[0] < END) full.push([END, full.at(-1)[1]]);
  return el.animate(
    full.map(([t, style, easing = 'linear']) => ({ offset: t / END, easing, ...style })),
    { duration: END * 1000, fill: 'both' },
  );
};

const dot = (y, sx = 1, sy = 1, opacity = 1) => ({ opacity, transform: `translate(-50%, ${y}em) scale(${sx}, ${sy})` });
const bar = (y, deg = 0, sx = 1, sy = 1, opacity = 1) => ({ opacity, transform: `translate(-50%, ${y}em) rotate(${deg}deg) scale(${sx}, ${sy})` });
const glow = (x, opacity, scale = 1) => ({ opacity, transform: `translate(calc(-50% + ${x}em), -50%) scale(${scale})` });

function buildTimeline(root) {
  const q = (name) => root.querySelector(`[data-intro-el="${name}"]`);
  const word = q('word');
  const stage = root.getBoundingClientRect();
  const box = word.getBoundingClientRect();
  const lift = stage.top + stage.height / 2 - (box.top + box.height / 2);
  const centred = { transform: `translateY(${lift}px)` };

  const animations = [
    // The word is written mid-screen, then sinks to make room for the hologram.
    track(word, [[0, centred], [3.2, centred, IN_OUT], [3.8, { transform: 'translateY(0px)' }]]),

    // A dot drops, bounces twice and settles.
    track(q('dot'), [
      [0, dot(-1.9, 0.8, 1.35, 0), IN], [0.02, dot(-1.8, 0.8, 1.35), IN], [0.16, dot(-0.12, 1.4, 0.5), OUT],
      [0.4, dot(-0.5), IN], [0.55, dot(0, 1.22, 0.7), OUT], [0.68, dot(0)], [0.98, dot(0)], [1.01, dot(0, 1.2, 0.8), OUT],
      [1.1, dot(0)], [2.02, dot(0), IN], [2.14, dot(0.1, 0.4, 0.4, 0)],
    ]),

    // A bar lands on it to make "!", then topples left and right, throwing the letters out.
    track(q('bar'), [
      [0.68, bar(-3, 0, 0.8, 1.3, 0)], [0.7, bar(-2.4, 0, 0.8, 1.3), IN], [0.88, bar(0, 0, 1.25, 0.82), OUT],
      [0.98, bar(0, 0, 0.94, 1.06)], [1.02, bar(0), IN], [1.13, bar(0, -68), OUT], [1.2, bar(0, -62)],
      [1.5, bar(0, -62), IN_OUT], [1.68, bar(0, 70), OUT], [1.74, bar(0, 63)],
      [1.92, bar(0, 63), IN_OUT], [2.06, bar(0)], [2.14, bar(0, 0, 1, 1, 0)],
    ]),

    // Impact flashes.
    track(q('glow'), [
      [0, glow(0, 0)], [0.13, glow(0, 0)], [0.17, glow(0, 0.9)], [0.45, glow(0, 0.1)], [0.53, glow(0, 0.1)],
      [0.57, glow(0, 0.6)], [0.8, glow(0, 0.1)], [0.87, glow(0, 0.1)], [0.9, glow(0, 1, 1.1)], [1.06, glow(0, 0.2)],
      [1.14, glow(-0.4, 0.45)], [1.2, glow(-0.6, 0.8)], [1.42, glow(-0.9, 0)], [1.6, glow(0.6, 0)],
      [1.7, glow(0.6, 0.8)], [1.95, glow(0.9, 0)], [END, glow(0, 0)],
    ]),

    track(q('role'), [[3.3, { opacity: 0, transform: 'translateY(10px)' }, OUT], [3.75, { opacity: 1, transform: 'none' }]]),
    track(q('actions'), [[3.45, { opacity: 0, transform: 'translateY(10px)' }, OUT], [3.9, { opacity: 1, transform: 'none' }]]),
  ];

  // Letters emerge from the tip of the bar, nearest first, tumbling upright as they land.
  const mid = (NAME.length - 1) / 2;
  root.querySelectorAll('[data-letter]').forEach((el) => {
    const i = Number(el.dataset.letter);
    const side = Math.sign(i - mid);
    if (!side) {
      const thin = { opacity: 0, transform: 'scaleX(.28)' };
      animations.push(track(el, [[2.04, thin, OUT], [2.2, { opacity: 1, transform: 'none' }]]));
      return;
    }
    const rank = Math.abs(i - mid) - 1;
    const at = (side < 0 ? 1.17 : 1.68) + rank * 0.07;
    const pose = (x, y, deg, s, opacity = 1) => ({ opacity, transform: `translate(${-side * x}em, ${y}em) rotate(${side * deg}deg) scale(${s})` });
    animations.push(track(el, [
      [at, pose(rank * 0.62, -0.05, 105, 0.7, 0), OUT],
      [at + 0.09, pose(rank * 0.4, -0.3 - rank * 0.06, 64, 0.95), 'linear'],
      [at + 0.24, pose(rank * 0.08, -0.26 - rank * 0.1, 14, 1), IN],
      [at + 0.38, pose(0, 0.025, -2, 1), OUT],
      [at + 0.45, pose(0, 0, 0, 1)],
    ]));
  });
  return animations;
}

/**
 * Runs the landing sequence on the hero. Nothing is overlaid or scroll-locked: any scroll, tap or
 * key press jumps straight to the finished layout. Deep links and reduced motion skip it entirely.
 */
export function useHeroIntro(rootRef) {
  const [state, setState] = useState({ swaps: 0, stars: false, gather: false, done: false });

  useLayoutEffect(() => {
    const html = document.documentElement;
    const finished = { swaps: WORD.length, stars: true, gather: true, done: true };
    const deepLink = window.location.hash && window.location.hash !== '#home';
    if (prefersReducedMotion() || deepLink || window.scrollY > 8) { setState(finished); return undefined; }

    html.dataset.intro = 'playing';
    const animations = buildTimeline(rootRef.current);
    animations.forEach((a) => a.pause());
    let timers = [];
    let over = false;
    const patch = (p) => setState((s) => ({ ...s, ...p }));

    const finish = () => {
      if (over) return;
      over = true;
      timers.forEach(clearTimeout);
      animations.forEach((a) => a.cancel());
      delete html.dataset.intro;
      unbind();
      setState(finished);
    };
    const onScroll = () => { if (window.scrollY > 8) finish(); };
    const events = [['wheel', finish], ['touchmove', finish], ['pointerdown', finish], ['keydown', finish], ['scroll', onScroll]];
    const unbind = () => events.forEach(([n, fn]) => window.removeEventListener(n, fn));
    events.forEach(([n, fn]) => window.addEventListener(n, fn, { passive: true }));

    const start = () => {
      if (over) return;
      animations.forEach((a) => a.play());
      const at = (s, fn) => timers.push(setTimeout(fn, s * 1000));
      // Seven letters flip one by one; the trailing "IO" arrives together.
      for (let i = 1; i <= NAME.length; i++) at(SWAP_AT + (i - 1) * SWAP_STEP, () => patch({ swaps: i === NAME.length ? WORD.length : i }));
      at(STARS_AT, () => patch({ stars: true }));
      at(GATHER_AT, () => patch({ gather: true }));
      at(CHROME_AT, finish);
    };
    // Give the heavy wordmark font a moment to arrive, but never hold the intro for it.
    const cap = new Promise((r) => { timers.push(setTimeout(r, 500)); });
    Promise.race([document.fonts?.load(`800 1em Inter`, WORD) ?? cap, cap]).catch(() => {}).then(start);

    return () => {
      over = true;
      timers.forEach(clearTimeout);
      timers = [];
      animations.forEach((a) => a.cancel());
      delete html.dataset.intro;
      unbind();
    };
  }, [rootRef]);

  return state;
}
