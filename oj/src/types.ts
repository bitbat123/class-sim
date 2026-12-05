// OJ 前端类型

export type Difficulty = 'easy' | 'medium' | 'hard';

export type Verdict =
  | 'AC' | 'WA' | 'TLE' | 'MLE' | 'CE' | 'RE' | 'OLE'
  | 'INTERNAL' | 'JUDGE_ERROR' | 'JUDGE_TIMEOUT' | 'UNKNOWN' | 'PENDING';

export interface ProblemSummary {
  slug: string;
  title: string;
  difficulty: Difficulty;
  tags: string[];
  visible: boolean;
  testCount: number;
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
  createdBy: string;
  tests?: TestCase[];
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
    fail?: {
      index: number;
      total: number;
      input: string;
      expected: string;
      stdout?: string;
      stderr?: string;
      compileOutput?: string;
      message?: string;
      verdict: Verdict;
    };
    passed?: number;
    total?: number;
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

export const DIFF_LABEL: Record<Difficulty, string> = {
  easy: '简单',
  medium: '中等',
  hard: '困难',
};

export const DIFF_COLOR: Record<Difficulty, string> = {
  easy: '#22c55e',
  medium: '#f59e0b',
  hard: '#ef4444',
};
