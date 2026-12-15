import { useEffect, useRef, useState } from 'react';

// Only fine pointers get the custom cursor; touch devices keep the native behaviour.
export default function CustomCursor() {
  const [fine] = useState(() => typeof window !== 'undefined' && matchMedia('(pointer: fine)').matches);
  return fine ? <Cursor /> : null;
}

const INTERACTIVE = 'a, button, input, textarea, select, label, [role="button"], .cursor-pointer';

/** Dot plus trailing ring. Moves with transforms only, and its loop stops once the ring catches up. */
function Cursor() {
  const dot = useRef(null);
  const ring = useRef(null);

  useEffect(() => {
    const els = [dot.current, ring.current];
    const flag = (name, on) => els.forEach((el) => el.toggleAttribute(name, on));
    let x = 0; let y = 0; let rx = 0; let ry = 0; let frame = 0; let last = 0; let visible = false;

    const tick = (t) => {
      const k = 1 - Math.exp(-Math.min(0.05, (t - last) / 1000) * 28);
      last = t;
      rx += (x - rx) * k; ry += (y - ry) * k;
      dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      frame = Math.abs(x - rx) + Math.abs(y - ry) > 0.1 ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e) => {
      x = e.clientX; y = e.clientY;
      if (!visible) { visible = true; rx = x; ry = y; flag('data-visible', true); }
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    };
    const onOver = (e) => flag('data-hover', !!e.target.closest?.(INTERACTIVE));
    const onDown = () => flag('data-down', true);
    const onUp = () => flag('data-down', false);
    const onLeave = () => { visible = false; flag('data-visible', false); };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerover', onOver, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.body.style.cursor = 'none';
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerover', onOver);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.body.style.cursor = '';
    };
  }, []);

  return (
    <>
      <div ref={dot} aria-hidden className="cursor cursor-dot"><i /></div>
      <div ref={ring} aria-hidden className="cursor cursor-ring"><i /></div>
    </>
  );
}
