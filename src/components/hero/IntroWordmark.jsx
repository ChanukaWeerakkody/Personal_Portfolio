import { NAME, WORD } from '@/hooks/useHeroIntro';

/** CHANUKA, rewritten letter by letter into PORTFOLIO. Decorative: the hero's real heading is the h1. */
export default function IntroWordmark({ swaps, done }) {
  const letters = [...WORD.slice(0, swaps), ...NAME.slice(swaps)];
  const pivot = (NAME.length - 1) / 2;
  return (
    <div data-intro-el="word" aria-hidden className="hero-word">
      {letters.map((ch, i) => {
        const swapped = i < swaps;
        return (
          <span key={i} className="relative inline-block">
            <span
              key={swapped ? 'new' : 'old'}
              data-letter={swapped ? undefined : i}
              className={`hero-letter ${swapped && !done ? 'hero-letter-swap' : ''}`}
            >
              {ch}
            </span>
            {i === pivot && !swapped && (
              <>
                <span data-intro-el="glow" className="hero-glow" />
                <span data-intro-el="bar" className="hero-bar" />
                <span data-intro-el="dot" className="hero-dot" />
              </>
            )}
          </span>
        );
      })}
    </div>
  );
}
