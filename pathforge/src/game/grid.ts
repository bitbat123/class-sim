// 网格：地图初始化、地形查询、建造合法性
import { COLS, ROWS, CellType, type Pt } from './types';

/** 一个格子除了类型，还要记住它「原始是不是 Path」用于判断可建造 */
export interface Cell {
  type: CellType;
  /** 传送门配对 id（同一对用同一个 groupId） */
  portalGroup?: number;
  /** 建造时记录花了多少钱，拆除返还用 */
  spent?: number;
}

export type Grid = Cell[][];

export const key = (x: number, y: number) => `${x},${y}`;
export const inBounds = (x: number, y: number) => x >= 0 && x < COLS && y >= 0 && y < ROWS;

/** 新建地图：Spawn 在左中，Base 在右中，中间一排默认通道 */
export function createGrid(): Grid {
  const g: Grid = [];
  for (let y = 0; y < ROWS; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < COLS; x++) {
      row.push({ type: CellType.Empty });
    }
    g.push(row);
  }
  const midY = Math.floor(ROWS / 2);
  // 默认通道：从 Spawn 一直到 Base，来回绕两下，给玩家一点初始形状
  for (let x = 1; x < COLS - 1; x++) {
    g[midY][x].type = CellType.Path;
  }
  g[midY][0].type = CellType.Spawn;
  g[midY][COLS - 1].type = CellType.Base;

  // 中间挖出一段「沼泽」和空地的初始提示区，玩家自己改
  g[midY][5].type = CellType.Empty;
  g[midY][6].type = CellType.Empty;
  g[midY][13].type = CellType.Empty;
  g[midY][14].type = CellType.Empty;

  return g;
}

/** 该格能不能往上建造（地形 / 塔） */
export function canBuild(g: Grid, x: number, y: number): boolean {
  if (!inBounds(x, y)) return false;
  const t = g[y][x].type;
  return t === CellType.Empty || t === CellType.Swamp || t === CellType.Path;
}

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

/** 找出所有成对传送门：groupId → 两个坐标 */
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
