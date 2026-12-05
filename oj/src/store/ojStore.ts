// 全局状态：主题、背景、当前用户、路由
import { create } from 'zustand';
import { DEFAULT_THEME, DEFAULT_BG, THEME_BY_ID, BG_BY_ID, type Theme, type Background } from '../themes';

const LS_THEME = 'oj_theme';
const LS_BG = 'oj_bg';
const LS_FX = 'oj_fx';

export type Route =
  | { name: 'list' }
  | { name: 'problem'; slug: string }
  | { name: 'submissions' }
  | { name: 'ranking' }
  | { name: 'contests' }
  | { name: 'contest'; slug: string }
  | { name: 'admin' }
  | { name: 'settings' };

interface Store {
  theme: Theme;
  background: Background;
  /** 视差强度 0..1 */
  fx: number;
  me: string;
  role: string;
  tier: string;
  isAdmin: boolean;
  route: Route;
  toast: string | null;

  setTheme: (t: Theme) => void;
  setBackground: (b: Background) => void;
  setFx: (v: number) => void;
  setMe: (username: string, role: string, tier: string, isAdmin: boolean) => void;
  go: (r: Route) => void;
  say: (msg: string) => void;
}

function loadTheme(): Theme {
  try {
    const id = localStorage.getItem(LS_THEME);
    if (id && THEME_BY_ID.has(id)) return THEME_BY_ID.get(id)!;
  } catch { /* ignore */ }
  return DEFAULT_THEME;
}
function loadBg(): Background {
  try {
    const id = localStorage.getItem(LS_BG);
    if (id && BG_BY_ID.has(id)) return BG_BY_ID.get(id)!;
  } catch { /* ignore */ }
  return DEFAULT_BG;
}
function loadFx(): number {
  try {
    const v = localStorage.getItem(LS_FX);
    if (v != null) return Math.max(0, Math.min(1, Number(v)));
  } catch { /* ignore */ }
  return 1;
}

let toastTimer: any = null;

export const useOj = create<Store>((set, get) => ({
  theme: loadTheme(),
  background: loadBg(),
  fx: loadFx(),
  me: '',
  role: '',
  tier: '',
  isAdmin: false,
  route: { name: 'list' },
  toast: null,

  setTheme: (t) => {
    try { localStorage.setItem(LS_THEME, t.id); } catch { /* ignore */ }
    set({ theme: t });
  },
  setBackground: (b) => {
    try { localStorage.setItem(LS_BG, b.id); } catch { /* ignore */ }
    set({ background: b });
  },
  setFx: (v) => {
    try { localStorage.setItem(LS_FX, String(v)); } catch { /* ignore */ }
    set({ fx: v });
  },
  setMe: (username, role, tier, isAdmin) => set({ me: username, role, tier, isAdmin }),
  go: (route) => set({ route }),
  say: (msg) => {
    set({ toast: msg });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toast: null }), 2600);
  },
}));
