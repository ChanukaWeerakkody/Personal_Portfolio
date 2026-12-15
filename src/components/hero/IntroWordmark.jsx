import { forwardRef, useImperativeHandle, useRef } from 'react';
import { NAME } from '@/hooks/useHeroIntro';

/**
 * Oversized type behind the hologram, which hides part of it. The landing sequence writes the name
 * in front first, then it recedes here. Decorative: the hero's real heading is the h1.
 * `ref.tilt(x, y)` is driven by the hologram's loop; the far line moves less than the near one.
 */
const IntroWordmark = forwardRef(function IntroWordmark({ done }, ref) {
  const near = useRef(null);
  const far = useRef(null);
  useImperativeHandle(ref, () => ({
    tilt(x, y) {
      near.current.style.transform = `translate3d(${(x * -26).toFixed(2)}px, ${(y * -12).toFixed(2)}px, 0)`;
      far.current.style.transform = `translate3d(${(x * -12).toFixed(2)}px, ${(y * -6).toFixed(2)}px, 0)`;
    },
  }), []);

  const pivot = (NAME.length - 1) / 2;
  return (
    <div aria-hidden className="hero-type">
      <div ref={near}>
        <div data-intro-el="word" className="hero-word">
          {[...NAME].map((ch, i) => (
            <span key={i} className="relative inline-block">
              <span data-letter={i} className="hero-letter">{ch}</span>
              {i === pivot && !done && (
                <>
                  <span data-intro-el="glow" className="hero-glow" />
                  <span data-intro-el="bar" className="hero-bar" />
                  <span data-intro-el="dot" className="hero-dot" />
                </>
              )}
            </span>
          ))}
        </div>
      </div>
      <div ref={far}><div data-intro-el="word2" className="hero-word hero-word-far">ARCHITECT</div></div>
    </div>
  );
});

export default IntroWordmark;
