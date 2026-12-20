// 塔定义与索敌
// 共 10 种：4 基础 + 6 进阶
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
  /** 攻击类型：physical 受护甲减免，magic 不受 */
  damageType: 'physical' | 'magic';
  /** 特殊机制标记 */
  special?: 'laser' | 'chain' | 'missile' | 'aura' | 'lava' | 'glacier';
  /** 光环：给周围塔的伤害加成 */
  auraBoost?: number;
  color: string;
  icon: string;
  desc: string;
  /** 进阶塔（需要解锁/更贵） */
  tier: 1 | 2;
}

export const TOWERS: TowerDef[] = [
  // ---------- 基础 4 种 ----------
  {
    kind: 'arrow', name: '箭塔', cost: 50, range: 3, damage: 12, rate: 1,
    splash: 0, slow: 0, slowDur: 0, poison: 0, poisonDur: 0,
    damageType: 'physical',
    color: '#38bdf8', icon: '🏹',
    desc: '单体物理伤害，便宜好用', tier: 1,
  },
  {
    kind: 'cannon', name: '炮塔', cost: 80, range: 2.5, damage: 24, rate: 0.6,
    splash: 1.2, slow: 0, slowDur: 0, poison: 0, poisonDur: 0,
    damageType: 'physical',
    color: '#fb923c', icon: '💥',
    desc: '范围溅射 1.2 格，适合扎堆的怪', tier: 1,
  },
  {
    kind: 'frost', name: '冰塔', cost: 60, range: 2.2, damage: 6, rate: 1,
    splash: 0, slow: 0.4, slowDur: 2, poison: 0, poisonDur: 0,
    damageType: 'magic',
    color: '#67e8f9', icon: '❄️',
    desc: '减速 40% 持续 2 秒，魔法伤害', tier: 1,
  },
  {
    kind: 'poison', name: '毒塔', cost: 70, range: 2.2, damage: 2, rate: 1,
    splash: 0, slow: 0, slowDur: 0, poison: 8, poisonDur: 3,
    damageType: 'magic',
    color: '#a3e635', icon: '☠️',
    desc: '持续掉血 8/s 共 3 秒，无视护甲', tier: 1,
  },

  // ---------- 进阶 6 种 ----------
  {
    kind: 'laser', name: '激光塔', cost: 120, range: 3.5, damage: 26, rate: 1.6,
    splash: 0, slow: 0, slowDur: 0, poison: 0, poisonDur: 0,
    damageType: 'magic', special: 'laser',
    color: '#f472b6', icon: '🔆',
    desc: '高频单体激光，瞬发无飞行时间，无视护甲', tier: 2,
  },
  {
    kind: 'chain', name: '闪电塔', cost: 140, range: 3, damage: 20, rate: 0.9,
    splash: 0, slow: 0, slowDur: 0, poison: 0, poisonDur: 0,
    damageType: 'magic', special: 'chain',
    color: '#a78bfa', icon: '⚡',
    desc: '闪电在 3 个敌人之间跳跃，每跳衰减 25%', tier: 2,
  },
  {
    kind: 'missile', name: '导弹塔', cost: 160, range: 4.5, damage: 45, rate: 0.45,
    splash: 1.6, slow: 0, slowDur: 0, poison: 0, poisonDur: 0,
    damageType: 'physical', special: 'missile',
    color: '#f87171', icon: '🚀',
    desc: '超远射程追踪导弹，大范围爆炸', tier: 2,
  },
  {
    kind: 'aura', name: '增幅塔', cost: 130, range: 2.5, damage: 0, rate: 1,
    splash: 0, slow: 0, slowDur: 0, poison: 0, poisonDur: 0,
    damageType: 'magic', special: 'aura', auraBoost: 0.35,
    color: '#fbbf24', icon: '🔔',
    desc: '不攻击，给范围内其它塔 +35% 伤害（可叠加）', tier: 2,
  },
  {
    kind: 'lava', name: '熔岩塔', cost: 150, range: 2.4, damage: 14, rate: 1.2,
    splash: 1.0, slow: 0, slowDur: 0, poison: 12, poisonDur: 2,
    damageType: 'magic', special: 'lava',
    color: '#ea580c', icon: '🌋',
    desc: '溅射 + 灼烧，对密集的敌人伤害极高', tier: 2,
  },
  {
    kind: 'glacier', name: '冰域塔', cost: 145, range: 2.8, damage: 8, rate: 0.8,
    splash: 1.8, slow: 0.65, slowDur: 2.5, poison: 0, poisonDur: 0,
    damageType: 'magic', special: 'glacier',
    color: '#22d3ee', icon: '🧊',
    desc: '大范围减速 65%，不造成多少伤害但拖时间极强', tier: 2,
  },
  {
    kind: 'sniper', name: '狙击塔', cost: 175, range: 6.5, damage: 72, rate: 0.45,
    splash: 0, slow: 0, slowDur: 0, poison: 0, poisonDur: 0,
    damageType: 'physical', special: 'missile',
    color: '#b08968', icon: '🎯',
    desc: '射程覆盖大半张地图，单发极高伤害，专点精英和 BOSS', tier: 2,
  },
  {
    kind: 'venom', name: '毒雾塔', cost: 155, range: 2.8, damage: 5, rate: 0.85,
    splash: 1.7, slow: 0.12, slowDur: 1.5, poison: 22, poisonDur: 3.5,
    damageType: 'magic', special: 'lava',
    color: '#84a94a', icon: '🌫',
    desc: '范围毒雾，持续掉血且无视护甲，适合长路慢慢磨', tier: 2,
  },
  {
    kind: 'warden', name: '岗哨塔', cost: 42, range: 3.2, damage: 9, rate: 1.7,
    splash: 0, slow: 0.22, slowDur: 1.2, poison: 0, poisonDur: 0,
    damageType: 'physical',
    color: '#a8a29e', icon: '🔭',
    desc: '便宜的早期选择，攻速快、附带一点减速', tier: 1,
  },
];

export const TOWER_BY_KIND = new Map(TOWERS.map((t) => [t.kind, t]));
export const TOWERS_T1 = TOWERS.filter((t) => t.tier === 1);
export const TOWERS_T2 = TOWERS.filter((t) => t.tier === 2);

/** 升级费用 = 造价 × 0.8 × 当前等级 */
export function upgradeCost(kind: TowerKind, level: number): number {
  const def = TOWER_BY_KIND.get(kind);
  if (!def) return 0;
  return Math.round(def.cost * 0.8 * level);
}

/** 当前等级的属性倍率：每级 +45% 伤害、+10% 射程 */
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
/** 冰/毒/减速效果也随等级增强 */
export function towerSlowAt(kind: TowerKind, level: number): number {
  const def = TOWER_BY_KIND.get(kind);
  if (!def) return 0;
  return Math.min(0.85, def.slow * (1 + 0.2 * (level - 1)));
}
export function towerPoisonAt(kind: TowerKind, level: number): number {
  const def = TOWER_BY_KIND.get(kind);
  if (!def) return 0;
  return def.poison * (1 + 0.4 * (level - 1));
}

/** 索敌模式 */
export type TargetMode = 'first' | 'strongest' | 'closest';

/**
 * 索敌：默认取射程内「沿路径进度最大」的怪（最靠前的）。
 */
export function pickTarget(
  enemies: Enemy[],
  tx: number, ty: number, rangeCells: number,
  mode: TargetMode = 'first',
): Enemy | null {
  const cx = (tx + 0.5) * 40;
  const cy = (ty + 0.5) * 40;
  const r = rangeCells * 40;
  let best: Enemy | null = null;
  let bestScore = -Infinity;
  for (const e of enemies) {
    if (e.dead || e.leaked) continue;
    const dx = e.px - cx;
    const dy = e.py - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 > r * r) continue;
    let score: number;
    if (mode === 'strongest') score = e.hp + e.shield;
    else if (mode === 'closest') score = -d2;
    else score = e.progress;
    if (score > bestScore) { best = e; bestScore = score; }
  }
  return best;
}

/** 找出射程内的所有敌人（用于溅射/闪电/光环） */
export function pickAllInRange(
  enemies: Enemy[],
  tx: number, ty: number, rangeCells: number,
): Enemy[] {
  const cx = (tx + 0.5) * 40;
  const cy = (ty + 0.5) * 40;
  const r = rangeCells * 40;
  const out: Enemy[] = [];
  for (const e of enemies) {
    if (e.dead || e.leaked) continue;
    const dx = e.px - cx;
    const dy = e.py - cy;
    if (dx * dx + dy * dy <= r * r) out.push(e);
  }
  return out;
}
