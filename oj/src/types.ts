// OJ 前端类型

export type Difficulty =
  | 'intro' | 'pminus' | 'popular' | 'popularplus'
  | 'improve' | 'improveplus' | 'province';

export type Verdict =
  | 'AC' | 'WA' | 'TLE' | 'MLE' | 'CE' | 'RE' | 'OLE'
  | 'INTERNAL' | 'JUDGE_ERROR' | 'JUDGE_TIMEOUT' | 'UNKNOWN' | 'PENDING';

export interface ProblemSummary {
  slug: string;
  title: string;
  difficulty: Difficulty;
  difficultyLabel: string;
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

export interface Contest {
  slug: string;
  title: string;
  startsAt: number;
  endsAt: number;
  problems: string[];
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

/** 7 级难度（对标洛谷） */
export const DIFFICULTIES: { key: Difficulty; label: string }[] = [
  { key: 'intro', label: '入门' },
  { key: 'pminus', label: '普及-' },
  { key: 'popular', label: '普及' },
  { key: 'popularplus', label: '普及+/提高-' },
  { key: 'improve', label: '提高' },
  { key: 'improveplus', label: '提高+/省选-' },
  { key: 'province', label: '省选' },
];

export const DIFF_LABEL: Record<Difficulty, string> = {
  intro: '入门',
  pminus: '普及-',
  popular: '普及',
  popularplus: '普及+/提高-',
  improve: '提高',
  improveplus: '提高+/省选-',
  province: '省选',
};

/** 难度配色：从绿到红 */
export const DIFF_COLOR: Record<Difficulty, string> = {
  intro: '#22c55e',
  pminus: '#4ade80',
  popular: '#22d3ee',
  popularplus: '#38bdf8',
  improve: '#fbbf24',
  improveplus: '#fb923c',
  province: '#ef4444',
};
