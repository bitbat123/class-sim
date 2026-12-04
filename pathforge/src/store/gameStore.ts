// Zustand store：只负责把 engine 的快照同步给 UI。
// 高频数据（怪物位置）不放进 store，通过 ref 直接传给 Canvas。
import { create } from 'zustand';
import {
  aliveCount, createGame, demolish, placeTerrain, placeTower, remainingSpawns,
  startWave, step, upgradeTower, wouldBlock,
  type GameState,
} from '../game/engine';
import { CellType, TICK, type BuildMode, type Enemy, type Phase, type Pt, type Tower } from '../game/types';
import { WAVES } from '../game/waves';

/** 每 100ms 同步一次 UI */
const UI_SYNC_MS = 100;

export interface Snapshot {
  gold: number;
  lives: number;
  wave: number;
  phase: Phase;
  paused: boolean;
  countdown: number;
  enemiesAlive: number;
  remaining: number;
  toast: string | null;
  flash: number;
  waveLabel: string;
  pathLength: number;
  totalWaves: number;
  hasBoss: boolean;
  isElite: boolean;
}

interface Store extends Snapshot {
  /** engine 的原始状态，不直接参与渲染 */
  game: GameState;
  buildMode: BuildMode;
  hover: Pt | null;
  selected: Pt | null;
  /** 最近一次建造失败的时间戳，用于抖动 */
  shakeAt: number;
  /** 本帧的怪物/塔（供 Canvas 读取） */
  frameTick: number;

  setBuildMode: (m: BuildMode) => void;
  setHover: (p: Pt | null) => void;
  setSelected: (p: Pt | null) => void;

  clickCell: (x: number, y: number) => void;
  clickTowerAt: (x: number, y: number) => void;

  togglePause: () => void;
  startNextWave: () => void;
  restart: () => void;

  /** 由 GameCanvas 的 rAF 调用 */
  tickFrame: (dt: number) => void;
  /** 同步快照 */
  sync: () => void;
}

function snapshotOf(g: GameState): Snapshot {
  const def = WAVES[g.wave - 1];
  return {
    gold: g.gold,
    lives: g.lives,
    wave: g.wave,
    phase: g.phase,
    paused: g.paused,
    countdown: Math.ceil(g.countdown),
    enemiesAlive: aliveCount(g),
    remaining: remainingSpawns(g),
    toast: g.toast,
    flash: g.flash,
    waveLabel: g.waveLabel,
    pathLength: g.path ? g.path.length : 0,
    totalWaves: WAVES.length,
    hasBoss: !!def?.boss,
    isElite: !!def?.elite,
  };
}

const initialGame = createGame();

export const useGame = create<Store>((set, get) => ({
  game: initialGame,
  ...snapshotOf(initialGame),
  buildMode: { kind: 'none' },
  hover: null,
  selected: null,
  shakeAt: 0,
  frameTick: 0,

  setBuildMode: (m) => set({ buildMode: m }),
  setHover: (p) => set({ hover: p }),
  setSelected: (p) => set({ selected: p }),

  clickCell: (x, y) => {
    const s = get();
    const g = s.game;
    const mode = s.buildMode;

    // 没有选中工具 → 只是查看格子
    if (mode.kind === 'none') {
      set({ selected: { x, y } });
      return;
    }

    let res;
    if (mode.kind === 'demolish') {
      res = demolish(g, x, y);
    } else if (mode.kind === 'terrain') {
      res = placeTerrain(g, x, y, mode.cell);
    } else {
      res = placeTower(g, x, y, mode.tower);
    }

    if (!res.ok) {
      g.toast = res.message || '不能放在这里';
      g.toastUntil = g.time + 1.6;
      set({ shakeAt: Date.now(), ...snapshotOf(g) });
      return;
    }
    set({ ...snapshotOf(g), selected: { x, y } });
  },

  clickTowerAt: (x, y) => {
    const g = get().game;
    const t = g.towers.find((tt) => tt.x === x && tt.y === y);
    if (!t) return;
    const res = upgradeTower(g, t.id);
    if (!res.ok) {
      g.toast = res.message || '不能升级';
      g.toastUntil = g.time + 1.6;
    } else {
      g.toast = `升级到 ${t.level} 级`;
      g.toastUntil = g.time + 1.2;
    }
    set({ ...snapshotOf(g), shakeAt: res.ok ? 0 : Date.now() });
  },

  togglePause: () => {
    const g = get().game;
    g.paused = !g.paused;
    set({ ...snapshotOf(g) });
  },

  startNextWave: () => {
    const g = get().game;
    if (g.phase !== 'idle') return;
    g.paused = false;     // 点「开始」就自动继续
    g.countdown = 0;
    startWave(g);
    set({ ...snapshotOf(g) });
  },

  restart: () => {
    const g = createGame();
    set({ game: g, ...snapshotOf(g), buildMode: { kind: 'none' }, hover: null, selected: null, shakeAt: 0, frameTick: 0 });
  },

  tickFrame: (dt) => {
    const g = get().game;
    // 暂停时不推进逻辑（但 Canvas 仍会重绘动画）
    if (g.paused || g.phase === 'gameover' || g.phase === 'victory') return;
    // 固定时间步：把这一帧的真实 dt 切成若干 1/60 秒推进
    let acc = dt;
    let guard = 0;
    while (acc > 1e-6 && guard++ < 6) {
      const d = Math.min(TICK, acc);
      step(g, d);
      acc -= d;
    }
    // 不在这里 set：Canvas 直接从 game 对象读数据重绘，
    // UI 由 100ms 的 sync 节流推送，避免每帧触发 React 渲染。
  },

  sync: () => set({ ...snapshotOf(get().game) }),
}));

/** 给 Canvas 用的高频读取（不触发 React 渲染） */
export function readFrame() {
  const g = useGame.getState().game;
  return {
    grid: g.grid,
    towers: g.towers as Tower[],
    enemies: g.enemies as Enemy[],
    projectiles: g.projectiles,
    effects: g.effects,
    path: g.path,
    flash: g.flash,
    time: g.time,
  };
}

export function wouldBlockAt(x: number, y: number, cell: CellType): boolean {
  return wouldBlock(useGame.getState().game, x, y, cell);
}

export { UI_SYNC_MS };
