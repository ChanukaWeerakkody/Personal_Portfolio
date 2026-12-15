import { useEffect, useRef, useState } from 'react';
import faceUrl from '@/assets/hologram-face.webp';
import { cn, prefersReducedMotion } from '@/lib/utils';
import { createHologramRenderer } from './hologramRenderer';

/**
 * The hero centrepiece: drifting stars that condense into a holographic AI head floating over a
 * projector ring. It turns towards the cursor and breaks apart on scroll. The artwork is only an
 * alpha mask, so every colour comes from the theme's CSS variables.
 */
export default function HologramHead({ stars, gather }) {
  const canvas = useRef(null);
  const box = useRef(null);
  const renderer = useRef(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const image = new Image();
    image.src = faceUrl;
    const r = createHologramRenderer(canvas.current, {
      box: box.current, image, still: prefersReducedMotion(), onLost: () => setFallback(true),
    });
    renderer.current = r;
    if (!r) { setFallback(true); return undefined; }
    const onScroll = () => r.scatter(Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.6) - 0.08)));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); r.destroy(); renderer.current = null; };
  }, []);

  useEffect(() => { renderer.current?.set({ stars, gather }); }, [stars, gather]);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div ref={box} className="holo-box">
        {fallback && <div className={cn('holo-fallback', gather && 'is-on')} style={{ '--holo-mask': `url("${faceUrl}")` }} />}
      </div>
      <canvas ref={canvas} className={cn('absolute inset-0 h-full w-full', fallback && 'hidden')} />
    </div>
  );
}
