import React, { useCallback, useEffect, useRef, useState } from 'react';
import { callAuth, callAi, getToken } from './cloud.js';
import { renderMarkdown } from './markdown.js';

/**
 * AI 对话页（对话式布局）
 * - 左侧会话栏 / 中间消息流 / 底部输入框
 * - 13 个模型通过下拉选择，带价格
 * - 买不起的模型灰掉
 * - 青铜/棕名进来看到「没有权限」
 * - 显示今日剩余点数
 * - 失败自动退点，可重试
 */

const TIER_COLOR = {
  super: '#b45309',
  advanced: '#c2410c',
  admin: '#7e22ce',
  gold: '#a16207',
  silver: '#475569',
  bronze: '#b45309',
  brown: '#78716c',
};

/** 默认模型：BitBatAI 2.5 Fast（2 点，最便宜） */
const DEFAULT_MODEL_ID = 'bb25fast';

const SUGGESTIONS = [
  { title: '写段代码', text: '用 Python 写一个快速排序，并解释它的思路。' },
  { title: '解释概念', text: '用通俗的话解释一下什么是递归。' },
  { title: '润色文字', text: '帮我润色下面这段话，让它更简洁通顺：' },
  { title: '出题练习', text: '给我出一道关于二次函数的数学题，附上解答。' },
];

function Icon({ name, size = 16, strokeWidth = 1.8 }) {
  const p = {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true,
  };
  switch (name) {
    case 'spark':
      return (
        <svg {...p} fill="currentColor" stroke="none">
          <path d="M12 2.5c.8 4.5 2.5 6.2 7 7-4.5.8-6.2 2.5-7 7-.8-4.5-2.5-6.2-7-7 4.5-.8 6.2-2.5 7-7z" />
          <path d="M18.8 15.2l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z" opacity="0.75" />
        </svg>
      );
    case 'plus':
      return <svg {...p}><path d="M12 5v14M5 12h14" /></svg>;
    case 'menu':
      return <svg {...p}><path d="M4 6h16M4 12h16M4 18h16" /></svg>;
    case 'chevron':
      return <svg {...p}><path d="M6 9l6 6 6-6" /></svg>;
    case 'arrow-up':
      return <svg {...p}><path d="M12 19V5M5 12l7-7 7 7" /></svg>;
    case 'copy':
      return (
        <svg {...p}>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15V5a2 2 0 0 1 2-2h10" />
        </svg>
      );
    case 'check':
      return <svg {...p}><path d="M5 12l5 5 9-10" /></svg>;
    case 'home':
      return <svg {...p}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>;
    case 'chat':
      return <svg {...p}><path d="M4 5h16v11H8l-4 3z" /></svg>;
    case 'x':
      return <svg {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>;
    default:
      return <svg {...p}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

export default function App() {
  const [checking, setChecking] = useState(true);
  const [me, setMe] = useState(null);
  const [quota, setQuota] = useState(null);        // { tier, tierLabel, limit, used, left, canUseAi, unlimited }
  const [models, setModels] = useState([]);
  const [modelId, setModelId] = useState(DEFAULT_MODEL_ID);
  const [messages, setMessages] = useState([]);    // { role, content, at, cost? }
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [lastFailed, setLastFailed] = useState(null);   // { input, modelId }
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [copied, setCopied] = useState(null);
  const [convs, setConvs] = useState([]);      // 我的对话（最多 3 条）
  const [convId, setConvId] = useState(0);      // 当前对话 id；0 = 还没发送的新对话
  const [live, setLive] = useState(null);       // 流式生成中的 { content, reasoning }
  const [notice, setNotice] = useState('');
  const listRef = useRef(null);
  const taRef = useRef(null);
  const timerRef = useRef(null);
  const modelMenuRef = useRef(null);

  // ---- 初始化：登录态 + 等级 + 模型列表 ----
  const loadQuota = useCallback(async () => {
    const r = await callAuth('aiModels', {});
    if (!r.ok) { setErr(r.message); return null; }
    const list = r.models || [];
    setModels(list);
    // 默认模型固定为 BitBatAI 2.5 Fast；清单里没有它时才退到第一个买得起的
    setModelId((cur) => {
      if (list.some((m) => m.id === cur)) return cur;
      const def = list.find((m) => m.id === DEFAULT_MODEL_ID);
      const first = list.find((m) => m.affordable) || list[0];
      return (def || first)?.id || cur;
    });
    setQuota({
      tier: r.tier, tierLabel: r.tierLabel, limit: r.limit,
      used: r.used, left: r.left, canUseAi: r.canUseAi, unlimited: r.unlimited,
    });
    return r;
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) { setChecking(false); return; }
    callAuth('session', { token })
      .then(async (r) => {
        if (!r.ok) return;
        setMe(r.username);
        await loadQuota();
        // 载入我的对话列表（最多 3 条）+ 最近一条对话的历史
        const c = await callAuth('aiConvs', {});
        if (c.ok) {
          const list = c.convs || [];
          setConvs(list);
          if (list.length) {
            setConvId(list[0].id);
            const h = await callAuth('aiHistory', { convId: list[0].id });
            if (h.ok && h.history?.length) {
              setMessages(h.history.map((x) => ({
                role: x.role, content: x.content, at: x.at,
              })));
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [loadQuota]);

  // 新消息 / 生成中 → 滚到底部
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length, busy]);

  // 输入框随内容自动长高
  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  // 点外面 / 按 ESC 关闭模型下拉
  useEffect(() => {
    if (!modelMenuOpen) return;
    const onDown = (e) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target)) setModelMenuOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setModelMenuOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [modelMenuOpen]);

  // ESC 关闭「新对话」确认框
  useEffect(() => {
    if (!confirmNew) return;
    const onKey = (e) => { if (e.key === 'Escape') setConfirmNew(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirmNew]);

  const currentModel = models.find((m) => m.id === modelId) || models[0];

  // ---- 发送 ----
  const send = async (textOverride, modelOverride) => {
    const text = (textOverride ?? input).trim();
    const useModelId = modelOverride || modelId;
    const model = models.find((m) => m.id === useModelId);
    if (!text || busy || !model) return;
    if (!model.affordable && !quota?.unlimited) {
      setErr(`点数不足：「${model.name}」需要 ${model.cost} 点`);
      return;
    }

    setBusy(true);
    setErr(null);
    setNotice('');
    setLastFailed(null);
    setElapsed(0);
    setModelMenuOpen(false);
    if (!textOverride) setInput('');

    // 立刻显示用户消息
    setMessages((m) => [...m, { role: 'user', content: text, at: Date.now() }]);

    // 计时器（显示"已等待 N 秒"）
    const started = Date.now();
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsed(Math.round((Date.now() - started) / 1000));
    }, 1000);

    let stopPoll = false;
    try {
      // 0. 还没选定对话（点了「新对话」）→ 先建一条；已满 3 条会自动删掉最早的一条
      let useConvId = convId;
      if (!useConvId) {
        const c = await callAuth('aiConvCreate', {});
        if (!c.ok) {
          setErr(c.message);
          setMessages((m) => m.slice(0, -1));
          return;
        }
        useConvId = c.conv.id;
        setConvId(useConvId);
        if (c.convs) setConvs(c.convs);
        if (c.dropped) setNotice(`最多保存 3 条对话，已删除最早的一条「${c.dropped.title}」`);
      }

      // 1. 扣点
      const ded = await callAuth('aiDeduct', { modelId: useModelId });
      if (!ded.ok) {
        setErr(ded.message);
        setMessages((m) => m.slice(0, -1));   // 撤回用户消息
        return;
      }

      // 2. 流式调模型：云端 chat 一边生成一边写进度，这里每 600ms 轮询已生成的部分
      const streamId = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      setLive({ content: '', reasoning: '' });
      const chatPromise = callAi('chat', {
        model: model.id,
        effort: model.effort,
        input: text,
        convId: useConvId,
        streamId,
      });
      const polling = (async () => {
        while (!stopPoll) {
          await new Promise((res) => setTimeout(res, 600));
          if (stopPoll) break;
          try {
            const p = await callAi('chatPoll', { streamId });
            if (p && p.ok && p.found) {
              setLive({ content: p.content || '', reasoning: p.reasoning || '' });
            }
          } catch { /* 轮询失败忽略，下一轮再试 */ }
        }
      })();
      let r;
      try {
        r = await chatPromise;
      } finally {
        stopPoll = true;
      }
      await polling.catch(() => {});
      setLive(null);

      if (!r.ok) {
        setErr(r.message + (r.timeout ? '（点击下方「重试」可以再试一次）' : ''));
        // 退点
        if (r.refund) await callAuth('aiRefund', { modelId: useModelId });
        setLastFailed({ input: text, modelId: useModelId });
        setMessages((m) => m.slice(0, -1));
        await loadQuota();
        return;
      }

      // 3. 成功
      setMessages((m) => [...m, {
        role: 'assistant',
        content: r.reply || '（模型返回空内容）',
        at: Date.now(),
        cost: model.cost,
        usedModel: r.usedModel,
        elapsed: r.elapsed,
        usage: r.usage,
        truncated: r.finishReason === 'length',
      }]);
      await loadQuota();
      const c2 = await callAuth('aiConvs', {});
      if (c2.ok) setConvs(c2.convs || []);
    } catch (e) {
      setErr(e.message);
      setLastFailed({ input: text, modelId: useModelId });
      setMessages((m) => m.slice(0, -1));
    } finally {
      stopPoll = true;
      setLive(null);
      setBusy(false);
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      taRef.current?.focus();
    }
  };

  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    if (e.nativeEvent?.isComposing) return;
    e.preventDefault();
    send();
  };

  const retry = () => {
    if (!lastFailed) return;
    send(lastFailed.input, lastFailed.modelId);
  };

  // ---- 多会话：新建 / 切换 / 删除（最多 3 条） ----
  const startNewChat = () => {
    if (busy) return;
    if (convId === 0 && messages.length === 0) { setSidebarOpen(false); return; }
    if (convs.length >= 3) { setConfirmNew(true); return; }
    doNewChat();
  };

  const doNewChat = () => {
    setConvId(0);
    setMessages([]);
    setErr(null);
    setNotice('');
    setLastFailed(null);
    setConfirmNew(false);
    setSidebarOpen(false);
  };

  const openConv = async (id) => {
    if (busy || id === convId) { setSidebarOpen(false); return; }
    setConvId(id);
    setMessages([]);
    setErr(null);
    setNotice('');
    setLastFailed(null);
    setSidebarOpen(false);
    const h = await callAuth('aiHistory', { convId: id });
    if (h.ok) {
      setMessages((h.history || []).map((x) => ({ role: x.role, content: x.content, at: x.at })));
    }
  };

  const removeConv = async (id, e) => {
    if (e) e.stopPropagation();
    if (busy) return;
    if (!window.confirm('删除这条对话？删除后无法恢复。')) return;
    const r = await callAuth('aiConvDelete', { id });
    if (!r.ok) { setErr(r.message); return; }
    const list = r.convs || [];
    setConvs(list);
    if (id === convId) {
      if (list.length) {
        setConvId(list[0].id);
        setMessages([]);
        const h = await callAuth('aiHistory', { convId: list[0].id });
        if (h.ok) setMessages((h.history || []).map((x) => ({ role: x.role, content: x.content, at: x.at })));
      } else {
        setConvId(0);
        setMessages([]);
      }
    }
  };

  const copyMessage = async (text, i) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(i);
      setTimeout(() => setCopied((c) => (c === i ? null : c)), 1500);
    } catch { /* 剪贴板不可用时忽略 */ }
  };

  // Markdown 代码块里的「复制」按钮
  const onBodyClick = (e) => {
    const btn = e.target.closest ? e.target.closest('.hl-copy') : null;
    if (!btn) return;
    const code = decodeURIComponent(btn.getAttribute('data-copy') || '');
    try {
      navigator.clipboard.writeText(code).then(() => {
        const old = btn.textContent || '复制';
        btn.textContent = '已复制';
        setTimeout(() => { btn.textContent = old; }, 1200);
      }).catch(() => {});
    } catch { /* 忽略 */ }
  };

  // ---- 渲染 ----
  if (checking) {
    return (
      <div className="chat-gate">
        <div className="gate-card">
          <span className="gate-mark"><Icon name="spark" size={22} /></span>
          <p className="gate-muted">加载中…</p>
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="chat-gate">
        <div className="gate-card">
          <span className="gate-mark"><Icon name="spark" size={22} /></span>
          <h1>AI 对话</h1>
          <p>请先在主页登录，再打开这个页面。</p>
          <a className="gate-btn" href="/">回主页登录</a>
        </div>
      </div>
    );
  }

  if (quota && !quota.canUseAi) {
    return (
      <div className="chat-gate">
        <div className="gate-card">
          <span className="gate-mark"><Icon name="spark" size={22} /></span>
          <h1>你没有 AI 权限</h1>
          <p>
            你当前是
            <span
              className="tier-badge"
              style={{
                background: TIER_COLOR[quota.tier] + '33',
                color: TIER_COLOR[quota.tier],
                borderColor: TIER_COLOR[quota.tier] + '66',
              }}
            >
              {quota.tierLabel}
            </span>
            ，AI 对话只对<b>白银用户及以上</b>开放。
          </p>
          <p className="gate-muted">想用 AI？去找超级管理员申请升级。</p>
          <a className="gate-btn" href="/">← 回主页</a>
        </div>
      </div>
    );
  }

  const leftText = quota?.unlimited ? '无限' : `${quota?.left ?? 0}`;
  const limitText = quota?.unlimited ? '∞' : `${quota?.limit ?? 0}`;
  const pct = quota?.unlimited ? 100 : Math.max(0, Math.min(100, quota?.limit ? (quota.left / quota.limit) * 100 : 0));
  const canSend = !busy && !!input.trim() && (!!currentModel?.affordable || !!quota?.unlimited);

  return (
    <div className="chat-app">
      {/* ---------------- 左侧会话栏 ---------------- */}
      <aside className={`chat-side ${sidebarOpen ? 'open' : ''}`}>
        <div className="side-top">
          <div className="side-brand">
            <span className="brand-mark"><Icon name="spark" size={15} /></span>
            <span>AI 对话</span>
            <span className="brand-sub">中预三班</span>
          </div>
          <button className="new-chat" onClick={startNewChat} disabled={busy}>
            <Icon name="plus" size={15} />
            新对话
          </button>
        </div>

        <div className="side-scroll">
          <div className="side-label">我的对话（最多 3 条）</div>
          {convId === 0 && (
            <div className="conv-draft">新对话（还没发送）</div>
          )}
          {convs.length === 0 ? (
            <p className="side-empty">还没有对话</p>
          ) : (
            convs.map((c) => (
              <div key={c.id} className={`conv-item ${c.id === convId ? 'on' : ''}`}>
                <button className="conv-open" onClick={() => openConv(c.id)} disabled={busy} title={c.title}>
                  <Icon name="chat" size={14} />
                  <span className="conv-title">{c.title}</span>
                </button>
                <button
                  className="conv-del"
                  onClick={(e) => removeConv(c.id, e)}
                  title="删除这条对话"
                  aria-label="删除这条对话"
                  disabled={busy}
                >×</button>
              </div>
            ))
          )}
        </div>

        <div className="side-foot">
          <div className="quota-card">
            <div className="quota-top">
              <span>今日剩余</span>
              <span className="quota-num">{leftText} <small>/ {limitText} 点</small></span>
            </div>
            <div className="quota-bar"><i style={{ width: `${pct}%` }} /></div>
            <div className="quota-tier">
              <span
                className="tier-badge"
                style={{
                  background: TIER_COLOR[quota?.tier] + '33',
                  color: TIER_COLOR[quota?.tier],
                  borderColor: TIER_COLOR[quota?.tier] + '66',
                }}
              >
                {quota?.tierLabel}
              </span>
            </div>
          </div>
          <div className="side-user">
            <span className="user-avatar">{String(me).slice(0, 1).toUpperCase()}</span>
            <span className="user-name">{me}</span>
            <a className="side-home" href="/" title="回主页"><Icon name="home" size={15} /></a>
          </div>
        </div>
      </aside>

      {sidebarOpen && <div className="chat-backdrop" onClick={() => setSidebarOpen(false)} />}

      {/* ---------------- 右侧主区 ---------------- */}
      <div className="chat-main">
        <header className="chat-top">
          <button className="icon-btn menu-btn" onClick={() => setSidebarOpen(true)} title="打开侧栏">
            <Icon name="menu" size={18} />
          </button>
          <span className="chat-top-title">AI 对话</span>
          <div className="chat-top-right">
            <a className="top-link" href="/">← 主页</a>
          </div>
        </header>

        <div className="chat-scroll" ref={listRef}>
          <div className="chat-column">
            {messages.length === 0 && !busy && (
              <div className="chat-empty">
                <div className="empty-mark"><Icon name="spark" size={26} /></div>
                <h1>有什么可以帮你？</h1>
                <p>选一个模型，直接开始对话。</p>
                <div className="suggest-grid">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s.title}
                      className="suggest"
                      onClick={() => {
                        setInput(s.text);
                        setTimeout(() => taRef.current?.focus(), 0);
                      }}
                    >
                      <span className="suggest-title">{s.title}</span>
                      <span className="suggest-text">{s.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              m.role === 'user' ? (
                <div key={`${m.at}-${i}`} className="msg user" id={`chat-msg-${i}`}>
                  <div className="user-bubble">{m.content}</div>
                </div>
              ) : (
                <div key={`${m.at}-${i}`} className="msg assistant" id={`chat-msg-${i}`}>
                  <div className="msg-avatar"><Icon name="spark" size={16} /></div>
                  <div className="msg-content">
                    <div className="msg-head">
                      <span className="msg-name">AI</span>
                      {m.usedModel && <span className="msg-model">{m.usedModel}</span>}
                    </div>
                    <div
                      className="msg-body"
                      onClick={onBodyClick}
                      dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content) }}
                    />
                    {m.truncated && (
                      <div className="msg-note">
                        回答被长度限制截断了。可以让它「继续」，或者换个模型重试。
                      </div>
                    )}
                    <div className="msg-foot">
                      {m.cost != null && (
                        <span>
                          {m.cost} 点
                          {m.elapsed ? ` · ${(m.elapsed / 1000).toFixed(1)}s` : ''}
                          {m.usage?.reasoning ? ` · 思考 ${m.usage.reasoning} tokens` : ''}
                        </span>
                      )}
                      <button className="msg-copy" onClick={() => copyMessage(m.content, i)}>
                        <Icon name={copied === i ? 'check' : 'copy'} size={13} />
                        {copied === i ? '已复制' : '复制'}
                      </button>
                    </div>
                  </div>
                </div>
              )
            ))}

            {busy && (
              <div className="msg assistant">
                <div className="msg-avatar"><Icon name="spark" size={16} /></div>
                <div className="msg-content">
                  <div className="msg-head">
                    <span className="msg-name">AI</span>
                    {live?.content ? <span className="msg-model">生成中…</span> : null}
                  </div>
                  {live?.reasoning ? (
                    <details className="think-box">
                      <summary>思考过程（{live.reasoning.length} 字）</summary>
                      <div className="think-text">{live.reasoning}</div>
                    </details>
                  ) : null}
                  {live?.content ? (
                    <div
                      className="msg-body"
                      dangerouslySetInnerHTML={{ __html: renderMarkdown(live.content) }}
                    />
                  ) : (
                    <div className="thinking">
                      <span className="dot" /><span className="dot" /><span className="dot" />
                      <span>思考中… 已等待 {elapsed} 秒</span>
                    </div>
                  )}
                  {live?.content ? (
                    <div className="msg-foot"><span>正在生成… 已等待 {elapsed} 秒</span></div>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="composer-wrap">
          <div className="composer-column">
            {notice && <div className="chat-notice">{notice}</div>}
            {err && (
              <div className="chat-error">
                <span>{err}</span>
                {lastFailed && (
                  <button className="retry-btn" onClick={retry} disabled={busy}>重试</button>
                )}
              </div>
            )}

            <div className="composer">
              <textarea
                ref={taRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="给 AI 发消息…"
                rows={1}
                maxLength={8000}
              />

              <div className="composer-bar">
                <div className="model-anchor" ref={modelMenuRef}>
                  {modelMenuOpen && (
                    <div className="model-menu">
                      <div className="model-menu-head">
                        <span>选择模型</span>
                        <span>今日剩余 {leftText} 点</span>
                      </div>
                      {models.map((m) => {
                        const affordable = m.affordable || quota?.unlimited;
                        return (
                          <button
                            key={m.id}
                            className={`model-option ${m.id === modelId ? 'on' : ''}`}
                            disabled={!affordable}
                            onClick={() => { setModelId(m.id); setModelMenuOpen(false); }}
                            title={affordable ? `${m.name} · ${m.cost} 点/次` : `点数不足（需要 ${m.cost} 点，剩余 ${quota?.left ?? 0} 点）`}
                          >
                            <span className="mo-name">
                              {m.name}
                              {m.id === modelId && <Icon name="check" size={13} />}
                            </span>
                            <span className="mo-cost">{affordable ? `${m.cost} 点` : `${m.cost} 点 · 不足`}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <button
                    className="model-chip"
                    onClick={() => setModelMenuOpen((v) => !v)}
                    title="选择模型"
                  >
                    <span className="chip-name">{currentModel?.name || '选择模型'}</span>
                    <span className="chip-cost">{currentModel ? `${currentModel.cost} 点` : ''}</span>
                    <Icon name="chevron" size={14} />
                  </button>
                </div>

                <span className="composer-count">{input.length} / 8000</span>
                <button
                  className="send-btn"
                  onClick={() => send()}
                  disabled={!canSend}
                  title="发送 (Enter)"
                  aria-label="发送"
                >
                  <Icon name="arrow-up" size={17} />
                </button>
              </div>
            </div>

            <div className="composer-foot">
              <span>Enter 发送 · Shift+Enter 换行</span>
              <span>内容由 AI 生成，请仔细甄别</span>
            </div>
            {currentModel && !currentModel.affordable && !quota?.unlimited && (
              <div className="composer-warn">点数不足，无法使用「{currentModel.name}」，请换一个模型。</div>
            )}
          </div>
        </div>
      </div>

      {confirmNew && (
        <div className="modal-mask" onClick={() => setConfirmNew(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>开始新对话？</h3>
            <p>
              最多保存 3 条对话。继续新建会删除最早的一条
              {convs.length >= 3 ? `「${convs[convs.length - 1].title}」` : ''}，删除后无法恢复。
            </p>
            <div className="modal-actions">
              <button className="modal-btn" onClick={() => setConfirmNew(false)}>取消</button>
              <button className="modal-btn primary" onClick={doNewChat}>删除最早并新建</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
