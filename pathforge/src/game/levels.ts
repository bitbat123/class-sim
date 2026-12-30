// 关卡：每张地图 + 波次配置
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

/** 四周包墙 + 出口/基地 */
function frame(g: Grid) {
  for (let x = 0; x < COLS; x++) {
    g[0][x].type = CellType.Wall;
    g[ROWS - 1][x].type = CellType.Wall;
  }
  for (let y = 0; y < ROWS; y++) {
    g[y][0].type = CellType.Wall;
    g[y][COLS - 1].type = CellType.Wall;
  }
  g[1][1].type = CellType.Spawn;
  g[ROWS - 2][COLS - 2].type = CellType.Base;
}

/** 1. 训练场：全空，自由造迷宫 */
function buildClassic(): Grid {
  const g = blank();
  frame(g);
  return g;
}

/** 2. 窄道：上下各一段预置墙，只能在中段通行 */
function buildCorridor(): Grid {
  const g = blank();
  frame(g);
  for (let x = 3; x <= 16; x++) {
    g[3][x].type = CellType.Wall;
    g[8][x].type = CellType.Wall;
  }
  g[midY][4].type = CellType.Swamp;
  g[midY][15].type = CellType.Swamp;
  return g;
}

/** 3. 十字禁区：中间一大片固定墙，绕行 */
function buildCross(): Grid {
  const g = blank();
  frame(g);
  for (let x = 7; x <= 12; x++) {
    for (let y = 3; y <= 8; y++) {
      g[y][x].type = CellType.Wall;
    }
  }
  g[3][7].type = CellType.Empty;
  g[3][12].type = CellType.Empty;
  g[8][7].type = CellType.Empty;
  g[8][12].type = CellType.Empty;
  return g;
}

/** 4. 蛇窟：蛇形预置墙，路线长 */
function buildSpiral(): Grid {
  const g = blank();
  frame(g);
  for (let x = 3; x <= 16; x += 4) {
    const gapY = (Math.floor(x / 4) % 2 === 0) ? 2 : 9;
    for (let y = 1; y < ROWS - 1; y++) {
      if (Math.abs(y - gapY) <= 2) continue;
      g[y][x].type = CellType.Wall;
    }
  }
  return g;
}

/** 5. 沼泽湿地：大片沼泽拖慢怪物 */
function buildMarsh(): Grid {
  const g = blank();
  frame(g);
  for (let x = 4; x <= 9; x++) {
    for (let y = 2; y <= 4; y++) g[y][x].type = CellType.Swamp;
    for (let y = 7; y <= 9; y++) g[y][x].type = CellType.Swamp;
  }
  for (let x = 11; x <= 16; x++) {
    for (let y = 2; y <= 4; y++) g[y][x].type = CellType.Swamp;
    for (let y = 7; y <= 9; y++) g[y][x].type = CellType.Swamp;
  }
  g[midY][10].type = CellType.Conveyor;
  return g;
}

/** 6. 双通道：中间竖墙分成两路，只有顶部和底部相通 */
function buildTwin(): Grid {
  const g = blank();
  frame(g);
  for (let y = 2; y <= 9; y++) g[y][10].type = CellType.Wall;
  // 顶部 (y=1) 和底部 (y=10) 要留空当缺口；之前这里也设成了墙，导致整张图无路可走
  g[3][5].type = CellType.Spike;
  g[6][5].type = CellType.Spike;
  g[3][15].type = CellType.Spike;
  g[6][15].type = CellType.Spike;
  return g;
}

/** 7. 要塞：基地被墙围住，只留一个入口 */
function buildFortress(): Grid {
  const g = blank();
  frame(g);
  const bx = COLS - 2;
  const by = ROWS - 2;
  for (let x = bx - 3; x <= bx; x++) g[by - 3][x].type = CellType.Wall;
  for (let y = by - 3; y <= by; y++) g[y][bx - 3].type = CellType.Wall;
  g[by - 3][bx - 1].type = CellType.Empty;
  for (let y = 3; y <= 7; y++) {
    g[y][8].type = CellType.Wall;
    g[y][14].type = CellType.Wall;
  }
  return g;
}

/** 8. 迷宫遗迹：散落墙体，逼迫绕路 */
function buildRuins(): Grid {
  const g = blank();
  frame(g);
  const blocks: [number, number, number][] = [
    [3, 2, 5], [7, 2, 9],
    [3, 5, 6], [10, 5, 13], [16, 5, 17],
    [5, 8, 8], [12, 8, 15],
  ];
  for (const [x1, y, x2] of blocks) {
    for (let x = x1; x <= x2; x++) g[y][x].type = CellType.Wall;
  }
  g[midY][9].type = CellType.Node;
  return g;
}

/** 9. 熔岩回廊：四道横向长墙把路折成 S 形，路上布满尖刺和传送带 */
function buildGauntlet(): Grid {
  const g = blank();
  frame(g);
  for (let x = 1; x <= 17; x++) g[3][x].type = CellType.Wall;
  for (let x = 2; x <= 18; x++) g[5][x].type = CellType.Wall;
  for (let x = 1; x <= 17; x++) g[7][x].type = CellType.Wall;
  for (let x = 2; x <= 18; x++) g[9][x].type = CellType.Wall;
  // 通道里的机关
  g[4][4].type = CellType.Spike;
  g[4][9].type = CellType.Spike;
  g[4][14].type = CellType.Spike;
  g[6][5].type = CellType.Spike;
  g[6][12].type = CellType.Spike;
  g[8][4].type = CellType.Spike;
  g[8][15].type = CellType.Spike;
  g[2][5].type = CellType.Conveyor;
  g[2][14].type = CellType.Conveyor;
  g[10][8].type = CellType.Conveyor;
  g[6][9].type = CellType.Swamp;
  return g;
}

/** 10. 蜂巢：错落的石柱把地图切成蜂窝，可建造的位置非常碎 */
function buildHive(): Grid {
  const g = blank();
  frame(g);
  const pillars: [number, number][] = [
    [3, 3], [7, 3], [11, 3], [15, 3],
    [5, 6], [9, 6], [13, 6], [17, 6],
    [3, 9], [7, 9], [11, 9], [15, 9],
    [5, 2], [13, 2], [9, 10], [17, 10],
  ];
  for (const [x, y] of pillars) g[y][x].type = CellType.Wall;
  // 石柱之间夹着几格沼泽和尖刺
  g[4][5].type = CellType.Swamp;
  g[4][13].type = CellType.Swamp;
  g[7][7].type = CellType.Swamp;
  g[7][15].type = CellType.Spike;
  g[2][9].type = CellType.Spike;
  g[8][3].type = CellType.Spike;
  g[8][13].type = CellType.Spike;
  return g;
}

/** 11. 绝境长城：三道竖墙只留一个缺口，路被拉得极长，容错极低 */
function buildGreatWall(): Grid {
  const g = blank();
  frame(g);
  for (let y = 1; y <= 8; y++) g[y][5].type = CellType.Wall;
  for (let y = 3; y <= 10; y++) g[y][10].type = CellType.Wall;
  for (let y = 1; y <= 8; y++) g[y][15].type = CellType.Wall;
  // 缺口处的“迎宾礼”
  g[9][5].type = CellType.Spike;
  g[2][10].type = CellType.Spike;
  g[9][15].type = CellType.Spike;
  g[10][5].type = CellType.Swamp;
  g[1][10].type = CellType.Swamp;
  g[10][15].type = CellType.Swamp;
  return g;
}

export const LEVELS: LevelDef[] = [
  {
    id: 'classic', name: '第 1 关 · 训练场',
    desc: '开阔地图，自由造迷宫。适合熟悉地形和塔的配合。',
    gold: 260, lives: 3, waves: 30, difficulty: 1.0, unlockedT2: 2,
    build: buildClassic,
  },
  {
    id: 'corridor', name: '第 2 关 · 窄道',
    desc: '上下被墙夹住，可建区域变小。要精打细算每一格。',
    gold: 240, lives: 3, waves: 36, difficulty: 1.1, unlockedT2: 4,
    build: buildCorridor,
  },
  {
    id: 'cross', name: '第 3 关 · 十字禁区',
    desc: '中间一块大禁区，怪物只能绕四个角走。善用传送门。',
    gold: 280, lives: 2, waves: 39, difficulty: 1.2, unlockedT2: 6,
    build: buildCross,
  },
  {
    id: 'spiral', name: '第 4 关 · 蛇窟',
    desc: '预置蛇形墙，路线本来就长。堆塔和沼泽把怪物拖死。',
    gold: 300, lives: 2, waves: 45, difficulty: 1.35, unlockedT2: 8,
    build: buildSpiral,
  },
  {
    id: 'marsh', name: '第 5 关 · 沼泽湿地',
    desc: '大片沼泽把怪物拖得极慢，但有两条很宽的路线。',
    gold: 310, lives: 3, waves: 42, difficulty: 1.3, unlockedT2: 8,
    build: buildMarsh,
  },
  {
    id: 'twin', name: '第 6 关 · 双通道',
    desc: '中间一道竖墙分成两路，只有首尾相通。预置尖刺能蹭伤害。',
    gold: 300, lives: 2, waves: 48, difficulty: 1.45, unlockedT2: 8,
    build: buildTwin,
  },
  {
    id: 'fortress', name: '第 7 关 · 要塞',
    desc: '营地被石墙包住，只有一个入口。守好那一格就能赢。',
    gold: 320, lives: 2, waves: 51, difficulty: 1.55, unlockedT2: 8,
    build: buildFortress,
  },
  {
    id: 'ruins', name: '第 8 关 · 迷宫遗迹',
    desc: '散落的断墙把地图切成碎片，路线完全由你塑造。',
    gold: 340, lives: 2, waves: 54, difficulty: 1.7, unlockedT2: 8,
    build: buildRuins,
  },
  {
    id: 'gauntlet', name: '第 9 关 · 熔岩回廊',
    desc: '四道横墙把路折成 S 形，通道里全是尖刺与传送带。只有 2 条命。',
    gold: 320, lives: 2, waves: 60, difficulty: 1.85, unlockedT2: 8,
    build: buildGauntlet,
  },
  {
    id: 'hive', name: '第 10 关 · 蜂巢',
    desc: '石柱错落成蜂窝，能盖塔的位置被切得很碎。只有 1 条命，慎防漏怪。',
    gold: 300, lives: 1, waves: 63, difficulty: 2.0, unlockedT2: 8,
    build: buildHive,
  },
  {
    id: 'greatwall', name: '第 11 关 · 绝境长城',
    desc: '三道长城只留一个缺口，路线被拉到最长。1 条命，一次失误就结束。',
    gold: 280, lives: 1, waves: 66, difficulty: 2.2, unlockedT2: 8,
    build: buildGreatWall,
  },
];

export const LEVEL_BY_ID = new Map(LEVELS.map((l) => [l.id, l]));
export const DEFAULT_LEVEL = LEVELS[0];
