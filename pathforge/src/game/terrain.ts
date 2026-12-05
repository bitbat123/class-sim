// 地形块定义：花费、颜色、名称
import { CellType } from './types';

export interface TerrainDef {
  cell: CellType;
  name: string;
  cost: number;
  color: string;
  border: string;
  desc: string;
  icon: string;
  /** 可通行？ */
  walkable: boolean;
}

export const TERRAINS: TerrainDef[] = [
  {
    cell: CellType.Wall,
    name: '墙',
    cost: 10,
    color: '#475569',
    border: '#94a3b8',
    desc: '完全阻挡通行，用来把怪物逼到别处',
    icon: '🧱',
    walkable: false,
  },
  {
    cell: CellType.Swamp,
    name: '沼泽',
    cost: 15,
    color: '#166534',
    border: '#4ade80',
    desc: '可通行但速度减半，A* 会自然绕开',
    icon: '🟩',
    walkable: true,
  },
  {
    cell: CellType.Portal,
    name: '传送门',
    cost: 30,
    color: '#7c3aed',
    border: '#c4b5fd',
    desc: '放两个自动配对，怪物踩到就传送到另一边',
    icon: '🌀',
    walkable: true,
  },
  {
    cell: CellType.Conveyor,
    name: '传送带',
    cost: 25,
    color: '#0891b2',
    border: '#22d3ee',
    desc: '怪物经过时速度 +80%，可以加速把它们送进火力圈',
    icon: '➡️',
    walkable: true,
  },
  {
    cell: CellType.Spike,
    name: '尖刺',
    cost: 35,
    color: '#7f1d1d',
    border: '#f87171',
    desc: '可通行，每只经过的怪受到 15 点真实伤害（无视护甲）',
    icon: '🔻',
    walkable: true,
  },
  {
    cell: CellType.Node,
    name: '能量节点',
    cost: 40,
    color: '#a16207',
    border: '#fbbf24',
    desc: '相邻的塔 +20% 伤害，且塔的升级费 -15%',
    icon: '🔶',
    walkable: true,
  },
];

export const TERRAIN_BY_CELL = new Map(TERRAINS.map((t) => [t.cell, t]));

export function terrainCost(c: CellType): number {
  return TERRAIN_BY_CELL.get(c)?.cost ?? 0;
}

/** 地形对移动速度的影响倍率 */
export function speedFactorOf(c: CellType): number {
  if (c === CellType.Swamp) return 0.5;
  if (c === CellType.Conveyor) return 1.8;
  return 1;
}

/** 地形格的基础颜色（画布用） */
export const CELL_COLOR: Record<string, string> = {
  Empty: '#0f172a',
  Path: '#1e293b',
  Wall: '#475569',
  Swamp: '#166534',
  Portal: '#7c3aed',
  Spawn: '#dc2626',
  Base: '#0ea5e9',
  Tower: '#334155',
  Conveyor: '#0891b2',
  Spike: '#7f1d1d',
  Node: '#a16207',
};

export const CELL_GRID_LINE = 'rgba(148,163,184,0.12)';
