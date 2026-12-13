import { useEffect, useRef, useState } from 'react';
import { Activity, MapPin } from 'lucide-react';

/*
 * Live "system topology" visual for the About section.
 * A 2D-canvas service graph: request traces flow from the client through the gateway, services,
 * Kafka and the data stores. Pointer/touch highlights a node and its links; the HUD shows what that
 * node does. The loop pauses when the card is off-screen or the tab is hidden, and renders a single
 * static frame for prefers-reduced-motion. Colours come from the site's CSS tokens, so the visual
 * follows the light/dark theme and the accent picker.
 */

const NODES = [
  { id: 'client', label: 'Client', x: 0.5, y: 0.07, tech: 'Web · Mobile', role: 'React & React Native clients over HTTPS and WebSockets.' },
  { id: 'gateway', label: 'Gateway', x: 0.5, y: 0.25, tech: 'Nginx · Rate limit', role: 'TLS termination, routing, rate limiting and payload encryption.' },
  { id: 'auth', label: 'Auth', x: 0.16, y: 0.45, tech: 'JWT · RBAC', role: 'Token issue and verification with role-based access control.' },
  { id: 'core', label: 'Core API', x: 0.5, y: 0.45, tech: 'Spring Boot · NestJS', role: 'Domain services with validated DTOs and clean layering.' },
  { id: 'realtime', label: 'Realtime', x: 0.84, y: 0.45, tech: 'Socket.io', role: 'WebSocket rooms that fan out live events to clients.' },
  { id: 'kafka', label: 'Kafka', x: 0.7, y: 0.66, tech: 'Event stream', role: 'Durable commit log decoupling producers from consumers.' },
  { id: 'postgres', label: 'Postgres', x: 0.16, y: 0.86, tech: 'PostgreSQL · MySQL', role: 'Relational store tuned with composite indexes.' },
  { id: 'redis', label: 'Redis', x: 0.5, y: 0.86, tech: 'Cache · Sessions', role: 'Hot-path cache and session store in front of the databases.' },
  { id: 'mongo', label: 'MongoDB', x: 0.84, y: 0.86, tech: 'Documents', role: 'Document store for event history and flexible schemas.' },
];

// Directed edges in request-flow order.
const EDGES = [
  ['client', 'gateway'],
  ['gateway', 'auth'], ['gateway', 'core'], ['gateway', 'realtime'],
  ['auth', 'postgres'],
  ['core', 'postgres'], ['core', 'redis'], ['core', 'kafka'],
  ['kafka', 'realtime'], ['kafka', 'mongo'],
];

const INDEX = Object.fromEntries(NODES.map((n, i) => [n.id, i]));
const OUT = NODES.map((n) => EDGES.map((e, i) => (e[0] === n.id ? i : -1)).filter((i) => i >= 0));
const MAX_PACKETS = 48;
const AUTO_TOUR_MS = 3600;

const readTokens = () => {
  const s = getComputedStyle(document.documentElement);
  const v = (name, fallback) => (s.getPropertyValue(name).trim() || fallback).split(/\s+/).join(',');
  return { accent: v('--accent', '99 102 241'), fg: v('--fg', '237 240 246'), muted: v('--muted', '148 156 172') };
};

// Cubic bezier with vertical tangents: reads like a node-graph wire.
function bezier(ax, ay, bx, by, t) {
  const my = (ay + by) / 2;
  const u = 1 - t;
  const x = u * u * u * ax + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * bx;
  const y = u * u * u * ay + 3 * u * u * t * my + 3 * u * t * t * my + t * t * t * by;
  return [x, y];
}

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** `highlight`: a node id to spotlight from outside (e.g. the About principles); pauses the auto-tour. */
export default function SystemTopology({ location, highlight = null }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const hoverRef = useRef(null);
  const [active, setActive] = useState(null);
  const [metrics, setMetrics] = useState({ rps: 1240, p99: 24, events: 380 });
  const [running, setRunning] = useState(false);
  const highlightRef = useRef(null);
  const focusApi = useRef(null);

  useEffect(() => {
    highlightRef.current = highlight;
    if (highlight) focusApi.current?.(highlight);
  }, [highlight]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    let w = 0, h = 0, dpr = 1;
    let colors = readTokens();
    let raf = 0, last = 0, visible = false;
    let spawnAcc = 0, tourAcc = 0, tourIdx = 1;
    let spawned = 0, kafkaEvents = 0, statAcc = 0;
    const packets = [];
    const pulse = new Float32Array(NODES.length);

    const pos = (id) => { const n = NODES[INDEX[id]]; return [n.x * w, n.y * h]; };
    // Wires leave below the source label and land on top of the target ring, so they never cross text.
    const ends = (i) => {
      const [a, b] = EDGES[i];
      const [ax, ay] = pos(a); const [bx, by] = pos(b);
      const down = by > ay;
      return [ax, ay + (down ? 26 : -9), bx, by + (down ? -9 : 26)];
    };
    const focus = () => hoverRef.current;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = wrap.clientWidth; h = wrap.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const spawn = (edge, kind = 'req') => {
      if (packets.length >= MAX_PACKETS) return;
      packets.push({ edge, t: 0, speed: 0.55 + Math.random() * 0.5, kind });
    };

    const isLinked = (edgeIdx, id) => id && (EDGES[edgeIdx][0] === id || EDGES[edgeIdx][1] === id);

    function draw() {
      const { accent, fg, muted } = colors;
      const f = focus();
      ctx.clearRect(0, 0, w, h);

      // Wires
      ctx.lineWidth = 1.25;
      EDGES.forEach((_, i) => {
        const [ax, ay, bx, by] = ends(i);
        const lit = isLinked(i, f);
        ctx.strokeStyle = lit ? `rgba(${accent},0.75)` : `rgba(${muted},${f ? 0.12 : 0.26})`;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        const my = (ay + by) / 2;
        ctx.bezierCurveTo(ax, my, bx, my, bx, by);
        ctx.stroke();
      });

      // Packets with a short trail
      for (const p of packets) {
        const [ax, ay, bx, by] = ends(p.edge);
        const dim = f && !isLinked(p.edge, f) ? 0.25 : 1;
        const rgb = p.kind === 'evt' ? fg : accent;
        for (let k = 3; k >= 0; k--) {
          const t = Math.max(0, ease(p.t) - k * 0.035);
          const [x, y] = bezier(ax, ay, bx, by, t);
          ctx.fillStyle = `rgba(${rgb},${(k === 0 ? 0.95 : 0.35 - k * 0.08) * dim})`;
          ctx.beginPath();
          ctx.arc(x, y, k === 0 ? 2.4 : 2.4 - k * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Nodes
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
      NODES.forEach((n, i) => {
        const x = n.x * w, y = n.y * h;
        const isFocus = f === n.id;
        const near = f && EDGES.some((e) => (e[0] === f && e[1] === n.id) || (e[1] === f && e[0] === n.id));
        const faded = f && !isFocus && !near;
        const pl = pulse[i];

        if (pl > 0) {
          ctx.strokeStyle = `rgba(${accent},${pl * 0.6})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(x, y, 7 + (1 - pl) * 10, 0, Math.PI * 2); ctx.stroke();
        }
        if (isFocus) {
          ctx.fillStyle = `rgba(${accent},0.16)`;
          ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = `rgba(${accent},${faded ? 0.3 : 1})`;
        ctx.beginPath(); ctx.arc(x, y, isFocus ? 5.5 : 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(${fg},${faded ? 0.15 : 0.5})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, isFocus ? 8.5 : 7.5, 0, Math.PI * 2); ctx.stroke();

        ctx.fillStyle = `rgba(${isFocus ? fg : muted},${faded ? 0.35 : 1})`;
        ctx.fillText(n.label, x, y + 12);
      });
    }

    function step(dt) {
      // Fresh request traces enter at the client; Core occasionally publishes extra domain events.
      spawnAcc += dt;
      while (spawnAcc > 0.32) {
        spawnAcc -= 0.32 + Math.random() * 0.25;
        spawn(OUT[INDEX.client][0]);
        spawned++;
        if (Math.random() < 0.35) { spawn(EDGES.findIndex((e) => e[0] === 'core' && e[1] === 'kafka'), 'evt'); kafkaEvents++; }
      }

      for (let i = packets.length - 1; i >= 0; i--) {
        const p = packets[i];
        p.t += dt * p.speed;
        if (p.t < 1) continue;
        const dest = INDEX[EDGES[p.edge][1]];
        pulse[dest] = 1;
        packets.splice(i, 1);
        const next = OUT[dest];
        if (next.length) {
          // Gateway and Kafka fan out to several consumers; other hops pick one route.
          const fanout = NODES[dest].id === 'kafka' || (NODES[dest].id === 'gateway' && Math.random() < 0.3);
          if (fanout) next.forEach((e) => spawn(e, p.kind));
          else spawn(next[(Math.random() * next.length) | 0], p.kind);
          if (NODES[dest].id === 'kafka') kafkaEvents++;
        }
      }
      for (let i = 0; i < pulse.length; i++) pulse[i] = Math.max(0, pulse[i] - dt * 1.6);

      // Slow auto-tour so the HUD tells the story even without interaction.
      if (!pointerInside && !highlightRef.current) {
        tourAcc += dt * 1000;
        if (tourAcc > AUTO_TOUR_MS) {
          tourAcc = 0;
          tourIdx = (tourIdx + 1) % NODES.length;
          setFocus(NODES[tourIdx].id);
        }
      }

      statAcc += dt;
      if (statAcc >= 1) {
        const rps = Math.round(spawned / statAcc * 640 + Math.random() * 60);
        const events = Math.round(kafkaEvents / statAcc * 120);
        setMetrics((m) => ({ rps, events, p99: Math.min(48, Math.max(14, Math.round(m.p99 + (Math.random() - 0.5) * 6))) }));
        statAcc = 0; spawned = 0; kafkaEvents = 0;
      }
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      step(dt);
      draw();
      raf = requestAnimationFrame(frame);
    }

    const shouldRun = () => visible && !reduced.matches && !document.hidden;
    const sync = () => {
      if (shouldRun()) {
        if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); setRunning(true); }
      } else {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        setRunning(false);
        draw();
      }
    };

    let pointerInside = false;
    function setFocus(id) {
      if (hoverRef.current === id) return;
      hoverRef.current = id;
      setActive(id);
      if (!raf) draw();
    }

    const hit = (e) => {
      const r = wrap.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      let best = null, bestD = 30 * 30;
      for (const n of NODES) {
        const d = (n.x * w - px) ** 2 + (n.y * h - py) ** 2;
        if (d < bestD) { bestD = d; best = n.id; }
      }
      return best;
    };
    const onMove = (e) => { pointerInside = true; const id = hit(e); if (id) setFocus(id); };
    const onLeave = () => { pointerInside = false; tourAcc = 0; };

    // Seed some traffic so the first frame isn't empty.
    for (let i = 0; i < 6; i++) packets.push({ edge: (Math.random() * EDGES.length) | 0, t: Math.random(), speed: 0.6, kind: 'req' });
    focusApi.current = setFocus;
    setFocus(highlightRef.current || NODES[tourIdx].id);

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { rootMargin: '80px' });
    io.observe(wrap);
    const mo = new MutationObserver(() => { colors = readTokens(); if (!raf) draw(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener?.('change', sync);
    wrap.addEventListener('pointermove', onMove);
    wrap.addEventListener('pointerdown', onMove);
    wrap.addEventListener('pointerleave', onLeave);
    resize();

    return () => {
      focusApi.current = null;
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); mo.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener?.('change', sync);
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerdown', onMove);
      wrap.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  const node = NODES.find((n) => n.id === active);

  return (
    <figure
      className="glass noise relative mx-auto flex w-full max-w-[420px] flex-col overflow-hidden rounded-3xl lg:max-w-none
                 bg-[radial-gradient(120%_80%_at_50%_0%,rgb(var(--accent)/.16),transparent_65%)]"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(rgb(var(--line)/.07)_1px,transparent_1px),linear-gradient(90deg,rgb(var(--line)/.07)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(75%_65%_at_50%_45%,#000,transparent)]" />

      {/* Header */}
      <div className="relative flex items-center justify-between px-4 pt-4 font-mono text-[11px] text-muted">
        <span className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            {running && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          system.topology
        </span>
        <span className="flex items-center gap-1"><Activity size={12} className="text-accent" /> simulated</span>
      </div>

      {/* Graph */}
      <div ref={wrapRef} className="relative mx-2 mt-1 aspect-[10/9] touch-pan-y" aria-hidden>
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      </div>

      {/* Focused node readout */}
      <div className="relative mx-3 min-h-[76px] rounded-xl border border-line/10 bg-background/40 px-3 py-2.5">
        {node && (
          <>
            <p className="flex items-baseline justify-between gap-2">
              <span className="font-display text-sm font-semibold">{node.label}</span>
              <span className="truncate font-mono text-[10px] text-accent">{node.tech}</span>
            </p>
            <p className="mt-1 text-xs leading-snug text-muted">{node.role}</p>
          </>
        )}
      </div>

      {/* Metrics */}
      <dl className="relative grid grid-cols-3 gap-2 px-3 py-3 font-mono">
        {[['req/s', metrics.rps.toLocaleString('en-US')], ['p99', `${metrics.p99}ms`], ['events/s', metrics.events]].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line/10 px-2 py-1.5">
            <dt className="text-[10px] uppercase tracking-wider text-muted">{k}</dt>
            <dd className="text-sm tabular-nums text-foreground">{v}</dd>
          </div>
        ))}
      </dl>

      {location && (
        <figcaption className="relative mx-3 mb-3 flex items-center gap-2 rounded-xl border border-line/10 px-3 py-2 text-xs">
          <MapPin size={14} className="text-accent" />{location}
        </figcaption>
      )}

      <p className="sr-only">
        Animated diagram of a typical system I build: clients connect through a gateway to auth, core API and realtime
        services; the core API publishes to Kafka, which feeds realtime fan-out and MongoDB; data lives in PostgreSQL,
        Redis and MongoDB.
      </p>
    </figure>
  );
}
