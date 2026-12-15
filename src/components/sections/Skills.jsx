import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Blocks,
  CheckCircle2,
  Cloud,
  Code2,
  Container,
  Database,
  GitBranch,
  KeyRound,
  Layers3,
  Network,
  Server,
  Sparkles,
  Wand2,
  Waypoints,
  Workflow,
  Wrench,
} from 'lucide-react';
import {
  siApachekafka,
  siDocker,
  siGit,
  siJavascript,
  siJunit5,
  siLaravel,
  siMongodb,
  siMysql,
  siNestjs,
  siNodedotjs,
  siPhp,
  siPostgresql,
  siPostman,
  siPython,
  siReact,
  siRedis,
  siSpringboot,
  siTypescript,
} from 'simple-icons';
import { skills } from '@/data/profile';
import { matchJobDescription, SAMPLE_JD } from '@/lib/skillMatcher';
import { cn, scrollToId } from '@/lib/utils';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import SpotlightCard from '@/components/ui/SpotlightCard';

// Java was removed from simple-icons v16 — use a hand-rolled path.
const siJava = {
  path: 'M8.851 18.56s-.917.534.653.714c1.902.218 2.874.187 4.969-.211 0 0 .552.346 1.321.646-4.699 2.013-10.633-.118-6.943-1.149M8.276 15.933s-1.028.761.542.924c2.032.209 3.636.227 6.413-.308 0 0 .384.389.987.602-5.679 1.661-12.007.13-7.942-1.218M13.116 11.475c1.158 1.333-.304 2.533-.304 2.533s2.939-1.518 1.589-3.418c-1.261-1.772-2.228-2.652 3.007-5.688 0 0-8.216 2.051-4.292 6.573M19.33 20.504s.679.559-.747.991c-2.712.822-11.288 1.069-13.669.033-.856-.373.75-.89 1.254-.998.527-.114.828-.093.828-.093-.953-.671-6.156 1.317-2.643 1.887 9.58 1.553 17.462-.7 14.977-1.82M9.292 13.21s-4.362 1.036-1.544 1.412c1.189.159 3.561.123 5.77-.062 1.806-.152 3.618-.477 3.618-.477s-.637.272-1.098.587c-4.429 1.165-12.986.623-10.522-.568 2.082-1.006 3.776-.892 3.776-.892M17.116 17.584c4.503-2.34 2.421-4.589.968-4.285-.355.074-.515.138-.515.138s.132-.207.385-.297c2.875-1.011 5.086 2.981-.928 4.562 0 .001.07-.062.09-.118M14.401 0s2.494 2.494-2.365 6.33c-3.896 3.077-.888 4.832-.001 6.836-2.274-2.053-3.943-3.858-2.824-5.539 1.644-2.469 6.197-3.665 5.19-7.627M9.734 23.924c4.322.277 10.959-.153 11.116-2.19 0 0-.302.775-3.572 1.391-3.688.694-8.239.613-10.937.168 0-.001.553.457 3.393.631',
};

/* Logo (simple-icons path or Lucide component) and brand colour per skill in profile.js.
   Near-black brands use the text colour so they stay visible on the dark theme. */
const INK = 'rgb(var(--fg))';
const ICONS = {
  Java: [siJava, '#f89820'],
  PHP: [siPhp, '#8892bf'],
  JavaScript: [siJavascript, '#e3b505'],
  TypeScript: [siTypescript, '#3178c6'],
  Python: [siPython, '#4b8bbe'],
  'Spring Boot': [siSpringboot, '#6db33f'],
  NestJS: [siNestjs, '#e0234e'],
  'Node.js': [siNodedotjs, '#5fa04e'],
  Laravel: [siLaravel, '#ff2d20'],
  MySQL: [siMysql, '#4d8fbf'],
  PostgreSQL: [siPostgresql, '#4f7fe0'],
  MongoDB: [siMongodb, '#47a248'],
  Redis: [siRedis, '#ff4438'],
  Docker: [siDocker, '#2496ed'],
  'CI/CD': [Workflow, INK],
  AWS: [Cloud, '#ff9900'],
  'Apache Kafka': [siApachekafka, INK],
  'REST API Design': [Code2, INK],
  Microservices: [Blocks, INK],
  'JWT & RBAC': [KeyRound, INK],
  WebSockets: [Waypoints, INK],
  React: [siReact, '#4cc3e0'],
  'React Native': [siReact, '#4cc3e0'],
  Git: [siGit, '#f03c2e'],
  JUnit: [siJunit5, '#25a162'],
  Postman: [siPostman, '#ff6c37'],
};

const GROUPS = [
  { cat: 'Backend', icon: Server, title: 'Backend', blurb: 'Where I spend most of my time: typed, layered services with clear module boundaries.', span: 'lg:col-span-7', lead: true },
  { cat: 'Languages', icon: Code2, title: 'Languages', blurb: 'Java and TypeScript day to day.', span: 'lg:col-span-5' },
  { cat: 'Databases', icon: Database, title: 'Data', blurb: 'Relational first, with caching and documents where they earn it.', span: 'lg:col-span-5' },
  { cat: 'Architecture', icon: Network, title: 'Architecture', blurb: 'Contracts, events and access control that hold up as a system grows.', span: 'lg:col-span-7' },
  { cat: 'DevOps', icon: Container, title: 'Delivery', blurb: 'Containers and pipelines.', span: 'lg:col-span-4' },
  { cat: 'Frontend', icon: Layers3, title: 'Frontend', blurb: 'Web and mobile clients.', span: 'lg:col-span-4' },
  { cat: 'Tools', icon: Wrench, title: 'Tooling', blurb: 'Versioning and testing.', span: 'lg:col-span-4' },
].map((g) => ({ ...g, skills: skills.filter((s) => s.cat === g.cat).sort((a, b) => b.level - a.level) }));

const LEVELS = { 5: 'Core', 4: 'Strong', 3: 'Working' };

function BrandIcon({ name, className = 'h-[18px] w-[18px]' }) {
  const [Icon, color] = ICONS[name] ?? [GitBranch, INK];
  return Icon.path ? (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('shrink-0', className)} style={{ color }}><path d={Icon.path} fill="currentColor" /></svg>
  ) : (
    <Icon aria-hidden="true" className={cn('shrink-0', className)} style={{ color }} />
  );
}

/* Proficiency as three ticks, labelled for screen readers and on hover. */
function Level({ level }) {
  return (
    <span title={LEVELS[level]} className="ml-auto flex shrink-0 gap-[3px]">
      <span className="sr-only">{LEVELS[level]}</span>
      {[3, 4, 5].map((n) => <span key={n} aria-hidden className={cn('h-2.5 w-[3px] rounded-full', level >= n ? 'bg-accent' : 'bg-line/15')} />)}
    </span>
  );
}

function SkillCard({ group: g }) {
  const Icon = g.icon;
  return (
    <SpotlightCard className="glass-hover flex h-full flex-col rounded-3xl p-5 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className={cn('font-semibold', g.lead ? 'text-2xl' : 'text-lg')}>{g.title}</h3>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">{g.blurb}</p>
        </div>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"><Icon size={18} /></span>
      </div>
      <ul className={cn('mt-auto grid gap-2 pt-6', g.lead ? 'min-[420px]:grid-cols-2' : g.span.includes('col-span-4') ? 'grid-cols-1' : 'grid-cols-[repeat(auto-fit,minmax(min(100%,10.25rem),1fr))]')}>
        {g.skills.map((s) => (
          <li key={s.name} className={cn('flex min-w-0 items-center gap-3 rounded-xl border border-line/10 bg-line/[0.03] px-3 transition-colors hover:border-accent/40', g.lead ? 'py-3.5' : 'py-2.5')}>
            <BrandIcon name={s.name} className={g.lead ? 'h-6 w-6' : undefined} />
            <span className="truncate text-sm font-medium">{s.name}</span>
            <Level level={s.level} />
          </li>
        ))}
      </ul>
    </SpotlightCard>
  );
}

function ScoreRing({ score }) {
  const radius = 43;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg
        viewBox="0 0 100 100"
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeOpacity=".1"
          strokeWidth="7"
        />

        <motion.circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{
            strokeDashoffset:
              circumference * (1 - score / 100),
          }}
          transition={{
            duration: 1,
            ease: 'easeOut',
          }}
        />
      </svg>

      <div className="absolute inset-0 grid place-items-center">
        <span className="font-display text-3xl font-semibold">
          {score}
          <span className="text-sm text-muted">%</span>
        </span>
      </div>
    </div>
  );
}

function JobMatcher() {
  const [jd, setJd] = useState('');
  const [result, setResult] = useState(null);

  const run = () => {
    if (jd.trim().length < 12) return;

    setResult(matchJobDescription(jd));
  };

  const verdict = useMemo(() => {
    if (!result) return '';

    if (result.matched.length === 0) {
      return "I couldn't identify recognisable technologies. Try pasting a fuller job description.";
    }

    const directCount = result.directMatches?.length || 0;
    const inferredCount = result.inferredMatches?.length || 0;

    if (result.score >= 75) {
      return `Strong production fit (${result.score}%) — ${directCount} direct production technologies verified in real SaaS/enterprise apps, plus ${inferredCount} transferable skills.`;
    }

    if (result.score >= 50) {
      return `Solid technical alignment (${result.score}%) — Core backend foundations match with ${directCount} verified production tools. Minimal ramp-up needed.`;
    }

    return `Partial overlap (${result.score}%) — Transferable backend and API fundamentals apply, though some requested tools are outside his primary stack.`;
  }, [result]);

  return (
    <div className="glass rounded-3xl p-5 sm:p-6 md:p-8">
      <div>
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
              <Sparkles size={13} />
              Role compatibility
            </p>

            <h3 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">
              Does Chanuka fit your role?
            </h3>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              Paste a job description and compare its requirements against
              the technologies and experience represented in this portfolio.
            </p>
          </div>

          <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-line/10 bg-background/50 px-3 py-1.5 font-mono text-[9px] uppercase tracking-widest text-muted">
            Runs locally
          </span>
        </div>

        <label
          htmlFor="jd"
          className="sr-only"
        >
          Job description
        </label>

        <textarea
          id="jd"
          value={jd}
          onChange={(e) => setJd(e.target.value)}
          rows={5}
          maxLength={4000}
          placeholder="Paste a job description or list of requirements…"
          className={cn(
            'mt-6 w-full resize-y rounded-2xl',
            'border border-line/10 bg-background/50',
            'px-4 py-3 text-sm leading-6',
            'outline-none transition-all',
            'placeholder:text-muted',
            'focus:border-accent/30 focus:ring-1 focus:ring-accent/20',
          )}
        />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={run}
            disabled={jd.trim().length < 12}
            className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Wand2 size={15} />
            Analyse match
          </button>

          <button
            type="button"
            onClick={() => {
              setJd(SAMPLE_JD);
              setResult(matchJobDescription(SAMPLE_JD));
            }}
            className="btn btn-ghost"
          >
            Try a sample
          </button>

          <span className="ml-auto font-mono text-[10px] text-muted">
            {jd.length}/4000
          </span>
        </div>

        <AnimatePresence mode="wait">
          {result && (
            <motion.div
              key={`${result.score}-${result.matched.length}`}
              initial={{
                opacity: 0,
                y: 12,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              exit={{
                opacity: 0,
              }}
              transition={{
                duration: 0.35,
              }}
              className="mt-8 border-t border-line/10 pt-6"
              aria-live="polite"
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                {result.matched.length > 0 && (
                  <ScoreRing score={result.score} />
                )}

                <div>
                  <p className="text-sm leading-6 text-muted">
                    {verdict}
                  </p>

                  {result.matched.length > 0 && (
                    <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                      {result.matched.length} matching skills detected
                    </p>
                  )}
                </div>
              </div>

              {result.matched.length > 0 && (
                <div className="mt-7 grid gap-6 md:grid-cols-3">
                  {/* Direct Production Experience */}
                  <div>
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-medium text-emerald-400">
                      <CheckCircle2 size={15} />
                      Production Experience
                      <span className="font-mono text-[10px] text-muted">
                        ({result.directMatches.length})
                      </span>
                    </h4>

                    <ul className="flex flex-wrap gap-1.5">
                      {result.directMatches.map((skill) => (
                        <li
                          key={skill.name}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1.5 text-xs text-foreground"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          {skill.name}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Transferable / Inferred Relevance */}
                  <div>
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-medium text-sky-400">
                      <Sparkles size={14} />
                      Transferable Relevance
                      <span className="font-mono text-[10px] text-muted">
                        ({result.inferredMatches.length})
                      </span>
                    </h4>

                    {result.inferredMatches.length > 0 ? (
                      <ul className="flex flex-wrap gap-1.5">
                        {result.inferredMatches.map((skill) => (
                          <li
                            key={skill.name}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/20 bg-sky-500/10 px-2.5 py-1.5 text-xs text-foreground"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                            {skill.name}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-muted">Direct core match covers requirements.</p>
                    )}
                  </div>

                  {/* Missing Gaps */}
                  <div>
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-medium text-amber-400">
                      <AlertTriangle size={15} />
                      Missing Requirements
                      <span className="font-mono text-[10px] text-muted">
                        ({result.gaps.length})
                      </span>
                    </h4>

                    {result.gaps.length > 0 ? (
                      <ul className="flex flex-wrap gap-1.5">
                        {result.gaps.map((gap) => (
                          <li
                            key={gap}
                            className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-2.5 py-1.5 text-xs text-muted"
                          >
                            {gap}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-emerald-400/80 flex items-center gap-1">
                        <CheckCircle2 size={12} /> No critical stack gaps found.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {result.relevantProjects.length > 0 && (
                <div className="mt-6 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span>Relevant work:</span>

                  {result.relevantProjects.map((project) => (
                    <span
                      key={project.title}
                      className="rounded-full border border-line/10 bg-background/40 px-2.5 py-1 text-xs"
                    >
                      {project.title.split(' – ')[0]}
                    </span>
                  ))}

                  <button
                    type="button"
                    onClick={() => scrollToId('projects')}
                    className="text-accent underline-offset-4 hover:underline"
                  >
                    View projects →
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function Skills() {
  return (
    <section id="skills" className="section">
      <SectionHeading eyebrow="03 — Skills" title="A focused, production-tested stack.">
        Backend first, with enough frontend and delivery to ship a feature end to end.
      </SectionHeading>

      <p aria-hidden className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
        {[5, 4, 3].map((l) => <span key={l} className="flex items-center gap-2"><Level level={l} />{LEVELS[l]}</span>)}
      </p>

      <div className="grid gap-(--card-gap) sm:grid-cols-2 lg:grid-cols-12">
        {GROUPS.map((g, i) => (
          <Reveal key={g.cat} delay={(i % 3) * 0.06} className={cn('min-w-0', g.span, g.lead && 'sm:col-span-2')}>
            <SkillCard group={g} />
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-(--card-gap)">
        <JobMatcher />
      </Reveal>
    </section>
  );
}
