import React, { useCallback, useEffect, useRef, useState } from 'react';
import { callAuth, callAi, getToken } from './cloud.js';
import { renderMarkdown } from './markdown.js';

/**
 * AI 对话页
 * - 13 个模型平铺，带价格
 * - 买不起的模型灰掉
 * - 青铜/棕名进来看到「没有权限」
 * - 显示今日剩余点数
 * - 失败自动退点，可重试
 */

const TIER_COLOR = {
  super: '#fbbf24',
  advanced: '#f97316',
  admin: '#a855f7',
  gold: '#eab308',
  silver: '#cbd5e1',
  bronze: '#d97706',
  brown: '#78716c',
};

export default function App() {
  const [checking, setChecking] = useState(true);
  const [me, setMe] = useState(null);
  const [quota, setQuota] = useState(null);        // { tier, tierLabel, limit, used, left, canUseAi, unlimited }
  const [models, setModels] = useState([]);
  const [modelId, setModelId] = useState('');
  const [messages, setMessages] = useState([]);    // { role, content, at, cost? }
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [lastFailed, setLastFailed] = useState(null);   // { input, modelId }
  const listRef = useRef(null);
  const taRef = useRef(null);
  const timerRef = useRef(null);

  // ---- 初始化：登录态 + 等级 + 模型列表 ----
  const loadQuota = useCallback(async () => {
    const r = await callAuth('aiModels', {});
    if (!r.ok) { setErr(r.message); return null; }
    const list = r.models || [];
    setModels(list);
    // 模型清单更新后旧的选中 id 可能已不存在：自动落到第一个买得起的模型
    setModelId((cur) => {
      if (list.some((m) => m.id === cur)) return cur;
      const first = list.find((m) => m.affordable) || list[0];
      return first ? first.id : cur;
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
        // 载入最近历史
        const h = await callAuth('aiHistory', {});
        if (h.ok && h.history?.length) {
          setMessages(h.history.map((x) => ({
            role: x.role, content: x.content, at: x.at,
          })));
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [loadQuota]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length, busy]);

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
    setLastFailed(null);
    setElapsed(0);
    if (!textOverride) setInput('');

    // 立刻显示用户消息
    setMessages((m) => [...m, { role: 'user', content: text, at: Date.now() }]);

    // 计时器（显示"已等待 N 秒"）
    const started = Date.now();
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsed(Math.round((Date.now() - started) / 1000));
    }, 1000);

    try {
      // 1. 扣点
      const ded = await callAuth('aiDeduct', { modelId: useModelId });
      if (!ded.ok) {
        setErr(ded.message);
        setMessages((m) => m.slice(0, -1));   // 撤回用户消息
        return;
      }

      // 2. 调模型
      const r = await callAi('chat', {
        model: model.id,
        effort: model.effort,
        input: text,
      });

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
    } catch (e) {
      setErr(e.message);
      setLastFailed({ input: text, modelId: useModelId });
      setMessages((m) => m.slice(0, -1));
    } finally {
      setBusy(false);
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      taRef.current?.focus();
    }
  };

  const onKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      if (!e.nativeEvent.isComposing) send();
    }
  };

  const retry = () => {
    if (!lastFailed) return;
    send(lastFailed.input, lastFailed.modelId);
  };

  const clearHistory = async () => {
    await callAuth('aiClear', {});
    setMessages([]);
  };

  // ---- 渲染 ----
  if (checking) {
    return <div className="ai-app"><p className="muted center">加载中…</p></div>;
  }

  if (!me) {
    return (
      <div className="ai-app">
        <div className="ai-needlogin">
          <h1>🤖 AI 对话</h1>
          <p>请先在主页登录，再打开这个页面。</p>
          <a className="ai-btn primary" href="/">回主页登录</a>
        </div>
      </div>
    );
  }

  if (quota && !quota.canUseAi) {
    return (
      <div className="ai-app">
        <div className="ai-needlogin">
          <h1>🔒 你没有 AI 权限</h1>
          <p>
            你当前是
            <span className="tier-badge" style={{ background: TIER_COLOR[quota.tier] + '33', color: TIER_COLOR[quota.tier], borderColor: TIER_COLOR[quota.tier] + '66' }}>
              {quota.tierLabel}
            </span>
            ，AI 对话只对<b>白银用户及以上</b>开放。
          </p>
          <p className="muted small">想用 AI？去找超级管理员申请升级。</p>
          <a className="ai-btn primary" href="/">← 回主页</a>
        </div>
      </div>
    );
  }

  const leftText = quota?.unlimited ? '无限' : `${quota?.left ?? 0}`;
  const limitText = quota?.unlimited ? '∞' : `${quota?.limit ?? 0}`;

  return (
    <div className="ai-app">
      <header className="ai-head">
        <div className="ai-brand">
          <span className="ai-logo">🤖</span>
          <div>
            <h1>AI 对话</h1>
            <p className="muted small">
              <span className="tier-badge" style={{ background: TIER_COLOR[quota?.tier] + '33', color: TIER_COLOR[quota?.tier], borderColor: TIER_COLOR[quota?.tier] + '66' }}>
                {quota?.tierLabel}
              </span>
              今日剩余 <b style={{ color: (quota?.left ?? 0) < 20 && !quota?.unlimited ? '#fca5a5' : '#86efac' }}>{leftText}</b> / {limitText} 点
            </p>
          </div>
        </div>
        <div className="ai-head-actions">
          <a className="ai-btn" href="/">← 主页</a>
          <button className="ai-btn" onClick={clearHistory} disabled={busy || !messages.length}>清空记录</button>
        </div>
      </header>

      <main className="ai-main">
        <div className="ai-stream" ref={listRef}>
          {messages.length === 0 && !busy && (
            <div className="ai-empty">
              <h2>🤖 有什么想问的？</h2>
              <p className="muted">在下面选一个模型，输入问题，按 Ctrl+Enter 发送。</p>
              <p className="muted small">模型越贵推理越强，便宜的快但简单。选之前看一眼价格。</p>
            </div>
          )}

          {messages.map((m, i) => (
            <article key={`${m.at}-${i}`} className={`ai-msg ${m.role === 'user' ? 'mine' : ''}`}>
              <div className="ai-msg-head">
                <b>{m.role === 'user' ? me : '🤖 AI'}</b>
                {m.role === 'assistant' && m.cost != null && (
                  <span className="muted small">
                    {m.usedModel || ''} · {m.cost} 点
                    {m.elapsed ? ` · ${(m.elapsed / 1000).toFixed(1)}s` : ''}
                    {m.usage?.reasoning ? ` · 思考 ${m.usage.reasoning} tokens` : ''}
                  </span>
                )}
                {m.role === 'user' && m.at && (
                  <span className="muted small">{new Date(m.at).toLocaleTimeString('zh-CN', { hour12: false })}</span>
                )}
              </div>
              {m.role === 'assistant' ? (
                <>
                  <div
                    className="ai-msg-body"
                    dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content) }}
                  />
                  {m.truncated && (
                    <div className="ai-truncated">
                      ⚠️ 回答被长度限制截断了。可以让它「继续」，或者换个模型重试。
                    </div>
                  )}
                </>
              ) : (
                <div className="ai-msg-body plain">{m.content}</div>
              )}
            </article>
          ))}

          {busy && (
            <article className="ai-msg">
              <div className="ai-msg-head"><b>🤖 AI</b></div>
              <div className="ai-thinking">
                <span className="dot" /><span className="dot" /><span className="dot" />
                <span className="muted small">思考中… 已等待 {elapsed} 秒</span>
              </div>
            </article>
          )}
        </div>

        {err && (
          <div className="ai-error">
            <span>{err}</span>
            {lastFailed && (
              <button className="ai-btn small" onClick={retry} disabled={busy}>重试</button>
            )}
          </div>
        )}

        <footer className="ai-compose">
          <div className="ai-model-bar">
            <span className="ai-model-label">选择模型：</span>
            <div className="ai-models">
              {models.map((m) => {
                const affordable = m.affordable || quota?.unlimited;
                return (
                  <button
                    key={m.id}
                    className={`ai-model ${m.id === modelId ? 'on' : ''} ${affordable ? '' : 'disabled'}`}
                    onClick={() => affordable && setModelId(m.id)}
                    disabled={!affordable}
                    title={affordable ? `${m.name} · ${m.cost} 点/次` : `点数不足（需要 ${m.cost} 点，剩余 ${quota?.left ?? 0} 点）`}
                  >
                    <span className="ai-model-name">{m.name}</span>
                    <span className="ai-model-cost">{m.cost} 点</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ai-input-row">
            <textarea
              ref={taRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="输入问题，Ctrl+Enter 发送（Enter 换行）"
              rows={3}
              maxLength={8000}
            />
            <button
              className="ai-btn primary send"
              onClick={() => send()}
              disabled={busy || !input.trim() || !currentModel?.affordable && !quota?.unlimited}
            >
              {busy ? '生成中…' : `发送${currentModel ? ` (${currentModel.cost} 点)` : ''}`}
            </button>
          </div>
          <div className="ai-hint muted small">
            {input.length} / 8000 · 当前模型：{currentModel?.name || '—'}
            {currentModel && !currentModel.affordable && !quota?.unlimited && (
              <span style={{ color: '#fca5a5' }}> · 点数不足，无法使用</span>
            )}
          </div>
        </footer>
      </main>
    </div>
  );
}
