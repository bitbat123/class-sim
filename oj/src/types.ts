// OJ 前端类型

/** 难度分数：0~1000，档位由分数区间推导 */
export type Difficulty = number;

export type Verdict =
  | 'AC' | 'WA' | 'TLE' | 'MLE' | 'CE' | 'RE' | 'OLE'
  | 'INTERNAL' | 'JUDGE_ERROR' | 'JUDGE_TIMEOUT' | 'UNKNOWN' | 'PENDING';

export interface ProblemSummary {
  slug: string;
  title: string;
  /** 难度分数 0~1000 */
  difficulty: number;
  difficultyScore?: number;
  difficultyLabel: string;
  difficultyKey?: string;
  tags: string[];
  visible: boolean;
  testCount: number;
  /** 题号，如 #0001 / C0001 */
  code: string;
  series: 'hash' | 'c';
  seq: number;
  createdBy: string;
}

export interface Sample {
  input: string;
  output: string;
  note?: string;
}

export interface TestCase {
  input: string;
  output: string;
}

export interface Problem extends ProblemSummary {
  statement: string;
  inputFormat: string;
  outputFormat: string;
  samples: Sample[];
  hint: string;
  timeLimit: number;
  memoryLimit: number;
  tests?: TestCase[];
}

/** 单个测试点的结果 */
export interface CaseResult {
  index: number;
  verdict: Verdict;
  timeMs: number;
  memoryKb: number;
  input?: string;
  expected?: string;
  stdout?: string;
  stderr?: string;
  compileOutput?: string;
  message?: string;
}

export interface Submission {
  id: number;
  username: string;
  slug: string;
  language: string;
  verdict: Verdict;
  timeMs: number;
  memoryKb: number;
  detail: {
    passed?: number;
    total?: number;
    cases?: CaseResult[];
    fail?: CaseResult & { total: number };
    message?: string;
  };
  createdAt: number;
  contestSlug?: string;
  source?: string;
}

export interface Solution {
  id: number;
  username: string;
  content: string;
  likes: string[];
  createdAt: number;
}

export interface Comment {
  id: number;
  username: string;
  content: string;
  createdAt: number;
}

export interface ContestProblemRef {
  slug: string;
  /** A / B / C … */
  label: string;
  title: string;
  code: string;
  difficulty: number;
  difficultyLabel: string;
}

export interface Contest {
  slug: string;
  title: string;
  startsAt: number;
  endsAt: number;
  problems: string[];
  /** 带标题的题目列表（后端补充） */
  problemList?: ContestProblemRef[];
  status: 'upcoming' | 'running' | 'ended';
}

export interface Language {
  id: number;
  key: string;
  name: string;
  short: string;
  ext: string;
}

/** 当前用户的 OJ 权限 */
export interface OjPerm {
  tier: string;
  canHash: boolean;
  canDelete: boolean;
  canCreateC: boolean;
  canEditOthersC: boolean;
}

export const VERDICT_LABEL: Record<string, string> = {
  AC: '通过',
  WA: '答案错误',
  TLE: '超时',
  MLE: '内存超限',
  CE: '编译错误',
  RE: '运行错误',
  OLE: '输出超限',
  INTERNAL: '判题机错误',
  JUDGE_ERROR: '判题服务异常',
  JUDGE_TIMEOUT: '判题超时',
  UNKNOWN: '未知',
  PENDING: '等待中',
};

export const VERDICT_COLOR: Record<string, string> = {
  AC: '#22c55e',
  WA: '#ef4444',
  TLE: '#f59e0b',
  MLE: '#f59e0b',
  CE: '#a855f7',
  RE: '#f97316',
  OLE: '#f59e0b',
  INTERNAL: '#64748b',
  JUDGE_ERROR: '#64748b',
  JUDGE_TIMEOUT: '#64748b',
  UNKNOWN: '#64748b',
  PENDING: '#60a5fa',
};

// ---------------- 难度体系：12 档 × 0~1000 分 ----------------
export interface DiffBand {
  key: string;
  label: string;
  min: number;
  max: number;
  color: string;
}

export const DIFF_BANDS: DiffBand[] = [
  { key: 'intro', label: '入门', min: 0, max: 100, color: '#22c55e' },
  { key: 'pminus', label: '普及-', min: 101, max: 200, color: '#4ade80' },
  { key: 'popular', label: '普及', min: 201, max: 300, color: '#22d3ee' },
  { key: 'popularplus', label: '普及+', min: 301, max: 400, color: '#38bdf8' },
  { key: 'improveminus', label: '提高-', min: 401, max: 500, color: '#60a5fa' },
  { key: 'improve', label: '提高', min: 501, max: 600, color: '#fbbf24' },
  { key: 'improveplus', label: '提高+', min: 601, max: 700, color: '#f59e0b' },
  { key: 'provinceminus', label: '省选-', min: 701, max: 800, color: '#fb923c' },
  { key: 'province', label: '省选', min: 801, max: 850, color: '#f97316' },
  { key: 'provinceplus', label: '省选+', min: 851, max: 900, color: '#ef4444' },
  { key: 'noi', label: 'NOI', min: 901, max: 950, color: '#dc2626' },
  { key: 'noiplus', label: 'NOI+', min: 951, max: 1000, color: '#a855f7' },
];

/** 分数 → 档位（自动夹在 0~1000） */
export function diffBandOf(score: number): DiffBand {
  const s = Math.max(0, Math.min(1000, Math.round(Number(score) || 0)));
  for (const b of DIFF_BANDS) {
    if (s >= b.min && s <= b.max) return b;
  }
  return DIFF_BANDS[0];
}

/** 分数 → 标签文字 */
export function diffLabelOf(score: number): string {
  return diffBandOf(score).label;
}

/** 分数 → 颜色 */
export function diffColorOf(score: number): string {
  return diffBandOf(score).color;
}

/** 兼容旧引用：分数区间列表 */
export const DIFFICULTIES = DIFF_BANDS.map((b) => ({
  key: b.key,
  label: b.label,
  min: b.min,
  max: b.max,
  color: b.color,
}));

/** 兼容旧引用：按 key 取标签 */
export const DIFF_LABEL: Record<string, string> = Object.fromEntries(
  DIFF_BANDS.map((b) => [b.key, b.label]),
);

/** 兼容旧引用：按 key 取颜色 */
export const DIFF_COLOR: Record<string, string> = Object.fromEntries(
  DIFF_BANDS.map((b) => [b.key, b.color]),
);
