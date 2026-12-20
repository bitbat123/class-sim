// Canvas 渲染：草地背景 + 手绘矢量塔/怪 + 开火与受击动画
import { useEffect, useRef } from 'react';
import { useGame, readFrame } from '../store/gameStore';
import { CELL, CellType, COLS, H, ROWS, W, type Pt } from '../game/types';
import { TOWER_BY_KIND, towerRangeAt } from '../game/towers';
import { ENEMY_BY_KIND } from '../game/enemies';
import { wouldBlock } from '../game/engine';
import { drawGrass, drawTerrain, drawTower, drawEnemy } from '../game/art';

interface Props {
  onCellClick: (x: number, y: number) => void;
  onCellRightClick: () => void;
}

export default function GameCanvas({ onCellClick, onCellRightClick }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoverRef = useRef<Pt | null>(null);
  const rafRef = useRef(0);
  const lastRef = useRef(0);

  const buildMode = useGame((s) => s.buildMode);
  const selected = useGame((s) => s.selected);
  const modeRef = useRef(buildMode);
  const selRef = useRef(selected);
  useEffect(() => { modeRef.current = buildMode; }, [buildMode]);
  useEffect(() => { selRef.current = selected; }, [selected]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.scale(dpr, dpr);

    const loop = (t: number) => {
      rafRef.current = requestAnimationFrame(loop);
      const last = lastRef.current || t;
      let dt = (t - last) / 1000;
      lastRef.current = t;
      if (dt > 0.1) dt = 0.1;
      useGame.getState().tickFrame(dt);
      draw(ctx);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  useEffect(() => {
    const t = setInterval(() => useGame.getState().sync(), 100);
    return () => clearInterval(t);
  }, []);

  function draw(ctx: CanvasRenderingContext2D) {
    const f = readFrame();
    const mode = modeRef.current;
    const sel = selRef.current;
    const hov = hoverRef.current;

    // ---- 草地底 ----
    drawGrass(ctx, W, H);

    // ---- 可通行区域（踩出来的土路）----
    ctx.save();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const c = f.grid[y][x];
        if (c.type === CellType.Empty) continue;
        if (c.type === CellType.Wall || c.type === CellType.Tower) continue;
        ctx.fillStyle = 'rgba(150,130,90,0.20)';
        ctx.beginPath();
        ctx.roundRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2, 7);
        ctx.fill();
      }
    }
    ctx.restore();

    // ---- 地形装饰 ----
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const c = f.grid[y][x];
        if (c.type === CellType.Empty) continue;
        drawTerrain(ctx, c.type, x, y, f.time, c.portalGroup);
      }
    }

    // ---- 行进路径（淡色土黄点线）----
    if (f.path && f.path.length > 1) {
      ctx.strokeStyle = 'rgba(120,95,60,0.30)';
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < f.path.length; i++) {
        const p = f.path[i];
        const cx = (p.x + 0.5) * CELL;
        const cy = (p.y + 0.5) * CELL;
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(245,235,205,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // ---- 塔 ----
    for (const t of f.towers) {
      const def = TOWER_BY_KIND.get(t.kind);
      if (!def) continue;
      const cx = (t.x + 0.5) * CELL;
      const cy = (t.y + 0.5) * CELL;
      const highlight = (sel && sel.x === t.x && sel.y === t.y)
        || (hov && hov.x === t.x && hov.y === t.y);
      if (highlight) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, towerRangeAt(t.kind, t.level) * CELL, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (t.kind === 'aura') {
        const pulse = 0.5 + 0.5 * Math.sin(f.time * 2 + t.id);
        ctx.strokeStyle = `rgba(245,197,66,${0.28 + pulse * 0.3})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, towerRangeAt('aura', t.level) * CELL, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawTower(ctx, t.kind, cx, cy, t.level, t.firePulse ?? 0, f.time);
    }

    // ---- 怪物 ----
    for (const e of f.enemies) {
      const def = ENEMY_BY_KIND.get(e.kind);
      if (!def) continue;
      if (e.invisible) ctx.globalAlpha = 0.5;
      drawEnemy(ctx, e, def.radius, def.color, f.time);

      // 血条
      if (e.hp < e.maxHp || e.shield > 0) {
        const bw = def.radius * 2.4;
        const pct = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = 'rgba(20,20,20,0.55)';
        ctx.beginPath();
        ctx.roundRect(e.px - bw / 2, e.py - def.radius - 12, bw, 4, 2);
        ctx.fill();
        ctx.fillStyle = pct > 0.5 ? '#6dbf4b' : pct > 0.25 ? '#e0b93c' : '#d9534f';
        ctx.beginPath();
        ctx.roundRect(e.px - bw / 2, e.py - def.radius - 12, Math.max(0, bw * pct), 4, 2);
        ctx.fill();
        if (e.maxShield > 0) {
          const sp = Math.max(0, e.shield / e.maxShield);
          ctx.fillStyle = 'rgba(20,20,20,0.55)';
          ctx.beginPath();
          ctx.roundRect(e.px - bw / 2, e.py - def.radius - 17, bw, 3, 1.5);
          ctx.fill();
          ctx.fillStyle = '#9dc4e8';
          ctx.beginPath();
          ctx.roundRect(e.px - bw / 2, e.py - def.radius - 17, Math.max(0, bw * sp), 3, 1.5);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    // ---- 弹道 ----
    for (const p of f.projectiles) {
      const x = p.x + (p.tx - p.x) * p.t;
      const y = p.y + (p.ty - p.y) * p.t;
      if (p.homing) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(x, y, p.size ?? 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - (p.tx - p.x) * 0.12, y - (p.ty - p.y) * 0.12);
        ctx.stroke();
      }
    }

    // ---- 闪电/激光 ----
    for (const b of f.beams) {
      ctx.globalAlpha = Math.max(0, b.t);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width;
      ctx.lineCap = 'round';
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      if (b.jitter) for (const j of b.jitter) ctx.lineTo(j.x, j.y);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    // ---- 爆炸/命中环 ----
    for (const ef of f.effects) {
      const t = 1 - ef.t;
      ctx.strokeStyle = ef.color;
      ctx.globalAlpha = Math.max(0, 1 - ef.t);
      ctx.lineWidth = 3 * (1 - ef.t) + 0.8;
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2);
      ctx.stroke();
      // 内圈填充，像水花
      ctx.fillStyle = ef.color;
      ctx.globalAlpha = Math.max(0, (1 - ef.t) * 0.22);
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, ef.r * 0.75, 0, Math.PI * 2);
      ctx.fill();
      // 碎屑
      ctx.globalAlpha = Math.max(0, 1 - ef.t);
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5 + t * 2.5;
        const d = ef.r * (0.8 + (i % 2) * 0.35);
        ctx.fillStyle = ef.color;
        ctx.beginPath();
        ctx.arc(ef.x + Math.cos(a) * d, ef.y + Math.sin(a) * d, 2 * (1 - ef.t) + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // ---- 悬停预览 ----
    if (hov && mode.kind !== 'none') {
      const px = hov.x * CELL;
      const py = hov.y * CELL;
      let ok = true;
      let color = 'rgba(120,200,90,0.95)';
      if (mode.kind === 'terrain') {
        const c = f.grid[hov.y]?.[hov.x];
        const buildable = c && (c.type === CellType.Empty || c.type === CellType.Swamp);
        ok = !!buildable && !wouldBlock(useGame.getState().game, hov.x, hov.y, mode.cell);
        color = ok ? 'rgba(120,200,90,0.95)' : 'rgba(214,83,79,0.95)';
      } else if (mode.kind === 'tower') {
        const c = f.grid[hov.y]?.[hov.x];
        ok = !!c && c.type === CellType.Empty;
        color = ok ? 'rgba(120,200,90,0.95)' : 'rgba(214,83,79,0.95)';
      } else {
        const c = f.grid[hov.y]?.[hov.x];
        ok = !!c && c.type !== CellType.Empty && c.type !== CellType.Spawn && c.type !== CellType.Base;
        color = ok ? 'rgba(224,185,60,0.95)' : 'rgba(200,200,200,0.6)';
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(px + 1.5, py + 1.5, CELL - 3, CELL - 3, 6);
      ctx.stroke();
      ctx.fillStyle = color.replace(/0\.9\d?\)/, '0.18)');
      ctx.beginPath();
      ctx.roundRect(px, py, CELL, CELL, 7);
      ctx.fill();

      if (mode.kind === 'tower' && ok) {
        const def = TOWER_BY_KIND.get(mode.tower);
        if (def) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px + CELL / 2, py + CELL / 2, def.range * CELL, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // ---- 选中格 ----
    if (sel) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sel.x * CELL + 1.5, sel.y * CELL + 1.5, CELL - 3, CELL - 3, 6);
      ctx.stroke();
    }

    // ---- 红闪 ----
    if (f.flash > 0.01) {
      ctx.fillStyle = `rgba(190,60,50,${f.flash * 0.22})`;
      ctx.fillRect(0, 0, W, H);
    }

    // ---- 暂停遮罩 ----
    if (f.paused) {
      ctx.fillStyle = 'rgba(30,40,30,0.35)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(245,240,225,0.95)';
      ctx.font = 'bold 19px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('已暂停 · 空格继续', W / 2, H / 2);
    }
  }

  function toCell(ev: React.MouseEvent<HTMLCanvasElement>): Pt {
    const rect = ev.currentTarget.getBoundingClientRect();
    return {
      x: Math.floor((ev.clientX - rect.left) / CELL),
      y: Math.floor((ev.clientY - rect.top) / CELL),
    };
  }

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={(ev) => { hoverRef.current = toCell(ev); }}
      onMouseLeave={() => { hoverRef.current = null; }}
      onContextMenu={(ev) => { ev.preventDefault(); onCellRightClick(); }}
      onClick={(ev) => {
        const p = toCell(ev);
        useGame.getState().setSelected({ x: p.x, y: p.y });
        onCellClick(p.x, p.y);
      }}
      style={{
        display: 'block',
        borderRadius: 12,
        cursor: 'crosshair',
        boxShadow: '0 12px 34px rgba(20,40,20,0.35)',
      }}
    />
  );
}
