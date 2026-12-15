import { useMemo } from 'react';
import { ExternalLink, GitFork, Github, Lock, Star, Users } from 'lucide-react';
import { useContributions, useGithub } from '@/hooks/useGithub';
import { profile } from '@/data/profile';
import SectionHeading from '@/components/ui/SectionHeading';
import SpotlightCard from '@/components/ui/SpotlightCard';
import CountUp from '@/components/ui/CountUp';

const user = import.meta.env.VITE_GITHUB_USER || profile.github;
const shades = ['bg-line/10', 'bg-accent/25', 'bg-accent/50', 'bg-accent/75', 'bg-accent'];
const ago = (iso) => { const d = Math.floor((Date.now() - new Date(iso)) / 864e5); return d < 1 ? 'today' : d < 30 ? `${d}d ago` : `${Math.floor(d / 30)}mo ago`; };

// Commercial work lives in private Bitbucket workspaces, so it is described rather than measured.
const PRIVATE_WORK = ['REST APIs for SaaS and mobile apps', 'JWT auth and role-based access', 'MySQL query and transaction tuning', 'Integrations and production support'];

function Skeleton({ className }) { return <div className={`animate-pulse rounded-lg bg-line/10 ${className}`} />; }

export default function GithubStats() {
  const gh = useGithub(user);
  const cal = useContributions(user);
  const loading = gh.status === 'loading';
  const failed = gh.status === 'error';

  const streak = useMemo(() => {
    const days = cal.weeks.flat();
    let best = 0, cur = 0;
    days.forEach((d) => { cur = d.count > 0 ? cur + 1 : 0; best = Math.max(best, cur); });
    return best;
  }, [cal.weeks]);

  return (
    <section id="github" className="section">
      <SectionHeading eyebrow="06 — Open source" title="Open-source activity.">Live from the GitHub API: contributions, languages and what I pushed most recently.</SectionHeading>

      {failed ? (
        <SpotlightCard className="p-8 text-center">
          <p className="text-muted">GitHub's API is rate-limiting or unreachable right now.</p>
          <a href={profile.githubUrl} target="_blank" rel="noreferrer noopener" className="btn btn-ghost mt-4"><Github size={15} /> Open profile</a>
        </SpotlightCard>
      ) : (
        <div className="grid gap-(--card-gap) lg:grid-cols-3">
          <SpotlightCard className="flex min-w-0 flex-col p-6 lg:col-span-2">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-display text-4xl font-semibold">{cal.status === 'ready' ? <CountUp to={cal.total} /> : '—'}</p>
                <p className="text-sm text-muted">contributions in the last year{streak > 0 && ` · longest streak ${streak} days`}</p>
              </div>
              <a href={profile.githubUrl} target="_blank" rel="noreferrer noopener" className="btn btn-ghost !py-1.5 text-xs"><Github size={14} /> @{user}</a>
            </div>
            <div className="scroll-thin my-auto overflow-x-auto pb-2" role="img" aria-label={`Contribution graph, ${cal.total} contributions in the last year`}>
              {cal.status === 'loading' && <Skeleton className="h-28 min-w-[640px]" />}
              {cal.status === 'error' && <p className="py-8 text-center text-sm text-muted">Contribution graph unavailable.</p>}
              {cal.status === 'ready' && (
                <div className="flex min-w-[640px] gap-[3px]">
                  {cal.weeks.map((w, wi) => (
                    <div key={wi} className="flex flex-col gap-[3px]">
                      {w.map((d) => (
                        <span key={d.date} title={`${d.count} on ${d.date}`} className={`h-[11px] w-[11px] rounded-[3px] ${shades[Math.min(d.level, 4)]}`} />
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <p aria-hidden className="mt-5 flex items-center justify-end gap-[3px] text-[11px] text-muted">
              <span className="mr-1.5">Less</span>
              {shades.map((c) => <span key={c} className={`h-[11px] w-[11px] rounded-[3px] ${c}`} />)}
              <span className="ml-1.5">More</span>
            </p>
          </SpotlightCard>

          <SpotlightCard className="p-6">
            <h3 className="mb-4 font-mono text-xs uppercase tracking-widest text-accent">Profile</h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[[GitFork, gh.profile?.repos, 'Repos'], [Star, gh.stars, 'Stars'], [Users, gh.profile?.followers, 'Followers']].map(([Icon, v, l]) => (
                <div key={l} className="rounded-xl border border-line/10 p-3">
                  <Icon size={15} className="mx-auto text-accent" />
                  {loading ? <Skeleton className="mx-auto mt-2 h-6 w-8" /> : <p className="mt-1 font-display text-xl font-semibold">{v ?? 0}</p>}
                  <p className="text-[11px] text-muted">{l}</p>
                </div>
              ))}
            </div>
            <h3 className="mb-3 mt-6 font-mono text-xs uppercase tracking-widest text-accent">Top languages</h3>
            <ul className="space-y-2.5">
              {loading ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-4" />) : gh.languages.map((l) => (
                <li key={l.name}>
                  <div className="flex justify-between text-xs"><span>{l.name}</span><span className="text-muted">{l.pct}%</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line/10"><div className="h-full rounded-full bg-accent" style={{ width: `${l.pct}%` }} /></div>
                </li>
              ))}
            </ul>
          </SpotlightCard>

          <SpotlightCard className="flex flex-col gap-5 p-6 lg:col-span-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-accent"><Lock size={13} /> Private work</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">Most of my day job sits in private Bitbucket workspaces under NDA, so it isn't counted above.</p>
            </div>
            <ul className="flex flex-wrap gap-2 lg:max-w-xl lg:justify-end">
              {PRIVATE_WORK.map((w) => <li key={w} className="chip">{w}</li>)}
            </ul>
          </SpotlightCard>

          <div className="grid gap-(--card-gap) sm:grid-cols-2 lg:col-span-3 lg:grid-cols-4">
            {loading ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />) : gh.repos.map((r) => (
              <SpotlightCard key={r.name} as="a" href={r.url} target="_blank" rel="noreferrer noopener" className="glass-hover block p-4">
                <div className="flex items-center justify-between"><span className="truncate font-mono text-sm">{r.name}</span><ExternalLink size={13} className="shrink-0 text-muted" /></div>
                <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs text-muted">{r.desc || 'No description'}</p>
                <div className="mt-3 flex items-center justify-between text-[11px] text-muted"><span>{r.lang || '—'}</span><span className="flex items-center gap-2"><span className="flex items-center gap-0.5"><Star size={11} />{r.stars}</span>{ago(r.pushed)}</span></div>
              </SpotlightCard>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
