import { useState } from 'react';
import { ShieldCheck, Gauge, Layers, Radio } from 'lucide-react';
import { profile, stats } from '@/data/profile';
import Reveal from '@/components/ui/Reveal';
import CountUp from '@/components/ui/CountUp';
import SectionHeading from '@/components/ui/SectionHeading';
import SpotlightCard from '@/components/ui/SpotlightCard';
import SystemTopology from '@/components/ui/SystemTopology';
import { cn } from '@/lib/utils';

// Each principle maps to the layer of the topology diagram where it lives.
const pillars = [
  { icon: ShieldCheck, node: 'auth', layer: 'Gateway · Auth', title: 'Secure at the edge', text: 'TLS, rate limiting and payload encryption at the gateway; JWT and RBAC checked before any service runs.' },
  { icon: Layers, node: 'core', layer: 'Core API', title: 'Layered services', text: 'Spring Boot and NestJS services with validated DTOs, clean layering and boundaries that can split into microservices.' },
  { icon: Radio, node: 'kafka', layer: 'Kafka · Realtime', title: 'Event-driven & real-time', text: 'Kafka decouples producers from consumers; WebSocket rooms fan events out to clients as they happen.' },
  { icon: Gauge, node: 'redis', layer: 'Data layer', title: 'Fast data paths', text: 'Redis on the hot path, composite indexes and tuned queries in PostgreSQL and MySQL, MongoDB for event history.' },
];

export default function About() {
  const [highlight, setHighlight] = useState(null);

  return (
    <section id="about" className="section">
      <SectionHeading eyebrow="01 — About" title="How I build backend systems." />
      <div className="grid items-start gap-8 lg:gap-10 lg:grid-cols-[minmax(0,380px)_1fr]">
        <Reveal className="lg:sticky lg:top-24">
          <SystemTopology location={profile.location} highlight={highlight} />
        </Reveal>

        <div className="min-w-0">
          <Reveal delay={0.05}>
            <p className="max-w-2xl text-lg leading-relaxed text-muted">
              Most of what I ship follows the blueprint shown here. Requests come in through a hardened gateway, identity is checked once,
              domain services stay small and well layered, and anything that happens asynchronously goes through{' '}
              <span className="font-medium text-foreground">Apache Kafka</span> to real-time clients and the right data store.
              Point at a principle below to see where it sits.
            </p>
          </Reveal>

          <ul className="mt-8 grid gap-(--card-gap) sm:grid-cols-2" onMouseLeave={() => setHighlight(null)}>
            {pillars.map((p, i) => (
              <Reveal key={p.title} delay={0.08 * i} as="li">
                <SpotlightCard
                  className={cn('h-full p-5 transition-colors', highlight === p.node && 'border-accent/50')}
                  onMouseEnter={() => setHighlight(p.node)}
                  onFocus={() => setHighlight(p.node)}
                  onBlur={() => setHighlight(null)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p.icon size={20} className="text-accent" aria-hidden />
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted">{p.layer}</span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold">{p.title}</h3>
                  <p className="mt-1.5 text-sm text-muted">{p.text}</p>
                </SpotlightCard>
              </Reveal>
            ))}
          </ul>

          <dl className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="border-l border-line/10 pl-4">
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-display text-3xl font-semibold"><CountUp to={s.value} suffix={s.suffix} /></dd>
                <p aria-hidden className="text-xs text-muted">{s.label}</p>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
