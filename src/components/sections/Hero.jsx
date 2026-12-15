import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { ArrowDown, ArrowUpRight, Download, Github, Linkedin } from 'lucide-react';
import { profile } from '@/data/profile';
import { scrollToId } from '@/lib/utils';
import { useHeroIntro } from '@/hooks/useHeroIntro';
import Magnetic from '@/components/ui/Magnetic';
import Reveal from '@/components/ui/Reveal';
import HeroFlanks from '@/components/hero/HeroFlanks';
import HologramHead from '@/components/hero/HologramHead';
import IntroWordmark from '@/components/hero/IntroWordmark';

const TAGS = ['Backend Engineering', 'Microservices & REST', 'Kafka & Real-Time', 'Database Optimization', 'JWT & RBAC', 'AI Integration'];

function Typewriter({ words }) {
  const [i, setI] = useState(0);
  const [text, setText] = useState('');
  const [del, setDel] = useState(false);
  const ref = useRef(null);
  const inView = useInView(ref); // stop typing (and re-rendering) once the hero is off screen
  useEffect(() => {
    if (!inView) return undefined;
    const word = words[i];
    const full = text.length === word.length;
    const t = setTimeout(() => {
      if (!del && full) setDel(true);
      else if (!del) setText(word.slice(0, text.length + 1));
      else { setText(word.slice(0, text.length - 1)); if (text.length - 1 === 0) { setDel(false); setI((i + 1) % words.length); } }
    }, del ? 28 : full ? 1400 : 55);
    return () => clearTimeout(t);
  }, [text, del, i, words, inView]);
  return <span ref={ref}>{text}<span className="ml-0.5 inline-block w-[2px] animate-blink bg-accent align-middle" style={{ height: '1em' }} /></span>;
}

export default function Hero() {
  const stage = useRef(null);
  const type = useRef(null);
  const flanks = useRef(null);
  const { stars, gather, done } = useHeroIntro(stage);
  const onTilt = useCallback((x, y) => { type.current?.tilt(x, y); flanks.current?.tilt(x, y); }, []);
  const onWake = useCallback((awake) => stage.current?.toggleAttribute('data-awake', awake), []);

  return (
    <section id="home" className="relative isolate">
      <div ref={stage} className="relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden pb-6 sm:pb-9">
        <div aria-hidden className="absolute inset-0 -z-20 [background:radial-gradient(55%_60%_at_50%_42%,rgb(var(--accent)/.08),transparent_72%)]" />
        <div aria-hidden className="absolute inset-0 -z-20 opacity-[0.16] [background-image:linear-gradient(rgb(var(--accent)/.14)_1px,transparent_1px),linear-gradient(90deg,rgb(var(--accent)/.14)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_42%,#000,transparent)]" />
        <IntroWordmark ref={type} done={done} />
        <HologramHead stars={stars} gather={gather} onTilt={onTilt} onWake={onWake} />
        <HeroFlanks ref={flanks} on={gather} />

        <div className="hero-meta shell mt-3 flex flex-col gap-4 sm:mt-4 lg:flex-row lg:items-center lg:justify-between lg:max-xl:pr-24">
          <div data-intro-el="role" className="min-w-0">
            <p className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{profile.name}</p>
            <p className="mt-0.5 min-h-5 font-mono text-xs text-accent sm:text-sm">{stars && <Typewriter words={profile.roles} />}</p>
          </div>

          <div data-intro-el="actions" className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-3">
            <Magnetic><button onClick={() => scrollToId('projects')} className="btn btn-primary">View projects <ArrowUpRight size={16} /></button></Magnetic>
            <Magnetic><button onClick={() => scrollToId('contact')} className="btn btn-ghost">Get in touch</button></Magnetic>
            <a href={profile.cv} download className="btn btn-ghost"><Download size={15} /> CV</a>
            <div className="flex items-center">
              <a href={profile.githubUrl} target="_blank" rel="noreferrer noopener" aria-label="GitHub" className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:text-accent"><Github size={18} /></a>
              <a href={profile.linkedin} target="_blank" rel="noreferrer noopener" aria-label="LinkedIn" className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:text-accent"><Linkedin size={18} /></a>
              <button onClick={() => scrollToId('about')} aria-label="Scroll to about" className="hidden h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:text-accent sm:grid"><ArrowDown size={18} /></button>
            </div>
          </div>
        </div>
      </div>

      <div className="section">
        <Reveal className="glass mb-8 inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-mono text-xs">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>
          {profile.available ? 'Open to opportunities' : 'Currently booked'} · {profile.location}
        </Reveal>
        <Reveal as="h1" className="max-w-4xl text-4xl font-semibold leading-[1.08] min-[440px]:text-5xl sm:text-6xl sm:leading-[1.05] md:text-7xl">
          Building <span className="gradient-text">scalable systems</span>, intelligent apps &amp; real-time experiences.
        </Reveal>
        <Reveal as="p" delay={0.1} className="mt-6 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
          Hi, I'm <span className="font-medium text-foreground">{profile.name}</span>, {profile.bio}
        </Reveal>
        <Reveal delay={0.15} className="mt-5 flex max-w-2xl flex-wrap gap-2">
          {TAGS.map((tag) => <span key={tag} className="chip bg-background/50 border-line/10 text-muted">{tag}</span>)}
        </Reveal>
      </div>
    </section>
  );
}
