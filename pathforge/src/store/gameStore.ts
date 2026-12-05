// Zustand store：只负责把 engine 的快照同步给 UI。
// 高频数据（怪物位置）不放进 store，通过 ref 直接传给 Canvas。
import { create } from 'zustand';
import {
  aliveCount, createGame, demolish, placeTerrain, placeTower, remainingSpawns,
  startWave, step, upgradeTower,
  type GameState,
} from '../game/engine';
import {
  TICK, type BuildMode, type Enemy, type Phase, type Pt, type Tower,
} from '../game/types';
import { waveForLevel } from '../game/waves';
import { LEVELS } from '../game/levels';

const UI_SYNC_MS = 100;

export interface Snapshot {
  gold: number;
  lives: number;
  maxLives: number;
  wave: number;
  totalWaves: number;
  phase: Phase;
  paused: boolean;
  speed: number;
  countdown: number;
  enemiesAlive: number;
  remaining: number;
  toast: string | null;
  flash: number;
  waveLabel: string;
  pathLength: number;
  hasBoss: boolean;
  isElite: boolean;
  levelId: string;
  levelName: string;
  stats: { kills: number; leaked: number; goldEarned: number; damageDealt: number };
}

interface Store extends Snapshot {
  game: GameState;
  buildMode: BuildMode;
  hover: Pt | null;
  selected: Pt | null;
  shakeAt: number;
  frameTick: number;
  showLevels: boolean;

  setBuildMode: (m: BuildMode) => void;
  setHover: (p: Pt | null) => void;
  setSelected: (p: Pt | null) => void;
  setShowLevels: (b: boolean) => void;

  clickCell: (x: number, y: number) => void;
  clickTowerAt: (x: number, y: number) => void;

  togglePause: () => void;
  cycleSpeed: () => void;
  startNextWave: () => void;
  restart: () => void;
  loadLevel: (id: string) => void;

  tickFrame: (dt: number) => void;
  sync: () => void;
}

function snapshotOf(g: GameState): Snapshot {
  const def = waveForLevel(g.totalWaves, g.wave);
  return {
    gold: g.gold,
    lives: g.lives,
    maxLives: g.maxLives,
    wave: g.wave,
    totalWaves: g.totalWaves,
    phase: g.phase,
    paused: g.paused,
    speed: g.speed,
    countdown: Math.ceil(g.countdown),
    enemiesAlive: aliveCount(g),
    remaining: remainingSpawns(g),
    toast: g.toast,
    flash: g.flash,
    waveLabel: g.waveLabel,
    pathLength: g.path ? g.path.length : 0,
    hasBoss: !!def?.boss,
    isElite: !!def?.elite,
    levelId: g.level.id,
    levelName: g.level.name,
    stats: { ...g.stats },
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
  showLevels: true,

  setBuildMode: (m) => set({ buildMode: m }),
  setHover: (p) => set({ hover: p }),
  setSelected: (p) => set({ selected: p }),
  setShowLevels: (b) => set({ showLevels: b }),

  clickCell: (x, y) => {
    const s = get();
    const g = s.game;
    const mode = s.buildMode;

    if (mode.kind === 'none') {
      set({ selected: { x, y } });
      return;
    }

    let res;
    if (mode.kind === 'demolish') res = demolish(g, x, y);
    else if (mode.kind === 'terrain') res = placeTerrain(g, x, y, mode.cell);
    else res = placeTower(g, x, y, mode.tower);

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
      set({ ...snapshotOf(g), shakeAt: Date.now() });
    } else {
      g.toast = `升级到 ${t.level} 级`;
      g.toastUntil = g.time + 1.2;
      set({ ...snapshotOf(g) });
    }
  },

  togglePause: () => {
    const g = get().game;
    g.paused = !g.paused;
    set({ ...snapshotOf(g) });
  },

  cycleSpeed: () => {
    const g = get().game;
    g.speed = g.speed >= 3 ? 1 : g.speed + 1;
    set({ ...snapshotOf(g) });
  },

  startNextWave: () => {
    const g = get().game;
    if (g.phase !== 'idle') return;
    g.paused = false;
    g.countdown = 0;
    startWave(g);
    set({ ...snapshotOf(g) });
  },

  restart: () => {
    const g = createGame(get().game.level.id);
    g.paused = true;
    set({
      game: g, ...snapshotOf(g), buildMode: { kind: 'none' },
      hover: null, selected: null, shakeAt: 0, frameTick: 0,
    });
  },

  loadLevel: (id) => {
    const g = createGame(id);
    g.paused = true;
    set({
      game: g, ...snapshotOf(g), buildMode: { kind: 'none' },
      hover: null, selected: null, shakeAt: 0, frameTick: 0,
      showLevels: false,
    });
  },

  tickFrame: (dt) => {
    const g = get().game;
    if (g.paused || g.phase === 'gameover' || g.phase === 'victory') return;
    let acc = dt * g.speed;
    let guard = 0;
    while (acc > 1e-6 && guard++ < 12) {
      const d = Math.min(TICK, acc);
      step(g, d);
      acc -= d;
    }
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
    beams: g.beams,
    path: g.path,
    flash: g.flash,
    time: g.time,
    paused: g.paused,
  };
}

export { UI_SYNC_MS, LEVELS };
