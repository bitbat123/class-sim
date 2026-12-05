// 关卡：4 张地图 + 波次配置
import { CellType, COLS, ROWS } from './types';
import type { Grid, Cell } from './grid';

export interface LevelDef {
  id: string;
  name: string;
  desc: string;
  gold: number;
  lives: number;
  waves: number;
  /** 难度系数，影响血量成长 */
  difficulty: number;
  /** 起始解锁的进阶塔数量（0 = 全部锁定） */
  unlockedT2: number;
  build: () => Grid;
}

const midY = Math.floor(ROWS / 2);

function blank(): Grid {
  const g: Grid = [];
  for (let y = 0; y < ROWS; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < COLS; x++) row.push({ type: CellType.Empty });
    g.push(row);
  }
  return g;
}

/** 起点终点 + 上下边界 */
function frame(g: Grid) {
  g[midY][0].type = CellType.Spawn;
  g[midY][COLS - 1].type = CellType.Base;
  for (let x = 0; x < COLS; x++) {
    g[0][x].type = CellType.Wall;
    g[ROWS - 1][x].type = CellType.Wall;
  }
}

/** 1. 经典：全空，自由造迷宫 */
function buildClassic(): Grid {
  const g = blank();
  frame(g);
  return g;
}

/** 2. 走廊：上下各有一段预置墙，只能在中段造 */
function buildCorridor(): Grid {
  const g = blank();
  frame(g);
  // 上半和下半各挖一排固定墙，形成走廊
  for (let x = 3; x <= 16; x++) {
    g[3][x].type = CellType.Wall;
    g[8][x].type = CellType.Wall;
  }
  // 预置几个沼泽当提示
  g[midY][4].type = CellType.Swamp;
  g[midY][15].type = CellType.Swamp;
  return g;
}

/** 3. 十字：中间一片固定墙，绕行 */
function buildCross(): Grid {
  const g = blank();
  frame(g);
  for (let x = 7; x <= 12; x++) {
    for (let y = 3; y <= 8; y++) {
      g[y][x].type = CellType.Wall;
    }
  }
  // 四个角留通道
  g[3][7].type = CellType.Empty;
  g[3][12].type = CellType.Empty;
  g[8][7].type = CellType.Empty;
  g[8][12].type = CellType.Empty;
  return g;
}

/** 4. 螺旋：蛇形预置墙，路线长（通道留 2 格宽，保证还能造塔） */
function buildSpiral(): Grid {
  const g = blank();
  frame(g);
  // 每隔 4 列一道竖墙，缺口 3 格 —— 通道够宽，能造塔也能绕
  for (let x = 3; x <= 16; x += 4) {
    const gapY = (Math.floor(x / 4) % 2 === 0) ? 2 : 9;
    for (let y = 1; y < ROWS - 1; y++) {
      if (Math.abs(y - gapY) <= 2) continue;
      g[y][x].type = CellType.Wall;
    }
  }
  return g;
}

export const LEVELS: LevelDef[] = [
  {
    id: 'classic',
    name: '第 1 关 · 训练场',
    desc: '开阔地图，自由造迷宫。适合熟悉地形和塔的配合。',
    gold: 260,
    lives: 3,
    waves: 10,
    difficulty: 1.0,
    unlockedT2: 2,
    build: buildClassic,
  },
  {
    id: 'corridor',
    name: '第 2 关 · 窄道',
    desc: '上下被墙夹住，可建区域变小。要精打细算每一格。',
    gold: 240,
    lives: 3,
    waves: 12,
    difficulty: 1.1,
    unlockedT2: 4,
    build: buildCorridor,
  },
  {
    id: 'cross',
    name: '第 3 关 · 十字禁区',
    desc: '中间一块大禁区，怪物只能绕四个角走。善用传送门。',
    gold: 280,
    lives: 2,
    waves: 13,
    difficulty: 1.2,
    unlockedT2: 6,
    build: buildCross,
  },
  {
    id: 'spiral',
    name: '第 4 关 · 蛇窟',
    desc: '预置蛇形墙，路线本来就长。堆塔 + 沼泽把怪物拖死。',
    gold: 300,
    lives: 2,
    waves: 15,
    difficulty: 1.35,
    unlockedT2: 6,
    build: buildSpiral,
  },
];

export const LEVEL_BY_ID = new Map(LEVELS.map((l) => [l.id, l]));
export const DEFAULT_LEVEL = LEVELS[0];
