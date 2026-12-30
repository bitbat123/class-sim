// 游戏主循环：纯逻辑，不依赖 React。
// 所有时间单位统一用「秒」；外部每帧调用 step(dt)。
import {
  CELL, CellType, TICK,
  type Beam, type Enemy, type Effect, type Phase, type Projectile, type Pt,
  type Tower, type TowerKind,
} from './types';
import {
  cloneGrid, findBase, findSpawn, inBounds, portalPairs, type Grid,
} from './grid';
import { findPath } from './pathfinding';
import { TERRAIN_BY_CELL, speedFactorOf, terrainCost } from './terrain';
import {
  TOWER_BY_KIND, pickAllInRange, pickTarget, towerDamageAt, towerPoisonAt,
  towerRangeAt, towerSlowAt, upgradeCost,
} from './towers';
import { ENEMY_BY_KIND, makeEnemy, hpScale } from './enemies';
import { LEVEL_BY_ID, DEFAULT_LEVEL, type LevelDef } from './levels';
import { waveForLevel, WAVES } from './waves';

export interface GameState {
  level: LevelDef;
  grid: Grid;
  towers: Tower[];
  enemies: Enemy[];
  projectiles: Projectile[];
  effects: Effect[];
  beams: Beam[];
  path: Pt[] | null;
  gold: number;
  lives: number;
  maxLives: number;
  wave: number;
  totalWaves: number;
  phase: Phase;
  paused: boolean;
  /** 游戏速度倍率 1 / 2 / 3 */
  speed: number;
  countdown: number;
  spawnQueue: { kind: Enemy['kind']; at: number }[];
  spawned: number;
  waveClearTimer: number;
  flash: number;
  toast: string | null;
  toastUntil: number;
  time: number;
  nextId: number;
  nextPortalGroup: number;
  waveLabel: string;
  waveStart: number;
  /** 统计 */
  stats: {
    kills: number;
    leaked: number;
    goldEarned: number;
    damageDealt: number;
  };
}

export function createGame(levelId?: string): GameState {
  const level = (levelId && LEVEL_BY_ID.get(levelId)) || DEFAULT_LEVEL;
  const grid = level.build();
  return {
    level,
    grid,
    towers: [],
    enemies: [],
    projectiles: [],
    effects: [],
    beams: [],
    path: findPath(grid),
    gold: level.gold,
    lives: level.lives,
    maxLives: level.lives,
    wave: 1,
    totalWaves: level.waves,
    phase: 'idle',
    paused: true,
    speed: 1,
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
    stats: { kills: 0, leaked: 0, goldEarned: 0, damageDealt: 0 },
  };
}

// ---------------- 建造 ----------------

export interface BuildResult {
  ok: boolean;
  message?: string;
  gold?: number;
}

/** 当前波次的定义 */
function currentWaveDef(s: GameState) {
  return waveForLevel(s.totalWaves, s.wave);
}

/** 能量节点给某座塔的伤害加成 */
export function nodeBonus(s: GameState, t: Tower): number {
  let bonus = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const x = t.x + dx;
      const y = t.y + dy;
      if (!inBounds(x, y)) continue;
      if (s.grid[y][x].type === CellType.Node) bonus += 0.2;
    }
  }
  return bonus;
}

/** 增幅塔对某座塔的加成 */
export function auraBonus(s: GameState, t: Tower): number {
  let bonus = 0;
  for (const a of s.towers) {
    if (a.kind !== 'aura') continue;
    const def = TOWER_BY_KIND.get('aura')!;
    const r = towerRangeAt('aura', a.level) * CELL;
    const dx = (a.x + 0.5) * CELL - (t.x + 0.5) * CELL;
    const dy = (a.y + 0.5) * CELL - (t.y + 0.5) * CELL;
    if (dx * dx + dy * dy <= r * r) bonus += def.auraBoost ?? 0.35;
  }
  return bonus;
}

/** 塔的最终伤害（含所有加成） */
export function effectiveDamage(s: GameState, t: Tower): number {
  return towerDamageAt(t.kind, t.level) * (1 + nodeBonus(s, t) + auraBonus(s, t));
}

/** 升级费（节点减 15%） */
export function effectiveUpgradeCost(s: GameState, t: Tower): number {
  const base = upgradeCost(t.kind, t.level);
  return Math.round(base * (1 - Math.min(0.45, nodeBonus(s, t) * 0.75)));
}

/** 放置地形 */
export function placeTerrain(s: GameState, x: number, y: number, cell: CellType): BuildResult {
  if (!inBounds(x, y)) return { ok: false, message: '超出地图' };
  const target = s.grid[y][x];
  if (target.type !== CellType.Empty && target.type !== CellType.Swamp) {
    return { ok: false, message: '这里不能建造' };
  }
  const def = TERRAIN_BY_CELL.get(cell);
  if (!def) return { ok: false, message: '未知地形' };
  if (s.gold < def.cost) return { ok: false, message: `金币不够（需要 ${def.cost}）` };

  if (cell === CellType.Portal) return placePortal(s, x, y, def.cost);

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
  let openGroup: number | null = null;
  for (const [gid, list] of pairs) {
    if (list.length === 1) { openGroup = gid; break; }
  }
  const all: { x: number; y: number }[] = [];
  for (const [, list] of pairs) for (const p of list) all.push(p);
  if (all.length >= 3) {
    const oldest = all[0];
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
  // 进阶塔解锁检查
  const t2Index = ['laser', 'chain', 'missile', 'aura', 'lava', 'glacier'].indexOf(kind);
  if (t2Index >= 0 && t2Index >= s.level.unlockedT2) {
    return { ok: false, message: '这座塔在本关还没解锁' };
  }
  if (s.gold < def.cost) return { ok: false, message: `金币不够（需要 ${def.cost}）` };

  const trial = cloneGrid(s.grid);
  trial[y][x] = { type: CellType.Tower };
  if (!findPath(trial)) return { ok: false, message: '会堵死路径' };

  s.grid = trial;
  s.gold -= def.cost;
  s.towers.push({
    id: s.nextId++, x, y, kind, level: 1, cooldown: 0, dealt: 0, kills: 0, firePulse: 0,
  });
  s.path = findPath(s.grid);
  reRouteEnemies(s);
  return { ok: true, gold: s.gold };
}

/** 拆掉某格的地形/塔，返还 50% */
export function demolish(s: GameState, x: number, y: number): BuildResult {
  if (!inBounds(x, y)) return { ok: false, message: '超出地图' };
  const c = s.grid[y][x];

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

  if (c.type !== CellType.Empty && c.type !== CellType.Spawn && c.type !== CellType.Base
      && c.type !== CellType.Path) {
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
  if (t.kind === 'aura') {
    // 增幅塔也能升级，提升光环强度
  }
  if (t.level >= 3) return { ok: false, message: '已经满级' };
  const cost = effectiveUpgradeCost(s, t);
  if (s.gold < cost) return { ok: false, message: `金币不够（需要 ${cost}）` };
  s.gold -= cost;
  t.level++;
  return { ok: true, gold: s.gold };
}

/** 试算：放下去之后会不会堵死 */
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

function routeFromPath(path: Pt[]): Pt[] {
  return path.map((p) => cellCenter(p.x, p.y));
}

/** 路径变了：让每只怪从当前位置重新寻路到 Base */
export function reRouteEnemies(s: GameState) {
  for (const e of s.enemies) {
    if (e.dead || e.leaked || e.flying) continue;
    const from = { x: Math.floor(e.px / CELL), y: Math.floor(e.py / CELL) };
    if (!inBounds(from.x, from.y)) continue;
    const sub = findPath(s.grid, from, findBase(s.grid));
    if (!sub) continue;
    e.route = routeFromPath(sub);
    e.progress = 0;
  }
}

/** 开始下一波 */
export function startWave(s: GameState) {
  if (s.phase !== 'idle') return;
  const def = currentWaveDef(s);
  if (!def) return;
  s.phase = 'wave';
  s.spawnQueue = [];
  for (const entry of def.entries) {
    for (let i = 0; i < entry.count; i++) {
      s.spawnQueue.push({ kind: entry.kind, at: entry.delay + i * entry.interval });
    }
  }
  s.spawnQueue.sort((a, b) => a.at - b.at);
  s.waveClearTimer = 0;
  s.waveLabel = def.boss ? 'BOSS 波' : def.elite ? '精英波' : '';
  s.waveStart = s.time;
  s.countdown = 0;
}

// ---------------- 主循环 ----------------

export function step(s: GameState, dt: number) {
  if (s.paused || s.phase === 'gameover' || s.phase === 'victory') return;
  s.time += dt;

  if (s.toast && s.time > s.toastUntil) s.toast = null;
  if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 2.5);
  for (const e of s.enemies) {
    if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 5);
    if (e.squash > 0) e.squash = Math.max(0, e.squash - dt * 6);
    if (e.portalCd > 0) e.portalCd = Math.max(0, e.portalCd - dt);
  }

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
  updateBeams(s, dt);
  cleanup(s);
}

function updateWave(s: GameState, dt: number) {
  const spawn = findSpawn(s.grid);
  const c = cellCenter(spawn.x, spawn.y);
  const remain: typeof s.spawnQueue = [];
  for (const q of s.spawnQueue) {
    if (q.at <= s.time - s.waveStart) {
      const e = makeEnemy(s.nextId++, q.kind, s.wave, c.x, c.y, s.totalWaves);
      const routed = findPath(s.grid, spawn, findBase(s.grid));
      if (routed) e.route = routeFromPath(routed);
      s.enemies.push(e);
      s.spawned++;
    } else {
      remain.push(q);
    }
  }
  s.spawnQueue = remain;

  const def = currentWaveDef(s);
  const total = def ? def.entries.reduce((a, e) => a + e.count, 0) : 0;
  const alive = s.enemies.filter((e) => !e.dead && !e.leaked).length;
  if (s.spawned >= total && alive === 0) {
    s.waveClearTimer += dt;
    if (s.waveClearTimer > 0.8) {
      s.gold += 50;
      s.stats.goldEarned += 50;
      if (s.wave >= s.totalWaves) {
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

    if (e.poisonUntil > s.time) e.hp -= e.poisonDps * dt;
    if (e.slowUntil <= s.time) e.slowFactor = 1;
    if (e.portalCd > 0) e.portalCd -= dt;

    // 治疗者
    if (e.healCd && e.healAmount) {
      e.healCd -= dt;
      if (e.healCd <= 0) {
        e.healCd = ENEMY_BY_KIND.get(e.kind)!.healCd!;
        const r = 2 * CELL;
        for (const o of s.enemies) {
          if (o === e || o.dead || o.leaked) continue;
          if (Math.hypot(o.px - e.px, o.py - e.py) <= r) {
            o.hp = Math.min(o.maxHp, o.hp + e.healAmount);
          }
        }
        addEffect(s, e.px, e.py, '#4ade80', 2 * CELL);
      }
    }

    if (e.hp <= 0) { killEnemy(s, e); continue; }

    // ---- 尖刺 / 传送门（飞行单位不受影响）----
    if (!e.flying) {
      const cx = Math.floor(e.px / CELL);
      const cy = Math.floor(e.py / CELL);
      const cell = s.grid[cy]?.[cx];
      const key = `${cx},${cy}`;

      if (e.spikeCd > 0) e.spikeCd -= dt;

      // 尖刺：每 0.45 秒扎一次，真实伤害（无视护甲与护盾）
      if (cell && cell.type === CellType.Spike && e.spikeCd <= 0) {
        e.spikeCd = 0.45;
        e.hp -= 15;
        e.flash = 1;
        e.squash = 1;
        s.stats.damageDealt += 15;
        addEffect(s, e.px, e.py, '#fca5a5', CELL * 0.55);
        if (e.hp <= 0) { killEnemy(s, e); continue; }
      }

      // 传送门：刚从这格传出来就不触发，等离开后再生效（避免来回弹）
      if (cell && cell.type === CellType.Portal && cell.portalGroup != null) {
        if (e.portalFrom !== key) {
          const list = portalPairs(s.grid).get(cell.portalGroup) || [];
          const other = list.find((p) => p.x !== cx || p.y !== cy);
          if (other) {
            const tc = cellCenter(other.x, other.y);
            e.px = tc.x;
            e.py = tc.y;
            e.portalFrom = `${other.x},${other.y}`;
            e.portalCd = 0.35;
            addEffect(s, e.px, e.py, '#c4b5fd', CELL * 0.9);
            const sub = findPath(s.grid, other, findBase(s.grid));
            e.route = sub ? routeFromPath(sub) : [];
            e.progress = 0;
            continue;
          }
        }
      } else if (e.portalFrom && e.portalFrom !== key) {
        // 离开出口格，允许再次传送
        e.portalFrom = undefined;
      }
    }

    // 地形速度影响
    let terrainFactor = 1;
    if (!e.flying) {
      const cx = Math.floor(e.px / CELL);
      const cy = Math.floor(e.py / CELL);
      const cell = s.grid[cy]?.[cx];
      if (cell) terrainFactor = speedFactorOf(cell.type);
    }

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

    if (!e.route.length) {
      const from = { x: Math.floor(e.px / CELL), y: Math.floor(e.py / CELL) };
      const sub = findPath(s.grid, from, findBase(s.grid));
      if (sub && sub.length > 1) {
        e.route = routeFromPath(sub);
        e.progress = 0;
      }
      // 兜底：实在没路就直冲基地，避免原地卡死
      if (!e.route.length) e.route = [{ x: base.x, y: base.y }];
    }
    let move = e.speed * CELL * e.slowFactor * terrainFactor * dt;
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
    if (Math.hypot(base.x - e.px, base.y - e.py) < 8) {
      e.leaked = true;
      onLeak(s);
    }
  }
}

function onLeak(s: GameState) {
  s.lives -= 1;
  s.stats.leaked += 1;
  s.flash = 1;
  if (s.lives <= 0) {
    s.lives = 0;
    s.phase = 'gameover';
  }
}

function killEnemy(s: GameState, e: Enemy) {
  if (e.dead) return;
  e.dead = true;
  s.stats.kills += 1;
  const def = ENEMY_BY_KIND.get(e.kind)!;
  s.gold += def.gold;
  s.stats.goldEarned += def.gold;

  if (e.kind === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const child = makeEnemy(s.nextId++, 'grunt', s.wave, e.px + (i === 0 ? -10 : 10), e.py, s.totalWaves);
      const gdef = ENEMY_BY_KIND.get('grunt')!;
      child.hp = Math.round(gdef.hp * hpScale(s.wave, s.totalWaves) * 0.5);
      child.maxHp = child.hp;
      child.route = [];
      const sub = findPath(s.grid, { x: Math.floor(e.px / CELL), y: Math.floor(e.py / CELL) }, findBase(s.grid));
      if (sub) child.route = routeFromPath(sub);
      s.enemies.push(child);
    }
  }

  if (e.kind === 'boss') addEffect(s, e.px, e.py, '#fbbf24', 90);
}

function updateTowers(s: GameState, dt: number) {
  for (const t of s.towers) {
    const def = TOWER_BY_KIND.get(t.kind)!;
    if (t.kind === 'aura') { t.cooldown = 0; continue; }

    t.cooldown = Math.max(0, t.cooldown - dt);
    t.firing = false;
    t.beamTo = null;
    if (t.firePulse && t.firePulse > 0) t.firePulse = Math.max(0, t.firePulse - dt * 4);
    if (t.cooldown > 0) continue;

    const range = towerRangeAt(t.kind, t.level);
    const target = pickTarget(s.enemies, t.x, t.y, range);
    if (!target) continue;
    t.cooldown = 1 / def.rate;
    t.firing = true;
    t.firePulse = 1;

    const dmg = effectiveDamage(s, t);
    const cx = (t.x + 0.5) * CELL;
    const cy = (t.y + 0.5) * CELL;

    // ---- 特殊塔 ----
    if (def.special === 'laser') {
      t.beamTo = { x: target.px, y: target.py };
      s.beams.push({
        id: s.nextId++, x1: cx, y1: cy, x2: target.px, y2: target.py,
        color: def.color, t: 1, width: 3,
      });
      damageEnemy(s, target, dmg, def, t);
      continue;
    }
    if (def.special === 'chain') {
      // 闪电连锁 3 个目标
      const hits: Enemy[] = [target];
      let cur = target;
      for (let i = 0; i < 2; i++) {
        let next: Enemy | null = null;
        let bestD = 2.5 * CELL;
        for (const o of s.enemies) {
          if (o.dead || o.leaked || hits.includes(o)) continue;
          const d = Math.hypot(o.px - cur.px, o.py - cur.py);
          if (d < bestD) { bestD = d; next = o; }
        }
        if (!next) break;
        hits.push(next);
        cur = next;
      }
      let prevX = cx;
      let prevY = cy;
      hits.forEach((h, i) => {
        const jitter: Pt[] = [];
        const segs = 4;
        for (let k = 1; k < segs; k++) {
          const f = k / segs;
          jitter.push({
            x: prevX + (h.px - prevX) * f + (Math.random() - 0.5) * 10,
            y: prevY + (h.py - prevY) * f + (Math.random() - 0.5) * 10,
          });
        }
        s.beams.push({
          id: s.nextId++, x1: prevX, y1: prevY, x2: h.px, y2: h.py,
          color: def.color, t: 1, width: 2.5 - i * 0.5, jitter,
        });
        damageEnemy(s, h, dmg * Math.pow(0.75, i), def, t);
        prevX = h.px;
        prevY = h.py;
      });
      continue;
    }
    if (def.special === 'missile') {
      s.projectiles.push({
        id: s.nextId++, x: cx, y: cy, tx: target.px, ty: target.py,
        t: 0, speed: 2.2, color: def.color, homing: true, targetId: target.id, size: 4,
      });
      continue;
    }
    if (def.special === 'glacier' || def.special === 'lava') {
      // 范围伤害 + 减速/灼烧
      const inRange = pickAllInRange(s.enemies, target.px / CELL - 0.5, target.py / CELL - 0.5, def.range);
      addEffect(s, target.px, target.py, def.color, def.range * CELL * 0.8);
      for (const o of inRange) {
        const dist = Math.hypot(o.px - target.px, o.py - target.py);
        if (dist > def.range * CELL * 0.8) continue;
        damageEnemy(s, o, dmg, def, t);
      }
      damageEnemy(s, target, dmg, def, t);
      continue;
    }

    // ---- 普通塔（箭 / 炮 / 冰 / 毒）----
    s.projectiles.push({
      id: s.nextId++, x: cx, y: cy, tx: target.px, ty: target.py,
      t: 0, speed: 6, color: def.color, targetId: target.id,
    });

    damageEnemy(s, target, dmg, def, t);

    if (def.splash > 0) {
      const r = def.splash * CELL;
      for (const o of s.enemies) {
        if (o === target || o.dead || o.leaked) continue;
        if (Math.hypot(o.px - target.px, o.py - target.py) <= r) {
          damageEnemy(s, o, dmg * 0.6, def, t);
        }
      }
      addEffect(s, target.px, target.py, def.color, r);
    }
  }
}

function damageEnemy(
  s: GameState, e: Enemy, raw: number,
  def: { damageType: 'physical' | 'magic'; slow: number; slowDur: number; poison: number; poisonDur: number; kind: TowerKind },
  src: Tower,
) {
  if (e.dead || e.leaked) return;
  let dmg = raw;
  if (def.damageType === 'physical') dmg *= (1 - e.armor);

  // 先扣护盾
  if (e.shield > 0) {
    const absorbed = Math.min(e.shield, dmg);
    e.shield -= absorbed;
    dmg -= absorbed;
  }
  e.hp -= dmg;
  e.flash = 1;
  src.dealt += dmg;
  s.stats.damageDealt += dmg;

  if (def.slow > 0) {
    e.slowFactor = Math.min(e.slowFactor, 1 - def.slow);
    e.slowUntil = s.time + def.slowDur;
  }
  if (def.poison > 0) {
    e.poisonDps = Math.max(e.poisonDps, def.poison);
    e.poisonUntil = s.time + def.poisonDur;
  }
  if (e.hp <= 0) {
    src.kills += 1;
    killEnemy(s, e);
  }
}

function updateProjectiles(s: GameState, dt: number) {
  const alive: Projectile[] = [];
  for (const p of s.projectiles) {
    if (p.homing && p.targetId != null) {
      const tgt = s.enemies.find((e) => e.id === p.targetId && !e.dead && !e.leaked);
      if (tgt) { p.tx = tgt.px; p.ty = tgt.py; }
    }
    p.t += p.speed * dt;
    if (p.t < 1) alive.push(p);
    else if (p.homing) {
      // 到达目标：范围爆炸
      const def = TOWER_BY_KIND.get('missile');
      if (def) {
        const r = def.splash * CELL;
        addEffect(s, p.tx, p.ty, def.color, r);
        for (const o of s.enemies) {
          if (o.dead || o.leaked) continue;
          if (Math.hypot(o.px - p.tx, o.py - p.ty) <= r) {
            let dmg = def.damage * (1 - o.armor);
            if (o.shield > 0) {
              const ab = Math.min(o.shield, dmg);
              o.shield -= ab; dmg -= ab;
            }
            o.hp -= dmg;
            o.flash = 1;
            s.stats.damageDealt += dmg;
            if (o.hp <= 0) killEnemy(s, o);
          }
        }
      }
    }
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

function updateBeams(s: GameState, dt: number) {
  const alive: Beam[] = [];
  for (const b of s.beams) {
    b.t -= dt * 6;
    if (b.t > 0) alive.push(b);
  }
  s.beams = alive;
}

function cleanup(s: GameState) {
  if (s.enemies.some((e) => e.dead || e.leaked)) {
    s.enemies = s.enemies.filter((e) => !e.dead && !e.leaked);
  }
}

export function remainingSpawns(s: GameState): number {
  return s.spawnQueue.length;
}

export function aliveCount(s: GameState): number {
  return s.enemies.filter((e) => !e.dead && !e.leaked).length;
}

export { TICK, WAVES };
