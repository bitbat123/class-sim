// 塔定义与索敌
import { type Enemy, type TowerKind } from './types';

export interface TowerDef {
  kind: TowerKind;
  name: string;
  cost: number;
  range: number;      // 格
  damage: number;
  /** 每秒攻击次数 */
  rate: number;
  /** 溅射半径（格），0 表示单体 */
  splash: number;
  /** 减速比例（0.4 = 减速 40%），0 表示无 */
  slow: number;
  slowDur: number;
  /** 中毒 dps 与持续 */
  poison: number;
  poisonDur: number;
  color: string;
  icon: string;
  desc: string;
}

export const TOWERS: TowerDef[] = [
  {
    kind: 'arrow', name: '箭塔', cost: 50, range: 3, damage: 12, rate: 1,
    splash: 0, slow: 0, slowDur: 0, poison: 0, poisonDur: 0,
    color: '#38bdf8', icon: '🏹',
    desc: '单体物理伤害，便宜好用',
  },
  {
    kind: 'cannon', name: '炮塔', cost: 80, range: 2.5, damage: 24, rate: 0.6,
    splash: 1.2, slow: 0, slowDur: 0, poison: 0, poisonDur: 0,
    color: '#fb923c', icon: '💥',
    desc: '范围溅射，适合怪物扎堆',
  },
  {
    kind: 'frost', name: '冰塔', cost: 60, range: 2.2, damage: 6, rate: 1,
    splash: 0, slow: 0.4, slowDur: 2, poison: 0, poisonDur: 0,
    color: '#67e8f9', icon: '❄️',
    desc: '减速 40%，配合地形效果更好',
  },
  {
    kind: 'poison', name: '毒塔', cost: 70, range: 2.2, damage: 2, rate: 1,
    splash: 0, slow: 0, slowDur: 0, poison: 8, poisonDur: 3,
    color: '#a3e635', icon: '☠️',
    desc: '持续掉血 5/s，打高血量怪有效',
  },
];

export const TOWER_BY_KIND = new Map(TOWERS.map((t) => [t.kind, t]));

/** 升级费用 = 造价 × 0.8 × 当前等级 */
export function upgradeCost(kind: TowerKind, level: number): number {
  const def = TOWER_BY_KIND.get(kind);
  if (!def) return 0;
  return Math.round(def.cost * 0.8 * level);
}

/** 当前等级的属性倍率：每级 +35% 伤害、+10% 射程 */
export function towerDamageAt(kind: TowerKind, level: number): number {
  const def = TOWER_BY_KIND.get(kind);
  if (!def) return 0;
  return def.damage * (1 + 0.45 * (level - 1));
}
export function towerRangeAt(kind: TowerKind, level: number): number {
  const def = TOWER_BY_KIND.get(kind);
  if (!def) return 0;
  return def.range * (1 + 0.1 * (level - 1));
}

/**
 * 索敌：射程内「沿路径进度最大」的怪物（最靠前的）。
 * @param enemies 怪物列表（已过滤死亡）
 */
export function pickTarget(
  enemies: Enemy[],
  tx: number, ty: number, rangeCells: number,
): Enemy | null {
  let best: Enemy | null = null;
  const cx = (tx + 0.5) * 40;
  const cy = (ty + 0.5) * 40;
  const r = rangeCells * 40;
  for (const e of enemies) {
    if (e.dead || e.leaked) continue;
    const dx = e.px - cx;
    const dy = e.py - cy;
    if (dx * dx + dy * dy > r * r) continue;
    if (!best || e.progress > best.progress) best = e;
  }
  return best;
}
