// 多层视差背景：程序化生成「图片级」场景（不依赖外部图片，避免 CDN 问题）
// 每套背景由 4-6 层组成，每层用 canvas 绘制成纹理，按深度不同跟随鼠标
import { useEffect, useRef } from 'react';
import type { Background, Theme } from '../themes';

interface Props {
  theme: Theme;
  background: Background;
  intensity?: number;
}

interface Star { x: number; y: number; r: number; a: number; tw: number }

export default function ParallaxBackground({ theme, background, intensity = 1 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0, y: 0 });
  const smoothRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef(0);
  const themeRef = useRef(theme);
  const bgRef = useRef(background);
  const intRef = useRef(intensity);
  const starsRef = useRef<Star[]>([]);
  const sizeRef = useRef({ w: 0, h: 0 });

  useEffect(() => { themeRef.current = theme; }, [theme]);
  useEffect(() => { bgRef.current = background; }, [background]);
  useEffect(() => { intRef.current = intensity; }, [intensity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      sizeRef.current = { w, h };
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedStars(w, h);
    };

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

      const sm = smoothRef.current;
      sm.x += (mouseRef.current.x - sm.x) * Math.min(1, dt * 5);
      sm.y += (mouseRef.current.y - sm.y) * Math.min(1, dt * 5);

      render(ctx, themeRef.current, bgRef.current, sm.x * intRef.current, sm.y * intRef.current, starsRef.current, t, sizeRef.current);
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
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 0, pointerEvents: 'none' }}
    />
  );
}

function render(
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  bg: Background,
  mx: number,
  my: number,
  stars: Star[],
  time: number,
  size: { w: number; h: number },
) {
  const { w, h } = size;
  if (!w || !h) return;

  // 底色
  const g = ctx.createLinearGradient(0, 0, w * 0.6, h);
  g.addColorStop(0, theme.bg[0]);
  g.addColorStop(0.55, theme.bg[1]);
  g.addColorStop(1, theme.bg[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const kind = bg.id;
  if (kind === 'none') return;

  // ---- 第 1 层（最远）：大气光晕 ----
  drawGlow(ctx, w, h, mx * 6, my * 6, theme.accent, 0.13);

  // ---- 第 2 层：远景（星空 / 城市轮廓 / 光带） ----
  if (kind === 'city' || kind === 'matrix') {
    drawSkyline(ctx, w, h, mx * 16, my * 10, theme, 0.16, 0.55);
  } else if (kind === 'void' || kind === 'ocean') {
    drawStarfield(ctx, w, h, mx * 14, my * 9, stars, time, 0.5);
  } else if (kind === 'forest') {
    drawTreeLayer(ctx, w, h, mx * 18, my * 10, theme, 0.55, 0.18);
  } else if (kind === 'sakura') {
    drawPetals(ctx, w, h, mx * 20, my * 12, theme, time, 26, 0.3);
  } else if (kind === 'ember') {
    drawEmbers(ctx, w, h, mx * 16, my * 10, time, 34, 0.35);
  }

  // ---- 第 3 层：中景（主要的「图」） ----
  if (kind === 'city') {
    drawSkyline(ctx, w, h, mx * 34, my * 20, theme, 0.3, 0.85);
    drawRain(ctx, w, h, mx * 42, my * 26, theme, time, 0.16);
  } else if (kind === 'void') {
    drawNebula(ctx, w, h, mx * 30, my * 18, theme, time);
  } else if (kind === 'ocean') {
    drawWaves(ctx, w, h, mx * 30, my * 16, theme, time);
  } else if (kind === 'forest') {
    drawTreeLayer(ctx, w, h, mx * 36, my * 20, theme, 0.75, 0.4);
    drawFireflies(ctx, w, h, mx * 46, my * 28, time, 30, 0.7);
  } else if (kind === 'sakura') {
    drawPetals(ctx, w, h, mx * 40, my * 24, theme, time, 22, 0.55);
  } else if (kind === 'ember') {
    drawEmbers(ctx, w, h, mx * 34, my * 20, time, 26, 0.6);
    drawLavaGlow(ctx, w, h, mx * 28, my * 16, time);
  } else if (kind === 'matrix') {
    drawMatrix(ctx, w, h, mx * 30, my * 18, theme, time, 0.28);
  }

  // ---- 第 4 层：近景（前景遮挡，最强视差） ----
  if (kind === 'city' || kind === 'matrix') {
    drawSkyline(ctx, w, h, mx * 62, my * 36, { ...theme, bg: [theme.bg[0], theme.bg[0], theme.bg[0]] } as Theme, 0.55, 1.0);
  } else if (kind === 'forest') {
    drawTreeLayer(ctx, w, h, mx * 58, my * 34, theme, 0.95, 0.55);
  } else if (kind === 'ocean') {
    drawWaves(ctx, w, h, mx * 56, my * 32, theme, time * 1.4);
  } else if (kind === 'void') {
    drawStarfield(ctx, w, h, mx * 60, my * 36, stars, time, 0.9);
  }

  // ---- 第 5 层：扫描线 / 暗角 ----
  drawVignette(ctx, w, h);
  if (kind === 'city' || kind === 'matrix') drawScanlines(ctx, w, h);
}

// ---------------- 各层绘制 ----------------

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

function drawStarfield(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, stars: Star[], time: number, alpha: number,
) {
  ctx.save();
  for (const s of stars) {
    const tw = 0.6 + 0.4 * Math.sin(time / 800 + s.tw);
    ctx.globalAlpha = s.a * tw * alpha;
    ctx.fillStyle = '#dbeafe';
    ctx.beginPath();
    ctx.arc(s.x + ox, s.y + oy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSkyline(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, theme: Theme, alpha: number, scale: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const baseY = h * 0.78 + oy;
  const dark = theme.id === 'light' ? '#cbd5e1' : '#050a12';
  ctx.fillStyle = dark;

  // 用确定性伪随机保证轮廓稳定
  let seed = 1337;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

  const bw = 46 * scale;
  const start = Math.floor(-ox / bw) - 1;
  const count = Math.ceil(w / bw) + 3;
  for (let i = 0; i < count; i++) {
    const idx = start + i;
    const bh = (0.1 + rnd() * 0.42) * h * scale;
    const bx = idx * bw + (ox % bw);
    ctx.fillRect(bx, baseY - bh, bw * 0.86, bh);

    // 窗户
    if (scale > 0.6) {
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      const cols = 2;
      const rows = Math.floor(bh / (16 * scale));
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          if (rnd() > 0.45) continue;
          const wx = bx + 8 * scale + c * 16 * scale;
          const wy = baseY - bh + 10 * scale + r * 16 * scale;
          ctx.fillStyle = rnd() > 0.5 ? hexA(theme.accent, 0.7) : hexA(theme.accent2, 0.55);
          ctx.fillRect(wx, wy, 5 * scale, 7 * scale);
        }
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawRain(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, theme: Theme, time: number, alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = hexA(theme.accent, 0.8);
  ctx.lineWidth = 1;
  const n = 120;
  for (let i = 0; i < n; i++) {
    const seed = (i * 9301 + 49297) % 233280;
    const rx = (seed / 233280) * w;
    const speed = 380 + (i % 7) * 60;
    const ry = ((time * speed / 1000 + i * 137) % (h + 120)) - 60;
    const len = 12 + (i % 5) * 8;
    ctx.beginPath();
    ctx.moveTo(rx + ox, ry + oy);
    ctx.lineTo(rx + ox - len * 0.25, ry + oy + len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawNebula(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, theme: Theme, time: number,
) {
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const cx = w * (0.2 + i * 0.22) + ox + Math.sin(time / 4000 + i) * 40;
    const cy = h * (0.3 + (i % 2) * 0.3) + oy + Math.cos(time / 5000 + i) * 30;
    const r = Math.max(w, h) * (0.22 + (i % 3) * 0.08);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const col = i % 2 === 0 ? theme.accent : theme.accent2;
    grad.addColorStop(0, hexA(col, 0.14));
    grad.addColorStop(0.45, hexA(col, 0.05));
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function drawWaves(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, theme: Theme, time: number,
) {
  ctx.save();
  for (let layer = 0; layer < 4; layer++) {
    const yBase = h * (0.55 + layer * 0.11) + oy;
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
    ctx.fillStyle = hexA(theme.accent, 0.05 + layer * 0.03);
    ctx.fill();
    ctx.strokeStyle = hexA(theme.accent2, 0.16 + layer * 0.05);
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

function drawTreeLayer(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, theme: Theme, alpha: number, scale: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const baseY = h + oy * 0.3;
  let seed = 4242;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const n = 14;
  for (let i = 0; i < n; i++) {
    const tx = (i / n) * (w + 200) - 100 + ox * (0.5 + scale * 0.5);
    const th = (140 + rnd() * 260) * scale;
    const tw = (30 + rnd() * 40) * scale;
    ctx.fillStyle = theme.id === 'light' ? '#94a3b8' : '#04140c';
    // 树干
    ctx.fillRect(tx - tw * 0.1, baseY - th, tw * 0.2, th);
    // 树冠（三角形层叠）
    for (let k = 0; k < 3; k++) {
      const cy2 = baseY - th + k * th * 0.22;
      const cw = tw * (1 - k * 0.22);
      ctx.beginPath();
      ctx.moveTo(tx, cy2 - th * 0.3);
      ctx.lineTo(tx - cw, cy2 + th * 0.14);
      ctx.lineTo(tx + cw, cy2 + th * 0.14);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFireflies(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, time: number, count: number, alpha: number,
) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = (i * 7919) % 1000;
    const fx = ((seed / 1000) * w + Math.sin(time / 2000 + i) * 60 + ox) % (w + 40);
    const fy = ((seed * 1.7) % h + Math.cos(time / 2600 + i * 1.3) * 40 + oy);
    const pulse = 0.35 + 0.65 * Math.abs(Math.sin(time / 700 + i));
    ctx.globalAlpha = alpha * pulse;
    const grad = ctx.createRadialGradient(fx, fy, 0, fx, fy, 8);
    grad.addColorStop(0, 'rgba(250,204,21,0.95)');
    grad.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(fx, fy, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPetals(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, theme: Theme, time: number, count: number, alpha: number,
) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = (i * 6151) % 1000;
    const speed = 28 + (i % 5) * 12;
    const px = ((seed / 1000) * w + Math.sin(time / 1800 + i * 2) * 70 + ox) % (w + 60);
    const py = ((time / 1000) * speed + i * 97 + oy) % (h + 60) - 30;
    const rot = (time / 900 + i) % (Math.PI * 2);
    const size = 4 + (i % 4) * 2;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = i % 3 === 0 ? hexA(theme.accent2, 0.75) : hexA(theme.accent, 0.7);
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawEmbers(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, time: number, count: number, alpha: number,
) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = (i * 3571) % 1000;
    const speed = 40 + (i % 6) * 22;
    const ex = ((seed / 1000) * w + Math.sin(time / 1500 + i * 1.7) * 30 + ox) % (w + 40);
    const ey = h - (((time / 1000) * speed + i * 83) % (h + 80)) + oy;
    const size = 1.5 + (i % 4) * 1.2;
    const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time / 500 + i));
    ctx.globalAlpha = alpha * pulse;
    const grad = ctx.createRadialGradient(ex, ey, 0, ex, ey, size * 3);
    grad.addColorStop(0, 'rgba(251,146,60,0.95)');
    grad.addColorStop(0.5, 'rgba(248,113,113,0.5)');
    grad.addColorStop(1, 'rgba(248,113,113,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ex, ey, size * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLavaGlow(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, time: number,
) {
  ctx.save();
  const baseY = h + oy * 0.5;
  const grad = ctx.createLinearGradient(0, h * 0.6, 0, baseY);
  const pulse = 0.5 + 0.5 * Math.sin(time / 1600);
  grad.addColorStop(0, 'rgba(251,146,60,0)');
  grad.addColorStop(1, `rgba(251,146,60,${0.22 + pulse * 0.1})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.6, w, h * 0.5);
  ctx.restore();
}

function drawMatrix(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  ox: number, oy: number, theme: Theme, time: number, alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '13px monospace';
  ctx.fillStyle = theme.accent;
  const cols = Math.ceil(w / 22) + 2;
  for (let i = 0; i < cols; i++) {
    const seed = (i * 7919) % 1000;
    const x = i * 22 + (ox % 22);
    const speed = 40 + (seed % 60);
    const offset = ((time / 1000) * speed + (seed % 500)) % (h + 300) - 150;
    for (let k = 0; k < 8; k++) {
      const y = offset + k * 18 + oy * 0.2;
      if (y < -20 || y > h + 20) continue;
      ctx.globalAlpha = alpha * (1 - k / 8) * 0.8;
      const ch = String.fromCharCode(0x30a0 + ((seed + k * 7) % 96));
      ctx.fillText(ch, x, y);
    }
  }
  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.78);
  grad.addColorStop(0, 'transparent');
  grad.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function drawScanlines(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  ctx.globalAlpha = 0.035;
  ctx.fillStyle = '#000';
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.restore();
}

/** #rrggbb + alpha → rgba() */
function hexA(hex: string, a: number): string {
  if (!hex) return `rgba(255,255,255,${a})`;
  if (hex.startsWith('rgba')) return hex;
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
