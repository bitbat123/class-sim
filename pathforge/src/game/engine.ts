// 游戏主循环：纯逻辑，不依赖 React。
// 所有时间单位统一用「秒」；外部每帧调用 step(dt)。
import {
  CELL, CellType, COLS, ROWS, TICK,
  type Enemy, type Effect, type Phase, type Projectile, type Pt,
  type Tower, type TowerKind, type WaveDef,
} from './types';
import {
  canBuild, cloneGrid, costOf, findBase, findSpawn, inBounds, portalPairs,
  walkable, type Grid,
} from './grid';
import { findPath } from './pathfinding';
import { TERRAIN_BY_CELL, terrainCost } from './terrain';
import {
  TOWER_BY_KIND, pickTarget, towerDamageAt, towerRangeAt, upgradeCost,
} from './towers';
import { ENEMY_BY_KIND, makeEnemy } from './enemies';
import { WAVES, waveTotal } from './waves';

export interface GameState {
  grid: Grid;
  towers: Tower[];
  enemies: Enemy[];
  projectiles: Projectile[];
  effects: Effect[];
  path: Pt[] | null;
  gold: number;
  lives: number;
  wave: number;            // 当前波次（1..15），idle 时是「下一波」
  phase: Phase;
  paused: boolean;
  countdown: number;       // 波间倒计时
  spawnQueue: { kind: Enemy['kind']; at: number }[];
  spawned: number;
  waveClearTimer: number;
  /** 屏幕红闪强度 0..1 */
  flash: number;
  /** 最近一次提示 */
  toast: string | null;
  toastUntil: number;
  /** 累计时间 */
  time: number;
  nextId: number;
  /** 传送门配对 id 计数 */
  nextPortalGroup: number;
  /** 本波是否为精英/boss */
  waveLabel: string;
  /** 本波开始的 time */
  waveStart: number;
}

export function createGame(): GameState {
  const grid = createInitialGrid();
  return {
    grid,
    towers: [],
    enemies: [],
    projectiles: [],
    effects: [],
    path: findPath(grid),
    gold: 220,
    lives: 3,
    wave: 1,
    phase: 'idle',
    paused: false,
    countdown: 25,
    spawnQueue: [],
    spawned: 0,
    waveClearTimer: 0,
    flash: 0,
    toast: null,
    toastUntil: 0,
    time: 0,
    nextId: 1,
    nextPortalGroup: 1,
    waveLabel: '',
    waveStart: 0,
  };
}

function createInitialGrid(): Grid {
  const g: Grid = [];
  for (let y = 0; y < ROWS; y++) {
    const row = [];
    for (let x = 0; x < COLS; x++) row.push({ type: CellType.Empty });
    g.push(row);
  }
  const midY = Math.floor(ROWS / 2);

  // 只有出生点和基地本身钉死，其余全部是空地 —— 玩家可以自由造迷宫。
  // Spawn 在左边缘，Base 在右边缘；上下两行做成「固定墙」当边界。
  g[midY][0].type = CellType.Spawn;
  g[midY][COLS - 1].type = CellType.Base;

  // 上下边界：固定墙（不可建造、不可通行），让地图有边界
  for (let x = 0; x < COLS; x++) {
    g[0][x].type = CellType.Wall;
    g[ROWS - 1][x].type = CellType.Wall;
  }
  // Spawn 和 Base 所在行贴边的格子也钉成墙，避免从地图角绕出去
  g[midY][0].type = CellType.Spawn;
  g[midY][COLS - 1].type = CellType.Base;

  return g;
}

// ---------------- 建造 ----------------

export interface BuildResult {
  ok: boolean;
  message?: string;
  gold?: number;
}

/** 放置地形。不满足条件时返回 ok:false，调用方不做任何修改。 */
export function placeTerrain(s: GameState, x: number, y: number, cell: CellType): BuildResult {
  if (!inBounds(x, y)) return { ok: false, message: '超出地图' };
  const target = s.grid[y][x];
  if (target.type !== CellType.Empty && target.type !== CellType.Swamp) {
    return { ok: false, message: '这里不能建造' };
  }
  const def = TERRAIN_BY_CELL.get(cell);
  if (!def) return { ok: false, message: '未知地形' };
  if (s.gold < def.cost) return { ok: false, message: `金币不够（需要 ${def.cost}）` };

  // 传送门：成对
  if (cell === CellType.Portal) {
    return placePortal(s, x, y, def.cost);
  }

  // 先在副本上试放，检查是否堵死
  const trial = cloneGrid(s.grid);
  trial[y][x] = { type: cell, spent: def.cost };
  if (!findPath(trial)) return { ok: false, message: '会堵死路径' };

  s.grid = trial;
  s.gold -= def.cost;
  s.path = findPath(s.grid);
  reRouteEnemies(s);
  return { ok: true, gold: s.gold };
}

function placePortal(s: GameState, x: number, y: number, cost: number): BuildResult {
  const pairs = portalPairs(s.grid);
  // 找已存在但没配对的（只有一个坐标）
  let openGroup: number | null = null;
  for (const [gid, list] of pairs) {
    if (list.length === 1) { openGroup = gid; break; }
  }
  // 如果已有 3 个及以上，拆最旧的
  const allPortalCells: { x: number; y: number; gid: number }[] = [];
  for (const [gid, list] of pairs) {
    for (const p of list) allPortalCells.push({ x: p.x, y: p.y, gid });
  }
  if (allPortalCells.length >= 3) {
    // 拆掉最早的那个（数组顺序即是扫描顺序，从左上到右下；近似「最旧」）
    const oldest = allPortalCells[0];
    s.grid[oldest.y][oldest.x] = { type: CellType.Empty };
  }

  const trial = cloneGrid(s.grid);
  const gid = openGroup ?? s.nextPortalGroup++;
  trial[y][x] = { type: CellType.Portal, portalGroup: gid, spent: cost };
  if (!findPath(trial)) return { ok: false, message: '会堵死路径' };

  s.grid = trial;
  s.gold -= cost;
  s.path = findPath(s.grid);
  reRouteEnemies(s);
  return { ok: true, gold: s.gold };
}

/** 放置塔 */
export function placeTower(s: GameState, x: number, y: number, kind: TowerKind): BuildResult {
  if (!inBounds(x, y)) return { ok: false, message: '超出地图' };
  const c = s.grid[y][x];
  if (c.type !== CellType.Empty || s.towers.some((t) => t.x === x && t.y === y)) {
    return { ok: false, message: '这里不能放塔' };
  }
  const def = TOWER_BY_KIND.get(kind);
  if (!def) return { ok: false, message: '未知塔' };
  if (s.gold < def.cost) return { ok: false, message: `金币不够（需要 ${def.cost}）` };

  const trial = cloneGrid(s.grid);
  trial[y][x] = { type: CellType.Tower };
  if (!findPath(trial)) return { ok: false, message: '会堵死路径' };

  s.grid = trial;
  s.gold -= def.cost;
  s.towers.push({ id: s.nextId++, x, y, kind, level: 1, cooldown: 0 });
  s.path = findPath(s.grid);
  reRouteEnemies(s);
  return { ok: true, gold: s.gold };
}

/** 拆掉某格的地形/塔，返还 50% */
export function demolish(s: GameState, x: number, y: number): BuildResult {
  if (!inBounds(x, y)) return { ok: false, message: '超出地图' };
  const c = s.grid[y][x];

  // 塔
  const ti = s.towers.findIndex((t) => t.x === x && t.y === y);
  if (ti >= 0) {
    const t = s.towers[ti];
    const def = TOWER_BY_KIND.get(t.kind)!;
    let total = def.cost;
    for (let l = 1; l < t.level; l++) total += upgradeCost(t.kind, l);
    s.towers.splice(ti, 1);
    s.grid[y][x] = { type: CellType.Empty };
    s.gold += Math.floor(total * 0.5);
    s.path = findPath(s.grid);
    reRouteEnemies(s);
    return { ok: true, gold: s.gold };
  }

  if (c.type === CellType.Wall || c.type === CellType.Swamp || c.type === CellType.Portal) {
    const refund = Math.floor((c.spent ?? terrainCost(c.type)) * 0.5);
    const trial = cloneGrid(s.grid);
    trial[y][x] = { type: CellType.Empty };
    if (!findPath(trial)) return { ok: false, message: '拆除后会堵死？' };
    s.grid = trial;
    s.gold += refund;
    s.path = findPath(s.grid);
    reRouteEnemies(s);
    return { ok: true, gold: s.gold };
  }

  return { ok: false, message: '这里没有可拆的东西' };
}

/** 升级塔 */
export function upgradeTower(s: GameState, id: number): BuildResult {
  const t = s.towers.find((x) => x.id === id);
  if (!t) return { ok: false, message: '没有这座塔' };
  if (t.level >= 3) return { ok: false, message: '已经满级' };
  const cost = upgradeCost(t.kind, t.level);
  if (s.gold < cost) return { ok: false, message: `金币不够（需要 ${cost}）` };
  s.gold -= cost;
  t.level++;
  return { ok: true, gold: s.gold };
}

/**
 * 试算：放下去之后会不会堵死（用于悬停预览）
 */
export function wouldBlock(s: GameState, x: number, y: number, cell: CellType): boolean {
  if (!inBounds(x, y)) return true;
  const trial = cloneGrid(s.grid);
  trial[y][x] = { type: cell };
  return findPath(trial) === null;
}

// ---------------- 路径与怪物 ----------------

export function cellCenter(x: number, y: number): Pt {
  return { x: (x + 0.5) * CELL, y: (y + 0.5) * CELL };
}

/** 把格子路径转成按像素距离累计的路线 */
function routeFromPath(path: Pt[]): Pt[] {
  return path.map((p) => cellCenter(p.x, p.y));
}

/** 路径变了：让每只怪从当前位置重新寻路到 Base */
export function reRouteEnemies(s: GameState) {
  for (const e of s.enemies) {
    if (e.dead || e.leaked) continue;
    if (e.flying) continue;
    const fromCell = {
      x: Math.floor(e.px / CELL),
      y: Math.floor(e.py / CELL),
    };
    if (!inBounds(fromCell.x, fromCell.y)) continue;
    // 从怪物所在格重新找路
    const sub = findPath(s.grid, fromCell, findBase(s.grid));
    if (!sub) continue;
    e.route = routeFromPath(sub);
    e.progress = 0;
    // 让怪物先朝第一段的中心走（如果本身就在格子中心附近会自然衔接）
  }
}

/** 开始下一波 */
export function startWave(s: GameState) {
  if (s.phase !== 'idle') return;
  const def = WAVES[s.wave - 1];
  if (!def) return;
  s.phase = 'wave';
  s.spawnQueue = [];
  let t = 0;
  let maxT = 0;
  for (const entry of def.entries) {
    for (let i = 0; i < entry.count; i++) {
      const at = entry.delay + i * entry.interval;
      s.spawnQueue.push({ kind: entry.kind, at });
      if (at > maxT) maxT = at;
    }
  }
  s.spawnQueue.sort((a, b) => a.at - b.at);
  s.waveClearTimer = 0;
  s.waveLabel = def.boss ? 'BOSS 波' : def.elite ? '精英波' : '';
  s.waveStart = s.time;
  void t; void maxT;
  s.countdown = 0;
}

// ---------------- 主循环 ----------------

export function step(s: GameState, dt: number) {
  if (s.paused || s.phase === 'gameover' || s.phase === 'victory') return;
  s.time += dt;

  // toast 过期
  if (s.toast && s.time > s.toastUntil) s.toast = null;
  // 红闪衰减
  if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 2.5);
  // 怪物受击闪
  for (const e of s.enemies) if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 5);

  if (s.phase === 'idle') {
    s.countdown = Math.max(0, s.countdown - dt);
    if (s.countdown <= 0) startWave(s);
  } else if (s.phase === 'wave') {
    updateWave(s, dt);
  }

  updateEnemies(s, dt);
  updateTowers(s, dt);
  updateProjectiles(s, dt);
  updateEffects(s, dt);
  cleanup(s);
}

function updateWave(s: GameState, dt: number) {
  // 出怪
  const spawn = findSpawn(s.grid);
  const c = cellCenter(spawn.x, spawn.y);
  const remain: typeof s.spawnQueue = [];
  for (const q of s.spawnQueue) {
    if (q.at <= s.time - s.waveStart) {
      const e = makeEnemy(s.nextId++, q.kind, s.wave, c.x, c.y);
      const routed = findPath(s.grid, spawn, findBase(s.grid));
      if (routed) e.route = routeFromPath(routed);
      s.enemies.push(e);
      s.spawned++;
    } else {
      remain.push(q);
    }
  }
  s.spawnQueue = remain;

  // 本波出完且场上没怪 → 进入下一波间隔
  const def = WAVES[s.wave - 1];
  const total = def ? waveTotal(def) : 0;
  const alive = s.enemies.filter((e) => !e.dead && !e.leaked).length;
  if (s.spawned >= total && alive === 0) {
    s.waveClearTimer += dt;
    if (s.waveClearTimer > 0.8) {
      s.gold += 50;   // 每波通关奖励
      if (s.wave >= WAVES.length) {
        s.phase = 'victory';
      } else {
        s.wave += 1;
        s.phase = 'idle';
        s.countdown = 20;
        s.spawned = 0;
      }
    }
  }
}



function updateEnemies(s: GameState, dt: number) {
  const base = cellCenter(findBase(s.grid).x, findBase(s.grid).y);

  for (const e of s.enemies) {
    if (e.dead || e.leaked) continue;

    // 毒性
    if (e.poisonUntil > s.time) {
      e.hp -= e.poisonDps * dt;
    }
    // 减速恢复
    if (e.slowUntil <= s.time) e.slowFactor = 1;
    // 传送门冷却
    if (e.portalCd > 0) e.portalCd -= dt;

    if (e.hp <= 0) { killEnemy(s, e); continue; }

    if (e.portalCd <= 0 && !e.flying) {
      const cx = Math.floor(e.px / CELL);
      const cy = Math.floor(e.py / CELL);
      const tick1 = s.grid[cy]?.[cx];
      if (tick1 && tick1.type === CellType.Portal && tick1.portalGroup != null) {
        const list = portalPairs(s.grid).get(tick1.portalGroup) || [];
        const other = list.find((p) => p.x !== cx || p.y !== cy);
        if (other) {
          const tc = cellCenter(other.x, other.y);
          e.px = tc.x;
          e.py = tc.y;
          e.portalCd = 0.2;
          const sub = findPath(s.grid, other, findBase(s.grid));
          if (sub) { e.route = routeFromPath(sub); e.progress = 0; }
          continue;
        }
      }
    }

    // 飞行：直线飞向基地
    if (e.flying) {
      const dx = base.x - e.px;
      const dy = base.y - e.py;
      const dist = Math.hypot(dx, dy);
      const stepPx = e.speed * CELL * e.slowFactor * dt;
      if (dist <= stepPx) {
        e.px = base.x; e.py = base.y;
        e.leaked = true;
        onLeak(s);
        continue;
      }
      e.px += (dx / dist) * stepPx;
      e.py += (dy / dist) * stepPx;
      e.progress += stepPx;
      continue;
    }

    // 沿路径走
    if (!e.route.length) {
      const sub = findPath(s.grid, { x: Math.floor(e.px / CELL), y: Math.floor(e.py / CELL) }, findBase(s.grid));
      if (sub) e.route = routeFromPath(sub);
      if (!e.route.length) continue;
    }
    let move = e.speed * CELL * e.slowFactor * dt;
    while (move > 0 && e.route.length > 0) {
      const tgt = e.route[0];
      const dx = tgt.x - e.px;
      const dy = tgt.y - e.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= move) {
        e.px = tgt.x;
        e.py = tgt.y;
        e.progress += dist;
        e.route.shift();
        move -= dist;
      } else {
        e.px += (dx / dist) * move;
        e.py += (dy / dist) * move;
        e.progress += move;
        move = 0;
      }
    }
    // 走到终点
    if (Math.hypot(base.x - e.px, base.y - e.py) < 8) {
      e.leaked = true;
      onLeak(s);
    }
  }
}

function onLeak(s: GameState) {
  s.lives -= 1;
  s.flash = 1;
  if (s.lives <= 0) {
    s.lives = 0;
    s.phase = 'gameover';
  }
}

function killEnemy(s: GameState, e: Enemy) {
  if (e.dead) return;
  e.dead = true;
  const def = ENEMY_BY_KIND.get(e.kind)!;
  s.gold += def.gold;

  // 分裂怪：死亡分裂 2 个半血小兵
  if (e.kind === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const child = makeEnemy(s.nextId++, 'grunt', s.wave, e.px + (i === 0 ? -10 : 10), e.py);
      const gdef = ENEMY_BY_KIND.get('grunt')!;
      child.hp = Math.round(gdef.hp * Math.pow(1.1, s.wave - 1) * 0.5);
      child.maxHp = child.hp;
      child.route = [];
      const sub = findPath(s.grid, { x: Math.floor(e.px / CELL), y: Math.floor(e.py / CELL) }, findBase(s.grid));
      if (sub) child.route = routeFromPath(sub);
      child.speed = gdef.speed;
      s.enemies.push(child);
    }
  }

  // BOSS 死亡即胜利
  if (e.kind === 'boss') {
    addEffect(s, e.px, e.py, '#fbbf24', 90);
  }
}

function updateTowers(s: GameState, dt: number) {
  for (const t of s.towers) {
    t.cooldown = Math.max(0, t.cooldown - dt);
    if (t.cooldown > 0) continue;
    const def = TOWER_BY_KIND.get(t.kind)!;
    const range = towerRangeAt(t.kind, t.level);
    const target = pickTarget(s.enemies, t.x, t.y, range);
    if (!target) continue;
    t.cooldown = 1 / def.rate;

    const dmg = towerDamageAt(t.kind, t.level);
    const cx = (t.x + 0.5) * CELL;
    const cy = (t.y + 0.5) * CELL;

    // 弹道
    s.projectiles.push({
      id: s.nextId++, x: cx, y: cy, tx: target.px, ty: target.py,
      t: 0, speed: 6, color: def.color,
    });

    // 立即结算伤害（视觉上弹道飞过去只是动画）
    applyDamage(s, target, dmg, def);

    if (def.splash > 0) {
      const r = def.splash * CELL;
      for (const o of s.enemies) {
        if (o === target || o.dead || o.leaked) continue;
        if (Math.hypot(o.px - target.px, o.py - target.py) <= r) {
          applyDamage(s, o, dmg * 0.6, def);
        }
      }
      addEffect(s, target.px, target.py, def.color, r);
    }
  }
}

function applyDamage(s: GameState, e: Enemy, raw: number, def: { slow: number; slowDur: number; poison: number; poisonDur: number; color: string }) {
  if (e.dead || e.leaked) return;
  let dmg = raw;
  // 护甲只减物理（箭塔、炮塔算物理；冰、毒算魔法）
  if (def.color === '#38bdf8' || def.color === '#fb923c') {
    dmg *= (1 - e.armor);
  }
  e.hp -= dmg;
  e.flash = 1;

  if (def.slow > 0) {
    e.slowFactor = Math.min(e.slowFactor, 1 - def.slow);
    e.slowUntil = s.time + def.slowDur;
  }
  if (def.poison > 0) {
    e.poisonDps = def.poison;
    e.poisonUntil = s.time + def.poisonDur;
  }
  if (e.hp <= 0) killEnemy(s, e);
}

function updateProjectiles(s: GameState, dt: number) {
  const alive: Projectile[] = [];
  for (const p of s.projectiles) {
    p.t += p.speed * dt;
    if (p.t < 1) alive.push(p);
  }
  s.projectiles = alive;
}

function addEffect(s: GameState, x: number, y: number, color: string, maxR: number) {
  s.effects.push({ id: s.nextId++, x, y, r: 4, maxR, t: 0, color });
}

function updateEffects(s: GameState, dt: number) {
  const alive: Effect[] = [];
  for (const e of s.effects) {
    e.t += dt * 3;
    e.r = 4 + (e.maxR - 4) * Math.min(1, e.t);
    if (e.t < 1) alive.push(e);
  }
  s.effects = alive;
}

function cleanup(s: GameState) {
  if (s.enemies.some((e) => e.dead || e.leaked)) {
    s.enemies = s.enemies.filter((e) => !e.dead && !e.leaked);
  }
}

// ---------------- 辅助 ----------------

/** 当前波剩余出怪数 */
export function remainingSpawns(s: GameState): number {
  return s.spawnQueue.length;
}

/** 场上怪物数 */
export function aliveCount(s: GameState): number {
  return s.enemies.filter((e) => !e.dead && !e.leaked).length;
}

export { TICK };
