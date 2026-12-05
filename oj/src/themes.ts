// 主题系统：配色方案 + 背景图
// 主题只换 CSS 变量，不改组件结构。

export interface Theme {
  id: string;
  name: string;
  /** 主色调 */
  accent: string;
  accent2: string;
  /** 面板底色 */
  panel: string;
  panel2: string;
  /** 背景渐变（三色） */
  bg: [string, string, string];
  /** 文字 */
  text: string;
  muted: string;
  border: string;
  /** 代码编辑器主题（配合 Monaco 风格的简易高亮） */
  code: {
    bg: string;
    keyword: string;
    string: string;
    comment: string;
    number: string;
    func: string;
    plain: string;
  };
}

export const THEMES: Theme[] = [
  {
    id: 'eva', name: 'EVA',
    accent: '#a3e635', accent2: '#22d3ee',
    panel: 'rgba(10,18,26,0.92)', panel2: 'rgba(16,28,40,0.88)',
    bg: ['#0a1620', '#132030', '#1b2d3d'],
    text: '#e2e8f0', muted: '#94a3b8', border: 'rgba(163,230,53,0.18)',
    code: {
      bg: 'rgba(6,12,18,0.85)', keyword: '#c084fc', string: '#a3e635',
      comment: '#64748b', number: '#fbbf24', func: '#22d3ee', plain: '#e2e8f0',
    },
  },
  {
    id: 'midnight', name: '暗夜',
    accent: '#818cf8', accent2: '#c084fc',
    panel: 'rgba(15,18,32,0.92)', panel2: 'rgba(24,28,48,0.88)',
    bg: ['#0b0d18', '#141827', '#1e2235'],
    text: '#e2e8f0', muted: '#94a3b8', border: 'rgba(129,140,248,0.2)',
    code: {
      bg: 'rgba(8,10,18,0.85)', keyword: '#c084fc', string: '#86efac',
      comment: '#64748b', number: '#fbbf24', func: '#60a5fa', plain: '#e2e8f0',
    },
  },
  {
    id: 'abyss', name: '深海',
    accent: '#22d3ee', accent2: '#38bdf8',
    panel: 'rgba(8,22,34,0.92)', panel2: 'rgba(12,32,48,0.88)',
    bg: ['#041824', '#0a2233', '#0e3044'],
    text: '#dbeafe', muted: '#7dd3fc', border: 'rgba(34,211,238,0.2)',
    code: {
      bg: 'rgba(4,14,22,0.85)', keyword: '#67e8f9', string: '#86efac',
      comment: '#475569', number: '#fbbf24', func: '#38bdf8', plain: '#dbeafe',
    },
  },
  {
    id: 'sakura', name: '樱花',
    accent: '#f472b6', accent2: '#fb923c',
    panel: 'rgba(30,16,26,0.92)', panel2: 'rgba(44,24,38,0.88)',
    bg: ['#1a0e16', '#2a1622', '#3a1e2e'],
    text: '#fce7f3', muted: '#f9a8d4', border: 'rgba(244,114,182,0.22)',
    code: {
      bg: 'rgba(20,8,16,0.85)', keyword: '#f9a8d4', string: '#fcd34d',
      comment: '#78716c', number: '#fdba74', func: '#f472b6', plain: '#fce7f3',
    },
  },
  {
    id: 'forest', name: '幽林',
    accent: '#4ade80', accent2: '#a3e635',
    panel: 'rgba(10,22,16,0.92)', panel2: 'rgba(16,34,24,0.88)',
    bg: ['#06140e', '#0c2418', '#133422'],
    text: '#dcfce7', muted: '#86efac', border: 'rgba(74,222,128,0.2)',
    code: {
      bg: 'rgba(4,12,8,0.85)', keyword: '#a3e635', string: '#86efac',
      comment: '#4b5563', number: '#fbbf24', func: '#4ade80', plain: '#dcfce7',
    },
  },
  {
    id: 'ember', name: '熔岩',
    accent: '#fb923c', accent2: '#f87171',
    panel: 'rgba(28,14,10,0.92)', panel2: 'rgba(42,20,14,0.88)',
    bg: ['#170a06', '#26120c', '#351a12'],
    text: '#ffedd5', muted: '#fdba74', border: 'rgba(251,146,60,0.22)',
    code: {
      bg: 'rgba(18,8,4,0.85)', keyword: '#fb923c', string: '#fcd34d',
      comment: '#78716c', number: '#f87171', func: '#fbbf24', plain: '#ffedd5',
    },
  },
  {
    id: 'mono', name: '石墨',
    accent: '#cbd5e1', accent2: '#94a3b8',
    panel: 'rgba(18,18,20,0.94)', panel2: 'rgba(28,28,32,0.9)',
    bg: ['#0a0a0c', '#141416', '#1e1e22'],
    text: '#e2e8f0', muted: '#94a3b8', border: 'rgba(203,213,225,0.16)',
    code: {
      bg: 'rgba(10,10,12,0.9)', keyword: '#a1a1aa', string: '#d4d4d8',
      comment: '#52525b', number: '#a1a1aa', func: '#e4e4e7', plain: '#e2e8f0',
    },
  },
  {
    id: 'light', name: '白隼',
    accent: '#2563eb', accent2: '#0891b2',
    panel: 'rgba(255,255,255,0.94)', panel2: 'rgba(248,250,252,0.92)',
    bg: ['#f1f5f9', '#e2e8f0', '#cbd5e1'],
    text: '#0f172a', muted: '#64748b', border: 'rgba(37,99,235,0.18)',
    code: {
      bg: 'rgba(248,250,252,0.95)', keyword: '#7c3aed', string: '#059669',
      comment: '#94a3b8', number: '#d97706', func: '#2563eb', plain: '#0f172a',
    },
  },
];

export const THEME_BY_ID = new Map(THEMES.map((t) => [t.id, t]));
export const DEFAULT_THEME = THEMES[0];

/** 背景图层：多层视差 */
export interface BgLayer {
  /** 视差系数：0 = 不动，1 = 跟满 */
  depth: number;
  /** 画什么 */
  kind: 'grid' | 'glow' | 'streak' | 'dots' | 'beam';
  color: string;
  opacity: number;
}

export interface Background {
  id: string;
  name: string;
  /** 预览用的代表色 */
  preview: [string, string];
  layers: BgLayer[];
}

export const BACKGROUNDS: Background[] = [
  {
    id: 'none', name: '无背景', preview: ['#0a0a0c', '#141416'],
    layers: [],
  },
  {
    id: 'city', name: '赛博雨夜', preview: ['#0a1620', '#1b2d3d'],
    layers: [
      { kind: 'glow', depth: 0.04, color: '#22d3ee', opacity: 0.18 },
      { kind: 'grid', depth: 0.12, color: '#a3e635', opacity: 0.07 },
      { kind: 'streak', depth: 0.3, color: '#22d3ee', opacity: 0.12 },
      { kind: 'dots', depth: 0.55, color: '#a3e635', opacity: 0.25 },
      { kind: 'beam', depth: 0.8, color: '#c084fc', opacity: 0.09 },
    ],
  },
  {
    id: 'void', name: '深空轨道', preview: ['#0b0d18', '#1e2235'],
    layers: [
      { kind: 'glow', depth: 0.03, color: '#818cf8', opacity: 0.2 },
      { kind: 'dots', depth: 0.2, color: '#e2e8f0', opacity: 0.35 },
      { kind: 'streak', depth: 0.45, color: '#c084fc', opacity: 0.08 },
      { kind: 'beam', depth: 0.75, color: '#818cf8', opacity: 0.1 },
    ],
  },
  {
    id: 'ocean', name: '深海裂隙', preview: ['#041824', '#0e3044'],
    layers: [
      { kind: 'glow', depth: 0.05, color: '#22d3ee', opacity: 0.16 },
      { kind: 'beam', depth: 0.18, color: '#38bdf8', opacity: 0.1 },
      { kind: 'streak', depth: 0.4, color: '#22d3ee', opacity: 0.1 },
      { kind: 'dots', depth: 0.65, color: '#7dd3fc', opacity: 0.2 },
    ],
  },
  {
    id: 'forest', name: '幽林萤火', preview: ['#06140e', '#133422'],
    layers: [
      { kind: 'glow', depth: 0.04, color: '#4ade80', opacity: 0.15 },
      { kind: 'dots', depth: 0.25, color: '#a3e635', opacity: 0.3 },
      { kind: 'streak', depth: 0.5, color: '#4ade80', opacity: 0.07 },
      { kind: 'dots', depth: 0.8, color: '#fbbf24', opacity: 0.18 },
    ],
  },
  {
    id: 'sakura', name: '樱落', preview: ['#1a0e16', '#3a1e2e'],
    layers: [
      { kind: 'glow', depth: 0.05, color: '#f472b6', opacity: 0.16 },
      { kind: 'dots', depth: 0.3, color: '#f9a8d4', opacity: 0.28 },
      { kind: 'streak', depth: 0.6, color: '#fb923c', opacity: 0.08 },
    ],
  },
  {
    id: 'ember', name: '熔炉', preview: ['#170a06', '#351a12'],
    layers: [
      { kind: 'glow', depth: 0.06, color: '#fb923c', opacity: 0.2 },
      { kind: 'beam', depth: 0.22, color: '#f87171', opacity: 0.12 },
      { kind: 'dots', depth: 0.5, color: '#fbbf24', opacity: 0.25 },
      { kind: 'streak', depth: 0.78, color: '#fb923c', opacity: 0.1 },
    ],
  },
  {
    id: 'matrix', name: '矩阵', preview: ['#000000', '#05140a'],
    layers: [
      { kind: 'grid', depth: 0.1, color: '#22c55e', opacity: 0.12 },
      { kind: 'streak', depth: 0.35, color: '#22c55e', opacity: 0.14 },
      { kind: 'dots', depth: 0.6, color: '#4ade80', opacity: 0.28 },
    ],
  },
];

export const BG_BY_ID = new Map(BACKGROUNDS.map((b) => [b.id, b]));
export const DEFAULT_BG = BACKGROUNDS[1];
