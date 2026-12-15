# Chanuka Weerakkody — Portfolio v2

React 18 · Vite 6 · Tailwind 4 · Framer Motion · WebGL · Lenis

```bash
npm install
cp .env.example .env     # optional: EmailJS keys, LLM endpoint
npm run dev              # http://localhost:5173
npm run build && npm run preview
```
Put your CV at `public/Chanuka_Weerakkody_CV.pdf`.

## What's inside
| Area | Details |
|---|---|
| **AI assistant** | `src/lib/assistant.js` — BM25 retrieval over a corpus generated from `src/data/profile.js`, so answers can never drift from the site. Works offline. Set `VITE_CHAT_ENDPOINT=/api/chat` + `ANTHROPIC_API_KEY` (Vercel) to upgrade to an LLM that is *grounded* on the retrieved context; falls back to local on any failure. |
| **Skill matcher** | Paste a job description → weighted fit score, matched skills, honest gaps, relevant projects. 100% client-side (`src/lib/skillMatcher.js`). |
| **Auto project summaries** | Recruiter / Engineer / Plain-English modes generated from structured project data. |
| **Voice navigation** | Mic button in navbar + chat. "Go to projects", "dark mode", "open chat", "download CV". Web Speech API (Chromium/Safari); hidden where unsupported. |
| **Timeline** | Filterable work/education timeline with scroll-linked progress line. |
| **GitHub stats** | Live GitHub REST profile/repository metrics and contribution graph, plus a short note on private work. |
| **Projects** | Category + tech filters, search, animated layout, accessible modal. |
| **Contact** | Instant per-field validation, honeypot, 30 s cooldown, EmailJS with mailto fallback. |
| **Extras** | ⌘/Ctrl+K command palette, visible Emerald/Indigo/Violet/Rose/Amber-style accent switching, interactive terminal, WebGL hologram hero, holographic section watermark. |

## Editing content
Everything lives in `src/data/profile.js`.

## Performance notes
- **No backdrop blur on scrolling content.** Cards (`.glass`) are near-opaque; only the desktop navbar (`.glass-blur`) blurs.
- **Shared observers.** `Reveal` uses one `IntersectionObserver`, `useSpotlight` one pointer listener for every `.spot` card, `useActiveSection` one scroll listener that reads cached offsets.
- **Loops stop when idle.** Watermark parallax, the cursor and Lenis only request frames while something moves. The hero and topology canvases pause off screen, and `usePauseOffscreen` pauses CSS loops.
- Lenis runs for mouse users only; touch and `prefers-reduced-motion` keep native scrolling. Nested scrollers need `data-lenis-prevent`.
- Below-the-fold sections, the chat and the palette are lazy chunks.

## Layout rhythm
Section spacing comes from four fluid tokens in `src/index.css`: `--gutter`, `--section-y`, `--heading-gap` and `--card-gap`. Use `.section` (or `.shell` for width only) rather than per-section padding.

## Public project / NDA policy
The public Projects section intentionally contains personal/open-source work only. Client and company-specific production systems from the CV are not exposed as portfolio projects. Projects without a suitable public repository have `github: null` and show no link.

## Accent colours
Accent selection is persisted in `localStorage` and applied through the `--accent` CSS variable, so Tailwind utility classes such as `bg-accent`, `text-accent`, focus rings and hover states update consistently.

## Scroll spy
`useActiveSection` is a single store shared by the navbar and watermark. It measures section offsets when the page changes size and only compares numbers while scrolling.
