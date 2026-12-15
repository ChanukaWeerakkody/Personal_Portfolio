import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, Copy, Github, Linkedin } from 'lucide-react';
import { profile } from '@/data/profile';
import { useApp } from '@/lib/app';
import { cn, scrollToId } from '@/lib/utils';
import Logo from '@/components/ui/Logo';

const NAV = [['home', 'Home'], ['about', 'About'], ['experience', 'Experience'], ['projects', 'Projects'], ['contact', 'Contact']];

const Medium = ({ size }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
    <path d="M13.54 12a6.8 6.8 0 0 1-6.77 6.82A6.8 6.8 0 0 1 0 12a6.8 6.8 0 0 1 6.77-6.82A6.8 6.8 0 0 1 13.54 12Zm7.42 0c0 3.54-1.51 6.42-3.38 6.42-1.87 0-3.39-2.88-3.39-6.42s1.52-6.42 3.39-6.42 3.38 2.88 3.38 6.42M24 12c0 3.17-.53 5.75-1.19 5.75-.66 0-1.19-2.58-1.19-5.75s.53-5.75 1.19-5.75C23.47 6.25 24 8.83 24 12Z" />
  </svg>
);

const SOCIAL = [['GitHub', profile.githubUrl, Github], ['LinkedIn', profile.linkedin, Linkedin], ['Medium', profile.medium, Medium]];

function CopyEmail() {
  const { toast } = useApp();
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('Copying is blocked here. Opening your mail app instead.', 'info');
      window.location.href = `mailto:${profile.email}`;
    }
  };

  const Icon = copied ? Check : Copy;
  return (
    <button type="button" onClick={copy} aria-label={`Copy email address ${profile.email}`} className="footer-email group">
      <span className="truncate">{profile.email}</span>
      <span className={cn('flex shrink-0 items-center gap-1.5 text-xs transition-colors', copied ? 'text-accent' : 'text-muted group-hover:text-accent')}>
        <Icon key={String(copied)} size={14} className="footer-pop" />
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </span>
    </button>
  );
}

export default function Footer() {
  const go = (id) => (e) => { e.preventDefault(); scrollToId(id); };

  return (
    <footer className="site-footer">
      <div className="shell grid gap-x-10 gap-y-10 py-12 md:grid-cols-[1fr_auto] lg:grid-cols-[1fr_auto_23.5rem] lg:gap-x-16 lg:py-16">
        <div>
          <a href="#home" onClick={go('home')} className="inline-flex items-center gap-3 rounded-lg">
            <Logo size={44} />
            <span className="font-display text-xl font-semibold tracking-tight">{profile.name}</span>
          </a>
          <p className="mt-4 text-pretty text-[15px] leading-relaxed text-muted">Backend systems that stay fast, secure and calm under load.</p>
          <a href="#contact" onClick={go('contact')} className="mt-5 inline-flex items-center gap-2.5 rounded-full border border-accent/25 bg-accent/[0.07] px-3.5 py-1.5 text-xs font-medium transition-colors hover:border-accent/60">
            <span aria-hidden className="relative flex h-2 w-2">
              <span className={cn('absolute inline-flex h-full w-full animate-ping rounded-full opacity-75', profile.available ? 'bg-emerald-400' : 'bg-amber-400')} />
              <span className={cn('relative inline-flex h-2 w-2 rounded-full', profile.available ? 'bg-emerald-400' : 'bg-amber-400')} />
            </span>
            {profile.available ? 'Available for new work' : 'Currently booked'}
          </a>
        </div>

        <nav aria-label="Footer" className="md:max-lg:pt-2">
          <ul className="flex flex-wrap justify-between gap-x-3 gap-y-1 md:flex-col">
            {NAV.map(([id, label]) => (
              <li key={id}><a href={`#${id}`} onClick={go(id)} className="footer-link">{label}</a></li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 md:max-lg:col-span-2 md:max-lg:flex md:max-lg:items-center md:max-lg:gap-4">
          <CopyEmail />
          <ul className="mt-3 flex gap-2 md:max-lg:mt-0">
            {SOCIAL.map(([label, href, Icon]) => (
              <li key={label} className="flex-1 md:max-lg:flex-none">
                <a href={href} target="_blank" rel="noreferrer noopener" aria-label={label} title={label} className="footer-social"><Icon size={18} /></a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Right padding keeps the button clear of the floating assistant. */}
      <div className="border-t border-line/10">
        <div className="shell">
          <div className="flex min-h-20 items-center justify-between gap-4 py-5 pr-16 text-xs text-muted min-[1400px]:pr-0">
            <p>© {new Date().getFullYear()} {profile.name}. All rights reserved.</p>
            <a href="#home" onClick={go('home')} className="footer-top group">
              <span className="max-sm:sr-only">Back to top</span>
              <span aria-hidden className="footer-top-icon"><ArrowUp size={15} /><ArrowUp size={15} /></span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
