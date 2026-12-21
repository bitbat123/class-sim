import React, { useEffect, useState, lazy, Suspense } from 'react';
import { STARTERS, DEFAULT_CODE } from './starters.js';
import { BASELINES } from '@shared/baselines.js';
import { runLocalMatch, SPEED_MS } from './localMatch.js';
import { checkCode } from '@shared/game.js';
const CodeEditor = lazy(() => import('./components/CodeEditor.jsx'));
import Board from './components/Board.jsx';
import OnlineRoom from './components/OnlineRoom.jsx';
import OnlinePlay from './components/OnlinePlay.jsx';
import DocsPanel from './components/DocsPanel.jsx';
import { BOMB_API } from './apiData.js';
import ModeGate from '@shared/ModeGate.jsx';

export default function App() {
  const [mode, setMode] = useState(null); // local | online
  const [onlineMatch, setOnlineMatch] = useState(null);
  const [code, setCode] = useState(DEFAULT_CODE);
  const [errors, setErrors] = useState([]);
  const [opponent, setOpponent] = useState('medium');
  const [mapIndex, setMapIndex] = useState(0);
  const [playback, setPlayback] = useState(null);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(SPEED_MS);   // 默认 1×（260ms/帧）

  // 语法检查（防抖，避免每次按键都解析一遍）
  useEffect(() => {
    const t = setTimeout(() => setErrors(checkCode(code)), 350);
    return () => clearTimeout(t);
  }, [code]);

  // 回放逐帧推进
  useEffect(() => {
    if (!playing || !playback) return;
    const t = setTimeout(() => {
      setCursor((c) => {
        if (c + 1 >= playback.frames.length) {
          setPlaying(false);
          return c;
        }
        return c + 1;
      });
    }, speed);
    return () => clearTimeout(t);
  }, [playing, playback, cursor, speed]);

  const startLocal = () => {
    const res = runLocalMatch(code, BASELINES[opponent].src, mapIndex);
    if (res.error) {
      setErrors([{ line: 1, message: res.error }]);
      return;
    }
    setPlayback(res);
    setCursor(0);
    setPlaying(true);
  };

  const frame = playback?.frames[cursor];
  const snap = frame?.snapshot ?? null;
  if (!mode) {
    return (
      <ModeGate
        title="炸弹人大赛 · 选择模式"
        subtitle="写代码控制炸弹人，抢占地盘"
        localHint="与基准程序对战，练习走位和埋雷"
        onlineHint="和同学同场竞技，实时分出胜负"
        onPick={(m) => setMode(m)}
      />
    );
  }


  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">💣</span>
          <div>
            <h1>C++ 炸弹人程序大赛</h1>
            <small>编写炸弹人 AI，让它自己打仗</small>
          </div>
        </div>
        <div className="mode-tabs">
          <button className={mode === 'local' ? 'on' : ''} onClick={() => setMode('local')}>🤖 打基准程序</button>
          <button className={mode === 'online' ? 'on' : ''} onClick={() => setMode('online')}>🌐 联机对战</button>
        </div>
        <div className="top-actions">
          <button className="btn-small" onClick={() => { setMode(null); setOnlineMatch(null); }} title="返回模式选择">← 模式</button>
          
          {mode === 'local' && (
            <>
              <select value={opponent} onChange={(e) => setOpponent(e.target.value)} aria-label="对手">
                {Object.entries(BASELINES).map(([k, v]) => (
                  <option key={k} value={k}>{v.name}</option>
                ))}
              </select>
              <select value={mapIndex} onChange={(e) => setMapIndex(Number(e.target.value))} aria-label="地图">
                {Array.from({ length: 10 }, (_, i) => (
                  <option key={i} value={i}>地图 {i + 1}</option>
                ))}
              </select>
              <button className="btn-primary" onClick={startLocal}>▶ 与基准程序对战</button>
            </>
          )}
        </div>
      </header>

      <DocsPanel api={BOMB_API} />

      {mode === 'online' ? (
        onlineMatch ? (
          <OnlinePlay match={onlineMatch} onExit={() => setOnlineMatch(null)} />
        ) : (
          <OnlineRoom game="bomb" onStart={(m) => setOnlineMatch(m)} />
        )
      ) : (
      <main className="layout">
        <section className="col-editor">
          <div className="panel-head">
            <h2>我的程序</h2>
            <select
              defaultValue="default"
              aria-label="载入模板"
              onChange={(e) => setCode(STARTERS.find((s) => s.id === e.target.value).src)}
            >
              {STARTERS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <div className="rules-note">
            <b>与普通 C++ 不同的地方：</b>
            必须写 <code>#include&lt;bomb.h&gt;</code>，不能引入 iostream 等输入输出头文件；
            支持 double / string / struct / enum / 重载 / vector / map / queue / stack；访问游戏状态一律加 <code>bomb::</code> 前缀；
            只能改 <code>bomb::player_dir</code> 和 <code>bomb::player_bomb</code>，其余全部只读；
            每回合调用一次 <code>void main()</code>，单次运行超过 <b>50ms</b> 判超时。
          </div>

          <Suspense fallback={<div className="editor-loading">编辑器加载中…</div>}><CodeEditor value={code} onChange={setCode} height="440px" /></Suspense>

          {errors.length > 0 ? (
            <div className="errors">
              {errors.map((e, i) => <div key={i}>第 {e.line} 行：{e.message}</div>)}
            </div>
          ) : (
            <div className="ok-line">✅ 语法检查通过</div>
          )}
        </section>

        <section className="col-board">
          <Board
            snapshot={snap}
            title={playback ? `对战回放（${cursor}/${playback.frames.length - 1}）` : '棋盘'}
          />

          {playback && (
            <div className="playback-bar">
              <button className="btn-small" onClick={() => { setCursor(0); setPlaying(true); }}>⏮</button>
              <button className="btn-small" onClick={() => setPlaying((p) => !p)}>{playing ? '⏸ 暂停' : '▶ 播放'}</button>
              <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="播放速度">
                <option value={800}>0.3×</option>
                <option value={500}>0.5×</option>
                <option value={260}>1×</option>
                <option value={120}>2×</option>
                <option value={40}>6×</option>
              </select>
              <input
                type="range"
                min={0}
                max={playback.frames.length - 1}
                value={cursor}
                onChange={(e) => { setPlaying(false); setCursor(Number(e.target.value)); }}
                aria-label="回放进度"
              />
              <span className="muted small">{cursor}/{playback.frames.length - 1}</span>
            </div>
          )}

          {playback && (
            <div className="result-box">
              结果：<b>{playback.result === 'player1' ? '我赢了' : playback.result === 'player2' ? '基准程序赢' : '平局'}</b>
              <span className="muted"> · 共 {playback.turns} 回合</span>
            </div>
          )}

          <div className="log-box">
            <h3>事件</h3>
            <div className="log-list">
              {(frame?.snapshot?.events || []).map((e, i) => <div key={i} className="log-item">{e}</div>)}
              {frame?.errors?.player1 && <div className="log-item err">我：{frame.errors.player1.error}</div>}
              {frame?.errors?.player2 && <div className="log-item err">对手：{frame.errors.player2.error}</div>}
              {!frame && <div className="muted small">还没有开始对战。</div>}
            </div>
          </div>

          <div className="console-box">
            <h3>🖥 控制台（cout）</h3>
            <div className="console-list">
              {(frame?.console?.player1 || []).length === 0 && (frame?.console?.player2 || []).length === 0 && (
                <div className="muted small">没有输出。用 cout &lt;&lt; "..." &lt;&lt; endl; 打印调试信息。</div>
              )}
              {(frame?.console?.player1 || []).map((line, i) => (
                <div key={`me-${i}`} className="console-line"><span className="console-tag me">我</span>{line}</div>
              ))}
              {(frame?.console?.player2 || []).map((line, i) => (
                <div key={`op-${i}`} className="console-line"><span className="console-tag op">对手</span>{line}</div>
              ))}
            </div>
          </div>
        </section>
      </main>
      )}
    </div>
  );
}
