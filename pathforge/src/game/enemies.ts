// 怪物定义
import { type Enemy, type EnemyKind } from './types';

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;     // 格/秒
  armor: number;     // 物理减免
  gold: number;
  radius: number;    // 像素
  color: string;
  flying: boolean;
  desc: string;
  /** 初始护盾 */
  shield?: number;
  /** 治疗者：每 healCd 秒给范围内友军回 healAmount */
  healCd?: number;
  healAmount?: number;
  /** 隐形 */
  invisible?: boolean;
}

export const ENEMIES: EnemyDef[] = [
  {
    kind: 'grunt', name: '小兵', hp: 40, speed: 1.5, armor: 0, gold: 6,
    radius: 11, color: '#f87171', flying: false, desc: '普通杂兵',
  },
  {
    kind: 'runner', name: '快兵', hp: 25, speed: 3, armor: 0, gold: 5,
    radius: 9, color: '#fbbf24', flying: false, desc: '跑得快，血少',
  },
  {
    kind: 'tank', name: '重甲', hp: 110, speed: 0.8, armor: 0.3, gold: 22,
    radius: 14, color: '#94a3b8', flying: false, desc: '物理减免 30%',
  },
  {
    kind: 'splitter', name: '分裂怪', hp: 50, speed: 1.4, armor: 0, gold: 12,
    radius: 12, color: '#c084fc', flying: false, desc: '死亡分裂 2 个半血小兵',
  },
  {
    kind: 'flyer', name: '飞行', hp: 45, speed: 2, armor: 0, gold: 8,
    radius: 10, color: '#22d3ee', flying: true, desc: '无视地形直飞基地',
  },
  {
    kind: 'boss', name: 'BOSS', hp: 1500, speed: 0.55, armor: 0.2, gold: 250,
    radius: 20, color: '#ef4444', flying: false, desc: '每 5 秒召唤 2 个小兵',
  },
  // ---------- 新增 3 种 ----------
  {
    kind: 'shielded', name: '盾卫', hp: 80, speed: 1.2, armor: 0.15, gold: 18,
    radius: 13, color: '#64748b', flying: false,
    desc: '自带 120 护盾，护盾破了才掉血', shield: 120,
  },
  {
    kind: 'healer', name: '治疗者', hp: 70, speed: 1.3, armor: 0, gold: 20,
    radius: 11, color: '#4ade80', flying: false,
    desc: '每 2 秒给周围 2 格内的怪回 25 血，优先集火它',
    healCd: 2, healAmount: 25,
  },
  {
    kind: 'ghost', name: '隐身怪', hp: 55, speed: 2.2, armor: 0, gold: 14,
    radius: 11, color: '#a5b4fc', flying: false,
    desc: '半透明，塔仍能攻击但玩家很难看清，用冰塔减速它',
    invisible: true,
  },

  {
    kind: 'swarm', name: '蜂群', hp: 16, speed: 2.6, armor: 0, gold: 3,
    radius: 7, color: '#d9a441', flying: false,
    desc: '又小又快，成群出现，单体塔很难全部拦住',
  },
  {
    kind: 'brute', name: '蛮兵', hp: 230, speed: 0.7, armor: 0.45, gold: 32,
    radius: 16, color: '#8d6e5a', flying: false,
    desc: '物理减伤 45%，走得很慢但极耐打',
  },
  {
    kind: 'wraith', name: '幽魂', hp: 60, speed: 2.4, armor: 0, gold: 16,
    radius: 10, color: '#a5b4fc', flying: false,
    desc: '半透明且移动很快，容易从视野里溜过去',
    invisible: true,
  },
];

export const ENEMY_BY_KIND = new Map(ENEMIES.map((e) => [e.kind, e]));

/**
 * 每波血量倍率。
 * 按「关卡进度」缩放：15 波时就是原来的 1.06^(wave-1)。
 * 波次变多（现在所有关卡 ×3）后曲线不变，不会因为波数变多把怪血量指数拉爆。
 */
export function hpScale(wave: number, totalWaves = 15): number {
  const total = Math.max(2, totalWaves);
  const progress = Math.max(0, Math.min(1, (wave - 1) / (total - 1)));
  return Math.pow(1.06, progress * 14);
}

export function makeEnemy(
  id: number, kind: EnemyKind, wave: number,
  px: number, py: number, totalWaves = 15,
): Enemy {
  const def = ENEMY_BY_KIND.get(kind)!;
  const hp = Math.round(def.hp * hpScale(wave, totalWaves));
  const shield = Math.round((def.shield ?? 0) * hpScale(wave, totalWaves));
  return {
    id,
    kind,
    hp,
    maxHp: hp,
    shield,
    maxShield: shield,
    px,
    py,
    progress: 0,
    speed: def.speed,
    route: [],
    armor: def.armor,
    slowUntil: 0,
    slowFactor: 1,
    poisonDps: 0,
    poisonUntil: 0,
    flying: def.flying,
    invisible: def.invisible,
    healCd: def.healCd,
    healAmount: def.healAmount,
    portalCd: 0,
    portalFrom: undefined,
    spikeCd: 0,
    squash: 0,
    dead: false,
    leaked: false,
    flash: 0,
  };
}
