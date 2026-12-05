// 多层视差背景：Canvas 绘制，跟随鼠标分层移动
import { useEffect, useRef } from 'react';
import type { BgLayer, Background, Theme } from '../themes';

interface Props {
  theme: Theme;
  background: Background;
  /** 0 = 关闭视差，1 = 正常 */
  intensity?: number;
}

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
}

export default function ParallaxBackground({ theme, background, intensity = 1 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0, y: 0 });      // -1..1
  const smoothRef = useRef({ x: 0, y: 0 });
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef(0);
  const themeRef = useRef(theme);
  const bgRef = useRef(background);
  const intRef = useRef(intensity);
  useEffect(() => { themeRef.current = theme; }, [theme]);
  useEffect(() => { bgRef.current = background; }, [background]);
  useEffect(() => { intRef.current = intensity; }, [intensity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles();
    };

    const seedParticles = () => {
      const arr: Particle[] = [];
      const n = Math.min(220, Math.round((w * h) / 14000));
      for (let i = 0; i < n; i++) {
        arr.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.6 + Math.random() * 1.8,
          vx: (Math.random() - 0.5) * 8,
          vy: (Math.random() - 0.5) * 8,
        });
      }
      particlesRef.current = arr;
    };

    const onMove = (e: MouseEvent) => {
      mouseRef.current = {
        x: (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
        y: (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1,
      };
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMove);

    let last = performance.now();
    const loop = (t: number) => {
      rafRef.current = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;

      const th = themeRef.current;
      const bg = bgRef.current;
      const k = intRef.current;

      // 平滑跟随
      const sm = smoothRef.current;
      sm.x += (mouseRef.current.x - sm.x) * Math.min(1, dt * 6);
      sm.y += (mouseRef.current.y - sm.y) * Math.min(1, dt * 6);

      // 底色渐变
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, th.bg[0]);
      grad.addColorStop(0.55, th.bg[1]);
      grad.addColorStop(1, th.bg[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      if (bg.layers.length === 0) return;

      // 粒子推进
      const ps = particlesRef.current;
      for (const p of ps) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;
      }

      for (const layer of bg.layers) {
        drawLayer(ctx, layer, w, h, sm.x * k, sm.y * k, ps, t);
      }
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  );
}

function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: BgLayer,
  w: number,
  h: number,
  mx: number,
  my: number,
  particles: Particle[],
  time: number,
) {
  const d = layer.depth * 60;
  const ox = -mx * d;
  const oy = -my * d;

  ctx.save();
  ctx.globalAlpha = layer.opacity;
  ctx.strokeStyle = layer.color;
  ctx.fillStyle = layer.color;

  if (layer.kind === 'glow') {
    const g = ctx.createRadialGradient(
      w / 2 + ox * 2, h / 2 + oy * 2, 0,
      w / 2 + ox * 2, h / 2 + oy * 2, Math.max(w, h) * 0.75,
    );
    g.addColorStop(0, layer.color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (layer.kind === 'grid') {
    const step = 48;
    const sx = ((ox % step) + step) % step;
    const sy = ((oy % step) + step) % step;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = sx; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = sy; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  } else if (layer.kind === 'dots') {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const tw = 0.55 + 0.45 * Math.sin(time / 900 + i);
      ctx.globalAlpha = layer.opacity * tw;
      ctx.beginPath();
      ctx.arc(p.x + ox, p.y + oy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (layer.kind === 'streak') {
    ctx.lineWidth = 1.5;
    const count = 14;
    for (let i = 0; i < count; i++) {
      const t = (i / count) * w * 1.6;
      const y0 = ((i * 97 + time * 0.03) % (h + 400)) - 200;
      const len = 60 + (i % 5) * 40;
      ctx.beginPath();
      ctx.moveTo(t + ox, y0 + oy);
      ctx.lineTo(t + ox + len, y0 + oy + len * 0.35);
      ctx.stroke();
    }
  } else if (layer.kind === 'beam') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'transparent');
    g.addColorStop(0.4, layer.color);
    g.addColorStop(0.6, layer.color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    const bw = 120;
    const base = ((time * 0.02) % (w + 600)) - 300;
    ctx.save();
    ctx.translate(base + ox * 1.5, oy * 1.5);
    ctx.rotate(-0.35);
    ctx.fillRect(0, -h, bw, h * 3);
    ctx.restore();
  }

  ctx.restore();
}
