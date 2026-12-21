// 联机对战（轮询式）：不依赖任何 WebSocket 服務端。
//
// 流程：
//   建房 / 加入 → 双方各自写代码（会自动同步到云端）→ 双方点「准备」
//   → 客户端拉取双方代码，本地引擎跑对局 → 双方看到同一结果
//
// 权限：
//   只有进入 playing 之后才允许拉取对手代码，且只允许两位参赛者。
import { useEffect, useRef, useState } from 'react';
import { callAuth, getToken, getUser, saveUser } from '../cloud.js';

import { DEFAULT_CODE } from '../starters.js';
import { checkCode } from '@shared/game.js';
import { lazy, Suspense } from 'react';
const CodeEditor = lazy(() => import('./CodeEditor.jsx'));

const POLL_MS = 1500;

function makeCode(len = 4) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

const PHASE_TEXT = {
  coding: '编写代码中',
  ready: '等待双方准备',
  playing: '对局进行中',
  finished: '比赛结束',
};

/**
 * @param {object} o
 * @param {function} o.onStart (match) => void  双方都准备好后回调，由 App 负责跑引擎
 */
export default function OnlineRoom({ game = 'bomb', onStart }) {
  const [me, setMe] = useState(null);
  const [code, setCode] = useState(DEFAULT_CODE);
  const [errors, setErrors] = useState([]);
  const [match, setMatch] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [myMatches, setMyMatches] = useState([]);
  const [copied, setCopied] = useState(false);
  const startedRef = useRef(false);

  // 当前用户
  useEffect(() => {
    const token = getToken();
    if (!token) { setErr('请先在主页登录'); return; }
    callAuth('session', { token })
      .then((r) => { if (r.ok) setMe(r.username); else setErr('登录已过期，请回主页重新登录'); })
      .catch((e) => setErr(e.message));
  }, []);

  // 我参与中的对战
  const loadMine = async () => {
    const r = await callAuth('matchMine', { game });
    if (r.ok) setMyMatches(r.matches || []);
  };

  useEffect(() => { if (me) loadMine(); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  // 在房间内轮询状态
  useEffect(() => {
    if (!match?.code) return;
    let alive = true;
    const tick = async () => {
      const r = await callAuth('matchState', { code: match.code });
      if (!alive) return;
      if (!r.ok) { setErr(r.message); return; }
      setMatch((prev) => (prev && prev.code === r.match.code ? { ...prev, ...r.match } : r.match));

      // 双方都准备好 → 只触发一次
      if (r.match.status === 'playing' && !startedRef.current) {
        startedRef.current = true;
        const rd = await callAuth('matchRound', { code: match.code });
        if (!alive) return;
        if (rd.ok) onStart?.(rd.match);
        else setErr(rd.message);
      }
    };
    tick();
    const t = setInterval(tick, POLL_MS);
    return () => { alive = false; clearInterval(t); };
  }, [match?.code, onStart]);

  // 语法检查（防抖）
  useEffect(() => {
    const t = setTimeout(() => setErrors(checkCode(code)), 350);
    return () => clearTimeout(t);
  }, [code]);

  // 代码改动自动同步（防抖 700ms）
  useEffect(() => {
    if (!match?.code || !me) return;
    if (match.status !== 'coding') return;
    const t = setTimeout(async () => {
      await callAuth('matchCode', { code: match.code, src: code });
    }, 700);
    return () => clearTimeout(t);
  }, [code, match?.code, match?.status, me]);

  const create = async () => {
    setBusy(true);
    setErr(null);
    try {
      let c = '';
      for (let i = 0; i < 5; i++) {
        c = makeCode(4);
        const r = await callAuth('matchCreate', {
          code: c,
          game,
          mapOrder: [0, 1, 2],
          // 五子棋：房主默认执黑
          p1Black: true,
        });
        if (r.ok) {
          startedRef.current = false;
          setMatch(r.match);
          loadMine();
          return;
        }
        if (!String(r.message).includes('已存在')) { setErr(r.message); return; }
      }
      setErr('建房失败，请重试');
    } finally { setBusy(false); }
  };

  const join = async (target) => {
    const c = String(target || joinInput).toUpperCase().trim();
    if (!c) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await callAuth('matchJoin', { code: c });
      if (r.ok) {
        startedRef.current = false;
        setMatch(r.match);
        loadMine();
      } else {
        setErr(r.message);
      }
    } finally { setBusy(false); }
  };

  const ready = async (v) => {
    if (!match?.code) return;
    setBusy(true);
    try {
      const r = await callAuth('matchReady', { code: match.code, ready: v });
      if (r.ok) setMatch((m) => ({ ...m, ...r.match }));
      else setErr(r.message);
    } finally { setBusy(false); }
  };

  const leave = async () => {
    if (!match?.code) return;
    const ok = window.confirm('离开房间？你的代码会保留在云端，但房间可能被释放。');
    if (!ok) return;
    setBusy(true);
    try {
      await callAuth('matchLeave', { code: match.code });
      setMatch(null);
      startedRef.current = false;
      loadMine();
    } finally { setBusy(false); }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(match.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* 忽略 */ }
  };

  // ---------------- 未进房间 ----------------
  if (!match) {
    return (
      <div className="online-lobby">
        <h2>🌐 联机对战</h2>
        <p className="muted small">
          两人必须在同一个房间。房主建房后把房间号发给对手，对手输入房间号加入。
          <br />
          双方都点「准备」后开始对局。对局由浏览器本地运行，双方看到完全相同的过程。
        </p>

        {err && <div className="errors">{err}</div>}

        <div className="lobby-actions">
          <button className="btn-primary" onClick={create} disabled={busy || !me}>
            ＋ 创建房间
          </button>
        </div>

        <h3>加入别人的房间</h3>
        <div className="join-row">
          <input
            value={joinInput}
            onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
            placeholder="输入 4 位房间号"
            maxLength={10}
            onKeyDown={(e) => { if (e.key === 'Enter') join(); }}
          />
          <button className="btn-primary" onClick={() => join()} disabled={busy || !joinInput.trim()}>
            加入
          </button>
        </div>

        {myMatches.length > 0 && (
          <>
            <h3>我未完成的对战</h3>
            <div className="my-matches">
              {myMatches.map((m) => (
                <div key={m.code} className="my-match">
                  <div>
                    <b>{m.code}</b>
                    <span className="muted small">
                      {' '}· {m.p1}{m.p2 ? ` vs ${m.p2}` : ' · 等待对手'} · {PHASE_TEXT[m.status] || m.status}
                    </span>
                  </div>
                  <button className="btn-mini" onClick={() => join(m.code)} disabled={busy}>回到房间</button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  // ---------------- 在房间里 ----------------
  const isP1 = match.p1 === me;
  const opponent = isP1 ? match.p2 : match.p1;
  const myReady = isP1 ? match.p1Ready : match.p2Ready;
  const oppReady = isP1 ? match.p2Ready : match.p1Ready;

  return (
    <div className="online-room">
      <div className="room-head">
        <div>
          <b>房间 {match.code}</b>
          <button className="btn-mini" onClick={copyCode} style={{ marginLeft: 8 }}>
            {copied ? '已复制' : '复制房间号'}
          </button>
          <span className="muted small" style={{ marginLeft: 10 }}>
            你是 {me}（{isP1 ? '房主' : '挑战者'}）
          </span>
        </div>
        <button className="btn-reject" onClick={leave} disabled={busy}>离开</button>
      </div>

      {err && <div className="errors">{err}</div>}

      <div className="room-status">
        <div className={`seat ${isP1 ? 'mine' : ''}`}>
          <span className="seat-avatar">{match.p1.slice(0, 1).toUpperCase()}</span>
          <div>
            <b>{match.p1}</b>
            <span className="muted small">{isP1 ? '（你）' : ''} · {match.p1Ready ? '✅ 已准备' : '⏳ 未准备'}</span>
          </div>
        </div>
        <div className="vs">VS</div>
        <div className={`seat ${!isP1 ? 'mine' : ''}`}>
          <span className="seat-avatar">{match.p2 ? match.p2.slice(0, 1).toUpperCase() : '?'}</span>
          <div>
            <b>{match.p2 || '等待对手加入…'}</b>
            {match.p2 && (
              <span className="muted small">{!isP1 ? '（你）' : ''} · {match.p2Ready ? '✅ 已准备' : '⏳ 未准备'}</span>
            )}
          </div>
        </div>
      </div>

      {!match.p2 && (
        <p className="muted small center">
          把房间号 <b>{match.code}</b> 发给对手，等 TA 加入。
        </p>
      )}

      {match.status === 'coding' && (
        <div className="room-editor">
          <div className="room-editor-head">
            <b>你的代码</b>
            <span className="muted small">改动会自动同步到云端 · 双方都点准备后才能开始</span>
          </div>
          <Suspense fallback={<div className="editor-loading">编辑器加载中…</div>}><CodeEditor value={code} onChange={(v) => setCode(v ?? '')} height="300px" /></Suspense>
          {errors.length > 0 ? (
            <div className="errors">
              {errors.map((e, i) => (
                <div key={i}>第 {e.line} 行：{e.message}</div>
              ))}
            </div>
          ) : (
            <div className="ok-line">✅ 语法检查通过</div>
          )}
        </div>
      )}

      {match.status === 'coding' && (
        <div className="room-prepare">
          {myReady ? (
            <button className="btn-mini" onClick={() => ready(false)} disabled={busy}>取消准备</button>
          ) : (
            <button className="btn-primary" onClick={() => ready(true)} disabled={busy || !match.p2}>
              ✓ 我准备好了
            </button>
          )}
          {!match.p2 && <span className="muted small">对手还没加入</span>}
          {match.p2 && !oppReady && <span className="muted small">等对手也点准备</span>}
          {match.p2 && oppReady && myReady && <span className="muted small">两边都准备好了，马上开始…</span>}
        </div>
      )}

      {match.status !== 'coding' && (
        <p className="muted small center">{PHASE_TEXT[match.status] || match.status}</p>
      )}
    </div>
  );
}
