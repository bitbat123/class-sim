// 手绘矢量美术：全部用 canvas 路径绘制，不使用任何 Emoji / 位图
import { CELL, type CellType } from './types';
import type { Enemy, TowerKind } from './types';

/** 圆角多边形辅助 */
function poly(ctx: CanvasRenderingContext2D, pts: [number, number][], close = true) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (close) ctx.closePath();
}

/** 轻微抖动，让线条有手绘感 */
function jitter(seed: number, amp = 0.6) {
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  return (s - Math.floor(s) - 0.5) * 2 * amp;
}

// ---------------------------------------------------------------- 草地背景

/** 预生成的草叶位置（确定性，避免每帧抖动） */
const GRASS_BLADES: { x: number; y: number; h: number; lean: number; tone: number }[] = (() => {
  const out: { x: number; y: number; h: number; lean: number; tone: number }[] = [];
  let seed = 1;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 1400; i++) {
    out.push({
      x: rnd() * 800,
      y: rnd() * 480,
      h: 3 + rnd() * 7,
      lean: (rnd() - 0.5) * 4,
      tone: rnd(),
    });
  }
  return out;
})();

/** 绿油油的草原背景（带纹理） */
export function drawGrass(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // 底色渐变：明亮的草绿
  const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
  g.addColorStop(0, '#5aa347');
  g.addColorStop(0.45, '#4f9a3f');
  g.addColorStop(1, '#3f8435');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // 大块色斑（让草地不平）
  for (let i = 0; i < 26; i++) {
    const x = ((i * 137) % 800);
    const y = ((i * 271) % 480);
    const r = 40 + ((i * 53) % 90);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = i % 2 === 0;
    rg.addColorStop(0, dark ? 'rgba(30,80,30,0.16)' : 'rgba(160,210,120,0.16)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 草叶纹理
  ctx.lineCap = 'round';
  for (const b of GRASS_BLADES) {
    ctx.strokeStyle = b.tone > 0.72
      ? 'rgba(120,180,90,0.55)'
      : b.tone > 0.4
        ? 'rgba(70,130,55,0.5)'
        : 'rgba(45,105,45,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.quadraticCurveTo(b.x + b.lean * 0.5, b.y - b.h * 0.6, b.x + b.lean, b.y - b.h);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- 地形

export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  type: CellType,
  x: number, y: number, time: number,
  portalGroup?: number,
) {
  const px = x * CELL;
  const py = y * CELL;
  const cx = px + CELL / 2;
  const cy = py + CELL / 2;

  if (type === 'Wall') {
    // 石块墙
    ctx.fillStyle = '#a3968a';
    ctx.strokeStyle = '#6b5f54';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px + 2, py + 2, CELL - 4, CELL - 4, 6);
    ctx.fill();
    ctx.stroke();
    // 石纹
    ctx.strokeStyle = 'rgba(90,78,66,0.45)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 3, py + (CELL / 3) * i + jitter(x + y + i, 0.8));
      ctx.lineTo(px + CELL - 3, py + (CELL / 3) * i + jitter(x - y + i, 0.8));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx + jitter(x, 1), py + 3);
    ctx.lineTo(cx + jitter(y, 1), py + CELL - 3);
    ctx.stroke();
    return;
  }

  if (type === 'Swamp') {
    ctx.fillStyle = 'rgba(26,64,38,0.82)';
    ctx.beginPath();
    ctx.roundRect(px + 1, py + 1, CELL - 2, CELL - 2, 8);
    ctx.fill();
    // 水泡
    const t = time * 1.4;
    ctx.fillStyle = 'rgba(120,200,130,0.35)';
    for (let i = 0; i < 3; i++) {
      const bx = px + 9 + i * 11;
      const by = py + CELL / 2 + Math.sin(t + i * 2) * 4;
      ctx.beginPath();
      ctx.arc(bx, by, 2 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90,170,110,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 6, py + CELL - 8);
    ctx.quadraticCurveTo(cx, py + CELL - 14, px + CELL - 6, py + CELL - 8);
    ctx.stroke();
    return;
  }

  if (type === 'Conveyor') {
    ctx.fillStyle = 'rgba(40,60,72,0.9)';
    ctx.beginPath();
    ctx.roundRect(px + 1, py + 1, CELL - 2, CELL - 2, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,200,210,0.55)';
    ctx.lineWidth = 2;
    const off = (time * 55) % 14;
    ctx.save();
    ctx.beginPath();
    ctx.rect(px + 2, py + 2, CELL - 4, CELL - 4);
    ctx.clip();
    for (let i = -1; i < 4; i++) {
      const ax = px + 4 + i * 14 + off;
      ctx.beginPath();
      ctx.moveTo(ax, py + 12);
      ctx.lineTo(ax + 7, py + CELL / 2);
      ctx.lineTo(ax, py + CELL - 12);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (type === 'Spike') {
    ctx.fillStyle = 'rgba(52,38,34,0.85)';
    ctx.beginPath();
    ctx.roundRect(px + 1, py + 1, CELL - 2, CELL - 2, 6);
    ctx.fill();
    // 三排尖刺
    ctx.fillStyle = '#d6d3d1';
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const sx = px + 9 + i * 11;
        const sy = py + 9 + j * 11;
        poly(ctx, [[sx - 4, sy + 4], [sx, sy - 5], [sx + 4, sy + 4]]);
        ctx.fill();
        ctx.stroke();
      }
    }
    return;
  }

  if (type === 'Node') {
    // 能量晶体
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.fillStyle = 'rgba(255,214,102,0.18)';
    ctx.beginPath();
    ctx.arc(cx, cy, 13 + pulse * 4, 0, Math.PI * 2);
    ctx.fill();
    poly(ctx, [[cx, cy - 12], [cx + 8, cy], [cx, cy + 12], [cx - 8, cy]]);
    ctx.fillStyle = '#f5c542';
    ctx.fill();
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 4, cy);
    ctx.stroke();
    return;
  }

  if (type === 'Portal') {
    // 漩涡传送门
    ctx.fillStyle = 'rgba(38,24,64,0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, CELL / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    const t = time * 2.2;
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = k === 0 ? 'rgba(196,181,253,0.95)' : 'rgba(139,92,246,0.55)';
      ctx.lineWidth = 2 - k * 0.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 5 + k * 4, t + k * 1.3, t + k * 1.3 + Math.PI * 1.3);
      ctx.stroke();
    }
    if (portalGroup != null) {
      ctx.fillStyle = '#e9d5ff';
      ctx.font = 'bold 9px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String.fromCharCode(65 + (portalGroup % 26)), cx, py + 9);
    }
    return;
  }

  if (type === 'Spawn') {
    // 兽穴
    ctx.fillStyle = 'rgba(60,40,32,0.9)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, CELL / 2 - 3, CELL / 2 - 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 11, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(214,211,209,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 11, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    return;
  }

  if (type === 'Base') {
    // 营地：帐篷 + 旗
    ctx.fillStyle = 'rgba(38,52,40,0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, CELL / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    poly(ctx, [[cx - 13, cy + 11], [cx, cy - 10], [cx + 13, cy + 11]]);
    ctx.fillStyle = '#e8dcc0';
    ctx.fill();
    ctx.strokeStyle = '#8a7a5c';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = '#8a7a5c';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy - 16);
    ctx.stroke();
    poly(ctx, [[cx, cy - 16], [cx + 8, cy - 13], [cx, cy - 10]]);
    ctx.fillStyle = '#d9534f';
    ctx.fill();
    return;
  }
}

// ---------------------------------------------------------------- 塔

/** 塔的矢量绘制。firePulse: 0..1 开火余韵 */
export function drawTower(
  ctx: CanvasRenderingContext2D,
  kind: TowerKind,
  cx: number, cy: number,
  level: number,
  firePulse: number,
  time: number,
) {
  const scale = 1 + firePulse * 0.12;
  const ox = cx;
  const oy = cy + firePulse * 1.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // 底座阴影
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 共用石台
  ctx.fillStyle = '#8d8478';
  ctx.strokeStyle = '#4b4740';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-14, 4, 28, 10, 3);
  ctx.fill();
  ctx.stroke();

  const ink = '#2f2b26';

  if (kind === 'arrow') {
    // 木箭塔
    ctx.fillStyle = '#a9784a';
    poly(ctx, [[-9, 5], [-6, -10], [6, -10], [9, 5]]);
    ctx.fill(); ctx.strokeStyle = ink; ctx.stroke();
    // 屋顶
    ctx.fillStyle = '#8b5a2b';
    poly(ctx, [[-13, -10], [0, -20], [13, -10]]);
    ctx.fill(); ctx.stroke();
    // 弓
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -4, 7, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  } else if (kind === 'cannon') {
    // 炮塔
    ctx.fillStyle = '#5c5650';
    ctx.beginPath();
    ctx.arc(0, -3, 10, 0, Math.PI * 2);
    ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
    // 炮管
    ctx.fillStyle = '#3f3a35';
    ctx.save();
    ctx.rotate(-Math.PI / 5);
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 17, 8, 2);
    ctx.fill(); ctx.strokeStyle = ink; ctx.stroke();
    ctx.restore();
    // 火口
    if (firePulse > 0.05) {
      ctx.fillStyle = `rgba(255,170,60,${firePulse})`;
      ctx.beginPath();
      ctx.arc(13, -9, 5 * firePulse + 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'frost') {
    // 冰晶
    ctx.strokeStyle = '#bfe9f2';
    ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(190,235,245,0.55)';
    for (let i = 0; i < 3; i++) {
      const a = (Math.PI / 3) * i + time * 0.4;
      ctx.save();
      ctx.rotate(a);
      poly(ctx, [[0, -3], [-4, -12], [0, -15], [4, -12]]);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#e0f7fa';
    ctx.beginPath();
    ctx.arc(0, -4, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'poison') {
    // 药剂罐
    ctx.fillStyle = '#6b8f3a';
    ctx.beginPath();
    ctx.roundRect(-8, -12, 16, 17, 5);
    ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#b7e04a';
    ctx.beginPath();
    ctx.roundRect(-6, -5, 12, 9, 3);
    ctx.fill();
    ctx.strokeStyle = '#3f5a1e';
    ctx.beginPath();
    ctx.moveTo(-4, -12); ctx.lineTo(-4, -16);
    ctx.moveTo(4, -12); ctx.lineTo(4, -16);
    ctx.stroke();
    // 冒泡
    const b = (time * 1.8) % 1;
    ctx.fillStyle = `rgba(183,224,74,${1 - b})`;
    ctx.beginPath();
    ctx.arc(0, -18 - b * 8, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'laser') {
    // 棱镜
    poly(ctx, [[0, -20], [11, -2], [0, 6], [-11, -2]]);
    ctx.fillStyle = 'rgba(244,114,182,0.85)';
    ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(-2, -16); ctx.lineTo(3, -6);
    ctx.stroke();
    if (firePulse > 0.05) {
      ctx.strokeStyle = `rgba(255,120,200,${firePulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -6, 12 * firePulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (kind === 'chain') {
    // 线圈塔
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(0, -3 - i * 3.5, 8 - i * 0.8, 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#a78bfa';
    ctx.beginPath();
    ctx.arc(0, -20, 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (firePulse > 0.05) {
      ctx.strokeStyle = `rgba(220,210,255,${firePulse})`;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const a = time * 8 + i * 2.1;
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(Math.cos(a) * 10, -20 + Math.sin(a) * 10);
        ctx.stroke();
      }
    }
  } else if (kind === 'missile') {
    // 发射架
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.fillStyle = '#9a9184';
    poly(ctx, [[-11, 5], [-6, -8], [6, -8], [11, 5]]);
    ctx.fill(); ctx.stroke();
    // 导弹
    ctx.save();
    ctx.translate(0, -10);
    ctx.rotate(-0.25);
    ctx.fillStyle = '#d9d4c8';
    ctx.beginPath();
    ctx.roundRect(-3, -9, 6, 15, 3);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c0453f';
    poly(ctx, [[-3, -9], [0, -14], [3, -9]]);
    ctx.fill();
    ctx.restore();
  } else if (kind === 'aura') {
    // 钟形增幅塔
    ctx.fillStyle = '#e5c86a';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.quadraticCurveTo(-9, -18, 0, -18);
    ctx.quadraticCurveTo(9, -18, 9, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 1, 3, 0, Math.PI);
    ctx.fill();
    const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.6));
    ctx.strokeStyle = `rgba(229,200,106,${0.25 + pulse * 0.3})`;
    ctx.lineWidth = 1.5;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(0, -4, 10 + i * 7 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (kind === 'lava') {
    // 熔岩口
    ctx.fillStyle = '#6b3410';
    ctx.beginPath();
    ctx.ellipse(0, -2, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
    const glow = 0.55 + 0.45 * Math.sin(time * 3);
    ctx.fillStyle = `rgba(255,120,30,${0.7 + glow * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(0, -2, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,230,120,${glow})`;
    ctx.beginPath();
    ctx.ellipse(0, -2, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'glacier') {
    // 冰晶簇
    ctx.fillStyle = 'rgba(190,235,245,0.75)';
    ctx.strokeStyle = '#5b93a3';
    ctx.lineWidth = 1.5;
    const spikes: [number, number, number][] = [[-8, 4, 14], [0, 4, 20], [8, 4, 12]];
    for (const [sx, sy, h] of spikes) {
      poly(ctx, [[sx - 4, sy], [sx, sy - h], [sx + 4, sy]]);
      ctx.fill(); ctx.stroke();
    }
  }

  else if (kind === 'warden') {
    // 岗哨：细高塔 + 望远镜
    ctx.fillStyle = '#b8b2a7';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-5, -16, 10, 21, 3);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8d8478';
    poly(ctx, [[-9, -16], [0, -22], [9, -16]]);
    ctx.fill(); ctx.stroke();
    // 镜筒
    ctx.fillStyle = '#5b6b73';
    ctx.save();
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.roundRect(2, -18, 12, 4, 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (kind === 'sniper') {
    // 狙击塔：高台 + 长枪管
    ctx.fillStyle = '#7d6b57';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-12, -6, 24, 11, 3);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5d5040';
    ctx.beginPath();
    ctx.roundRect(-7, -18, 14, 13, 3);
    ctx.fill(); ctx.stroke();
    // 枪管
    ctx.save();
    ctx.rotate(-0.45);
    ctx.fillStyle = '#3a3630';
    ctx.beginPath();
    ctx.roundRect(4, -14, 20, 3.5, 1.7);
    ctx.fill(); ctx.stroke();
    ctx.restore();
    // 瞄准镜
    ctx.fillStyle = '#b08968';
    ctx.beginPath();
    ctx.arc(0, -12, 4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    if (firePulse > 0.05) {
      ctx.strokeStyle = `rgba(255,240,200,${firePulse})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -12, 8 + firePulse * 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (kind === 'venom') {
    // 毒雾塔：蘑菇状喷雾器
    ctx.fillStyle = '#6f7f45';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-4, -8, 8, 13, 2);
    ctx.fill(); ctx.stroke();
    // 伞盖
    ctx.fillStyle = '#84a94a';
    ctx.beginPath();
    ctx.ellipse(0, -10, 13, 7, 0, Math.PI, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // 冒出的雾
    const ph = (time * 0.8) % 1;
    for (let i = 0; i < 3; i++) {
      const t2 = (ph + i / 3) % 1;
      ctx.fillStyle = `rgba(160,200,110,${0.28 * (1 - t2)})`;
      ctx.beginPath();
      ctx.arc(Math.sin(i * 2 + time) * 7, -12 - t2 * 14, 4 + t2 * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 等级标记
  for (let i = 0; i < level; i++) {
    ctx.fillStyle = '#f5c542';
    ctx.strokeStyle = '#8a6d1f';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(-8 + i * 6, 15.5, 2.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }

  ctx.restore();
}

// ---------------------------------------------------------------- 怪物

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  radius: number,
  baseColor: string,
  time: number,
) {
  const squash = e.squash;
  const sx = 1 + squash * 0.25;
  const sy = 1 - squash * 0.25;
  const bob = Math.sin(time * 6 + e.id) * 1.2;

  ctx.save();
  ctx.translate(e.px, e.py + bob);

  // 影子
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.75, radius * 0.85, radius * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(sx, sy);

  const hit = e.flash;
  const body = hit > 0.35 ? '#ffffff' : baseColor;
  const ink = 'rgba(35,30,26,0.85)';

  // 飞行单位：翅膀
  if (e.flying) {
    const flap = Math.sin(time * 14 + e.id) * 0.5;
    ctx.fillStyle = 'rgba(220,240,235,0.7)';
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.scale(dir, 1);
      ctx.rotate(flap * 0.5);
      poly(ctx, [[radius * 0.5, -2], [radius * 1.5, -radius * 0.9], [radius * 1.1, radius * 0.3]]);
      ctx.fill();
      ctx.restore();
    }
  }

  // 身体
  ctx.fillStyle = body;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  if (e.kind === 'tank' || e.kind === 'shielded' || e.kind === 'brute') {
    ctx.beginPath();
    ctx.roundRect(-radius, -radius, radius * 2, radius * 2, 5);
    ctx.fill(); ctx.stroke();
  } else if (e.kind === 'runner') {
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.72, radius, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }

  // 角（坦克）
  if (e.kind === 'tank') {
    ctx.fillStyle = '#6b7280';
    poly(ctx, [[-radius, -radius], [-radius - 4, -radius - 5], [-radius + 4, -radius]]);
    ctx.fill();
    poly(ctx, [[radius, -radius], [radius + 4, -radius - 5], [radius - 4, -radius]]);
    ctx.fill();
  }

  // 王冠（BOSS）
  if (e.kind === 'boss') {
    ctx.fillStyle = '#f5c542';
    ctx.strokeStyle = '#8a6d1f';
    ctx.lineWidth = 1.2;
    poly(ctx, [
      [-radius * 0.8, -radius - 1],
      [-radius * 0.5, -radius - 10],
      [-radius * 0.15, -radius - 3],
      [0, -radius - 12],
      [radius * 0.15, -radius - 3],
      [radius * 0.5, -radius - 10],
      [radius * 0.8, -radius - 1],
    ]);
    ctx.fill(); ctx.stroke();
  }

  // 分割线（分裂怪）
  if (e.kind === 'splitter') {
    ctx.strokeStyle = 'rgba(80,50,110,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.8);
    ctx.lineTo(0, radius * 0.8);
    ctx.stroke();
  }

  // 治疗者的十字
  if (e.kind === 'healer') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-4, -2); ctx.lineTo(4, -2);
    ctx.moveTo(0, -6); ctx.lineTo(0, 2);
    ctx.stroke();
  }

  // 眼睛
  const eyeY = -radius * 0.15;
  const eyeDx = radius * 0.34;
  ctx.fillStyle = '#241f1b';
  for (const dx of [-eyeDx, eyeDx]) {
    ctx.beginPath();
    ctx.arc(dx, eyeY, Math.max(1.4, radius * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }
  // 受击时眯眼
  if (hit > 0.35) {
    ctx.strokeStyle = '#241f1b';
    ctx.lineWidth = 1.4;
    for (const dx of [-eyeDx, eyeDx]) {
      ctx.beginPath();
      ctx.moveTo(dx - 3, eyeY);
      ctx.lineTo(dx + 3, eyeY);
      ctx.stroke();
    }
  }

  // 护盾环
  if (e.shield > 0) {
    ctx.strokeStyle = 'rgba(147,197,253,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 减速环
  if (e.slowFactor < 1) {
    ctx.strokeStyle = 'rgba(150,230,250,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3, time * 2, time * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // 中毒标记
  if (e.poisonUntil > time && !e.dead) {
    ctx.fillStyle = 'rgba(150,200,70,0.75)';
    ctx.beginPath();
    ctx.arc(0, -radius - 7, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ---------------------------------------------------------------- 命中特效

/** 命中时的小碎屑 */
export function drawHitSpark(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  t: number,        // 1 → 0
  color: string,
) {
  const n = 5;
  const spread = (1 - t) * 14 + 4;
  ctx.fillStyle = color;
  ctx.globalAlpha = t;
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + t * 3;
    const d = spread * (0.6 + (i % 3) * 0.2);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.8 * t + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
