import { useEffect } from 'react';

/**
 * Feeds the pointer position to whichever `.spot` card is hovered. One delegated listener replaces a
 * handler per card, and layout is read at most once per frame.
 */
export function useSpotlight() {
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    let frame = 0; let event = null;
    const apply = () => {
      frame = 0;
      const card = event.target.closest?.('.spot');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - r.left}px`);
      card.style.setProperty('--my', `${event.clientY - r.top}px`);
    };
    const onMove = (e) => { event = e; frame ||= requestAnimationFrame(apply); };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => { document.removeEventListener('pointermove', onMove); cancelAnimationFrame(frame); };
  }, []);
}
