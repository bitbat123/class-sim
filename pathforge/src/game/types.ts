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
}

export type Pt = { x: number; y: number };

export type TowerKind = 'arrow' | 'cannon' | 'frost' | 'poison';

export type EnemyKind = 'grunt' | 'runner' | 'tank' | 'splitter' | 'flyer' | 'boss';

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
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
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
  /** 传送门冷却 */
  portalCd: number;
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
}

export interface Effect {
  id: number;
  x: number;
  y: number;
  r: number;
  maxR: number;
  t: number;
  color: string;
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
