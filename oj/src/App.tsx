import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ParallaxBackground from './components/ParallaxBackground';
import MonacoEditor from './components/MonacoEditor';
import Markdown from './components/Markdown';
import AuthBar from './components/AuthBar';
import { useOj } from './store/ojStore';
import { callOj, login, restoreSession, getToken, clearToken, getUser } from './cloud';
import {
  DIFF_COLOR, DIFF_LABEL, DIFFICULTIES, VERDICT_COLOR, VERDICT_LABEL,
  type CaseResult,
  type OjPerm,
  type Comment, type Contest, type Difficulty, type Language, type Problem,
  type ProblemSummary, type Solution, type Submission, type Verdict,
} from './types';
import { FONTS, rgba } from './themes';
import AppearanceStudio from './components/AppearanceStudio';

const DEFAULT_CODE: Record<string, string> = {
  cpp: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    \n    return 0;\n}\n',
  c: '#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}\n',
  python: '# 读入一行\n# n = int(input())\n\n',
  java: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        \n    }\n}\n',
};

const CODE_KEY = 'oj_code_';

export default function App() {
  const { theme, background, ui, fx, route, toast, setMe } = useOj();
  const [booting, setBooting] = useState(true);

  // 恢复会话
  useEffect(() => {
    (async () => {
      const cached = getUser();
      if (cached) setMe(cached, '', '', false);
      const r = await restoreSession();
      if (r.ok) {
        const name = r.username || cached || '';
        // session 只返回用户名/等级，不返回管理员标记 → 再查一次身份
        setMe(name, r.role || '', r.tier || 'bronze', false);
        try {
          const who = await callOj('adminWhoAmI', {});
          if (who.ok) {
            setMe(who.username || name, who.role || '', who.tier || 'bronze', !!who.isAdmin);
          }
        } catch { /* 忽略 */ }
      } else if (!getToken()) {
        // 未登录：只读浏览
      }
      setBooting(false);
    })();
  }, [setMe]);

  return (
    <div
      data-hub-dark={ui.dark ? '1' : '0'}
      style={{
        position: 'relative',
        minHeight: '100vh',
        color: theme.text,
        fontFamily: FONTS[ui.font] || FONTS.sans,
        // 注意：不用 zoom（会与 backdrop-filter / canvas 叠加导致闪烁），
        // 改用 font-size 基准缩放，由 CSS 变量统一控制密度。
      }}
    >
      {/* 实时 CSS 变量 + 自定义 CSS */}
      <style>{buildCssVars(ui, theme)}</style>
      {ui.customCss ? <style>{ui.customCss}</style> : null}

      <ParallaxBackground theme={theme} background={background} ui={ui} intensity={fx} />

      <div style={{ position: 'relative', zIndex: 2, display: 'flex', minHeight: '100vh' }}>
        {ui.ojLayout === 'sidebar' ? <SideRail /> : null}
        <div style={{ flex: 1, minWidth: 0 }}>
          {ui.ojLayout === 'topbar' ? <TopBar /> : <SlimHeader />}
          <main
            style={{
              maxWidth: ui.ojLayout === 'sidebar' ? 1280 : 1360,
              margin: '0 auto',
              padding: ui.ojLayout === 'sidebar' ? '18px 26px 60px' : '0 18px 60px',
            }}
          >
            {booting ? (
              <div style={{ padding: 80, textAlign: 'center', color: theme.muted }}>加载中…</div>
            ) : (
              <Router />
            )}
          </main>
        </div>
      </div>

      {toast && (
        <div style={{
          position: 'fixed', bottom: 28, left: '50%', transform: 'translateX(-50%)',
          background: theme.panel2, border: `1px solid ${theme.accent}`,
          color: theme.text, padding: '10px 20px', borderRadius: ui.glass.radius,
          fontSize: 13.5, zIndex: 100, boxShadow: `0 8px 30px ${rgba(theme.accent, 0.24)}`,
          backdropFilter: `blur(${ui.glass.blur}px)`,
        }}>{toast}</div>
      )}
    </div>
  );
}

/** 左侧编号导航栏（参考图风格） */
function SideRail() {
  const { theme, ui, me, tier, isAdmin, route, go, setUi } = useOj();
  const [collapsed, setCollapsed] = useState(false);

  const items = [
    { key: 'list', no: '01', label: '题库', icon: '📋' },
    { key: 'contests', no: '02', label: '比赛', icon: '🏁' },
    { key: 'ranking', no: '03', label: '排行榜', icon: '🏆' },
    { key: 'submissions', no: '04', label: '我的提交', icon: '📤' },
    { key: 'settings', no: '05', label: '外观工坊', icon: '🎨' },
  ] as const;

  const actives: string[] = ['list', 'contests', 'ranking', 'submissions', 'settings'];
  const cur = route.name === 'problem' ? 'list' : route.name;

  return (
    <aside style={{
      width: collapsed ? 62 : 208,
      flexShrink: 0,
      borderRight: `1px solid ${theme.border}`,
      background: `linear-gradient(180deg, ${rgba(theme.bg[0], 0.72)}, ${rgba(theme.bg[2], 0.55)})`,
      backdropFilter: `blur(${ui.glass.blur}px) saturate(1.2)`,
      WebkitBackdropFilter: `blur(${ui.glass.blur}px) saturate(1.2)`,
      padding: '14px 10px',
      position: 'sticky',
      top: 0,
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      transition: 'width .2s ease',
      zIndex: 40,
      overflow: 'hidden',
    }}>
      {/* 品牌 */}
      <div
        onClick={() => go({ name: 'list' })}
        style={{
          display: 'flex', alignItems: 'center', gap: 9,
          padding: collapsed ? '6px 0' : '6px 8px', marginBottom: 12,
          cursor: 'pointer', justifyContent: collapsed ? 'center' : 'flex-start',
        }}
      >
        <span style={{
          width: 34, height: 34, borderRadius: 9, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17,
          background: `linear-gradient(135deg, ${rgba(theme.accent, 0.24)}, ${rgba(theme.accent2, 0.16)})`,
          border: `1px solid ${rgba(theme.accent, 0.4)}`,
          boxShadow: `0 0 ${Math.round(ui.glass.glow / 3)}px ${rgba(theme.accent, 0.3)}`,
        }}>⚖️</span>
        {!collapsed && (
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, letterSpacing: 0.4, whiteSpace: 'nowrap' }}>信息学 OJ</div>
            <div style={{ fontSize: 9, color: theme.muted, letterSpacing: 1.1 }}>CORE ONLINE JUDGE</div>
          </div>
        )}
      </div>

      {/* 导航 */}
      {items.map((it) => {
        const on = cur === it.key && actives.includes(it.key);
        return (
          <button
            key={it.key}
            onClick={() => go({ name: it.key } as never)}
            title={it.label}
            style={{
              position: 'relative',
              display: 'flex', alignItems: 'center', gap: 10,
              justifyContent: collapsed ? 'center' : 'flex-start',
              background: on ? rgba(theme.accent, 0.13) : 'transparent',
              border: '1px solid transparent',
              borderLeft: on ? `2px solid ${theme.accent}` : '2px solid transparent',
              color: on ? theme.accent : theme.muted,
              padding: collapsed ? '10px 0' : '9px 11px',
              borderRadius: 8, fontSize: 12.5, cursor: 'pointer',
              font: 'inherit', transition: 'all .14s', fontWeight: on ? 600 : 400,
              width: '100%', textAlign: 'left',
            }}
            onMouseEnter={(e) => { if (!on) { e.currentTarget.style.color = theme.text; e.currentTarget.style.background = rgba(theme.accent, 0.06); } }}
            onMouseLeave={(e) => { if (!on) { e.currentTarget.style.color = theme.muted; e.currentTarget.style.background = 'transparent'; } }}
          >
            <span style={{
              fontSize: 10, fontVariantNumeric: 'tabular-nums', minWidth: 18,
              color: on ? theme.accent : rgba(theme.muted, 0.7), opacity: 0.9,
            }}>{it.no}</span>
            {!collapsed && <span style={{ flex: 1, whiteSpace: 'nowrap' }}>{it.label}</span>}
            {!collapsed && on && <span style={{ width: 5, height: 5, borderRadius: '50%', background: theme.accent, boxShadow: `0 0 7px ${theme.accent}` }} />}
          </button>
        );
      })}

      {isAdmin && (
        <button
          onClick={() => go({ name: 'admin' })}
          title="管理"
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            justifyContent: collapsed ? 'center' : 'flex-start',
            background: route.name === 'admin' ? rgba(theme.accent2, 0.14) : 'transparent',
            border: '1px solid transparent',
            borderLeft: route.name === 'admin' ? `2px solid ${theme.accent2}` : '2px solid transparent',
            color: route.name === 'admin' ? theme.accent2 : theme.muted,
            padding: collapsed ? '10px 0' : '9px 11px',
            borderRadius: 8, fontSize: 12.5, cursor: 'pointer', font: 'inherit',
            width: '100%', textAlign: 'left',
          }}
        >
          <span style={{ fontSize: 10, minWidth: 18, color: route.name === 'admin' ? theme.accent2 : rgba(theme.muted, 0.7) }}>06</span>
          {!collapsed && <span>管理</span>}
        </button>
      )}

      <div style={{ flex: 1 }} />

      {/* 快捷开关 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 8 }}>
        <button
          onClick={() => setUi({ ojLayout: 'topbar' })}
          title="切换为顶部导航栏"
          style={railBtn(theme)}
        >
          <span style={{ fontSize: 11 }}>⬒</span>
          {!collapsed && <span style={{ fontSize: 11 }}>顶部栏</span>}
        </button>
        <button
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? '展开' : '收起'}
          style={railBtn(theme)}
        >
          <span style={{ fontSize: 11 }}>{collapsed ? '»' : '«'}</span>
          {!collapsed && <span style={{ fontSize: 11 }}>收起</span>}
        </button>
      </div>

      {/* 账号 */}
      <div style={{
        borderTop: `1px solid ${theme.border}`, paddingTop: 10,
        display: 'flex', flexDirection: 'column', gap: 6,
      }}>
        {collapsed ? (
          <div style={{ textAlign: 'center', fontSize: 15 }}>👤</div>
        ) : (
          <div style={{ fontSize: 11.5, color: theme.muted, paddingLeft: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {me ? (<><span style={{ color: theme.accent }}>{me}</span>{tier ? ` · ${tier}` : ''}</>) : '未登录'}
          </div>
        )}
        <AuthBar />
      </div>
    </aside>
  );
}

function railBtn(theme: any): React.CSSProperties {
  return {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
    background: 'transparent', border: `1px solid ${theme.border}`,
    color: theme.muted, borderRadius: 7, padding: '6px 0',
    fontSize: 11, cursor: 'pointer', font: 'inherit',
  };
}

/** 侧栏模式下的顶部细条（主页链接 + 面包屑） */
function SlimHeader() {
  const { theme, route, ui } = useOj();
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '10px 26px',
      borderBottom: `1px solid ${theme.border}`,
      background: rgba(theme.bg[0], 0.4),
      backdropFilter: `blur(${ui.glass.blur}px)`,
      position: 'sticky', top: 0, zIndex: 30,
    }}>
      <span style={{ fontSize: 11, color: theme.muted, letterSpacing: 0.8 }}>
        {route.name === 'problem' ? '题库 / 题目' : route.name === 'admin' ? '管理' : '控制台'}
      </span>
      <div style={{ flex: 1 }} />
      <a href="/" style={{ color: theme.muted, fontSize: 12, textDecoration: 'none' }}>← 主页</a>
    </div>
  );
}

/** 由 ui 配置生成 CSS 变量 */
function buildCssVars(ui: any, theme: any): string {
  const c = ui.colors;
  const radius = ui.glass.radius;
  const glow = ui.glass.glow / 100;
  // 毛玻璃只在模糊值 > 0 时启用；未启用时完全不加 backdrop-filter，避免闪烁
  const panelFilter = ui.glass.blur > 0 ? `blur(${ui.glass.blur}px) saturate(1.12)` : 'none';
  const density = ui.density / 100;
  return `
:root{
  --oj-radius:${radius}px;
  --oj-glow:${glow};
  --oj-blur:${ui.glass.blur}px;
  --oj-panel-filter:${panelFilter};
  --oj-accent:${c.accent};
  --oj-accent2:${c.accent2};
  --oj-text:${c.text};
  --oj-muted:${c.muted};
  --oj-border:${rgba(c.text, 0.14)};
}
*{box-sizing:border-box;}
body{
  font-family:${FONTS[ui.font] || FONTS.sans};
  line-height:${1.62 * density};
}
::selection{background:${rgba(c.accent, 0.3)};color:${c.text};}
::-webkit-scrollbar{width:9px;height:9px;}
::-webkit-scrollbar-track{background:transparent;}
::-webkit-scrollbar-thumb{background:${rgba(c.accent, 0.28)};border-radius:5px;}
::-webkit-scrollbar-thumb:hover{background:${rgba(c.accent, 0.5)};}
`;
}

// ---------------- 顶栏 ----------------
function TopBar() {
  const { theme, me, isAdmin, route, go } = useOj();
  const nav = [
    { key: 'list', label: '题库' },
    { key: 'contests', label: '比赛' },
    { key: 'ranking', label: '排行榜' },
    { key: 'submissions', label: '我的提交' },
    { key: 'settings', label: '外观' },
  ] as const;

  return (
    <header style={{
      display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
      padding: '10px 20px',
      background: 'rgba(4,10,18,0.62)',
      backdropFilter: 'blur(18px) saturate(1.3)',
      WebkitBackdropFilter: 'blur(18px) saturate(1.3)',
      borderBottom: `1px solid ${theme.accent}26`,
      boxShadow: `0 1px 0 ${theme.accent}14, 0 8px 32px rgba(0,0,0,0.4)`,
      marginBottom: 18,
      position: 'sticky',
      top: 0,
      zIndex: 50,
    }}>
      <div onClick={() => go({ name: 'list' })} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
        <span style={{
          fontSize: 20, width: 34, height: 34, borderRadius: 9,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: `linear-gradient(135deg, ${theme.accent}2e, ${theme.accent2}1a)`,
          border: `1px solid ${theme.accent}44`,
        }}>⚖️</span>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: 0.6, lineHeight: 1.2 }}>信息学 OJ</div>
          <div style={{ fontSize: 10, color: theme.muted, letterSpacing: 1.2, textTransform: 'uppercase' }}>
            Core Online Judge
          </div>
        </div>
      </div>

      <nav style={{ display: 'flex', gap: 2, marginLeft: 8, flexWrap: 'wrap' }}>
        {nav.map((n) => {
          const on = route.name === n.key
            || (n.key === 'list' && route.name === 'problem')
            || (n.key === 'contests' && route.name === 'contest');
          return (
            <button key={n.key} onClick={() => go({ name: n.key } as never)} style={{
              position: 'relative',
              background: on ? `${theme.accent}1c` : 'transparent',
              border: '1px solid transparent',
              color: on ? theme.accent : theme.muted,
              padding: '7px 15px', borderRadius: 7, fontSize: 13, cursor: 'pointer',
              font: 'inherit', transition: 'all .15s', fontWeight: on ? 600 : 400,
            }}
              onMouseEnter={(e) => { if (!on) e.currentTarget.style.color = theme.text; }}
              onMouseLeave={(e) => { if (!on) e.currentTarget.style.color = theme.muted; }}
            >
              {n.label}
              {on && (
                <span style={{
                  position: 'absolute', left: 12, right: 12, bottom: -1, height: 2,
                  background: `linear-gradient(90deg, ${theme.accent}, ${theme.accent2})`,
                  borderRadius: 2,
                }} />
              )}
            </button>
          );
        })}
        {isAdmin && (
          <button onClick={() => go({ name: 'admin' })} style={{
            background: route.name === 'admin' ? `${theme.accent2}1c` : 'transparent',
            border: '1px solid transparent',
            color: route.name === 'admin' ? theme.accent2 : theme.muted,
            padding: '7px 15px', borderRadius: 7, fontSize: 13, cursor: 'pointer', font: 'inherit',
          }}>管理</button>
        )}
      </nav>

      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
        <a href="/" style={{ color: theme.muted, fontSize: 12.5, textDecoration: 'none' }}>← 主页</a>
        <AuthBar />
      </div>
    </header>
  );
}

// ---------------- 路由 ----------------
function Router() {
  const { route } = useOj();
  switch (route.name) {
    case 'list': return <ProblemList />;
    case 'problem': return <ProblemView slug={route.slug} />;
    case 'submissions': return <MySubmissions />;
    case 'ranking': return <Ranking />;
    case 'contests': return <ContestList />;
    case 'contest': return <ContestView slug={route.slug} />;
    case 'admin': return <AdminPanel />;
    case 'settings': return <AppearanceStudio />;
    default: return <ProblemList />;
  }
}

// ---------------- 题库列表 ----------------
function ProblemList() {
  const { theme, go, isAdmin } = useOj();
  const [list, setList] = useState<ProblemSummary[]>([]);
  const [langs, setLangs] = useState<Language[]>([]);
  const [ping, setPing] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [diff, setDiff] = useState<'all' | Difficulty>('all');
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'solved' | 'unsolved'>('all');
  const [diffOpen, setDiffOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [solved, setSolved] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    const r = await callOj('ojProblems', {});
    if (r.ok) {
      setList(r.list || []);
      setLangs(r.languages || []);
    }
    const mine = await callOj('ojMySubmissions', { limit: 200 });
    if (mine.ok) {
      setSolved(new Set((mine.list || []).filter((s: Submission) => s.verdict === 'AC').map((s: Submission) => s.slug)));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    callOj('ojPing', {}).then((r) => {
      setPing(r);
    });
  }, [load]);

  // 所有出现过的标签（用于筛选）
  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const p of list) for (const t of p.tags || []) s.add(t);
    return [...s].sort((a, b) => a.localeCompare(b, 'zh'));
  }, [list]);

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return list.filter((p) => {
      if (diff !== 'all' && p.difficulty !== diff) return false;
      if (statusFilter === 'solved' && !solved.has(p.slug)) return false;
      if (statusFilter === 'unsolved' && solved.has(p.slug)) return false;
      // 标签：必须包含所有选中的标签
      if (tagFilter.length > 0) {
        const pt = p.tags || [];
        for (const t of tagFilter) if (!pt.includes(t)) return false;
      }
      if (kw) {
        const hay = `${p.title} ${p.slug} ${p.code || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [list, q, diff, tagFilter, statusFilter, solved]);

  return (
    <div>
      <SectionTitle title="题库" sub={list.length ? `共 ${list.length} 道题` : '还没有题目'} />

      {ping && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: ping.reachable ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.1)',
          border: `1px solid ${ping.reachable ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.35)'}`,
          borderRadius: 9, padding: '8px 14px', fontSize: 12, marginBottom: 14,
          color: ping.reachable ? '#86efac' : '#fca5a5',
        }}>
          <span style={{
            width: 7, height: 7, borderRadius: '50%',
            background: ping.reachable ? '#22c55e' : '#ef4444',
            boxShadow: ping.reachable ? '0 0 8px #22c55e' : 'none',
          }} />
          <span>判题服务 {ping.reachable ? '正常' : '不可用'}</span>
          <span style={{ color: theme.muted }}>·</span>
          <span style={{ color: theme.muted }}>{ping.backend || 'paiza.io'}</span>
          {ping.latencyMs != null && (
            <span style={{ color: theme.muted, fontVariantNumeric: 'tabular-nums' }}>· {ping.latencyMs}ms</span>
          )}
          {!ping.reachable && ping.message && (
            <span style={{ color: theme.muted }}>· {ping.message}</span>
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索题号、标题、标签…"
          style={{ ...inputStyle(theme, 280), paddingLeft: 12 }}
        />

        {/* 难度下拉（可搜索） */}
        <Dropdown
          theme={theme}
          open={diffOpen}
          onToggle={() => { setDiffOpen((v) => !v); setTagOpen(false); }}
          onClose={() => setDiffOpen(false)}
          label={diff === 'all' ? '全部难度' : DIFF_LABEL[diff as Difficulty]}
          labelColor={diff === 'all' ? theme.text : DIFF_COLOR[diff as Difficulty]}
          width={210}
        >
          {({ close }) => (
            <div>
              <button
                onClick={() => { setDiff('all'); close(); }}
                style={dropItem(theme, diff === 'all')}
              >全部难度</button>
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.key}
                  onClick={() => { setDiff(d.key); close(); }}
                  style={dropItem(theme, diff === d.key)}
                >
                  <span style={{
                    display: 'inline-block', width: 7, height: 7, borderRadius: '50%',
                    background: DIFF_COLOR[d.key], marginRight: 8,
                  }} />
                  {d.label}
                </button>
              ))}
            </div>
          )}
        </Dropdown>

        {/* 标签多选 */}
        <Dropdown
          theme={theme}
          open={tagOpen}
          onToggle={() => { setTagOpen((v) => !v); setDiffOpen(false); }}
          onClose={() => setTagOpen(false)}
          label={tagFilter.length ? `标签 · ${tagFilter.length}` : '全部标签'}
          labelColor={tagFilter.length ? theme.accent : theme.text}
          width={240}
        >
          {({ close }) => (
            <div>
              <div style={{ display: 'flex', gap: 6, padding: '6px 8px 8px', borderBottom: `1px solid ${theme.border}`, marginBottom: 6 }}>
                <button
                  onClick={() => setTagFilter([])}
                  style={{ ...miniBtn(theme), flex: 1 }}
                >清空</button>
                <button onClick={close} style={{ ...miniBtn(theme), flex: 1 }}>完成</button>
              </div>
              <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                {allTags.length === 0 && (
                  <div style={{ padding: 10, fontSize: 12, color: theme.muted }}>还没有标签</div>
                )}
                {allTags.map((t) => {
                  const on = tagFilter.includes(t);
                  return (
                    <button
                      key={t}
                      onClick={() => setTagFilter((cur) => on ? cur.filter((x) => x !== t) : [...cur, t])}
                      style={dropItem(theme, on)}
                    >
                      <span style={{
                        display: 'inline-block', width: 13, height: 13, borderRadius: 3,
                        border: `1px solid ${on ? theme.accent : theme.border}`,
                        background: on ? theme.accent : 'transparent',
                        marginRight: 8, verticalAlign: 'middle',
                      }} />
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Dropdown>

        {/* 通过状态 */}
        {(['all', 'solved', 'unsolved'] as const).map((s) => {
          const on = statusFilter === s;
          const label = s === 'all' ? '全部状态' : s === 'solved' ? '已通过' : '未通过';
          return (
            <button key={s} onClick={() => setStatusFilter(s)} style={{
              background: on ? `${theme.accent}1e` : 'transparent',
              border: `1px solid ${on ? theme.accent : theme.border}`,
              color: on ? theme.accent : theme.muted,
              padding: '7px 13px', borderRadius: 8, fontSize: 12.5,
              cursor: 'pointer', font: 'inherit', whiteSpace: 'nowrap',
            }}>{label}</button>
          );
        })}

        <div style={{ flex: 1 }} />

        {(diff !== 'all' || tagFilter.length || statusFilter !== 'all' || q) && (
          <button
            onClick={() => { setDiff('all'); setTagFilter([]); setStatusFilter('all'); setQ(''); }}
            style={miniBtn(theme)}
          >清除筛选</button>
        )}
      </div>

      {/* 已选标签 */}
      {tagFilter.length > 0 && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 11.5, color: theme.muted }}>已选标签：</span>
          {tagFilter.map((t) => (
            <span key={t} style={{
              fontSize: 11.5, color: theme.accent, background: `${theme.accent}1a`,
              border: `1px solid ${theme.accent}55`, borderRadius: 999,
              padding: '2px 10px', cursor: 'pointer',
            }} onClick={() => setTagFilter((cur) => cur.filter((x) => x !== t))}>
              {t} ×
            </span>
          ))}
        </div>
      )}

      {loading ? (
        <Empty theme={theme} text="加载中…" />
      ) : filtered.length === 0 ? (
        <Empty theme={theme} text={list.length === 0 ? '题库是空的。管理员可以在「管理」里新建题目。' : '没有匹配的题目'} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map((p, i) => {
            const ok = solved.has(p.slug);
            return (
            <div
              key={p.slug}
              onClick={() => go({ name: 'problem', slug: p.slug })}
              style={{
                display: 'flex', alignItems: 'center', gap: 14,
                background: ok ? `${theme.accent}0a` : theme.panel,
                border: `1px solid ${ok ? `${theme.accent}44` : theme.border}`,
                borderRadius: 11, padding: '13px 18px', cursor: 'pointer',
                transition: 'all .15s', position: 'relative', overflow: 'hidden',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = theme.accent;
                e.currentTarget.style.transform = 'translateX(3px)';
                e.currentTarget.style.boxShadow = `0 4px 20px ${theme.accent}1a`;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = ok ? `${theme.accent}44` : theme.border;
                e.currentTarget.style.transform = 'none';
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              {/* 左侧通过状态条 */}
              <span style={{
                position: 'absolute', left: 0, top: 0, bottom: 0, width: 3,
                background: ok ? '#22c55e' : 'transparent',
              }} />
              <span style={{
                width: 30, color: ok ? '#22c55e' : theme.muted,
                fontSize: 13, fontVariantNumeric: 'tabular-nums', fontWeight: ok ? 700 : 400,
              }}>
                {ok ? '✓' : String(i + 1).padStart(2, '0')}
              </span>
              {/* 题号：AC 后仍然显示 */}
              <span style={{
                fontSize: 12, fontWeight: 700, fontVariantNumeric: 'tabular-nums',
                color: p.series === 'c' ? theme.accent2 : theme.accent,
                minWidth: 56, letterSpacing: 0.3,
              }}>{p.code || '—'}</span>
              <span style={{ fontSize: 14.5, fontWeight: 600, flex: 1 }}>{p.title}</span>
              {p.tags.length > 0 && (
                <span style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {p.tags.slice(0, 2).map((t) => (
                    <span key={t} style={{
                      fontSize: 10.5, color: theme.muted,
                      border: `1px solid ${theme.border}`,
                      borderRadius: 4, padding: '0 6px',
                    }}>{t}</span>
                  ))}
                </span>
              )}
              <span style={{
                fontSize: 11, padding: '2px 10px', borderRadius: 999,
                color: DIFF_COLOR[p.difficulty], background: `${DIFF_COLOR[p.difficulty]}1e`,
                border: `1px solid ${DIFF_COLOR[p.difficulty]}55`,
                minWidth: 40, textAlign: 'center', whiteSpace: 'nowrap',
              }}>{p.difficultyLabel || DIFF_LABEL[p.difficulty]}</span>
              <span style={{
                fontSize: 11, color: theme.muted, minWidth: 66,
                textAlign: 'right', fontVariantNumeric: 'tabular-nums',
              }}>
                {p.testCount} 点
              </span>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------- 题目详情 ----------------
function ProblemView({ slug }: { slug: string }) {
  const { theme, me, go } = useOj();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [langs, setLangs] = useState<Language[]>([]);
  const [lang, setLang] = useState('cpp');
  const [code, setCode] = useState('');
  const [fontSize, setFontSize] = useState(14);
  const [judging, setJudging] = useState(false);
  const [result, setResult] = useState<Submission | null>(null);
  const [tab, setTab] = useState<'desc' | 'solutions' | 'comments'>('desc');
  const [solutions, setSolutions] = useState<Solution[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newSolution, setNewSolution] = useState('');
  const [newComment, setNewComment] = useState('');

  // ---- 自测面板 ----
  const [showSelfTest, setShowSelfTest] = useState(false);
  const [testInput, setTestInput] = useState('');
  const [testRunning, setTestRunning] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const r = await callOj('ojProblem', { slug });
      if (r.ok) {
        setProblem(r.problem);
        setLangs(r.problem ? [] : []);
      } else {
        useOj.getState().say(r.message || '题目加载失败');
      }
      const pl = await callOj('ojIssues' in globalThis ? 'ojProblems' : 'ojProblems', {});
      if (pl.ok) setLangs(pl.languages || []);
      const saved = localStorage.getItem(CODE_KEY + slug + '_' + lang);
      setCode(saved || DEFAULT_CODE[lang] || '');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // 切语言时换模板
  useEffect(() => {
    const saved = localStorage.getItem(CODE_KEY + slug + '_' + lang);
    setCode(saved || DEFAULT_CODE[lang] || '');
  }, [lang, slug]);

  const onCode = (v: string) => {
    setCode(v);
    try { localStorage.setItem(CODE_KEY + slug + '_' + lang, v); } catch { /* ignore */ }
  };

  const submit = async () => {
    if (!me) { useOj.getState().say('请先登录'); return; }
    if (!code.trim()) { useOj.getState().say('代码是空的'); return; }
    setJudging(true);
    setResult(null);
    const r = await callOj('ojSubmit', { slug, language: lang, source: code });
    setJudging(false);
    if (r.ok) {
      setResult(r.submission);
      useOj.getState().say(`${VERDICT_LABEL[r.submission.verdict] || r.submission.verdict}`);
    } else {
      useOj.getState().say(r.message || '提交失败');
    }
  };

  const loadCommunity = async () => {
    const s = await callOj('ojSolutions', { slug });
    if (s.ok) setSolutions(s.list || []);
    const c = await callOj('ojComments', { slug });
    if (c.ok) setComments(c.list || []);
  };

  /**
   * 自测：用给定输入跑代码，不判题、不计入提交。
   * 面板按钮和样例旁「运行」都走这里。
   */
  const runSelfTest = async (inputOverride?: string) => {
    if (!me) { useOj.getState().say('请先登录后再自测'); return; }
    if (!code.trim()) { useOj.getState().say('代码是空的'); return; }
    const stdin = inputOverride != null ? inputOverride : testInput;
    if (inputOverride != null) setTestInput(inputOverride);

    setShowSelfTest(true);
    setTestRunning(true);
    setTestResult(null);
    try {
      const r = await callOj('ojRun', {
        language: lang,
        source: code,
        input: stdin,
        timeLimit: problem?.timeLimit || 1000,
      });
      if (r.ok) {
        setTestResult(r.result);
      } else {
        setTestResult({
          status: 'ERROR',
          message: r.message || '自测失败',
          stdout: '', stderr: '', compileOutput: '',
          timeMs: 0, memoryKb: 0,
        });
      }
    } catch (e: any) {
      setTestResult({
        status: 'ERROR',
        message: e?.message || '自测失败',
        stdout: '', stderr: '', compileOutput: '',
        timeMs: 0, memoryKb: 0,
      });
    }
    setTestRunning(false);
  };
  useEffect(() => {
    if (tab === 'solutions' || tab === 'comments') loadCommunity();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  if (!problem) return <Empty theme={theme} text="加载中…" />;

  return (
    <div>
      <button onClick={() => go({ name: 'list' })} style={{
        background: 'transparent', border: 0, color: theme.muted,
        fontSize: 13, cursor: 'pointer', marginBottom: 12, padding: 0, font: 'inherit',
      }}>← 返回题库</button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: theme.accent, letterSpacing: 0.4 }}>{problem.code || ''}</span>
        <h1 style={{ margin: 0, fontSize: 22 }}>{problem.title}</h1>
        <span style={{
          fontSize: 12, padding: '3px 11px', borderRadius: 999,
          color: DIFF_COLOR[problem.difficulty], background: `${DIFF_COLOR[problem.difficulty]}1e`,
          border: `1px solid ${DIFF_COLOR[problem.difficulty]}55`,
        }}>{problem.difficultyLabel || DIFF_LABEL[problem.difficulty]}</span>
        <span style={{ fontSize: 12, color: theme.muted }}>
          时限 {problem.timeLimit} ms · 内存 {(problem.memoryLimit / 1024).toFixed(0)} MB
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16 }}>
        {/* 左侧：题目 */}
        <div style={panelStyle(theme)}>
          <div style={{ display: 'flex', gap: 4, marginBottom: 14 }}>
            {([['desc', '题目'], ['solutions', '题解'], ['comments', '讨论']] as const).map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} style={{
                background: tab === k ? `${theme.accent}22` : 'transparent',
                border: `1px solid ${tab === k ? theme.accent : 'transparent'}`,
                color: tab === k ? theme.accent : theme.muted,
                padding: '5px 14px', borderRadius: 7, fontSize: 12.5, cursor: 'pointer', font: 'inherit',
              }}>{l}</button>
            ))}
          </div>

          {tab === 'desc' && (
            <div>
              <Markdown text={problem.statement} theme={theme} />
              <Block title="输入格式" theme={theme}>
                <Markdown text={problem.inputFormat} theme={theme} />
              </Block>
              <Block title="输出格式" theme={theme}>
                <Markdown text={problem.outputFormat} theme={theme} />
              </Block>
              {problem.samples.length > 0 && (
                <Block title="样例" theme={theme}>
                  {problem.samples.map((s, i) => (
                    <div key={i} style={{ marginBottom: 14 }}>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 6, alignItems: 'center' }}>
                        <span style={{ fontSize: 11.5, color: theme.muted }}>输入 {i + 1}</span>
                        <CopyBtn text={s.input} theme={theme} />
                        <button
                          onClick={() => runSelfTest(s.input)}
                          title="用这份样例作为输入运行"
                          style={{
                            background: `${theme.accent}1a`,
                            border: `1px solid ${theme.accent}66`,
                            color: theme.accent,
                            borderRadius: 5, padding: '1px 8px',
                            fontSize: 10.5, cursor: 'pointer', font: 'inherit',
                          }}
                        >▶ 运行</button>
                      </div>
                      <pre style={preStyle(theme)}>{s.input}</pre>
                      <div style={{ display: 'flex', gap: 8, margin: '9px 0 6px', alignItems: 'center' }}>
                        <span style={{ fontSize: 11.5, color: theme.muted }}>输出 {i + 1}</span>
                        <CopyBtn text={s.output} theme={theme} />
                      </div>
                      <pre style={preStyle(theme)}>{s.output}</pre>
                      {s.note && (
                        <div style={{ fontSize: 11.5, color: theme.muted, marginTop: 6 }}>
                          <Markdown text={s.note} theme={theme} compact />
                        </div>
                      )}
                    </div>
                  ))}
                </Block>
              )}
              {problem.hint && (
                <Block title="提示" theme={theme}>
                  <Markdown text={problem.hint} theme={theme} />
                </Block>
              )}
            </div>
          )}

          {tab === 'solutions' && (
            <div>
              {me && (
                <div style={{ marginBottom: 14 }}>
                  <textarea
                    value={newSolution}
                    onChange={(e) => setNewSolution(e.target.value)}
                    placeholder="分享你的思路…（支持纯文本）"
                    style={{ ...inputStyle(theme, '100%'), height: 90, resize: 'vertical', fontFamily: 'inherit' }}
                  />
                  <button
                    onClick={async () => {
                      const r = await callOj('ojAddSolution', { slug, content: newSolution });
                      if (r.ok) { setNewSolution(''); loadCommunity(); useOj.getState().say('已发布'); }
                      else useOj.getState().say(r.message || '发布失败');
                    }}
                    style={{ ...btnPrimary(theme), marginTop: 8 }}
                  >发布题解</button>
                </div>
              )}
              {solutions.length === 0 ? <div style={{ color: theme.muted, fontSize: 13 }}>还没有题解</div> : (
                solutions.map((s) => (
                  <div key={s.id} style={{
                    borderBottom: `1px solid ${theme.border}`, paddingBottom: 12, marginBottom: 12,
                  }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 6 }}>
                      <b style={{ fontSize: 13, color: theme.accent }}>{s.username}</b>
                      <span style={{ fontSize: 11.5, color: theme.muted }}>{fmtTime(s.createdAt)}</span>
                      <button
                        onClick={async () => {
                          const r = await callOj('ojLikeSolution', { id: s.id });
                          if (r.ok) loadCommunity();
                        }}
                        style={{
                          marginLeft: 'auto', background: 'transparent',
                          border: `1px solid ${theme.border}`, color: theme.muted,
                          borderRadius: 6, padding: '2px 10px', fontSize: 11.5, cursor: 'pointer', font: 'inherit',
                        }}
                      >👍 {s.likes.length}</button>
                    </div>
                    <Markdown text={s.content} theme={theme} compact />
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'comments' && (
            <div>
              {me && (
                <div style={{ marginBottom: 14 }}>
                  <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="说点什么…"
                    style={{ ...inputStyle(theme, '100%'), height: 70, resize: 'vertical', fontFamily: 'inherit' }}
                  />
                  <button
                    onClick={async () => {
                      const r = await callOj('ojAddComment', { slug, content: newComment });
                      if (r.ok) { setNewComment(''); loadCommunity(); }
                      else useOj.getState().say(r.message || '发送失败');
                    }}
                    style={{ ...btnPrimary(theme), marginTop: 8 }}
                  >发送</button>
                </div>
              )}
              {comments.length === 0 ? <div style={{ color: theme.muted, fontSize: 13 }}>还没有讨论</div> : (
                comments.map((c) => (
                  <div key={c.id} style={{ borderBottom: `1px solid ${theme.border}`, paddingBottom: 10, marginBottom: 10 }}>
                    <div style={{ fontSize: 12, marginBottom: 4 }}>
                      <b style={{ color: theme.accent }}>{c.username}</b>
                      <span style={{ color: theme.muted, marginLeft: 8 }}>{fmtTime(c.createdAt)}</span>
                    </div>
                    <Markdown text={c.content} theme={theme} compact />
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* 右侧：代码 + 结果 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ ...panelStyle(theme), display: 'flex', flexDirection: 'column', flex: 1, minHeight: 420 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
              <select value={lang} onChange={(e) => setLang(e.target.value)} style={inputStyle(theme, 140)}>
                {langs.map((l) => <option key={l.key} value={l.key}>{l.short}</option>)}
                {langs.length === 0 && <option value="cpp">C++</option>}
              </select>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: theme.muted }}>
                <span>字号</span>
                <button onClick={() => setFontSize((f) => Math.max(11, f - 1))} style={miniBtn(theme)}>−</button>
                <span style={{ minWidth: 20, textAlign: 'center' }}>{fontSize}</span>
                <button onClick={() => setFontSize((f) => Math.min(24, f + 1))} style={miniBtn(theme)}>+</button>
              </div>
              <div style={{ flex: 1 }} />
              <button
                onClick={() => setShowSelfTest((v) => !v)}
                style={{
                  ...btnGhost(theme),
                  borderColor: showSelfTest ? theme.accent : theme.border,
                  color: showSelfTest ? theme.accent : theme.muted,
                }}
              >
                {showSelfTest ? '收起自测' : '⚡ 自测'}
              </button>
              <button onClick={submit} disabled={judging} style={btnPrimary(theme)}>
                {judging ? '评测中…' : '▶ 提交'}
              </button>
            </div>
            <div style={{ flex: 1, minHeight: 320 }}>
              <MonacoEditor value={code} onChange={onCode} language={lang} theme={theme} fontSize={fontSize} />
            </div>
          </div>

          {showSelfTest && (
            <SelfTestPanel
              theme={theme}
              input={testInput}
              onInput={setTestInput}
              running={testRunning}
              result={testResult}
              onRun={() => runSelfTest()}
              onClose={() => setShowSelfTest(false)}
              expected={problem.samples[0]?.output}
            />
          )}

          {result && <ResultPanel sub={result} theme={theme} />}
        </div>
      </div>
    </div>
  );
}

// ---------------- 自测面板 ----------------
const TEST_STATUS: Record<string, { label: string; color: string }> = {
  OK: { label: '运行完成', color: '#22c55e' },
  CE: { label: '编译错误', color: '#a855f7' },
  RE: { label: '运行时错误', color: '#f97316' },
  TLE: { label: '运行超时', color: '#f59e0b' },
  JUDGE_ERROR: { label: '判题服务异常', color: '#64748b' },
  ERROR: { label: '自测失败', color: '#ef4444' },
};

function SelfTestPanel({
  theme, input, onInput, running, result, onRun, onClose, expected,
}: {
  theme: any;
  input: string;
  onInput: (v: string) => void;
  running: boolean;
  result: any;
  onRun: () => void;
  onClose: () => void;
  expected?: string;
}) {
  const st = result ? (TEST_STATUS[result.status] || TEST_STATUS.ERROR) : null;
  const ok = result && result.status === 'OK';

  // 和样例输出比对（仅当有样例时提示）
  const matchesExpected = (() => {
    if (!ok || expected == null) return null;
    const norm = (s: string) => String(s).replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n+$/, '');
    return norm(result.stdout) === norm(expected);
  })();

  return (
    <div style={{
      ...panelStyle(theme),
      marginTop: 14,
      borderColor: st ? `${st.color}55` : theme.border,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <span style={{ fontSize: 14, fontWeight: 700 }}>⚡ 自测</span>
        <span style={{ fontSize: 11.5, color: theme.muted }}>
          用自己的输入跑一遍，不判题、不计入提交
        </span>
        <div style={{ flex: 1 }} />
        {result && st && (
          <span style={{ fontSize: 12, color: st.color, fontWeight: 600 }}>{st.label}</span>
        )}
        {result && ok && (
          <span style={{ fontSize: 11.5, color: theme.muted, fontVariantNumeric: 'tabular-nums' }}>
            {result.timeMs} ms · {(result.memoryKb / 1024).toFixed(1)} MB
          </span>
        )}
        <button onClick={onClose} style={miniBtn(theme)}>收起</button>
      </div>

      {matchesExpected != null && (
        <div style={{
          fontSize: 11.5, marginBottom: 10, padding: '6px 10px', borderRadius: 7,
          background: matchesExpected ? 'rgba(34,197,94,0.1)' : 'rgba(251,146,60,0.1)',
          border: `1px solid ${matchesExpected ? 'rgba(34,197,94,0.32)' : 'rgba(251,146,60,0.32)'}`,
          color: matchesExpected ? '#86efac' : '#fdba74',
        }}>
          {matchesExpected ? '✓ 输出与样例 1 一致' : '⚠ 输出与样例 1 不一致'}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {/* 输入 */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
            <span style={{ fontSize: 11.5, color: theme.muted }}>输入</span>
            <button onClick={() => onInput('')} style={miniBtn(theme)}>清空</button>
          </div>
          <textarea
            value={input}
            onChange={(e) => onInput(e.target.value)}
            placeholder="在这里输入测试数据，例如：&#10;3 4"
            spellCheck={false}
            style={{
              width: '100%', height: 132, resize: 'vertical', boxSizing: 'border-box',
              background: theme.code.bg,
              border: `1px solid ${theme.border}`,
              color: theme.text,
              borderRadius: 8, padding: '9px 12px',
              fontFamily: "'JetBrains Mono', Consolas, monospace",
              fontSize: 12.5, lineHeight: 1.65, outline: 'none',
            }}
          />
        </div>

        {/* 输出 */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
            <span style={{ fontSize: 11.5, color: theme.muted }}>输出</span>
            {result?.stdout && <CopyBtn text={result.stdout} theme={theme} />}
          </div>
          <div style={{
            height: 132, overflow: 'auto', boxSizing: 'border-box',
            background: theme.code.bg,
            border: `1px solid ${theme.border}`,
            borderRadius: 8, padding: '9px 12px',
            fontFamily: "'JetBrains Mono', Consolas, monospace",
            fontSize: 12.5, lineHeight: 1.65,
            color: ok ? theme.text : theme.muted,
            whiteSpace: 'pre-wrap', wordBreak: 'break-word',
          }}>
            {running ? (
              <span style={{ color: theme.muted }}>运行中…</span>
            ) : !result ? (
              <span style={{ color: theme.muted }}>点「运行自测」后这里显示输出</span>
            ) : result.status === 'CE' ? (
              <span style={{ color: '#f0abfc' }}>{result.compileOutput || '编译失败'}</span>
            ) : result.status === 'RE' || result.status === 'TLE' ? (
              <span style={{ color: '#fdba74' }}>
                {result.message}
                {result.stderr ? '\n\n' + result.stderr : ''}
              </span>
            ) : result.status === 'JUDGE_ERROR' || result.status === 'ERROR' ? (
              <span style={{ color: '#fca5a5' }}>{result.message}</span>
            ) : result.stdout ? (
              result.stdout
            ) : (
              <span style={{ color: theme.muted }}>（无输出）</span>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'center' }}>
        <button onClick={onRun} disabled={running} style={btnPrimary(theme)}>
          {running ? '运行中…' : '▶ 运行自测'}
        </button>
        {result && result.stderr && result.status !== 'RE' && (
          <span style={{ fontSize: 11, color: theme.muted }}>（stderr 有内容，见输出面板）</span>
        )}
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 11, color: theme.muted }}>
          快捷键：Ctrl + Enter 提交
        </span>
      </div>
    </div>
  );
}

function ResultPanel({ sub, theme }: { sub: Submission; theme: any }) {
  const [expanded, setExpanded] = useState<number | null>(null);
  const color = VERDICT_COLOR[sub.verdict] || '#94a3b8';
  const cases = (sub.detail.cases || []) as CaseResult[];
  const failed = cases.filter((c) => c.verdict !== 'AC');
  const passed = cases.length - failed.length;

  // 默认展开第一个失败的测试点
  useEffect(() => {
    if (failed.length > 0) setExpanded(failed[0].index);
    else setExpanded(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub.id]);

  return (
    <div style={{ ...panelStyle(theme), borderColor: `${color}66` }}>
      {/* 头部：结论 + 时间 + 通过数 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
        <span style={{ fontSize: 17, fontWeight: 700, color }}>{VERDICT_LABEL[sub.verdict] || sub.verdict}</span>
        <span style={{ fontSize: 12, color: theme.muted, fontVariantNumeric: 'tabular-nums' }}>
          {sub.timeMs} ms · {(sub.memoryKb / 1024).toFixed(1)} MB
        </span>
        <div style={{ flex: 1 }} />
        {cases.length > 0 && (
          <span style={{ fontSize: 13, color: theme.muted, fontVariantNumeric: 'tabular-nums' }}>
            <b style={{ color, fontSize: 17 }}>{passed}</b>
            <span style={{ opacity: 0.55 }}> / {cases.length}</span>
          </span>
        )}
      </div>

      {sub.detail.message && !cases.length && (
        <div style={{ fontSize: 12.5, color: theme.muted }}>{sub.detail.message}</div>
      )}

      {/* 测试点格子（可点击展开） */}
      {cases.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
          gap: 6, marginBottom: 10,
        }}>
          {cases.map((c) => {
            const cc = VERDICT_COLOR[c.verdict] || '#64748b';
            const on = expanded === c.index;
            return (
              <button
                key={c.index}
                onClick={() => setExpanded(on ? null : c.index)}
                title={`${VERDICT_LABEL[c.verdict] || c.verdict} · ${c.timeMs}ms · ${(c.memoryKb / 1024).toFixed(1)}MB`}
                style={{
                  background: on ? `${cc}33` : `${cc}15`,
                  border: `1px solid ${on ? cc : `${cc}55`}`,
                  borderRadius: 6, padding: '6px 8px', fontSize: 10.5,
                  cursor: 'pointer', font: 'inherit', textAlign: 'left',
                  outline: 'none', transition: 'all .12s',
                }}
              >
                <div style={{ color: theme.muted, marginBottom: 2, fontSize: 9.5 }}>
                  #{String(c.index).padStart(2, '0')}
                </div>
                <div style={{ color: cc, fontWeight: 700, marginBottom: 2, fontSize: 10.5 }}>
                  {VERDICT_LABEL[c.verdict] || c.verdict}
                </div>
                <div style={{ color: theme.muted, fontSize: 9, fontVariantNumeric: 'tabular-nums' }}>
                  {c.timeMs}ms · {(c.memoryKb / 1024).toFixed(1)}MB
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 展开的测试点详情 */}
      {expanded != null && (() => {
        const c = cases.find((x) => x.index === expanded);
        if (!c) return null;
        const cc = VERDICT_COLOR[c.verdict] || '#64748b';
        return (
          <div style={{
            border: `1px solid ${cc}44`, borderRadius: 9, padding: 12,
            background: `${cc}0a`, display: 'flex', flexDirection: 'column', gap: 8,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: cc }}>
                测试点 #{String(c.index).padStart(2, '0')} · {VERDICT_LABEL[c.verdict] || c.verdict}
              </span>
              <span style={{ fontSize: 11, color: theme.muted, fontVariantNumeric: 'tabular-nums' }}>
                {c.timeMs} ms · {(c.memoryKb / 1024).toFixed(1)} MB
              </span>
              <div style={{ flex: 1 }} />
              <button onClick={() => setExpanded(null)} style={miniBtn(theme)}>收起</button>
            </div>
            {c.message && (
              <div style={{ fontSize: 11.5, color: theme.muted }}>{c.message}</div>
            )}
            {c.input && <KV k="输入" v={c.input} theme={theme} />}
            {c.expected && <KV k="期望输出" v={c.expected} theme={theme} />}
            {c.stdout && <KV k="你的输出" v={c.stdout} theme={theme} />}
            {c.stderr && <KV k="错误输出" v={c.stderr} theme={theme} />}
            {c.compileOutput && <KV k="编译信息" v={c.compileOutput} theme={theme} />}
          </div>
        );
      })()}
    </div>
  );
}

function KV({ k, v, theme }: { k: string; v: string; theme: any }) {
  return (
    <div>
      <div style={{ fontSize: 11.5, color: theme.muted, marginBottom: 3 }}>{k}</div>
      <pre style={{ ...preStyle(theme), maxHeight: 160, overflow: 'auto', margin: 0 }}>{v}</pre>
    </div>
  );
}

// ---------------- 我的提交 ----------------
function MySubmissions() {
  const { theme, me } = useOj();
  const [list, setList] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Submission | null>(null);

  useEffect(() => {
    (async () => {
      const r = await callOj('ojMySubmissions', { limit: 100 });
      if (r.ok) setList(r.list || []);
      setLoading(false);
    })();
  }, []);

  const open = async (id: number) => {
    const r = await callOj('ojSubmission', { id });
    if (r.ok) setDetail(r.submission);
    else useOj.getState().say(r.message || '加载失败');
  };

  if (!me) return <Empty theme={theme} text="请先登录（用主站账号）" />;
  if (loading) return <Empty theme={theme} text="加载中…" />;
  if (list.length === 0) return <Empty theme={theme} text="还没有提交记录" />;

  return (
    <div>
      <SectionTitle title="我的提交" sub={`共 ${list.length} 条`} />
      <div style={{ ...panelStyle(theme), padding: 0, overflow: 'hidden' }}>
        {list.map((s) => (
          <div key={s.id} onClick={() => open(s.id)} style={{
            display: 'flex', gap: 14, alignItems: 'center', padding: '11px 16px',
            borderBottom: `1px solid ${theme.border}`, cursor: 'pointer', fontSize: 13,
          }}>
            <span style={{ color: theme.muted, minWidth: 46 }}>#{s.id}</span>
            <span style={{ color: VERDICT_COLOR[s.verdict], fontWeight: 600, minWidth: 90 }}>
              {VERDICT_LABEL[s.verdict] || s.verdict}
            </span>
            <span style={{ flex: 1 }}>{s.slug}</span>
            <span style={{ color: theme.muted, minWidth: 70 }}>{s.language.toUpperCase()}</span>
            <span style={{ color: theme.muted, minWidth: 70 }}>{s.timeMs} ms</span>
            <span style={{ color: theme.muted, minWidth: 120, textAlign: 'right' }}>{fmtTime(s.createdAt)}</span>
          </div>
        ))}
      </div>
      {detail && (
        <div style={{ ...panelStyle(theme), marginTop: 14 }}>
          <div style={{ display: 'flex', gap: 12, marginBottom: 10 }}>
            <b style={{ color: VERDICT_COLOR[detail.verdict] }}>{VERDICT_LABEL[detail.verdict]}</b>
            <span style={{ color: theme.muted, fontSize: 12.5 }}>
              {detail.slug} · {detail.timeMs} ms · {(detail.memoryKb / 1024).toFixed(1)} MB
            </span>
            <button onClick={() => setDetail(null)} style={{ ...miniBtn(theme), marginLeft: 'auto' }}>关闭</button>
          </div>
          {detail.source && (
            <pre style={{ ...preStyle(theme), maxHeight: 320, overflow: 'auto' }}>{detail.source}</pre>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------- 排行榜 ----------------
function Ranking() {
  const { theme } = useOj();
  const [data, setData] = useState<{ list: { username: string; solved: number }[]; perProblem: Record<string, number> } | null>(null);

  useEffect(() => {
    callOj('ojRanking', {}).then((r) => { if (r.ok) setData({ list: r.list, perProblem: r.perProblem }); });
  }, []);

  if (!data) return <Empty theme={theme} text="加载中…" />;
  if (data.list.length === 0) return <Empty theme={theme} text="还没有人通过题目" />;

  const medal = ['🥇', '🥈', '🥉'];

  return (
    <div>
      <SectionTitle title="排行榜" sub="按通过题目数排序" />
      <div style={{ ...panelStyle(theme), padding: 0, overflow: 'hidden' }}>
        {data.list.map((u, i) => (
          <div key={u.username} style={{
            display: 'flex', gap: 14, alignItems: 'center', padding: '12px 18px',
            borderBottom: `1px solid ${theme.border}`,
            background: i < 3 ? `${theme.accent}0d` : 'transparent',
          }}>
            <span style={{ width: 40, fontSize: 16, textAlign: 'center' }}>
              {i < 3 ? medal[i] : <span style={{ color: theme.muted, fontSize: 13 }}>{i + 1}</span>}
            </span>
            <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>{u.username}</span>
            <span style={{ color: theme.accent, fontSize: 15, fontWeight: 700 }}>{u.solved}</span>
            <span style={{ color: theme.muted, fontSize: 12 }}>题</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- 比赛 ----------------
function ContestList() {
  const { theme, go, isAdmin } = useOj();
  const [list, setList] = useState<Contest[]>([]);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ slug: '', title: '', startsAt: '', endsAt: '', problems: '' });

  const load = () => callOj('ojContests', {}).then((r) => { if (r.ok) setList(r.list || []); });
  useEffect(() => { load(); }, []);

  const create = async () => {
    const r = await callOj('ojContestCreate', {
      slug: form.slug,
      title: form.title,
      startsAt: new Date(form.startsAt).getTime(),
      endsAt: new Date(form.endsAt).getTime(),
      problems: form.problems.split(/[\s,]+/).filter(Boolean),
    });
    if (r.ok) { setCreating(false); load(); useOj.getState().say('比赛已创建'); }
    else useOj.getState().say(r.message || '创建失败');
  };

  return (
    <div>
      <SectionTitle title="比赛" sub={list.length ? `${list.length} 场` : '还没有比赛'} />
      {isAdmin && (
        <div style={{ marginBottom: 14 }}>
          <button onClick={() => setCreating((c) => !c)} style={btnPrimary(theme)}>
            {creating ? '取消' : '+ 新建比赛'}
          </button>
          {creating && (
            <div style={{ ...panelStyle(theme), marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input placeholder="标识（如 spring-2026）" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} style={inputStyle(theme, '100%')} />
              <input placeholder="比赛名" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={inputStyle(theme, '100%')} />
              <input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} style={inputStyle(theme, '100%')} />
              <input type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} style={inputStyle(theme, '100%')} />
              <input placeholder="题目 slug，用空格或逗号分隔" value={form.problems} onChange={(e) => setForm({ ...form, problems: e.target.value })} style={inputStyle(theme, '100%')} />
              <button onClick={create} style={btnPrimary(theme)}>创建</button>
            </div>
          )}
        </div>
      )}
      {list.length === 0 ? <Empty theme={theme} text="还没有比赛" /> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {list.map((c) => (
            <div key={c.slug} onClick={() => go({ name: 'contest', slug: c.slug })} style={{
              ...panelStyle(theme), display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer',
            }}>
              <span style={{ fontSize: 20 }}>
                {c.status === 'running' ? '🔴' : c.status === 'upcoming' ? '⏳' : '✅'}
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{c.title}</div>
                <div style={{ fontSize: 12, color: theme.muted, marginTop: 3 }}>
                  {fmtTime(c.startsAt)} → {fmtTime(c.endsAt)}
                </div>
              </div>
              <span style={{
                fontSize: 11.5, padding: '3px 10px', borderRadius: 999,
                color: c.status === 'running' ? '#f87171' : theme.muted,
                background: c.status === 'running' ? 'rgba(248,113,113,0.15)' : 'transparent',
                border: `1px solid ${c.status === 'running' ? 'rgba(248,113,113,0.4)' : theme.border}`,
              }}>
                {c.status === 'running' ? '进行中' : c.status === 'upcoming' ? '未开始' : '已结束'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ContestView({ slug }: { slug: string }) {
  const { theme, go } = useOj();
  const [contest, setContest] = useState<Contest | null>(null);
  const [board, setBoard] = useState<{ username: string; solved: number }[]>([]);

  useEffect(() => {
    (async () => {
      const r = await callOj('ojContests', {});
      if (r.ok) setContest((r.list || []).find((c: Contest) => c.slug === slug) || null);
      const b = await callOj('ojContestBoard', { slug });
      if (b.ok) setBoard(b.list || []);
    })();
  }, [slug]);

  if (!contest) return <Empty theme={theme} text="比赛不存在" />;

  return (
    <div>
      <button onClick={() => go({ name: 'contests' })} style={{
        background: 'transparent', border: 0, color: theme.muted, fontSize: 13,
        cursor: 'pointer', marginBottom: 12, padding: 0, font: 'inherit',
      }}>← 返回比赛列表</button>
      <SectionTitle title={contest.title} sub={`${fmtTime(contest.startsAt)} → ${fmtTime(contest.endsAt)}`} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div style={panelStyle(theme)}>
          <h3 style={{ fontSize: 14, margin: '0 0 10px', color: theme.muted }}>题目</h3>
          {contest.problems.length === 0 ? <div style={{ color: theme.muted, fontSize: 13 }}>没有题目</div> : (
            contest.problems.map((p, i) => (
              <div key={p} onClick={() => go({ name: 'problem', slug: p })} style={{
                padding: '9px 0', borderBottom: `1px solid ${theme.border}`,
                cursor: 'pointer', fontSize: 13.5,
              }}>{String.fromCharCode(65 + i)}. {p}</div>
            ))
          )}
        </div>
        <div style={panelStyle(theme)}>
          <h3 style={{ fontSize: 14, margin: '0 0 10px', color: theme.muted }}>排名</h3>
          {board.length === 0 ? <div style={{ color: theme.muted, fontSize: 13 }}>还没有人通过</div> : (
            board.map((b, i) => (
              <div key={b.username} style={{
                display: 'flex', gap: 10, padding: '8px 0',
                borderBottom: `1px solid ${theme.border}`, fontSize: 13,
              }}>
                <span style={{ color: theme.muted, width: 26 }}>{i + 1}</span>
                <span style={{ flex: 1 }}>{b.username}</span>
                <span style={{ color: theme.accent }}>{b.solved}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------- 管理面板 ----------------
/** 题目编辑 / 管理面板 */
function AdminPanel() {
  const { theme } = useOj();
  const [list, setList] = useState<ProblemSummary[]>([]);
  const [perm, setPerm] = useState<OjPerm | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // 编辑表单
  const [form, setForm] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  // 自动生成
  const [genRef, setGenRef] = useState('');
  const [genLang, setGenLang] = useState('cpp');
  // 输入变量描述（可从代码自动识别，也可手改；\n 表示换行）
  const [genVars, setGenVars] = useState('');
  const [genInferred, setGenInferred] = useState(false);
  const [genBnd, setGenBnd] = useState({ nMin: 1, nMax: 10, vMin: 1, vMax: 100 });
  const [genCount, setGenCount] = useState(10);
  const [generating, setGenerating] = useState(false);
  const [genResult, setGenResult] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    const r = await callOj('ojProblems', {});
    if (r.ok) {
      setList(r.list || []);
      setPerm(r.perm || null);
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const say2 = (type: 'ok' | 'err', text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 5000);
  };

  const openEdit = async (slug: string) => {
    try {
      const r = await callOj('ojProblem', { slug });
      if (!r.ok) { say2('err', r.message || '加载失败'); return; }
      if (!r.problem) { say2('err', '返回数据为空'); return; }
      setForm({ ...r.problem, testsText: JSON.stringify(r.problem.tests || [], null, 1) });
      setGenRef('');
      setGenResult(null);
    } catch (e: any) {
      say2('err', '加载题目失败：' + (e && e.message ? e.message : String(e)));
    }
  };

  const openNew = () => {
    setForm({
      slug: '', title: '', difficulty: 'intro',
      statement: '', inputFormat: '', outputFormat: '',
      hint: '', tags: [], samples: [], timeLimit: 1000, memoryLimit: 131072,
      visible: true, tests: [], testsText: '[]',
    });
    setGenRef('');
    setGenResult(null);
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    let tests;
    try { tests = JSON.parse(form.testsText || '[]'); }
    catch { setSaving(false); say2('err', '测试点 JSON 格式错误'); return; }
    const payload = {
      slug: form.slug || undefined,
      title: form.title,
      difficulty: form.difficulty,
      statement: form.statement,
      inputFormat: form.inputFormat,
      outputFormat: form.outputFormat,
      hint: form.hint,
      tags: form.tags,
      samples: form.samples,
      tests,
      timeLimit: Number(form.timeLimit) || 1000,
      memoryLimit: Number(form.memoryLimit) || 131072,
      visible: form.visible !== false,
    };
    const r = await callOj('ojProblemSave', { problem: payload });
    setSaving(false);
    if (r.ok) {
      say2('ok', r.code ? `已保存（${r.code}）` : '已保存');
      load();
      if (r.slug) openEdit(r.slug);
    } else {
      say2('err', r.message || '保存失败');
    }
  };

  const del = async (slug: string, code: string) => {
    if (!confirm(`确定删除题目 ${code}？\n\n删除后无法恢复，相关提交记录会保留。`)) return;
    const r = await callOj('ojProblemDelete', { slug });
    if (r.ok) { say2('ok', '已删除'); setForm(null); load(); }
    else say2('err', r.message || '删除失败');
  };

  /** 从参考代码推断输入变量 */
  const inferVars = async (code: string) => {
    if (!code.trim()) return;
    const r = await callOj('ojInferVars', { code });
    if (r.ok && r.vars && r.vars.length) {
      setGenVars(r.vars.join(' '));
      setGenInferred(true);
    } else {
      setGenVars('');
      setGenInferred(false);
    }
  };

  const doGenerate = async () => {
    if (!genRef.trim()) { say2('err', '请填写参考解法代码'); return; }
    setGenerating(true);
    setGenResult(null);

    // 变量为空时先尝试自动识别
    let varsText = genVars.trim();
    if (!varsText) {
      const inf = await callOj('ojInferVars', { code: genRef });
      if (inf.ok && inf.vars && inf.vars.length) {
        varsText = inf.vars.join(' ');
        setGenVars(varsText);
        setGenInferred(true);
      }
    }

    const r = await callOj('ojGenerateTests', {
      reference: genRef,
      language: genLang,
      spec: {
        // 带换行的描述原样传给后端，后端按 \n 分组
        lines: varsText,
        vars: varsText.replace(/\\n|\n/g, ' ').split(/\s+/).filter(Boolean),
        nMin: genBnd.nMin,
        nMax: genBnd.nMax,
        value: { min: genBnd.vMin, max: genBnd.vMax },
      },
      count: genCount,
      timeLimit: Number(form?.timeLimit) || 1000,
    });
    setGenerating(false);
    setGenResult(r);
    if (r.ok) {
      const existing = (() => { try { return JSON.parse(form?.testsText || '[]'); } catch { return []; } })();
      const merged = [...existing, ...r.tests];
      setForm((f: any) => f ? { ...f, testsText: JSON.stringify(merged, null, 1) } : f);
      say2('ok', r.message || '已生成');
    } else {
      say2('err', r.message || '生成失败');
    }
  };

  if (loading) return <Empty theme={theme} text="加载中…" />;

  const canCreate = perm && (perm.canHash || perm.canCreateC);

  return (
    <div>
      <SectionTitle
        title="题目管理"
        sub={perm ? (perm.canHash
          ? `你可以创建 # 系列题目和删除题目（${perm.canDelete ? '可删除' : '不可删除'}）`
          : '你可以创建 C 系列题目，只能编辑自己的') : ''}
      />

      {msg && (
        <div style={{
          padding: '9px 14px', borderRadius: 9, marginBottom: 12, fontSize: 12.5,
          background: msg.type === 'ok' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
          border: `1px solid ${msg.type === 'ok' ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.35)'}`,
          color: msg.type === 'ok' ? '#86efac' : '#fca5a5',
        }}>{msg.text}</div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 14, alignItems: 'start' }}>
        {/* 左：题目列表 */}
        <div style={panelStyle(theme)}>
          {canCreate && (
            <button onClick={openNew} style={{ ...btnPrimary(theme), width: '100%', marginBottom: 10 }}>
              + 新建题目
            </button>
          )}
          <div style={{ maxHeight: 560, overflowY: 'auto' }}>
            {list.map((p) => {
              const editing = form && form.slug === p.slug;
              return (
              <div
                key={p.slug}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  borderBottom: `1px solid ${theme.border}`,
                  background: editing ? `${theme.accent}1e` : 'transparent',
                  borderRadius: 6,
                }}
              >
                {/* 主体：点击编辑 */}
                <button
                  onClick={() => openEdit(p.slug)}
                  title="点击编辑"
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', gap: 8,
                    padding: '7px 8px', fontSize: 12.5,
                    background: 'transparent', border: 0,
                    cursor: 'pointer', font: 'inherit', textAlign: 'left',
                    color: theme.text, minWidth: 0,
                  }}
                >
                  <span style={{
                    color: p.series === 'c' ? theme.accent2 : theme.accent,
                    fontWeight: 700, fontVariantNumeric: 'tabular-nums', minWidth: 50,
                  }}>{p.code || '—'}</span>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.title}
                  </span>
                  <span style={{ fontSize: 10, color: theme.muted }}>{p.testCount}点</span>
                </button>
                {perm?.canDelete && (
                  <button
                    onClick={() => del(p.slug, p.code)}
                    style={{ ...miniBtn(theme), marginRight: 6 }}
                  >删</button>
                )}
              </div>
              );
            })}
          </div>
        </div>

        {/* 右：编辑表单 */}
        {!form ? (
          <Empty theme={theme} text={canCreate ? '点「新建题目」或左侧题目开始编辑' : '你没有创建或编辑题目的权限'} />
        ) : (
          <div style={panelStyle(theme)}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>
                {form.slug ? `编辑 ${form.code || ''}` : '新建题目'}
              </h3>
              {!form.slug && (
                <span style={{ fontSize: 11.5, color: theme.muted }}>
                  题号会自动分配（{perm?.canHash ? '#' : 'C'} 系列顺序递增）
                </span>
              )}
              <div style={{ flex: 1 }} />
              <button onClick={() => setForm(null)} style={miniBtn(theme)}>关闭</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="标题" theme={theme}>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="如：A + B Problem" style={inputStyle(theme, '100%')} />
              </Field>
              <Field label="难度" theme={theme}>
                <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                  style={inputStyle(theme, '100%')}>
                  {DIFFICULTIES.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
                </select>
              </Field>
              <Field label="时限（毫秒）" theme={theme}>
                <input type="number" value={form.timeLimit}
                  onChange={(e) => setForm({ ...form, timeLimit: e.target.value })}
                  style={inputStyle(theme, '100%')} />
              </Field>
              <Field label="内存（KB）" theme={theme}>
                <input type="number" value={form.memoryLimit}
                  onChange={(e) => setForm({ ...form, memoryLimit: e.target.value })}
                  style={inputStyle(theme, '100%')} />
              </Field>
            </div>

            <Field label="题目描述（支持 Markdown）" theme={theme}>
              <textarea value={form.statement}
                onChange={(e) => setForm({ ...form, statement: e.target.value })}
                style={{ ...inputStyle(theme, '100%'), height: 100, resize: 'vertical', fontFamily: 'inherit' }} />
            </Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="输入格式" theme={theme}>
                <textarea value={form.inputFormat}
                  onChange={(e) => setForm({ ...form, inputFormat: e.target.value })}
                  style={{ ...inputStyle(theme, '100%'), height: 60, resize: 'vertical', fontFamily: 'inherit' }} />
              </Field>
              <Field label="输出格式" theme={theme}>
                <textarea value={form.outputFormat}
                  onChange={(e) => setForm({ ...form, outputFormat: e.target.value })}
                  style={{ ...inputStyle(theme, '100%'), height: 60, resize: 'vertical', fontFamily: 'inherit' }} />
              </Field>
            </div>
            <Field label="提示" theme={theme}>
              <textarea value={form.hint}
                onChange={(e) => setForm({ ...form, hint: e.target.value })}
                style={{ ...inputStyle(theme, '100%'), height: 50, resize: 'vertical', fontFamily: 'inherit' }} />
            </Field>

            {/* 测试点 */}
            <Field label={`测试点（JSON，当前 ${(() => { try { return JSON.parse(form.testsText || '[]').length; } catch { return 0; } })()} 个）`} theme={theme}>
              <textarea value={form.testsText}
                onChange={(e) => setForm({ ...form, testsText: e.target.value })}
                style={{
                  ...inputStyle(theme, '100%'), height: 140, resize: 'vertical',
                  fontFamily: "'JetBrains Mono', Consolas, monospace", fontSize: 11.5,
                }} />
            </Field>

            {/* 自动生成测试点 */}
            <div style={{
              border: `1px dashed ${theme.accent}55`, borderRadius: 10,
              padding: 12, marginTop: 6, background: `${theme.accent}06`,
            }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: theme.accent, marginBottom: 8 }}>
                ⚡ 自动生成测试点
              </div>
              <div style={{ fontSize: 11.5, color: theme.muted, marginBottom: 8, lineHeight: 1.7 }}>
                填一份<strong>参考解法</strong>（保证正确的代码），选好数据范围，系统会随机造数据、
                跑参考解法拿标准输出。若参考解法 <code>return 1</code> 或崩溃，该数据视为不合法并自动重造。
              </div>
              <Field label="参考解法代码" theme={theme}>
                <textarea value={genRef}
                  onChange={(e) => {
                    setGenRef(e.target.value);
                    setGenInferred(false);
                  }}
                  onBlur={() => { if (!genVars.trim()) inferVars(genRef); }}
                  placeholder="把能 AC 的代码粘贴到这里，系统会自动识别输入变量"
                  style={{
                    ...inputStyle(theme, '100%'), height: 110, resize: 'vertical',
                    fontFamily: "'JetBrains Mono', Consolas, monospace", fontSize: 11.5,
                  }} />
              </Field>

              {/* 输入变量（可自动识别，可手改，\n 表示换行） */}
              <Field
                label={`输入变量${genInferred ? '（已从代码自动识别）' : ''}`}
                theme={theme}
              >
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    value={genVars}
                    onChange={(e) => { setGenVars(e.target.value); setGenInferred(false); }}
                    placeholder="如：n m k"
                    style={{
                      ...inputStyle(theme, '100%'), flex: 1,
                      fontFamily: "'JetBrains Mono', Consolas, monospace",
                    }}
                  />
                  <button
                    onClick={() => inferVars(genRef)}
                    style={miniBtn(theme)}
                    title="从参考代码重新识别输入变量"
                  >识别</button>
                </div>
                <div style={{ fontSize: 10.5, color: theme.muted, marginTop: 4, lineHeight: 1.6 }}>
                  想换行就写成 <code style={{ padding: '0 3px' }}>n\nm k</code>（n 单独一行，m k 一行）。
                  留空则自动从代码里识别。
                </div>
                {/* 换行预览 */}
                {genVars.trim() && (
                  <div style={{
                    marginTop: 6, padding: '6px 10px', borderRadius: 7,
                    background: `${theme.accent}0d`, border: `1px dashed ${theme.accent}44`,
                    fontFamily: "'JetBrains Mono', Consolas, monospace",
                    fontSize: 11, color: theme.muted, whiteSpace: 'pre',
                  }}>
                    {genVars.replace(/\\n/g, '\n').split('\n').map((line, i) => (
                      <div key={i}>
                        {line.split(/\s+/).filter(Boolean).map((v) => (
                          <span key={v} style={{ marginRight: 10, color: theme.accent2 }}>{v}</span>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </Field>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 8 }}>
                <Field label="语言" theme={theme}>
                  <select value={genLang} onChange={(e) => setGenLang(e.target.value)} style={inputStyle(theme, '100%')}>
                    <option value="cpp">C++</option>
                    <option value="c">C</option>
                    <option value="python">Python</option>
                    <option value="java">Java</option>
                  </select>
                </Field>
                <Field label="生成数量" theme={theme}>
                  <input type="number" value={genCount}
                    onChange={(e) => setGenCount(Number(e.target.value))}
                    style={inputStyle(theme, '100%')} />
                </Field>
                <Field label="n 范围" theme={theme}>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <input type="number" value={genBnd.nMin}
                      onChange={(e) => setGenBnd({ ...genBnd, nMin: Number(e.target.value) })}
                      style={{ ...inputStyle(theme, '100%'), minWidth: 0 }} />
                    <input type="number" value={genBnd.nMax}
                      onChange={(e) => setGenBnd({ ...genBnd, nMax: Number(e.target.value) })}
                      style={{ ...inputStyle(theme, '100%'), minWidth: 0 }} />
                  </div>
                </Field>
                <Field label="数值范围" theme={theme}>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <input type="number" value={genBnd.vMin}
                      onChange={(e) => setGenBnd({ ...genBnd, vMin: Number(e.target.value) })}
                      style={{ ...inputStyle(theme, '100%'), minWidth: 0 }} />
                    <input type="number" value={genBnd.vMax}
                      onChange={(e) => setGenBnd({ ...genBnd, vMax: Number(e.target.value) })}
                      style={{ ...inputStyle(theme, '100%'), minWidth: 0 }} />
                  </div>
                </Field>
              </div>
              <button onClick={doGenerate} disabled={generating}
                style={{ ...btnPrimary(theme), marginTop: 10 }}>
                {generating ? '生成中…（约 10-30 秒）' : '⚡ 生成并追加'}
              </button>

              {genResult && (
                <div style={{
                  marginTop: 10, fontSize: 11.5,
                  color: genResult.ok ? '#86efac' : '#fca5a5',
                }}>
                  {genResult.message}
                  {genResult.stats && genResult.stats.rejected && genResult.stats.rejected.length > 0 && (
                    <div style={{ marginTop: 6, color: theme.muted }}>
                      被拒样本：{genResult.stats.rejected.map((x: any, i: number) => (
                        <div key={i} style={{ marginLeft: 10 }}>· {x.reason}（输入 {String(x.input).trim().slice(0, 30)}）</div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button onClick={save} disabled={saving} style={btnPrimary(theme)}>
                {saving ? '保存中…' : '保存'}
              </button>
              {form.slug && perm?.canDelete && (
                <button onClick={() => del(form.slug, form.code)} style={btnGhost(theme)}>删除</button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** 表单小字段 */
function Field({ label, children, theme }: { label: string; children: React.ReactNode; theme: any }) {
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ fontSize: 11, color: theme.muted, marginBottom: 4 }}>{label}</div>
      {children}
    </div>
  );
}


// ---------------- 通用 UI ----------------
function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  const { theme } = useOj();
  return (
    <div style={{ marginBottom: 16 }}>
      <h2 style={{ margin: 0, fontSize: 19 }}>{title}</h2>
      {sub && <div style={{ fontSize: 12.5, color: theme.muted, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

/** 复制按钮 */
function CopyBtn({ text, theme }: { text: string; theme: any }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        try {
          navigator.clipboard.writeText(text).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1400);
          }).catch(() => {});
        } catch { /* ignore */ }
      }}
      style={{
        background: done ? `${theme.accent}22` : 'transparent',
        border: `1px solid ${done ? theme.accent : theme.border}`,
        color: done ? theme.accent : theme.muted,
        borderRadius: 5, padding: '1px 8px', fontSize: 10.5,
        cursor: 'pointer', font: 'inherit',
      }}
    >{done ? '已复制' : '复制'}</button>
  );
}

function Block({ title, children, theme }: { title: string; children: React.ReactNode; theme: any }) {
  return (
    <div style={{ marginTop: 18 }}>
      <div style={{
        fontSize: 12, color: theme.accent, fontWeight: 600, marginBottom: 7,
        letterSpacing: 0.5,
      }}>{title}</div>
      {children}
    </div>
  );
}

function Prose({ text, theme }: { text: string; theme: any }) {
  return (
    <div style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, lineHeight: 1.85, color: theme.text }}>
      {text}
    </div>
  );
}

function Empty({ theme, text }: { theme: any; text: string }) {
  return (
    <div style={{
      ...panelStyle(theme), textAlign: 'center', padding: '60px 20px',
      color: theme.muted, fontSize: 13.5,
    }}>{text}</div>
  );
}

// ---------------- 下拉组件 ----------------
function Dropdown({
  theme, open, onToggle, onClose, label, labelColor, width, children,
}: {
  theme: any;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  label: string;
  labelColor?: string;
  width?: number;
  children: (args: { close: () => void }) => React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={onToggle} style={{
        display: 'flex', alignItems: 'center', gap: 7,
        background: open ? `${theme.accent}1a` : 'transparent',
        border: `1px solid ${open ? theme.accent : theme.border}`,
        color: labelColor || theme.text,
        padding: '7px 12px', borderRadius: 8, fontSize: 12.5,
        cursor: 'pointer', font: 'inherit', whiteSpace: 'nowrap',
      }}>
        <span>{label}</span>
        <span style={{
          fontSize: 9, color: theme.muted,
          transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s',
        }}>▼</span>
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 5px)', left: 0, zIndex: 80,
          width: width || 200,
          background: theme.panel2 || theme.panel,
          border: `1px solid ${theme.border}`,
          borderRadius: 10,
          padding: 6,
          boxShadow: '0 12px 40px rgba(0,0,0,0.55)',
          backdropFilter: 'blur(16px)',
        }}>
          {children({ close: onClose })}
        </div>
      )}
    </div>
  );
}

/** 下拉项样式 */
function dropItem(theme: any, active: boolean): React.CSSProperties {
  return {
    display: 'block', width: '100%', textAlign: 'left',
    background: active ? `${theme.accent}1e` : 'transparent',
    border: 0,
    color: active ? theme.accent : theme.text,
    padding: '7px 10px', borderRadius: 6, fontSize: 12.5,
    cursor: 'pointer', font: 'inherit', whiteSpace: 'nowrap',
  };
}

// ---------------- 样式工具 ----------------
function panelStyle(theme: any): React.CSSProperties {
  return {
    background: theme.panel,
    border: `1px solid ${theme.border}`,
    borderRadius: 'var(--oj-radius, 14px)',
    padding: 18,
    // 毛玻璃由 CSS 变量控制，未开启时完全不加 backdrop-filter，
    // 避免多层 backdrop-filter 叠加导致的全屏持续重合成（闪烁）
    backdropFilter: 'var(--oj-panel-filter, none)',
    WebkitBackdropFilter: 'var(--oj-panel-filter, none)',
    contain: 'paint',
    boxShadow: '0 4px 24px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)',
  };
}
function inputStyle(theme: any, width: number | string): React.CSSProperties {
  return {
    background: theme.panel2,
    border: `1px solid ${theme.border}`,
    color: theme.text,
    borderRadius: 8,
    padding: '8px 12px',
    fontSize: 13,
    font: 'inherit',
    outline: 'none',
    width,
    boxSizing: 'border-box',
  };
}
function btnPrimary(theme: any): React.CSSProperties {
  return {
    background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`,
    border: 0, color: '#04141a', fontWeight: 700,
    padding: '9px 20px', borderRadius: 8, fontSize: 13,
    cursor: 'pointer', font: 'inherit',
  };
}
function btnGhost(theme: any): React.CSSProperties {
  return {
    background: 'transparent',
    border: `1px solid ${theme.border}`,
    color: theme.muted,
    padding: '9px 20px', borderRadius: 8, fontSize: 13,
    cursor: 'pointer', font: 'inherit',
  };
}
function miniBtn(theme: any): React.CSSProperties {
  return {
    background: 'transparent',
    border: `1px solid ${theme.border}`,
    color: theme.muted,
    borderRadius: 6, padding: '3px 9px', fontSize: 11.5,
    cursor: 'pointer', font: 'inherit',
  };
}
function preStyle(theme: any): React.CSSProperties {
  return {
    background: theme.code.bg,
    border: `1px solid ${theme.border}`,
    borderRadius: 8, padding: '9px 12px',
    fontSize: 12.5, lineHeight: 1.7,
    fontFamily: "'JetBrains Mono', Consolas, monospace",
    color: theme.text, margin: 0,
    overflowX: 'auto', whiteSpace: 'pre-wrap',
  };
}

function fmtTime(ms: number) {
  if (!ms) return '—';
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
