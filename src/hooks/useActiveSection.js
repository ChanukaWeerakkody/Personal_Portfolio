import { useSyncExternalStore } from 'react';
import { navItems } from '@/data/profile';

/**
 * Scroll-spy shared by every consumer. Section offsets are measured only when the page changes size
 * (lazy sections mounting, filters, resizes); scrolling itself just compares numbers, so it never
 * forces layout. The active section is the last one whose top has passed the marker line.
 */
const ids = navItems.map((n) => n.id);
const listeners = new Set();
let active = ids[0];
let offsets = [];
let maxScroll = 0;
let frame = 0;
let dirty = true;
let resizeObserver = null;

const measure = () => {
  dirty = false;
  const y = window.scrollY;
  offsets = ids
    .map((id) => [id, document.getElementById(id)])
    .filter(([, el]) => el)
    .map(([id, el]) => [id, el.getBoundingClientRect().top + y]);
  maxScroll = document.documentElement.scrollHeight - window.innerHeight;
};

const update = () => {
  frame = 0;
  if (dirty) measure();
  if (!offsets.length) return;
  const y = window.scrollY;
  const line = y + Math.min(window.innerHeight * 0.32, 220);
  let next = offsets[0][0];
  // Contact is the last nav item but the terminal follows it, so the page end also resolves to it.
  if (maxScroll > 0 && y >= maxScroll - 50) next = offsets[offsets.length - 1][0];
  else for (const [id, top] of offsets) { if (top > line) break; next = id; }
  if (next === active) return;
  active = next;
  listeners.forEach((l) => l());
};

const schedule = () => { frame ||= requestAnimationFrame(update); };
const invalidate = () => { dirty = true; schedule(); };

const subscribe = (listener) => {
  if (!listeners.size) {
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', invalidate);
    resizeObserver = new ResizeObserver(invalidate);
    resizeObserver.observe(document.body);
    invalidate();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', invalidate);
    resizeObserver.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
  };
};

export const useActiveSection = () => useSyncExternalStore(subscribe, () => active, () => ids[0]);
