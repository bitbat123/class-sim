// 一次性脚本：把 seedProblems.ts 里每道题的测试点扩充到 12-20 个
// 用法：node scripts/expand-tests.mjs
import fs from 'node:fs';
import path from 'node:path';

const FILE = path.resolve('src/seedProblems.ts');
const src = fs.readFileSync(FILE, 'utf8');

/** 简单确定性随机，保证每次生成一致 */
function makeRng(seed0) {
  let s = seed0 >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const ri = (rng, lo, hi) => Math.floor(rng() * (hi - lo + 1)) + lo;

/** 每道题的额外测试点生成器：slug → (rng) => {input, output} */
const GEN = {
  'a-plus-b': (rng) => {
    const k = ri(rng, 0, 9);
    const ranges = [
      [1, 100], [1, 1000], [1, 100000], [1, 1000000000],
      [-100, 100], [-1000, 1000], [-1000000, 1000000], [-1000000000, 1000000000],
    ];
    const [lo, hi] = ranges[k % ranges.length];
    const a = ri(rng, lo, hi);
    const b = ri(rng, lo, hi);
    return { input: `${a} ${b}\n`, output: `${a + b}\n` };
  },
  'max-of-three': (rng) => {
    const ranges = [[-10, 10], [0, 100], [-1000, 1000], [-1000000000, 1000000000]];
    const [lo, hi] = ranges[ri(rng, 0, ranges.length - 1)];
    const a = ri(rng, lo, hi), b = ri(rng, lo, hi), c = ri(rng, lo, hi);
    return { input: `${a} ${b} ${c}\n`, output: `${Math.max(a, b, c)}\n` };
  },
  'sum-1-to-n': (rng) => {
    const ns = [2, 3, 5, 17, 99, 1001, 12345, 999999, 12345678, 987654321];
    const n = ns[ri(rng, 0, ns.length - 1)];
    return { input: `${n}\n`, output: `${(BigInt(n) * BigInt(n + 1)) / 2n}\n` };
  },
  'even-count': (rng) => {
    const n = ri(rng, 1, 60);
    const vals = [];
    let cnt = 0;
    for (let i = 0; i < n; i++) {
      const v = ri(rng, -1000, 1000);
      vals.push(v);
      if (v % 2 === 0) cnt++;
    }
    return { input: `${n}\n${vals.join(' ')}\n`, output: `${cnt}\n` };
  },
  'reverse-number': (rng) => {
    const kinds = [
      () => ri(rng, 0, 9),
      () => ri(rng, 10, 99),
      () => ri(rng, 100, 999),
      () => ri(rng, 1000, 99999),
      () => ri(rng, 100000, 1000000000),
      () => ri(rng, 1, 999) * 10,
    ];
    const n = kinds[ri(rng, 0, kinds.length - 1)]();
    const rev = parseInt(String(n).split('').reverse().join(''), 10) || 0;
    return { input: `${n}\n`, output: `${rev}\n` };
  },
  'bmi-judge': (rng) => {
    // 覆盖三个分支
    const kind = ri(rng, 0, 2);
    let m, h;
    if (kind === 0) { h = 1.5 + rng() * 0.6; m = 40 + rng() * 20; }        // 过轻
    else if (kind === 1) { h = 1.5 + rng() * 0.6; m = 21 * h * h + rng(); } // 正常
    else { h = 1.5 + rng() * 0.6; m = 26 * h * h + rng() * 40; }            // 肥胖
    const bmi = m / (h * h);
    let out;
    if (bmi < 18.5) out = 'Underweight\n';
    else if (bmi < 24) out = 'Normal\n';
    else out = `${Number(bmi.toPrecision(6))}\nOverweight\n`;
    const fmt = (x) => (Math.round(x * 100) / 100).toString();
    return { input: `${fmt(m)} ${fmt(h)}\n`, output: out };
  },
  'array-sum': (rng) => {
    const n = ri(rng, 1, 40);
    const vals = [];
    let sum = 0;
    let mx = -Infinity;
    for (let i = 0; i < n; i++) {
      const v = ri(rng, -1000000000, 1000000000);
      vals.push(v);
      sum += v;
      if (v > mx) mx = v;
    }
    return { input: `${n}\n${vals.join(' ')}\n`, output: `${sum} ${mx}\n` };
  },
  'prime-check': (rng) => {
    const pool = [
      3, 5, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97,
      101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151, 157, 163, 167, 173, 179, 181,
      191, 193, 197, 199, 211, 223, 227, 229, 233, 239, 241, 251, 257, 263, 269, 271, 277,
      281, 283, 293, 307, 311, 313, 317, 331, 337, 347, 349, 353, 359, 367, 373, 379, 383,
      389, 397, 401, 409, 419, 421, 431, 433, 439, 443, 449, 457, 461, 463, 467, 479, 487,
      491, 499, 503, 509, 521, 523, 541, 547, 557, 563, 569, 571, 577, 587, 593, 599, 601,
      607, 613, 617, 619, 631, 641, 643, 647, 653, 659, 661, 673, 677, 683, 691, 701, 709,
      719, 727, 733, 739, 743, 751, 757, 761, 769, 773, 787, 797, 809, 811, 821, 823, 827,
      829, 839, 853, 857, 859, 863, 877, 881, 883, 887, 907, 911, 919, 929, 937, 941, 947,
      953, 967, 971, 977, 983, 991, 997,
    ];
    // 一半素数一半合数
    if (rng() < 0.5) {
      const p = pool[ri(rng, 0, pool.length - 1)];
      return { input: `${p}\n`, output: 'Yes\n' };
    }
    const composites = [4, 6, 8, 9, 10, 12, 15, 21, 25, 27, 33, 35, 49, 77, 121, 143, 169, 221,
      289, 361, 841, 961, 1001, 10001, 100001, 1000001, 999999, 123456, 987654321];
    const n = composites[ri(rng, 0, composites.length - 1)];
    return { input: `${n}\n`, output: 'No\n' };
  },
  'gcd-lcm': (rng) => {
    const g = (a, b) => (b === 0 ? a : g(b, a % b));
    const base = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 16, 18, 20, 24, 25, 30, 36, 40, 45, 48, 50, 60, 72, 90, 100];
    const k1 = base[ri(rng, 0, base.length - 1)];
    const k2 = base[ri(rng, 0, base.length - 1)];
    const a = k1 * ri(rng, 1, 1000);
    const b = k2 * ri(rng, 1, 1000);
    const gg = g(a, b);
    return { input: `${a} ${b}\n`, output: `${gg} ${(a / gg) * b}\n` };
  },
  'max-subarray': (rng) => {
    const n = ri(rng, 1, 50);
    const vals = [];
    for (let i = 0; i < n; i++) vals.push(ri(rng, -10000, 10000));
    // Kadane
    let best = -Infinity;
    let cur = 0;
    for (const v of vals) {
      cur = Math.max(v, cur + v);
      best = Math.max(best, cur);
    }
    return { input: `${n}\n${vals.join(' ')}\n`, output: `${best}\n` };
  },
  'binary-search': (rng) => {
    const n = ri(rng, 1, 30);
    const set = new Set();
    while (set.size < n) set.add(ri(rng, -1000, 1000));
    const arr = [...set].sort((a, b) => a - b);
    const q = ri(rng, 1, 8);
    const queries = [];
    const outs = [];
    for (let i = 0; i < q; i++) {
      if (rng() < 0.6) {
        const v = arr[ri(rng, 0, arr.length - 1)];
        queries.push(v);
        outs.push(String(arr.indexOf(v) + 1));
      } else {
        const v = ri(rng, -2000, 2000);
        queries.push(v);
        outs.push(arr.includes(v) ? String(arr.indexOf(v) + 1) : '-1');
      }
    }
    return { input: `${n} ${q}\n${arr.join(' ')}\n${queries.join('\n')}\n`, output: outs.join('\n') + '\n' };
  },
  'sort-query': (rng) => {
    const n = ri(rng, 1, 40);
    const vals = [];
    for (let i = 0; i < n; i++) vals.push(ri(rng, -100, 100));
    const uniq = [...new Set(vals)].sort((a, b) => a - b);
    return {
      input: `${n}\n${vals.join(' ')}\n`,
      output: `${uniq.length}\n${uniq.join(' ')}\n`,
    };
  },
};

let totalAdded = 0;
let out = src;

// 逐个 slug 处理
for (const slug of Object.keys(GEN)) {
  const gen = GEN[slug];
  // 定位该题的 tests 块
  const slugIdx = out.indexOf(`slug: '${slug}'`);
  if (slugIdx < 0) continue;
  const testsStart = out.indexOf('tests: [', slugIdx);
  if (testsStart < 0) continue;
  const testsEnd = out.indexOf('],', testsStart);
  if (testsEnd < 0) continue;

  // 已有条数
  const block = out.slice(testsStart, testsEnd);
  const existing = (block.match(/\{ input:/g) || []).length;
  const target = 14 + (existing % 5);   // 14-18 个
  if (existing >= target) continue;

  const need = target - existing;
  const rng = makeRng(slug.split('').reduce((a, c) => a + c.charCodeAt(0), 11));
  const lines = [];
  for (let i = 0; i < need; i++) {
    const { input, output } = gen(rng);
    // 避开重复
    if (block.includes(`input: ${JSON.stringify(input).replace(/"/g, "'")}`)) continue;
    const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
    lines.push(`      { input: '${esc(input)}', output: '${esc(output)}' },`);
  }
  if (!lines.length) continue;

  const insertAt = testsEnd;
  out = out.slice(0, insertAt) + lines.join('\n') + '\n    ' + out.slice(insertAt);
  totalAdded += lines.length;
  console.log(`${slug}: ${existing} → ${existing + lines.length}`);
}

fs.writeFileSync(FILE, out, 'utf8');
console.log(`\n共新增 ${totalAdded} 个测试点`);
