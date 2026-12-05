import { useEffect, useRef } from 'react';
import type { Levels } from '../hooks/useConversation';
import type { EngineState } from '../services/translationService';

interface Props {
  state: EngineState;
  levels: React.MutableRefObject<Levels>;
  size?: number;
  onClick?: () => void;
  label?: string;
}

/** Per-state palette: [core, rim, glow] */
const PALETTES: Record<string, [number[], number[], number[]]> = {
  idle: [[99, 102, 241], [56, 189, 248], [212, 175, 55]],
  connecting: [[99, 102, 241], [148, 163, 184], [99, 102, 241]],
  listening: [[56, 189, 248], [99, 102, 241], [56, 189, 248]],
  hearing: [[56, 189, 248], [167, 139, 250], [56, 189, 248]],
  translating: [[139, 92, 246], [212, 175, 55], [99, 102, 241]],
  speaking: [[212, 175, 55], [56, 189, 248], [212, 175, 55]],
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => lerp(v, b[i], t));
const rgba = (c: number[], a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/**
 * Iridescent liquid-glass sphere rendered on canvas. The silhouette is a
 * multi-harmonic blob whose amplitude follows mic / output decibels; colour,
 * rotation speed and turbulence morph smoothly between engine states.
 */
export function AuraOrb({ state, levels, size = 280, onClick, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const S = size * 1.5; // drawing area includes glow
    c.width = S * dpr;
    c.height = S * dpr;
    ctx.scale(dpr, dpr);

    let raf = 0;
    let t = 0;
    let amp = 0;
    let pal = PALETTES.idle.map((x) => [...x]);
    let spin = 0;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const draw = () => {
      const st = stateRef.current;
      const target = PALETTES[st] ?? PALETTES.idle;
      pal = pal.map((col, i) => mix(col, target[i], 0.05));
      const lv = st === 'speaking' ? levels.current.output : st === 'translating' ? 0.25 + Math.sin(t * 6) * 0.08 : levels.current.input;
      amp = lerp(amp, lv, lv > amp ? 0.35 : 0.08);
      const speed = st === 'translating' ? 2.4 : st === 'speaking' ? 1.6 : st === 'hearing' ? 1.3 : 0.6;
      t += (reduce ? 0.004 : 0.012) * speed;
      spin += 0.003 * speed;

      const cx = S / 2;
      const cy = S / 2;
      const R = size * 0.36 * (1 + amp * 0.12);
      ctx.clearRect(0, 0, S, S);

      // ambient glow
      const glow = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2);
      glow.addColorStop(0, rgba(pal[2], 0.28 + amp * 0.3));
      glow.addColorStop(1, rgba(pal[2], 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, S, S);

      // reactive rings
      for (let k = 0; k < 3; k++) {
        const phase = (t * 0.5 + k / 3) % 1;
        const rr = R * (1.05 + phase * (0.5 + amp * 0.6));
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(pal[1], (1 - phase) * (st === 'idle' ? 0.08 : 0.22));
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // blob path
      const path = new Path2D();
      const N = 96;
      const turb = 0.025 + amp * 0.14 + (st === 'translating' ? 0.03 : 0);
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const n =
          Math.sin(a * 3 + t * 2.1) * 0.5 +
          Math.sin(a * 5 - t * 1.7 + 1.3) * 0.3 +
          Math.sin(a * 2 + t * 1.1 + 2.1) * 0.6 +
          Math.sin(a * 7 + t * 3.3) * 0.15 * amp * 3;
        const r = R * (1 + n * turb);
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        i ? path.lineTo(x, y) : path.moveTo(x, y);
      }
      path.closePath();

      ctx.save();
      ctx.shadowColor = rgba(pal[0], 0.55);
      ctx.shadowBlur = 40 + amp * 50;
      // body: deep glass
      const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R * 1.1);
      body.addColorStop(0, rgba(mix(pal[0], [255, 255, 255], 0.35), 0.95));
      body.addColorStop(0.45, rgba(pal[0], 0.8));
      body.addColorStop(1, rgba(mix(pal[1], [6, 9, 19], 0.55), 0.95));
      ctx.fillStyle = body;
      ctx.fill(path);
      ctx.restore();

      ctx.save();
      ctx.clip(path);
      // iridescent sweep
      if ('createConicGradient' in ctx) {
        const con = ctx.createConicGradient(spin, cx, cy);
        con.addColorStop(0, 'rgba(56,189,248,0.35)');
        con.addColorStop(0.25, 'rgba(212,175,55,0.30)');
        con.addColorStop(0.5, 'rgba(99,102,241,0.35)');
        con.addColorStop(0.75, 'rgba(236,72,153,0.18)');
        con.addColorStop(1, 'rgba(56,189,248,0.35)');
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = con;
        ctx.fillRect(0, 0, S, S);
        ctx.globalCompositeOperation = 'source-over';
      }
      // inner caustic waves
      ctx.globalAlpha = 0.35 + amp * 0.4;
      for (let w = 0; w < 3; w++) {
        ctx.beginPath();
        for (let x = -R; x <= R; x += 4) {
          const y = Math.sin(x / (R * 0.28) + t * (2 + w) + w) * R * (0.06 + amp * 0.18) + (w - 1) * R * 0.22;
          x === -R ? ctx.moveTo(cx + x, cy + y) : ctx.lineTo(cx + x, cy + y);
        }
        ctx.strokeStyle = rgba(mix(pal[1], [255, 255, 255], 0.5), 0.6 - w * 0.15);
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // rim light
      const rim = ctx.createRadialGradient(cx, cy, R * 0.75, cx, cy, R * 1.08);
      rim.addColorStop(0, 'rgba(255,255,255,0)');
      rim.addColorStop(1, rgba(mix(pal[1], [255, 255, 255], 0.4), 0.55));
      ctx.fillStyle = rim;
      ctx.fillRect(0, 0, S, S);
      // specular highlight
      const spec = ctx.createRadialGradient(cx - R * 0.38, cy - R * 0.48, 0, cx - R * 0.38, cy - R * 0.48, R * 0.55);
      spec.addColorStop(0, 'rgba(255,255,255,0.75)');
      spec.addColorStop(0.35, 'rgba(255,255,255,0.18)');
      spec.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = spec;
      ctx.fillRect(0, 0, S, S);
      ctx.restore();

      // thin outline
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke(path);

      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [size, levels]);

  return (
    <button
      type="button"
      className={`aura-orb state-${state}`}
      style={{ width: size * 1.5, height: size * 1.5, margin: -size * 0.25 }}
      onClick={onClick}
      aria-label={label ?? `Voice engine: ${state}. Tap to toggle microphone.`}
    >
      <canvas ref={canvas} style={{ width: size * 1.5, height: size * 1.5 }} />
    </button>
  );
}
