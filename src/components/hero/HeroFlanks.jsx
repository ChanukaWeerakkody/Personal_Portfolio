import { forwardRef, useImperativeHandle, useRef } from 'react';
import { ArrowUpRight, MapPin, MousePointerClick, Workflow, Zap } from 'lucide-react';
import { profile } from '@/data/profile';
import { cn, scrollToId } from '@/lib/utils';
import TimeDisplay from '@/components/ui/TimeDisplay';

const FOCUS = [
  ['System Design', Workflow, 'architecture'],
  ['Interactive UI', MousePointerClick, 'projects'],
  ['High-Concurrency Backends', Zap, 'experience'],
];

const degrees = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1).padStart(4, '0')}°`;

/**
 * Editorial details either side of the hologram: how I think on the left, what I focus on on the
 * right. `ref.tilt(x, y)` is driven by the hologram's own loop, so the readout is its real heading.
 */
const HeroFlanks = forwardRef(function HeroFlanks({ on }, ref) {
  const left = useRef(null);
  const right = useRef(null);
  const marker = useRef(null);
  const yaw = useRef(null);
  const pitch = useRef(null);
  useImperativeHandle(ref, () => ({
    tilt(x, y) {
      if (!left.current) return;
      const move = `translate3d(${(x * 10).toFixed(2)}px, ${(y * 6).toFixed(2)}px, 0)`;
      left.current.style.transform = move;
      right.current.style.transform = move;
      marker.current.style.transform = `translate3d(0, ${(y * 46).toFixed(1)}%, 0)`;
      const a = degrees(x * 28.6); const b = degrees(y * -17.2);
      if (yaw.current.textContent !== a) yaw.current.textContent = a;
      if (pitch.current.textContent !== b) pitch.current.textContent = b;
    },
  }), []);

  return (
    <div className={cn('hero-flanks shell', on && 'is-on')} inert={on ? undefined : ''}>
      <div ref={left} className="flank flank-left">
        <i aria-hidden className="tele" />
        <div className="flank-in">
          <div aria-hidden className="rail"><span ref={marker} className="rail-marker" /></div>
          <div className="min-w-0">
            <dl aria-hidden className="hidden gap-5 whitespace-nowrap font-mono text-[11px] tabular-nums text-muted lg:flex">
              <div><dt className="text-accent">Yaw</dt><dd ref={yaw}>+00.0°</dd></div>
              <div><dt className="text-accent">Pitch</dt><dd ref={pitch}>+00.0°</dd></div>
              <div><dt className="text-accent">Origin</dt><dd>6.93°N 79.86°E</dd></div>
            </dl>
            <p className="text-pretty lg:mt-5 font-display text-xl font-medium leading-snug tracking-tight">
              Design for failure.<br />Scale without drama.
            </p>
            <p className="philosophy"><span className="whitespace-nowrap">Distributed Systems <span aria-hidden className="text-accent">·</span></span> <span className="whitespace-nowrap">Real-Time Architecture</span></p>
          </div>
        </div>
      </div>

      <div ref={right} className="flank flank-right">
        <i aria-hidden className="tele" />
        <div className="flank-in">
          <button type="button" onClick={() => scrollToId('contact')} className="status group">
            <span className="flex items-center gap-2.5 text-sm font-medium">
              <span className="relative flex h-2 w-2" aria-hidden>
                <span className={cn('absolute inline-flex h-full w-full animate-ping rounded-full opacity-75', profile.available ? 'bg-emerald-400' : 'bg-amber-400')} />
                <span className={cn('relative inline-flex h-2 w-2 rounded-full', profile.available ? 'bg-emerald-400' : 'bg-amber-400')} />
              </span>
              {profile.available ? 'Open to opportunities' : 'Currently booked'}
              <ArrowUpRight size={14} className="ml-auto text-muted transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" />
            </span>
            <span className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
              <MapPin size={12} className="text-accent" />{profile.location}
              <span className="ml-auto font-mono text-[11px]"><TimeDisplay timeZone={profile.timezone} /></span>
            </span>
          </button>
          <ul className="pills">
            {FOCUS.map(([label, Icon, target]) => (
              <li key={label}>
                <button type="button" onClick={() => scrollToId(target)} className="pill spot"><Icon size={14} className="text-accent" />{label}</button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
});

export default HeroFlanks;
