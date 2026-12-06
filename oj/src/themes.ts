// 主题系统：10 套预设 + 完全自定义
// 与 shared-ui/ui-studio.js 共享同一份配置（localStorage: hub_ui_studio_v1）

export interface CodeColors {
  bg: string;
  keyword: string;
  string: string;
  comment: string;
  number: string;
  func: string;
  plain: string;
}

export interface Theme {
  id: string;
  name: string;
  dark: boolean;
  accent: string;
  accent2: string;
  panel: string;
  panel2: string;
  bg: [string, string, string];
  text: string;
  muted: string;
  border: string;
  code: CodeColors;
}

export interface BgLayer {
  kind: 'grid' | 'glow' | 'streak' | 'dots' | 'beam';
  depth: number;
  color: string;
  opacity: number;
}

export interface Background {
  id: string;
  name: string;
  preview: [string, string];
  layers: BgLayer[];
}

export const FONTS: Record<string, string> = {
  sans: "'Segoe UI','PingFang SC','Microsoft YaHei',system-ui,sans-serif",
  serif: "Georgia,'Times New Roman','Songti SC',SimSun,serif",
  mono: "'JetBrains Mono','Cascadia Code',Consolas,monospace",
  system: "system-ui,-apple-system,'Segoe UI',sans-serif",
};

/** 10 套预设 */
export interface Preset {
  id: string;
  name: string;
  dark: boolean;
  accent: string;
  accent2: string;
  bg1: string;
  bg2: string;
  panel: string;
  text: string;
  muted: string;
}

export const PRESETS: Preset[] = [
  { id: 'eva', name: '赛博 EVA', dark: true, accent: '#a3e635', accent2: '#22d3ee', bg1: '#080f16', bg2: '#132030', panel: '#101c28', text: '#e6f4ea', muted: '#8fa8b8' },
  { id: 'nebula', name: '星云紫', dark: true, accent: '#8b5cf6', accent2: '#06b6d4', bg1: '#0b1020', bg2: '#1b2444', panel: '#151d36', text: '#e2e8f0', muted: '#94a3b8' },
  { id: 'midnight', name: '暗夜', dark: true, accent: '#818cf8', accent2: '#c084fc', bg1: '#0b0d18', bg2: '#1e2235', panel: '#141827', text: '#e2e8f0', muted: '#94a3b8' },
  { id: 'abyss', name: '深海', dark: true, accent: '#22d3ee', accent2: '#38bdf8', bg1: '#041824', bg2: '#0e3044', panel: '#0a2233', text: '#dbeafe', muted: '#7dd3fc' },
  { id: 'sakura', name: '樱花', dark: true, accent: '#f472b6', accent2: '#fb923c', bg1: '#1a0e16', bg2: '#3a1e2e', panel: '#2a1622', text: '#fce7f3', muted: '#f9a8d4' },
  { id: 'forest', name: '幽林', dark: true, accent: '#4ade80', accent2: '#a3e635', bg1: '#06140e', bg2: '#133422', panel: '#0c2418', text: '#dcfce7', muted: '#86efac' },
  { id: 'ember', name: '熔岩', dark: true, accent: '#fb923c', accent2: '#f87171', bg1: '#170a06', bg2: '#351a12', panel: '#26120c', text: '#ffedd5', muted: '#fdba74' },
  { id: 'cyber', name: '霓虹夜城', dark: true, accent: '#f0abfc', accent2: '#22d3ee', bg1: '#070310', bg2: '#2a0f47', panel: '#180632', text: '#fce7f3', muted: '#c4a1d6' },
  { id: 'gold', name: '黑金', dark: true, accent: '#fbbf24', accent2: '#f59e0b', bg1: '#0a0a0b', bg2: '#1c1a15', panel: '#141310', text: '#f5f0e3', muted: '#b8ab8a' },
  { id: 'mono', name: '石墨', dark: true, accent: '#cbd5e1', accent2: '#94a3b8', bg1: '#0a0a0c', bg2: '#1e1e22', panel: '#141416', text: '#e2e8f0', muted: '#94a3b8' },
  { id: 'light', name: '白隼', dark: false, accent: '#4f46e5', accent2: '#0891b2', bg1: '#eef2f8', bg2: '#ffffff', panel: '#ffffff', text: '#1e293b', muted: '#64748b' },
];

export const PRESET_BY_ID = new Map(PRESETS.map((p) => [p.id, p]));

export const DEFAULT_PRESET = 'eva';

// ---------------- 工具 ----------------
export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let h = String(hex || '').replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  if (h.length !== 6) return { r: 139, g: 92, b: 246 };
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}

/** #rrggbb + alpha → rgba() */
export function rgba(hex: string, a: number): string {
  if (!hex) return `rgba(255,255,255,${a})`;
  if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex;
  const c = hexToRgb(hex);
  return `rgba(${c.r},${c.g},${c.b},${a})`;
}

export function hexA(hex: string, a: number): string {
  return rgba(hex, a);
}

/** 两色混合 */
export function mix(hex1: string, hex2: string, t: number): string {
  const a = hexToRgb(hex1);
  const b = hexToRgb(hex2);
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return `#${[r, g, bl].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

/** 主题 id → Theme 对象 */
export function presetToTheme(p: Preset): Theme {
  const dark = p.dark;
  return {
    id: p.id,
    name: p.name,
    dark,
    accent: p.accent,
    accent2: p.accent2,
    panel: rgba(p.panel, 0.86),
    panel2: rgba(mix(p.panel, dark ? '#ffffff' : '#000000', 0.06), 0.92),
    bg: [p.bg1, mix(p.bg1, p.bg2, 0.5), p.bg2],
    text: p.text,
    muted: p.muted,
    border: dark ? rgba(p.text, 0.14) : 'rgba(15,23,42,0.12)',
    code: {
      bg: dark ? rgba(mix(p.bg1, '#000000', 0.35), 0.9) : '#f8fafc',
      keyword: dark ? p.accent2 : '#7c3aed',
      string: dark ? p.accent : '#16a34a',
      comment: dark ? p.muted : '#94a3b8',
      number: dark ? '#fbbf24' : '#b45309',
      func: dark ? p.accent2 : '#0e7490',
      plain: p.text,
    },
  };
}

/** 保留旧接口 */
export const THEMES: Theme[] = PRESETS.map(presetToTheme);
export const THEME_BY_ID = new Map(THEMES.map((t) => [t.id, t]));
export const DEFAULT_THEME = THEME_BY_ID.get(DEFAULT_PRESET) || THEMES[0];

// ---------------- 背景 ----------------
export const BACKGROUNDS: Background[] = [
  {
    id: 'none', name: '纯净渐变', preview: ['#0b1020', '#1b2444'],
    layers: [{ kind: 'glow', depth: 0.06, color: '#8b5cf6', opacity: 0.12 }],
  },
  {
    id: 'city', name: '赛博雨夜', preview: ['#05080f', '#1b2d3d'],
    layers: [
      { kind: 'glow', depth: 0.08, color: '#22d3ee', opacity: 0.16 },
      { kind: 'grid', depth: 0.2, color: '#22d3ee', opacity: 0.06 },
      { kind: 'dots', depth: 0.45, color: '#a3e635', opacity: 0.2 },
      { kind: 'streak', depth: 0.72, color: '#22d3ee', opacity: 0.12 },
    ],
  },
  {
    id: 'void', name: '深空星云', preview: ['#07060f', '#1a1035'],
    layers: [
      { kind: 'glow', depth: 0.05, color: '#8b5cf6', opacity: 0.2 },
      { kind: 'dots', depth: 0.3, color: '#e2e8f0', opacity: 0.3 },
      { kind: 'dots', depth: 0.7, color: '#c084fc', opacity: 0.18 },
    ],
  },
  {
    id: 'ocean', name: '深海裂隙', preview: ['#041824', '#0e3044'],
    layers: [
      { kind: 'glow', depth: 0.06, color: '#22d3ee', opacity: 0.18 },
      { kind: 'beam', depth: 0.24, color: '#38bdf8', opacity: 0.1 },
      { kind: 'streak', depth: 0.6, color: '#22d3ee', opacity: 0.1 },
    ],
  },
  {
    id: 'forest', name: '幽林萤火', preview: ['#06140e', '#133422'],
    layers: [
      { kind: 'glow', depth: 0.06, color: '#4ade80', opacity: 0.16 },
      { kind: 'dots', depth: 0.4, color: '#fbbf24', opacity: 0.22 },
      { kind: 'dots', depth: 0.75, color: '#a3e635', opacity: 0.15 },
    ],
  },
  {
    id: 'sakura', name: '樱落', preview: ['#1a0e16', '#3a1e2e'],
    layers: [
      { kind: 'glow', depth: 0.06, color: '#f472b6', opacity: 0.18 },
      { kind: 'dots', depth: 0.42, color: '#f9a8d4', opacity: 0.25 },
      { kind: 'streak', depth: 0.7, color: '#fb923c', opacity: 0.1 },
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

// ---------------- 完整 UI 配置（与 ui-studio.js 同构） ----------------
export interface UiColors {
  accent: string;
  accent2: string;
  bg1: string;
  bg2: string;
  panel: string;
  text: string;
  muted: string;
}

export interface UiGlass {
  blur: number;
  opacity: number;
  radius: number;
  glow: number;
}

export interface UiConfig {
  v: number;
  preset: string;
  colors: UiColors;
  dark: boolean;
  scene: string;
  wallpaper: string;
  wallpaperBlur: number;
  wallpaperDim: number;
  parallax: number;
  scanlines: boolean;
  vignette: boolean;
  particles: boolean;
  glass: UiGlass;
  font: string;
  scale: number;
  density: number;
  motion: boolean;
  customCss: string;
  fab: { x: number | null; y: number | null; hidden: boolean };
  // OJ 专属
  ojLayout: 'sidebar' | 'topbar';
  splitRatio: number;
}

export const UI_KEY = 'hub_ui_studio_v1';

export function defaultColorsFor(p: Preset): UiColors {
  return {
    accent: p.accent, accent2: p.accent2,
    bg1: p.bg1, bg2: p.bg2, panel: p.panel,
    text: p.text, muted: p.muted,
  };
}

export function freshUi(presetId?: string): UiConfig {
  const p = PRESET_BY_ID.get(presetId || DEFAULT_PRESET) || PRESETS[0];
  return {
    v: 1,
    preset: p.id,
    colors: defaultColorsFor(p),
    dark: p.dark,
    scene: 'none',
    wallpaper: '',
    wallpaperBlur: 0,
    wallpaperDim: 38,
    parallax: 50,
    scanlines: false,
    vignette: true,
    particles: false,
    glass: { blur: 18, opacity: 86, radius: 16, glow: 40 },
    font: 'sans',
    scale: 100,
    density: 100,
    motion: true,
    customCss: '',
    fab: { x: null, y: null, hidden: true },
    ojLayout: 'sidebar',
    splitRatio: 50,
  };
}

function mergeDeep<T>(base: T, patch: any): T {
  if (!patch || typeof patch !== 'object') return base;
  const out: any = Array.isArray(base) ? [...(base as any)] : { ...(base as any) };
  Object.keys(patch).forEach((k) => {
    const v = patch[k];
    if (v === undefined) return;
    if (v && typeof v === 'object' && !Array.isArray(v)
      && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
      out[k] = mergeDeep(out[k], v);
    } else {
      out[k] = v;
    }
  });
  return out as T;
}

export function loadUi(): UiConfig {
  try {
    const raw = localStorage.getItem(UI_KEY);
    if (!raw) return freshUi();
    const parsed = JSON.parse(raw);
    const base = freshUi(parsed.preset);
    const merged = mergeDeep(base, parsed);
    if (!merged.colors) merged.colors = defaultColorsFor(PRESET_BY_ID.get(merged.preset) || PRESETS[0]);
    return merged;
  } catch {
    return freshUi();
  }
}

export function saveUi(cfg: UiConfig) {
  try { localStorage.setItem(UI_KEY, JSON.stringify(cfg)); } catch { /* 超配额忽略 */ }
}

/** 从 UiConfig 构造 Theme（支持任意自定义颜色） */
export function themeFromUi(ui: UiConfig): Theme {
  const c = ui.colors;
  const dark = ui.dark !== false;
  return {
    id: ui.preset || 'custom',
    name: (PRESET_BY_ID.get(ui.preset) || { name: '自定义' }).name,
    dark,
    accent: c.accent,
    accent2: c.accent2,
    panel: rgba(c.panel, Math.max(0.35, Math.min(0.98, ui.glass.opacity / 100))),
    panel2: rgba(mix(c.panel, dark ? '#ffffff' : '#000000', 0.06), Math.min(0.99, ui.glass.opacity / 100 + 0.06)),
    bg: [c.bg1, mix(c.bg1, c.bg2, 0.5), c.bg2],
    text: c.text,
    muted: c.muted,
    border: dark ? rgba(c.text, 0.14) : 'rgba(15,23,42,0.12)',
    code: {
      bg: dark ? rgba(mix(c.bg1, '#000000', 0.35), 0.9) : '#f8fafc',
      keyword: dark ? c.accent2 : '#7c3aed',
      string: dark ? c.accent : '#16a34a',
      comment: dark ? c.muted : '#94a3b8',
      number: dark ? '#fbbf24' : '#b45309',
      func: dark ? c.accent2 : '#0e7490',
      plain: c.text,
    },
  };
}

/** 场景 id → Background 对象（场景为空时用调色板合成） */
export function backgroundFromUi(ui: UiConfig): Background {
  const found = BG_BY_ID.get(ui.scene);
  if (found) return found;
  const c = ui.colors;
  return {
    id: 'none',
    name: '纯净渐变',
    preview: [c.bg1, c.bg2],
    layers: [{ kind: 'glow', depth: 0.06, color: c.accent, opacity: 0.14 }],
  };
}
