// PathForge 全部类型定义（纯类型，不含逻辑）

export const COLS = 20;
export const ROWS = 12;
export const CELL = 40;
export const W = COLS * CELL;      // 800
export const H = ROWS * CELL;      // 480
export const TICK = 1 / 60;

export enum CellType {
  Empty = 'Empty',
  Path = 'Path',
  Wall = 'Wall',
  Swamp = 'Swamp',
  Portal = 'Portal',
  Spawn = 'Spawn',
  Base = 'Base',
  Tower = 'Tower',
  /** 传送带：加速通行 */
  Conveyor = 'Conveyor',
  /** 尖刺：可通行但对经过的怪造成伤害 */
  Spike = 'Spike',
  /** 能量节点：增强周围塔 */
  Node = 'Node',
}

export type Pt = { x: number; y: number };

export type TowerKind =
  | 'arrow' | 'cannon' | 'frost' | 'poison' | 'warden'
  | 'laser' | 'chain' | 'missile' | 'aura' | 'lava' | 'glacier'
  | 'sniper' | 'venom';

export type EnemyKind =
  | 'grunt' | 'runner' | 'tank' | 'splitter' | 'flyer' | 'boss'
  | 'shielded' | 'healer' | 'ghost'
  | 'swarm' | 'brute' | 'wraith';

export type BuildMode =
  | { kind: 'none' }
  | { kind: 'terrain'; cell: CellType }
  | { kind: 'tower'; tower: TowerKind }
  | { kind: 'demolish' };

export type Phase = 'idle' | 'wave' | 'gameover' | 'victory';

export interface Tower {
  id: number;
  x: number;
  y: number;
  kind: TowerKind;
  level: number;
  cooldown: number;
  /** 累计造成的伤害（用于统计） */
  dealt: number;
  /** 累计击杀 */
  kills: number;
  /** 本帧是否有可攻击目标（用于画激光） */
  firing?: boolean;
  /** 激光/闪电的目标坐标 */
  beamTo?: { x: number; y: number } | null;
  /** 开火余韵（1 → 0），用于开火动画 */
  firePulse?: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  /** 护盾值（先扣护盾再扣血） */
  shield: number;
  maxShield: number;
  /** 世界坐标（像素） */
  px: number;
  py: number;
  /** 沿当前路径的位置（像素距离），越大越靠前 */
  progress: number;
  speed: number;
  /** 路径点列表（格子坐标），第一个是当前目标 */
  route: Pt[];
  /** 护甲：物理减免比例 */
  armor: number;
  /** 减速剩余时间与倍率 */
  slowUntil: number;
  slowFactor: number;
  /** 中毒：剩余伤害与剩余时间 */
  poisonDps: number;
  poisonUntil: number;
  /** 是否为飞行单位 */
  flying: boolean;
  /** 是否隐形（只有靠近塔才可见，塔也能打） */
  invisible?: boolean;
  /** 治疗者：每 X 秒给周围怪回血 */
  healCd?: number;
  healAmount?: number;
  /** 传送门冷却 */
  portalCd: number;
  /** 刚从哪个格子传送出来（防止在两个门之间来回弹） */
  portalFrom?: string;
  /** 尖刺伤害冷却 */
  spikeCd: number;
  /** 受击后的挤压动画进度（1 → 0） */
  squash: number;
  /** 死亡标记（本帧内移除） */
  dead: boolean;
  /** 抵达基地 */
  leaked: boolean;
  /** 受击闪白 */
  flash: number;
  /** 分裂怪已分裂标记 */
  split?: boolean;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  t: number;          // 0..1 进度
  speed: number;      // 每秒进度
  color: string;
  /** 追踪弹：每帧更新目标 */
  homing?: boolean;
  targetId?: number;
  size?: number;
}

export interface Effect {
  id: number;
  x: number;
  y: number;
  r: number;
  maxR: number;
  t: number;
  color: string;
  /** 环形向外 / 向内收缩 */
  shrink?: boolean;
}

/** 闪电/激光的瞬时线段（画一帧） */
export interface Beam {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  t: number;          // 1 → 0 淡出
  width: number;
  /** 折线中间点（闪电用） */
  jitter?: Pt[];
}

export interface WaveEntry {
  kind: EnemyKind;
  count: number;
  interval: number;   // 秒
  delay: number;      // 本波内延迟
}

export interface WaveDef {
  entries: WaveEntry[];
  elite?: boolean;
  boss?: boolean;
}

export interface LevelDef {
  id: string;
  name: string;
  desc: string;
  /** 起始金币 */
  gold: number;
  /** 生命 */
  lives: number;
  /** 总波数 */
  waves: number;
  /** 建地图的函数名（在 levels.ts 里） */
  layout: 'classic' | 'corridor' | 'cross' | 'spiral';
  difficulty: number;
}
