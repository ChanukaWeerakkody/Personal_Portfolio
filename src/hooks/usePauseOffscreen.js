import { useEffect } from 'react';

/** Marks sections (and the footer) that are off screen so CSS can pause their looping animations (`[data-offscreen]`). */
export function usePauseOffscreen() {
  useEffect(() => {
    const main = document.getElementById('main');
    if (!main) return undefined;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.target.toggleAttribute('data-offscreen', !e.isIntersecting));
    }, { rootMargin: '100px' });
    const watch = () => document.querySelectorAll('#main > section, #main ~ footer').forEach((s) => io.observe(s));
    watch();
    const mo = new MutationObserver(watch); // lazy sections mount later, as direct children
    mo.observe(main, { childList: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
}
