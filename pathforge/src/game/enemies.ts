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
];

export const ENEMY_BY_KIND = new Map(ENEMIES.map((e) => [e.kind, e]));

/** 每波血量倍率：×1.1^(波次-1) */
export function hpScale(wave: number): number {
  return Math.pow(1.06, wave - 1);   // 每波 +6%，保证 15 波全程可玩
}

export function makeEnemy(
  id: number, kind: EnemyKind, wave: number,
  px: number, py: number,
): Enemy {
  const def = ENEMY_BY_KIND.get(kind)!;
  const hp = Math.round(def.hp * hpScale(wave));
  return {
    id,
    kind,
    hp,
    maxHp: hp,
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
    portalCd: 0,
    dead: false,
    leaked: false,
    flash: 0,
  };
}
