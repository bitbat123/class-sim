// 背景层：真实壁纸 + 8 种程序化场景 + 扫描线/暗角
import { useEffect, useRef } from 'react';
import type { Background, Theme, UiConfig } from '../themes';

interface Props {
  theme: Theme;
  background: Background;
  ui: UiConfig;
  /** 视差强度 0..1 */
  intensity?: number;
}

interface Star { x: number; y: number; r: number; a: number; tw: number }

export default function ParallaxBackground({ theme, background, ui, intensity = 0.5 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const mouseRef = useRef({ x: 0, y: 0 });
  const smoothRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef(0);
  const themeRef = useRef(theme);
  const bgRef = useRef(background);
  const uiRef = useRef(ui);
  const intRef = useRef(intensity);
  const starsRef = useRef<Star[]>([]);
  const sizeRef = useRef({ w: 0, h: 0 });
  const startedRef = useRef(false);

  useEffect(() => { themeRef.current = theme; }, [theme]);
  useEffect(() => { bgRef.current = background; }, [background]);
  useEffect(() => { uiRef.current = ui; }, [ui]);
  useEffect(() => { intRef.current = intensity; }, [intensity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const seedStars = (w: number, h: number) => {
      const arr: Star[] = [];
      const n = Math.min(260, Math.round((w * h) / 9000));
      for (let i = 0; i < n; i++) {
        arr.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.4 + Math.random() * 1.7,
          a: 0.25 + Math.random() * 0.75,
          tw: Math.random() * Math.PI * 2,
        });
      }
      starsRef.current = arr;
    };

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      sizeRef.current = { w, h };
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedStars(w, h);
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

      // 页面不可见时跳过绘制，避免后台持续重绘
      if (document.hidden) return;

      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;

      const sm = smoothRef.current;
      sm.x += (mouseRef.current.x - sm.x) * Math.min(1, dt * 5);
      sm.y += (mouseRef.current.y - sm.y) * Math.min(1, dt * 5);

      // 壁纸视差：直接写 DOM，不经过 React 渲染
      if (wallRef.current) {
        const amp = intRef.current * 12;
        wallRef.current.style.transform =
          `translate3d(${(-sm.x * amp).toFixed(2)}px, ${(-sm.y * amp).toFixed(2)}px, 0) scale(1.06)`;
      }

      render(
        ctx, themeRef.current, bgRef.current, uiRef.current,
        sm.x * intRef.current, sm.y * intRef.current,
        starsRef.current, t, sizeRef.current,
      );
    };
    rafRef.current = requestAnimationFrame(loop);
    startedRef.current = true;

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
    };
  }, []);

  const hasWallpaper = !!ui.wallpaper;
  const dim = Math.max(0, Math.min(90, ui.wallpaperDim || 0));
  const blur = Math.max(0, Math.min(28, ui.wallpaperBlur || 0));

  return (
    <>
      {/* 真实壁纸层：视差位移走 CSS 变量，由 canvas 循环统一写入，
          不走 React 渲染，避免每次重渲染都跳变导致闪烁 */}
      {hasWallpaper && (
        <div
          ref={wallRef}
          style={{
            position: 'fixed',
            inset: '-8%',
            zIndex: 0,
            pointerEvents: 'none',
            backgroundImage: `url("${ui.wallpaper}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            filter: blur > 0 ? `blur(${blur}px) saturate(1.05)` : 'none',
            willChange: 'transform',
            transform: 'translate3d(0,0,0) scale(1.06)',
          }}
        />
      )}

      {/* 暗化遮罩 */}
      {hasWallpaper && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none',
            background: `rgba(0,0,0,${dim / 100})`,
          }}
        />
      )}

      {/* 程序化场景：不再用 mix-blend-mode（会强制全屏重合成导致闪烁） */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed', inset: 0, width: '100%', height: '100%',
          zIndex: 0,
          pointerEvents: 'none',
          opacity: hasWallpaper ? 0.55 : 1,
          willChange: 'opacity',
        }}
      />

      {/* 扫描线 */}
      {ui.scanlines && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 1, pointerEvents: 'none',
            background: 'repeating-linear-gradient(0deg,rgba(0,0,0,0.16) 0 1px,transparent 1px 3px)',
            opacity: 0.5,
          }}
        />
      )}

      {/* 暗角 */}
      {ui.vignette && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 1, pointerEvents: 'none',
            background: `radial-gradient(circle at 50% 40%,transparent 35%,rgba(0,0,0,0.5) 100%)`,
          }}
        />
      )}
    </>
  );
}

function render(
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  bg: Background,
  ui: UiConfig,
  mx: number,
  my: number,
  stars: Star[],
  time: number,
  size: { w: number; h: number },
) {
  const { w, h } = size;
  if (!w || !h) return;

  const c = ui.colors;
  const depth = Math.max(0, Math.min(100, ui.parallax || 0)) / 100;
  const kx = mx * depth * 60;
  const ky = my * depth * 60;

  // 底色
  const g = ctx.createLinearGradient(0, 0, w * 0.6, h);
  g.addColorStop(0, c.bg1);
  g.addColorStop(0.55, theme.bg[1]);
  g.addColorStop(1, c.bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const scene = ui.scene || 'none';
  if (scene === 'none') {
    // 纯渐变 + 光晕
    drawGlow(ctx, w, h, kx * 0.1, ky * 0.1, c.accent, 0.12);
    return;
  }

  // 主光晕
  drawGlow(ctx, w, h, kx * 0.1, ky * 0.1, c.accent, 0.14);

  if (scene === 'city') {
    drawSkyline(ctx, w, h, kx * 0.4, ky * 0.25, c, 0.5);
    drawRain(ctx, w, h, kx * 0.6, ky * 0.35, c, time);
    drawSkyline(ctx, w, h, kx * 0.95, ky * 0.55, c, 1);
  } else if (scene === 'void') {
    drawStars(ctx, w, h, kx * 0.3, ky * 0.2, stars, time, 0.6);
    drawNebula(ctx, w, h, kx * 0.5, ky * 0.3, c, time);
    drawStars(ctx, w, h, kx * 0.85, ky * 0.5, stars, time, 1);
  } else if (scene === 'ocean') {
    drawBeams(ctx, w, h, kx * 0.4, ky * 0.2, c);
    drawWaves(ctx, w, h, kx * 0.6, ky * 0.3, c, time);
    drawWaves(ctx, w, h, kx * 1.0, ky * 0.6, c, time * 1.4);
  } else if (scene === 'forest') {
    drawTrees(ctx, w, h, kx * 0.4, c, 0.5);
    drawFireflies(ctx, w, h, kx * 0.7, ky * 0.4, time);
    drawTrees(ctx, w, h, kx * 1.0, c, 1);
  } else if (scene === 'sakura') {
    drawPetals(ctx, w, h, kx * 0.5, ky * 0.3, c, time, 26, 0.45);
    drawPetals(ctx, w, h, kx * 0.95, ky * 0.6, c, time, 20, 0.85);
  } else if (scene === 'ember') {
    drawEmbers(ctx, w, h, kx * 0.5, ky * 0.3, c, time);
    drawLava(ctx, w, h, kx * 0.7, ky * 0.4, time);
  } else if (scene === 'matrix') {
    drawSkyline(ctx, w, h, kx * 0.35, ky * 0.2, c, 0.42);
    drawMatrix(ctx, w, h, kx * 0.7, ky * 0.4, c, time);
  } else {
    // 保底：用 background.layers 渲染
    for (const L of bg.layers) {
      const ox = kx * L.depth * 4;
      const oy = ky * L.depth * 4;
      if (L.kind === 'glow') drawGlow(ctx, w, h, ox, oy, L.color || c.accent, L.opacity);
      else if (L.kind === 'dots') drawStars(ctx, w, h, ox, oy, stars, time, L.opacity * 2);
      else if (L.kind === 'grid') drawGrid(ctx, w, h, ox, oy, L.color, L.opacity);
      else if (L.kind === 'beam') drawBeams(ctx, w, h, ox, oy, { accent: L.color } as any);
      else if (L.kind === 'streak') drawRain(ctx, w, h, ox, oy, { accent: L.color } as any, time);
    }
  }
}

// ---------------- 各场景 ----------------

function drawGlow(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, color: string, alpha: number) {
  const cx = w * 0.5 + ox;
  const cy = h * 0.35 + oy;
  const r = Math.max(w, h) * 0.85;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0, hexA(color, alpha));
  grad.addColorStop(0.5, hexA(color, alpha * 0.35));
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function drawStars(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, stars: Star[], time: number, alpha: number,
) {
  ctx.save();
  for (const s of stars) {
    const tw = 0.6 + 0.4 * Math.sin(time / 800 + s.tw);
    ctx.globalAlpha = s.a * tw * Math.min(1, alpha);
    ctx.fillStyle = '#dbeafe';
    ctx.beginPath();
    ctx.arc(s.x + ox, s.y + oy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawNebula(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, c: any, time: number) {
  for (let i = 0; i < 4; i++) {
    const cx = w * (0.2 + i * 0.22) + ox + Math.sin(time / 4200 + i) * 38;
    const cy = h * (0.28 + (i % 2) * 0.3) + oy + Math.cos(time / 5200 + i) * 26;
    const r = Math.max(w, h) * (0.2 + (i % 3) * 0.07);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const col = i % 2 === 0 ? c.accent : c.accent2;
    grad.addColorStop(0, hexA(col, 0.15));
    grad.addColorStop(0.45, hexA(col, 0.05));
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawSkyline(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, c: any, alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const baseY = h * 0.8 + oy;
  const dark = '#05080f';
  ctx.fillStyle = dark;

  let seed = 1337;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

  const bw = 58;
  const start = Math.floor(-ox / bw) - 1;
  const count = Math.ceil(w / bw) + 3;
  for (let i = 0; i < count; i++) {
    const idx = start + i;
    const bh = (0.1 + rnd() * 0.4) * h;
    const bx = idx * bw + (ox % bw);
    ctx.fillRect(bx, baseY - bh, bw * 0.86, bh);

    if (alpha > 0.8) {
      const cols = 2;
      const rows = Math.floor(bh / 20);
      for (let ci = 0; ci < cols; ci++) {
        for (let ri = 0; ri < rows; ri++) {
          if (rnd() > 0.42) continue;
          ctx.fillStyle = rnd() > 0.5 ? hexA(c.accent, 0.75) : hexA(c.accent2, 0.55);
          ctx.fillRect(bx + 10 + ci * 20, baseY - bh + 12 + ri * 20, 6, 8);
        }
      }
      ctx.fillStyle = dark;
    }
  }
  ctx.restore();
}

function drawRain(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, c: any, time: number) {
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = hexA(c.accent, 0.9);
  ctx.lineWidth = 1;
  for (let i = 0; i < 110; i++) {
    const seed = (i * 9301 + 49297) % 233280;
    const rx = (seed / 233280) * w;
    const speed = 420 + (i % 7) * 70;
    const ry = ((time * speed / 1000 + i * 137) % (h + 120)) - 60;
    const len = 12 + (i % 5) * 9;
    ctx.beginPath();
    ctx.moveTo(rx + ox, ry + oy);
    ctx.lineTo(rx + ox - len * 0.25, ry + oy + len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBeams(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, c: any) {
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const x = w * (0.2 + i * 0.3) + ox;
    const grad = ctx.createLinearGradient(x, 0, x + 120, h);
    grad.addColorStop(0, hexA(c.accent2 || c.accent, 0.1));
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, 0 + oy);
    ctx.lineTo(x + 150, 0 + oy);
    ctx.lineTo(x + 300, h + oy);
    ctx.lineTo(x + 90, h + oy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawWaves(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, c: any, time: number) {
  ctx.save();
  for (let layer = 0; layer < 3; layer++) {
    const yBase = h * (0.55 + layer * 0.13) + oy;
    const amp = 8 + layer * 5;
    const freq = 0.004 + layer * 0.0015;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) {
      const y = yBase + Math.sin((x + ox * (1 + layer * 0.4)) * freq + time / (900 + layer * 300)) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = hexA(c.accent, 0.05 + layer * 0.03);
    ctx.fill();
    ctx.strokeStyle = hexA(c.accent2, 0.16 + layer * 0.05);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = yBase + Math.sin((x + ox * (1 + layer * 0.4)) * freq + time / (900 + layer * 300)) * amp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrees(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, c: any, alpha: number) {
  const baseY = h + 6;
  ctx.save();
  ctx.globalAlpha = alpha;
  let seed = 4242;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const n = 15;
  for (let i = 0; i < n; i++) {
    const tx = (i / n) * (w + 220) - 110 + ox * (0.4 + alpha * 0.6);
    const th = (150 + rnd() * 280) * (0.5 + alpha * 0.5);
    const tw = (32 + rnd() * 44) * (0.5 + alpha * 0.5);
    ctx.fillStyle = alpha > 0.8 ? '#03130b' : '#052014';
    ctx.fillRect(tx - tw * 0.1, baseY - th, tw * 0.2, th);
    for (let k = 0; k < 3; k++) {
      const cy = baseY - th + k * th * 0.22;
      const cw = tw * (1 - k * 0.22);
      ctx.beginPath();
      ctx.moveTo(tx, cy - th * 0.32);
      ctx.lineTo(tx - cw, cy + th * 0.14);
      ctx.lineTo(tx + cw, cy + th * 0.14);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFireflies(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, time: number) {
  ctx.save();
  for (let i = 0; i < 30; i++) {
    const seed = (i * 7919) % 1000;
    const fx = ((seed / 1000) * w + Math.sin(time / 2100 + i) * 60 + ox) % (w + 40);
    const fy = ((seed * 1.7) % h + Math.cos(time / 2700 + i * 1.3) * 40 + oy);
    const pulse = 0.35 + 0.65 * Math.abs(Math.sin(time / 700 + i));
    ctx.globalAlpha = pulse;
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 9);
    g.addColorStop(0, 'rgba(250,204,21,0.95)');
    g.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx, fy, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPetals(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, c: any, time: number, count: number, alpha: number,
) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = (i * 6151) % 1000;
    const speed = 30 + (i % 5) * 13;
    const px = ((seed / 1000) * w + Math.sin(time / 1900 + i * 2) * 72 + ox) % (w + 60);
    const py = ((time / 1000) * speed + i * 97 + oy) % (h + 60) - 30;
    const rot = (time / 900 + i) % (Math.PI * 2);
    const size = 4 + (i % 4) * 2;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = i % 3 === 0 ? hexA(c.accent2, 0.75) : hexA(c.accent, 0.7);
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawEmbers(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, c: any, time: number) {
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const seed = (i * 3571) % 1000;
    const speed = 42 + (i % 6) * 24;
    const ex = ((seed / 1000) * w + Math.sin(time / 1600 + i * 1.7) * 28 + ox) % (w + 40);
    const ey = h - (((time / 1000) * speed + i * 83) % (h + 80)) + oy;
    const size = 1.6 + (i % 4) * 1.2;
    const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time / 520 + i));
    ctx.globalAlpha = pulse;
    const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, size * 3);
    g.addColorStop(0, 'rgba(251,146,60,0.95)');
    g.addColorStop(0.5, 'rgba(248,113,113,0.5)');
    g.addColorStop(1, 'rgba(248,113,113,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, size * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLava(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, time: number) {
  const grad = ctx.createLinearGradient(0, h * 0.62, 0, h + oy);
  const pulse = 0.5 + 0.5 * Math.sin(time / 1700);
  grad.addColorStop(0, 'rgba(251,146,60,0)');
  grad.addColorStop(1, `rgba(251,146,60,${0.2 + pulse * 0.1})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.62, w, h * 0.5);
}

function drawMatrix(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, c: any, time: number) {
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.font = '13px monospace';
  ctx.fillStyle = c.accent;
  const cols = Math.ceil(w / 22) + 2;
  for (let i = 0; i < cols; i++) {
    const seed = (i * 7919) % 1000;
    const x = i * 22 + (ox % 22);
    const speed = 42 + (seed % 60);
    const offset = ((time / 1000) * speed + (seed % 500)) % (h + 300) - 150;
    for (let k = 0; k < 8; k++) {
      const y = offset + k * 18 + oy * 0.2;
      if (y < -20 || y > h + 20) continue;
      ctx.globalAlpha = 0.3 * (1 - k / 8);
      const ch = String.fromCharCode(0x30a0 + ((seed + k * 7) % 96));
      ctx.fillText(ch, x, y);
    }
  }
  ctx.restore();
}

function drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, color: string, opacity: number) {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  const step = 46;
  for (let x = (ox % step); x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = (oy % step); y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** #rrggbb + alpha → rgba() */
function hexA(hex: string, a: number): string {
  if (!hex) return `rgba(255,255,255,${a})`;
  if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex;
  const h = hex.replace('#', '');
  if (h.length !== 6) return `rgba(139,92,246,${a})`;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
