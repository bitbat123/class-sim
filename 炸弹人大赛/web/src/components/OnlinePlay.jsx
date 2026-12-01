// 联机对局播放：拿到双方代码后，在本地引擎里跑，逐帧回放。
// 双方看到的过程完全一致（同一份代码 + 同一个地图种子）。
import { useEffect, useMemo, useState } from 'react';
import { BASELINES } from '@shared/baselines.js';
import { runLocalMatch, SPEED_MS } from '../localMatch.js';
import Board from './Board.jsx';

/**
 * @param {object} o
 * @param {object} o.match matchRound 返回的对象（含 p1Code / p2Code / mySeat）
 */
export default function OnlinePlay({ match, onExit }) {
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(true);

  const myCode = match.mySeat === 'p1' ? match.p1Code : match.p2Code;
  const oppCode = match.mySeat === 'p1' ? match.p2Code : match.p1Code;
  const oppName = match.mySeat === 'p1' ? match.p2 : match.p1;

  // 跑一局：我执 player1，对手执 player2（本地固定视角，双方结果一致）
  const result = useMemo(() => {
    try {
      return runLocalMatch(myCode, oppCode, (match.mapOrder?.[0] ?? 0));
    } catch (e) {
      return { frames: [], result: 'invalid', turns: 0, error: e.message };
    }
  }, [myCode, oppCode, match.mapOrder]);

  // 逐帧推进
  useEffect(() => {
    if (!playing || !result.frames.length) return;
    if (cursor + 1 >= result.frames.length) { setPlaying(false); return; }
    const t = setTimeout(() => setCursor((c) => c + 1), SPEED_MS);
    return () => clearTimeout(t);
  }, [playing, cursor, result.frames.length]);

  if (result.error) {
    return (
      <div className="online-play">
        <div className="online-head">
          <b>房间里出了点问题</b>
          <button className="btn-mini" onClick={onExit}>返回</button>
        </div>
        <div className="errors">对局无法开始：{result.error}</div>
      </div>
    );
  }

  const frame = result.frames[cursor];
  const snap = frame?.snapshot ?? null;
  const total = result.frames.length;

  // 结果换算成「我赢/我输」
  const mineWins = result.result === 'player1';
  const theirsWins = result.result === 'player2';

  return (
    <div className="online-play">
      <div className="online-head">
        <div>
          <b>房间 {match.code}</b>
          <span className="muted small"> · 你 vs {oppName || '对手'}</span>
        </div>
        <div className="row-tight">
          <button className="btn-mini" onClick={() => { setCursor(0); setPlaying(true); }}>重播</button>
          <button className="btn-mini" onClick={onExit}>返回房间</button>
        </div>
      </div>

      <div className="online-stage">
        <Board snapshot={snap} title={`联机对局（${cursor}/${total - 1}）`} />
      </div>

      <div className="online-controls">
        <button className="btn-mini" onClick={() => setCursor((c) => Math.max(0, c - 1))}>⏮ 上一帧</button>
        <button className="btn-primary" onClick={() => setPlaying((p) => !p)}>
          {playing ? '⏸ 暂停' : '▶ 继续'}
        </button>
        <button className="btn-mini" onClick={() => setCursor((c) => Math.min(total - 1, c + 1))}>下一帧 ⏭</button>
        <input
          type="range"
          min="0"
          max={Math.max(0, total - 1)}
          value={cursor}
          onChange={(e) => { setPlaying(false); setCursor(Number(e.target.value)); }}
          aria-label="回放进度"
        />
        <span className="muted small">{cursor}/{total - 1}</span>
      </div>

      {cursor === total - 1 && (
        <div className={`online-result ${mineWins ? 'win' : theirsWins ? 'lose' : 'draw'}`}>
          {mineWins && '🏆 你赢了！'}
          {theirsWins && '💀 你输了。'}
          {!mineWins && !theirsWins && '🤝 平局。'}
        </div>
      )}
    </div>
  );
}
