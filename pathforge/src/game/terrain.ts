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
  },
  {
    cell: CellType.Swamp,
    name: '沼泽',
    cost: 15,
    color: '#166534',
    border: '#4ade80',
    desc: '可通行但速度减半，A* 会自然绕开',
    icon: '🟩',
  },
  {
    cell: CellType.Portal,
    name: '传送门',
    cost: 30,
    color: '#7c3aed',
    border: '#c4b5fd',
    desc: '放两个自动配对，怪物踩到就传送到另一边',
    icon: '🌀',
  },
];

export const TERRAIN_BY_CELL = new Map(TERRAINS.map((t) => [t.cell, t]));

export function terrainCost(c: CellType): number {
  return TERRAIN_BY_CELL.get(c)?.cost ?? 0;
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
};

export const CELL_GRID_LINE = 'rgba(148,163,184,0.12)';
