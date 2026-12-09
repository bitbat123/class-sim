// 全局状态：外观配置（与全站共享）、用户、路由
import { create } from 'zustand';
import {
  loadUi, saveUi, freshUi, themeFromUi, backgroundFromUi,
  UI_KEY, type UiConfig, type Theme, type Background,
} from '../themes';

export type Route =
  | { name: 'list' }
  | { name: 'problem'; slug: string; contest?: string }
  | { name: 'submissions' }
  | { name: 'ranking' }
  | { name: 'contests' }
  | { name: 'contest'; slug: string }
  | { name: 'admin' }
  | { name: 'settings' };

interface Store {
  /** 完整外观配置（与主页/其他游戏共享 localStorage 键） */
  ui: UiConfig;
  /** 由 ui 派生，供组件直接用 */
  theme: Theme;
  background: Background;
  /** 视差强度 0..1（= ui.parallax/100） */
  fx: number;

  me: string;
  role: string;
  tier: string;
  isAdmin: boolean;
  route: Route;
  toast: string | null;

  setUi: (patch: Partial<UiConfig>) => void;
  setUiFull: (cfg: UiConfig) => void;
  resetUi: () => void;
  setMe: (username: string, role: string, tier: string, isAdmin: boolean) => void;
  go: (r: Route) => void;
  say: (msg: string) => void;
}

let toastTimer: any = null;

function derive(cfg: UiConfig) {
  return {
    ui: cfg,
    theme: themeFromUi(cfg),
    background: backgroundFromUi(cfg),
    fx: Math.max(0, Math.min(1, (cfg.parallax ?? 50) / 100)),
  };
}

const initial = loadUi();

export const useOj = create<Store>((set, get) => ({
  ...derive(initial),

  me: '',
  role: '',
  tier: '',
  isAdmin: false,
  route: { name: 'list' },
  toast: null,

  setUi: (patch) => {
    const next = { ...get().ui, ...patch } as UiConfig;
    // glass / fab 需要深合并
    if (patch.glass) next.glass = { ...get().ui.glass, ...patch.glass };
    if (patch.fab) next.fab = { ...get().ui.fab, ...patch.fab };
    if (patch.colors) next.colors = { ...get().ui.colors, ...patch.colors };
    saveUi(next);
    set(derive(next));
  },

  setUiFull: (cfg) => {
    saveUi(cfg);
    set(derive(cfg));
  },

  resetUi: () => {
    const cfg = freshUi();
    saveUi(cfg);
    set(derive(cfg));
  },

  setMe: (username, role, tier, isAdmin) => set({ me: username, role, tier, isAdmin }),
  go: (route) => set({ route }),
  say: (msg) => {
    set({ toast: msg });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toast: null }), 2600);
  },
}));

// 跨标签页 / 与其他站点同步
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== UI_KEY || !e.newValue) return;
    try {
      const cfg = loadUi();
      useOj.getState().setUiFull(cfg);
    } catch { /* ignore */ }
  });
}
