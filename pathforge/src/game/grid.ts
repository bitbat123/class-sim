// 网格：地形查询、寻路代价
import { COLS, ROWS, CellType, type Pt } from './types';

export interface Cell {
  type: CellType;
  /** 传送门配对 id（同一对用同一个 groupId） */
  portalGroup?: number;
  /** 建造时记录花了多少钱，拆除返还用 */
  spent?: number;
}

export type Grid = Cell[][];

export const inBounds = (x: number, y: number) => x >= 0 && x < COLS && y >= 0 && y < ROWS;

/** 该格能不能站怪（可通行） */
export function walkable(g: Grid, x: number, y: number): boolean {
  if (!inBounds(x, y)) return false;
  const t = g[y][x].type;
  return t !== CellType.Wall && t !== CellType.Tower;
}

/** A* 的进入代价 */
export function costOf(g: Grid, x: number, y: number): number {
  if (!inBounds(x, y)) return Infinity;
  const t = g[y][x].type;
  if (t === CellType.Wall || t === CellType.Tower) return Infinity;
  if (t === CellType.Swamp) return 2;
  // 尖刺有代价，A* 会尽量绕开（但可通行）
  if (t === CellType.Spike) return 1.6;
  // 传送带便宜一点，A* 会倾向走
  if (t === CellType.Conveyor) return 0.75;
  return 1;
}

export function findSpawn(g: Grid): Pt {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (g[y][x].type === CellType.Spawn) return { x, y };
    }
  }
  return { x: 0, y: Math.floor(ROWS / 2) };
}

export function findBase(g: Grid): Pt {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (g[y][x].type === CellType.Base) return { x, y };
    }
  }
  return { x: COLS - 1, y: Math.floor(ROWS / 2) };
}

/** 找出所有成对传送门：groupId → 坐标列表 */
export function portalPairs(g: Grid): Map<number, Pt[]> {
  const m = new Map<number, Pt[]>();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const c = g[y][x];
      if (c.type === CellType.Portal && c.portalGroup != null) {
        const list = m.get(c.portalGroup) || [];
        list.push({ x, y });
        m.set(c.portalGroup, list);
      }
    }
  }
  return m;
}

export function cloneGrid(g: Grid): Grid {
  return g.map((row) => row.map((c) => ({ ...c })));
}
