import { useCallback, useEffect, useMemo, useState } from 'react';
import ParallaxBackground from './components/ParallaxBackground';
import MonacoEditor from './components/MonacoEditor';
import Markdown from './components/Markdown';
import AuthBar from './components/AuthBar';
import { useOj } from './store/ojStore';
import { callOj, login, restoreSession, getToken, clearToken, getUser } from './cloud';
import { SEED_PROBLEMS } from './seedProblems';
import {
  DIFF_COLOR, DIFF_LABEL, VERDICT_COLOR, VERDICT_LABEL,
  type Comment, type Contest, type Difficulty, type Language, type Problem,
  type ProblemSummary, type Solution, type Submission, type Verdict,
} from './types';
import { BACKGROUNDS, THEMES, THEME_BY_ID, BG_BY_ID } from './themes';

const DEFAULT_CODE: Record<string, string> = {
  cpp: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    \n    return 0;\n}\n',
  c: '#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}\n',
  python: '# 读入一行\n# n = int(input())\n\n',
  java: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        \n    }\n}\n',
};

const CODE_KEY = 'oj_code_';

export default function App() {
  const { theme, background, fx, me, isAdmin, route, toast, setMe, go, say } = useOj();
  const [booting, setBooting] = useState(true);

  // 恢复会话
  useEffect(() => {
    (async () => {
      const cached = getUser();
      if (cached) setMe(cached, '', '', false);
      const r = await restoreSession();
      if (r.ok) {
        setMe(r.username || cached, r.role || '', r.tier || 'bronze', !!r.isAdmin);
      } else if (!getToken()) {
        // 未登录：只读浏览
      }
      setBooting(false);
    })();
  }, [setMe]);

  return (
    <div style={{ position: 'relative', minHeight: '100vh', color: theme.text }}>
      <ParallaxBackground theme={theme} background={background} intensity={fx} />
      <div style={{ position: 'relative', zIndex: 1 }}>
        <TopBar />
        <main style={{ maxWidth: 1360, margin: '0 auto', padding: '0 18px 60px' }}>
          {booting ? (
            <div style={{ padding: 80, textAlign: 'center', color: theme.muted }}>加载中…</div>
          ) : (
            <Router />
          )}
        </main>
      </div>
      {toast && (
        <div style={{
          position: 'fixed', bottom: 28, left: '50%', transform: 'translateX(-50%)',
          background: theme.panel2, border: `1px solid ${theme.accent}`,
          color: theme.text, padding: '10px 20px', borderRadius: 10,
          fontSize: 13.5, zIndex: 100, boxShadow: '0 8px 30px rgba(0,0,0,0.5)',
        }}>{toast}</div>
      )}
    </div>
  );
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
    case 'settings': return <Settings />;
    default: return <ProblemList />;
  }
}

// ---------------- 题库列表 ----------------
function ProblemList() {
  const { theme, go } = useOj();
  const [list, setList] = useState<ProblemSummary[]>([]);
  const [langs, setLangs] = useState<Language[]>([]);
  const [ping, setPing] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [diff, setDiff] = useState<'all' | Difficulty>('all');
  const [seeding, setSeeding] = useState(false);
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

  const filtered = useMemo(() => {
    return list.filter((p) => {
      if (diff !== 'all' && p.difficulty !== diff) return false;
      if (q && !p.title.toLowerCase().includes(q.toLowerCase()) && !p.slug.includes(q.toLowerCase())) return false;
      return true;
    });
  }, [list, q, diff]);

  const seed = async () => {
    setSeeding(true);
    let n = 0;
    for (const p of SEED_PROBLEMS) {
      const r = await callOj('ojProblemSave', { problem: p });
      if (r.ok) n++;
    }
    setSeeding(false);
    useOj.getState().say(`导入完成：${n} / ${SEED_PROBLEMS.length} 道题`);
    load();
  };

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

      <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索题目…"
          style={inputStyle(theme, 260)}
        />
        {(['all', 'easy', 'medium', 'hard'] as const).map((d) => (
          <button key={d} onClick={() => setDiff(d)} style={{
            background: diff === d ? `${theme.accent}22` : 'transparent',
            border: `1px solid ${diff === d ? theme.accent : theme.border}`,
            color: diff === d ? theme.accent : theme.muted,
            padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer', font: 'inherit',
          }}>{d === 'all' ? '全部' : DIFF_LABEL[d]}</button>
        ))}
        <div style={{ flex: 1 }} />
        {useOj.getState().isAdmin && (
          <button onClick={seed} disabled={seeding} style={btnPrimary(theme)}>
            {seeding ? '导入中…' : `导入内置 ${SEED_PROBLEMS.length} 道题`}
          </button>
        )}
      </div>

      {loading ? (
        <Empty theme={theme} text="加载中…" />
      ) : filtered.length === 0 ? (
        <Empty theme={theme} text={list.length === 0 ? '题库是空的。管理员可以点上面的按钮导入内置题目。' : '没有匹配的题目'} />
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
                minWidth: 40, textAlign: 'center',
              }}>{DIFF_LABEL[p.difficulty]}</span>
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
        <h1 style={{ margin: 0, fontSize: 22 }}>{problem.title}</h1>
        <span style={{
          fontSize: 12, padding: '3px 11px', borderRadius: 999,
          color: DIFF_COLOR[problem.difficulty], background: `${DIFF_COLOR[problem.difficulty]}1e`,
          border: `1px solid ${DIFF_COLOR[problem.difficulty]}55`,
        }}>{DIFF_LABEL[problem.difficulty]}</span>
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
                      <div style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
                        <span style={{ fontSize: 11.5, color: theme.muted }}>输入 {i + 1}</span>
                        <CopyBtn text={s.input} theme={theme} />
                      </div>
                      <pre style={preStyle(theme)}>{s.input}</pre>
                      <div style={{ display: 'flex', gap: 10, margin: '9px 0 6px' }}>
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
              <button onClick={submit} disabled={judging} style={btnPrimary(theme)}>
                {judging ? '评测中…' : '▶ 提交'}
              </button>
            </div>
            <div style={{ flex: 1, minHeight: 320 }}>
              <MonacoEditor value={code} onChange={onCode} language={lang} theme={theme} fontSize={fontSize} />
            </div>
          </div>

          {result && <ResultPanel sub={result} theme={theme} />}
        </div>
      </div>
    </div>
  );
}

function ResultPanel({ sub, theme }: { sub: Submission; theme: any }) {
  const [open, setOpen] = useState(false);
  const color = VERDICT_COLOR[sub.verdict] || '#94a3b8';
  const f = sub.detail.fail;
  const cases = (sub.detail as any).cases as
    | { index: number; verdict: string; timeMs: number; memoryKb: number }[]
    | undefined;
  return (
    <div style={{ ...panelStyle(theme), borderColor: `${color}66` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
        <span style={{ fontSize: 17, fontWeight: 700, color }}>{VERDICT_LABEL[sub.verdict] || sub.verdict}</span>
        <span style={{ fontSize: 12, color: theme.muted }}>
          {sub.timeMs} ms · {(sub.memoryKb / 1024).toFixed(1)} MB
        </span>
        <div style={{ flex: 1 }} />
        {sub.detail.passed != null && sub.detail.total != null && (
          <span style={{ fontSize: 13, color: theme.muted, fontVariantNumeric: 'tabular-nums' }}>
            <b style={{ color, fontSize: 16 }}>{sub.detail.passed}</b>
            <span style={{ opacity: 0.6 }}> / {sub.detail.total}</span>
          </span>
        )}
      </div>

      {/* 测试点格子 */}
      {cases && cases.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(78px, 1fr))',
          gap: 6, marginBottom: 12,
        }}>
          {cases.map((c) => {
            const cc = VERDICT_COLOR[c.verdict] || '#64748b';
            return (
              <div
                key={c.index}
                title={`${VERDICT_LABEL[c.verdict] || c.verdict} · ${c.timeMs}ms · ${(c.memoryKb / 1024).toFixed(1)}MB`}
                style={{
                  background: `${cc}1a`,
                  border: `1px solid ${cc}55`,
                  borderRadius: 6,
                  padding: '6px 8px',
                  fontSize: 10.5,
                }}
              >
                <div style={{ color: theme.muted, marginBottom: 2 }}>
                  #{String(c.index).padStart(2, '0')}
                </div>
                <div style={{ color: cc, fontWeight: 700, marginBottom: 2 }}>
                  {VERDICT_LABEL[c.verdict] || c.verdict}
                </div>
                <div style={{ color: theme.muted, fontSize: 9.5, fontVariantNumeric: 'tabular-nums' }}>
                  {c.timeMs}ms · {(c.memoryKb / 1024).toFixed(1)}MB
                </div>
              </div>
            );
          })}
        </div>
      )}

      {sub.detail.message && (
        <div style={{ fontSize: 12.5, color: theme.muted, marginBottom: f ? 10 : 0 }}>
          {sub.detail.message}
        </div>
      )}

      {f && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span style={{ fontSize: 12.5, color: theme.muted }}>
              第 {f.index} / {f.total} 个测试点出错
            </span>
            <button onClick={() => setOpen((o) => !o)} style={miniBtn(theme)}>
              {open ? '收起详情' : '展开详情'}
            </button>
          </div>
          {open && (
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {f.input && <KV k="输入" v={f.input} theme={theme} />}
              {f.expected && <KV k="期望输出" v={f.expected} theme={theme} />}
              {f.stdout && <KV k="你的输出" v={f.stdout} theme={theme} />}
              {f.stderr && <KV k="错误输出" v={f.stderr} theme={theme} />}
              {f.compileOutput && <KV k="编译信息" v={f.compileOutput} theme={theme} />}
            </div>
          )}
        </div>
      )}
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
function AdminPanel() {
  const { theme, isAdmin } = useOj();
  const [list, setList] = useState<ProblemSummary[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [json, setJson] = useState('');

  const load = () => callOj('ojProblems', {}).then((r) => { if (r.ok) setList(r.list || []); });
  useEffect(() => { load(); }, []);

  const edit = async (slug: string) => {
    const r = await callOj('ojProblem', { slug });
    if (r.ok) {
      setEditing(r.problem);
      setJson(JSON.stringify(r.problem, null, 2));
    }
  };

  const save = async () => {
    let p;
    try { p = JSON.parse(json); } catch { useOj.getState().say('JSON 格式错误'); return; }
    const r = await callOj('ojProblemSave', { problem: p });
    if (r.ok) { useOj.getState().say(r.created ? '已创建' : '已保存'); load(); }
    else useOj.getState().say(r.message || '保存失败');
  };

  const remove = async (slug: string) => {
    if (!confirm(`确定删除题目「${slug}」？`)) return;
    const r = await callOj('ojProblemDelete', { slug });
    if (r.ok) { load(); useOj.getState().say('已删除'); }
  };

  if (!isAdmin) return <Empty theme={theme} text="需要管理员权限" />;

  return (
    <div>
      <SectionTitle title="题目管理" sub={`共 ${list.length} 道`} />
      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 16 }}>
        <div style={panelStyle(theme)}>
          {list.map((p) => (
            <div key={p.slug} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '8px 0', borderBottom: `1px solid ${theme.border}`, fontSize: 13,
            }}>
              <span style={{ flex: 1, cursor: 'pointer' }} onClick={() => edit(p.slug)}>{p.title}</span>
              <button onClick={() => remove(p.slug)} style={miniBtn(theme)}>删</button>
            </div>
          ))}
        </div>
        <div style={panelStyle(theme)}>
          {!editing ? (
            <div style={{ color: theme.muted, fontSize: 13 }}>点左边题目开始编辑，或直接粘贴新题目的 JSON</div>
          ) : null}
          <textarea
            value={json}
            onChange={(e) => setJson(e.target.value)}
            placeholder='{"slug":"new-problem","title":"新题","difficulty":"easy",...}'
            style={{
              ...inputStyle(theme, '100%'), height: 460, resize: 'vertical',
              fontFamily: "'JetBrains Mono', Consolas, monospace", fontSize: 12, lineHeight: 1.6,
            }}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={save} style={btnPrimary(theme)}>保存</button>
            <button onClick={() => { setEditing(null); setJson(''); }} style={btnGhost(theme)}>清空</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------- 外观设置 ----------------
function Settings() {
  const { theme, background, fx, setTheme, setBackground, setFx } = useOj();

  return (
    <div>
      <SectionTitle title="外观" sub="切换主题配色与视差背景，设置会记住" />

      <div style={panelStyle(theme)}>
        <h3 style={{ fontSize: 14, margin: '0 0 12px', color: theme.muted }}>配色主题</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
          {THEMES.map((t) => (
            <button key={t.id} onClick={() => setTheme(t)} style={{
              background: `linear-gradient(135deg, ${t.bg[0]}, ${t.bg[2]})`,
              border: `2px solid ${theme.id === t.id ? t.accent : 'transparent'}`,
              borderRadius: 10, padding: 12, cursor: 'pointer', font: 'inherit',
              textAlign: 'left', position: 'relative', overflow: 'hidden',
              boxShadow: theme.id === t.id ? `0 0 0 3px ${t.accent}44` : 'none',
            }}>
              <div style={{ display: 'flex', gap: 5, marginBottom: 8 }}>
                <span style={{ width: 26, height: 16, borderRadius: 3, background: t.accent }} />
                <span style={{ width: 26, height: 16, borderRadius: 3, background: t.accent2 }} />
                <span style={{ width: 26, height: 16, borderRadius: 3, background: t.panel }} />
              </div>
              <div style={{ fontSize: 12.5, color: t.text, fontWeight: 600 }}>{t.name}</div>
            </button>
          ))}
        </div>
      </div>

      <div style={{ ...panelStyle(theme), marginTop: 14 }}>
        <h3 style={{ fontSize: 14, margin: '0 0 12px', color: theme.muted }}>视差背景</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 10 }}>
          {BACKGROUNDS.map((b) => (
            <button key={b.id} onClick={() => setBackground(b)} style={{
              background: `linear-gradient(135deg, ${b.preview[0]}, ${b.preview[1]})`,
              border: `2px solid ${background.id === b.id ? theme.accent : theme.border}`,
              borderRadius: 10, padding: '22px 10px', cursor: 'pointer', font: 'inherit',
              color: theme.text, fontSize: 12.5,
            }}>
              {b.name}
            </button>
          ))}
        </div>

        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
            <span style={{ color: theme.muted }}>视差强度</span>
            <span style={{ color: theme.accent }}>{Math.round(fx * 100)}%</span>
          </div>
          <input
            type="range" min={0} max={100} value={Math.round(fx * 100)}
            onChange={(e) => setFx(Number(e.target.value) / 100)}
            style={{ width: '100%', accentColor: theme.accent }}
          />
        </div>
      </div>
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

// ---------------- 样式工具 ----------------
function panelStyle(theme: any): React.CSSProperties {
  return {
    background: theme.panel,
    border: `1px solid ${theme.border}`,
    borderRadius: 14,
    padding: 18,
    backdropFilter: 'blur(18px) saturate(1.15)',
    WebkitBackdropFilter: 'blur(18px) saturate(1.15)',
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
