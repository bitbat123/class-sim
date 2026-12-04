// A* 寻路：4 邻接，代价 1（普通）/ 2（沼泽），墙与塔不可通行。
// 返回从起点到终点的格子序列（含起点），无路时返回 null。
import { COLS, ROWS, CellType, type Pt } from './types';
import { costOf, findBase, inBounds, type Grid } from './grid';

interface Node {
  x: number;
  y: number;
  g: number;
  f: number;
}

const DIRS = [
  [0, -1], [1, 0], [0, 1], [-1, 0],
];

/** 曼哈顿距离估算 */
function h(x: number, y: number, tx: number, ty: number) {
  return Math.abs(x - tx) + Math.abs(y - ty);
}

/**
 * @param g 网格
 * @param from 起点（含）；不传则用 Spawn
 * @param to 终点（含）；不传则用 Base
 */
export function findPath(g: Grid, from?: Pt, to?: Pt): Pt[] | null {
  const start = from || findSpawnPt(g);
  const goal = to || findBase(g);
  if (!start || !goal) return null;
  if (start.x === goal.x && start.y === goal.y) return [start];

  // 用 Map 存 open/closed，避免 20×12 分配大数组
  const open = new Map<string, Node>();
  const gScore = new Map<string, number>();
  const cameFrom = new Map<string, string>();
  const closed = new Set<string>();

  const k = (x: number, y: number) => `${x},${y}`;
  const startKey = k(start.x, start.y);
  gScore.set(startKey, 0);
  open.set(startKey, { x: start.x, y: start.y, g: 0, f: h(start.x, start.y, goal.x, goal.y) });

  let guard = 0;
  while (open.size > 0) {
    if (++guard > 4000) break;

    // 取 f 最小的
    let bestKey: string | null = null;
    let best: Node | null = null;
    for (const [kk, n] of open) {
      if (!best || n.f < best.f) { best = n; bestKey = kk; }
    }
    if (!best || !bestKey) break;

    open.delete(bestKey);
    if (best.x === goal.x && best.y === goal.y) {
      return rebuild(cameFrom, bestKey, start);
    }
    closed.add(bestKey);

    for (const [dx, dy] of DIRS) {
      const nx = best.x + dx;
      const ny = best.y + dy;
      if (!inBounds(nx, ny)) continue;
      const nk = k(nx, ny);
      if (closed.has(nk)) continue;

      const step = costOf(g, nx, ny);
      if (!isFinite(step)) continue;

      const tentative = best.g + step;
      const known = gScore.get(nk);
      if (known !== undefined && tentative >= known) continue;

      gScore.set(nk, tentative);
      cameFrom.set(nk, bestKey);
      open.set(nk, {
        x: nx, y: ny, g: tentative,
        f: tentative + h(nx, ny, goal.x, goal.y),
      });
    }
  }
  return null;
}

function rebuild(cameFrom: Map<string, string>, endKey: string, start: Pt): Pt[] {
  const out: Pt[] = [];
  let cur: string | undefined = endKey;
  let guard = 0;
  while (cur && guard++ < 1000) {
    const [xs, ys] = cur.split(',');
    out.push({ x: Number(xs), y: Number(ys) });
    cur = cameFrom.get(cur);
  }
  out.reverse();
  return out;
}

function findSpawnPt(g: Grid): Pt | null {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (g[y][x].type === CellType.Spawn) return { x, y };
    }
  }
  return null;
}

/** 判断放了这个之后是否仍然连通 */
export function stillConnected(g: Grid): boolean {
  return findPath(g) !== null;
}
