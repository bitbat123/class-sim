// Canvas 渲染：从 store 的 game 对象直接读数据，rAF 每帧重画。
// 关键：不在 React state 里存怪物坐标，避免每帧 setState 卡顿。
import { useEffect, useRef } from 'react';
import { useGame, readFrame } from '../store/gameStore';
import {
  CELL, CellType, COLS, H, ROWS, W, type Pt,
} from '../game/types';
import { CELL_COLOR, CELL_GRID_LINE, TERRAIN_BY_CELL } from '../game/terrain';
import { TOWER_BY_KIND, towerRangeAt } from '../game/towers';
import { ENEMY_BY_KIND } from '../game/enemies';
import { wouldBlock } from '../game/engine';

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

  // 主循环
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
      if (dt > 0.1) dt = 0.1;   // 切标签页回来不要瞬移

      // 推进逻辑
      useGame.getState().tickFrame(dt);

      draw(ctx);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  // 每 100ms 同步 UI 快照
  useEffect(() => {
    const t = setInterval(() => useGame.getState().sync(), 100);
    return () => clearInterval(t);
  }, []);

  function draw(ctx: CanvasRenderingContext2D) {
    const f = readFrame();
    const mode = modeRef.current;
    const sel = selRef.current;
    const hov = hoverRef.current;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, W, H);

    // ---- 网格底 ----
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const c = f.grid[y][x];
        const px = x * CELL;
        const py = y * CELL;
        ctx.fillStyle = CELL_COLOR[c.type] || '#0f172a';
        ctx.fillRect(px, py, CELL, CELL);

        // 沼泽加点纹理
        if (c.type === CellType.Swamp) {
          ctx.fillStyle = 'rgba(74,222,128,0.25)';
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(px + 10 + i * 10, py + 20 + (i % 2 ? 6 : -4), 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // 传送门
        if (c.type === CellType.Portal) {
          const cx = px + CELL / 2;
          const cy = py + CELL / 2;
          const t = f.time * 2;
          ctx.strokeStyle = '#c4b5fd';
          ctx.lineWidth = 2;
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.arc(cx, cy, 6 + k * 4, t + k * 1.2, t + k * 1.2 + Math.PI * 1.2);
            ctx.stroke();
          }
          if (c.portalGroup != null) {
            ctx.fillStyle = 'rgba(196,181,253,0.9)';
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(String.fromCharCode(65 + (c.portalGroup % 26)), cx, py + 11);
          }
        }
        // 出生点 / 基地
        if (c.type === CellType.Spawn) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.font = 'bold 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('▼', px + CELL / 2, py + CELL / 2);
        }
        if (c.type === CellType.Base) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.font = 'bold 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', px + CELL / 2, py + CELL / 2);
        }
      }
    }

    // ---- 网格线 ----
    ctx.strokeStyle = CELL_GRID_LINE;
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL + 0.5, 0);
      ctx.lineTo(x * CELL + 0.5, H);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL + 0.5);
      ctx.lineTo(W, y * CELL + 0.5);
      ctx.stroke();
    }

    // ---- 路径高亮 ----
    if (f.path && f.path.length > 1) {
      ctx.strokeStyle = 'rgba(250,204,21,0.55)';
      ctx.lineWidth = 6;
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
      // 虚线中心
      ctx.strokeStyle = 'rgba(253,224,71,0.95)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // ---- 塔 ----
    for (const t of f.towers) {
      const def = TOWER_BY_KIND.get(t.kind);
      if (!def) continue;
      const cx = (t.x + 0.5) * CELL;
      const cy = (t.y + 0.5) * CELL;
      // 射程圈（选中或悬停时画）
      const highlight = (sel && sel.x === t.x && sel.y === t.y)
        || (hov && hov.x === t.x && hov.y === t.y);
      if (highlight) {
        ctx.fillStyle = 'rgba(148,163,184,0.10)';
        ctx.strokeStyle = 'rgba(148,163,184,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, towerRangeAt(t.kind, t.level) * CELL, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.roundRect(t.x * CELL + 5, t.y * CELL + 5, CELL - 10, CELL - 10, 6);
      ctx.fill();
      ctx.fillStyle = '#0b1220';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.icon, cx, cy + 1);
      // 等级点
      for (let i = 0; i < t.level; i++) {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(t.x * CELL + 8 + i * 6, t.y * CELL + CELL - 7, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ---- 怪物 ----
    for (const e of f.enemies) {
      const def = ENEMY_BY_KIND.get(e.kind);
      if (!def) continue;
      // 阴影
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(e.px, e.py + 4, def.radius * 0.9, def.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      // 本体
      ctx.fillStyle = e.flash > 0.1 ? '#ffffff' : def.color;
      ctx.beginPath();
      ctx.arc(e.px, e.py, def.radius, 0, Math.PI * 2);
      ctx.fill();
      // 减速标记
      if (e.slowFactor < 1) {
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.px, e.py, def.radius + 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 中毒标记
      if (e.poisonUntil > f.time) {
        ctx.fillStyle = 'rgba(163,230,53,0.55)';
        ctx.beginPath();
        ctx.arc(e.px, e.py - def.radius - 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // 飞行标记
      if (e.flying) {
        ctx.strokeStyle = 'rgba(34,211,238,0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(e.px, e.py, def.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 血条
      if (e.hp < e.maxHp) {
        const bw = def.radius * 2.2;
        const pct = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(e.px - bw / 2, e.py - def.radius - 9, bw, 4);
        ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#fbbf24' : '#ef4444';
        ctx.fillRect(e.px - bw / 2, e.py - def.radius - 9, bw * pct, 4);
      }
    }

    // ---- 弹道 ----
    for (const p of f.projectiles) {
      const x = p.x + (p.tx - p.x) * p.t;
      const y = p.y + (p.ty - p.y) * p.t;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (p.tx - p.x) * 0.12, y - (p.ty - p.y) * 0.12);
      ctx.stroke();
    }

    // ---- 爆炸特效 ----
    for (const ef of f.effects) {
      ctx.strokeStyle = ef.color;
      ctx.globalAlpha = 1 - ef.t;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // ---- 悬停预览 ----
    if (hov && mode.kind !== 'none') {
      const px = hov.x * CELL;
      const py = hov.y * CELL;
      let ok = true;
      let color = 'rgba(74,222,128,0.9)';
      if (mode.kind === 'terrain') {
        const c = f.grid[hov.y]?.[hov.x];
        const buildable = c && (c.type === CellType.Empty || c.type === CellType.Swamp);
        ok = !!buildable && !wouldBlock(useGame.getState().game, hov.x, hov.y, mode.cell);
        color = ok ? 'rgba(74,222,128,0.9)' : 'rgba(248,113,113,0.95)';
      } else if (mode.kind === 'tower') {
        const c = f.grid[hov.y]?.[hov.x];
        ok = !!c && c.type === CellType.Empty;
        color = ok ? 'rgba(74,222,128,0.9)' : 'rgba(248,113,113,0.95)';
      } else {
        const c = f.grid[hov.y]?.[hov.x];
        ok = !!c && c.type !== CellType.Empty && c.type !== CellType.Spawn && c.type !== CellType.Base;
        color = ok ? 'rgba(251,191,36,0.95)' : 'rgba(148,163,184,0.6)';
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 1, py + 1, CELL - 2, CELL - 2);
      ctx.fillStyle = color.replace('0.9', '0.18').replace('0.95', '0.18');
      ctx.fillRect(px, py, CELL, CELL);

      // 塔的射程预览
      if (mode.kind === 'tower' && ok) {
        const def = TOWER_BY_KIND.get(mode.tower);
        if (def) {
          ctx.fillStyle = 'rgba(56,189,248,0.09)';
          ctx.strokeStyle = 'rgba(56,189,248,0.5)';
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
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sel.x * CELL + 1.5, sel.y * CELL + 1.5, CELL - 3, CELL - 3);
    }

    // ---- 漏怪红闪 ----
    if (f.flash > 0.01) {
      ctx.fillStyle = `rgba(239,68,68,${f.flash * 0.28})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function toCell(ev: React.MouseEvent<HTMLCanvasElement>): Pt {
    const rect = ev.currentTarget.getBoundingClientRect();
    const x = Math.floor((ev.clientX - rect.left) / CELL);
    const y = Math.floor((ev.clientY - rect.top) / CELL);
    return { x, y };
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
        boxShadow: '0 12px 40px rgba(0,0,0,0.55)',
      }}
    />
  );
}
