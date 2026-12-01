// 五子棋联机对局回放：拿到双方代码后在本地跑，逐手回放。
import { useEffect, useMemo, useState } from 'react';
import { runVersusGame, SPEED_MS } from '../localGame.js';
import Board from './Board.jsx';

/**
 * @param {object} o.match matchRound 返回对象（含 p1Code / p2Code / myColor）
 */
export default function OnlineVersus({ match, onExit }) {
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(true);

  // p1 是否执黑由云端决定；这里把「黑方代码」和「白方代码」还原出来
  const blackCode = match.p1Black ? match.p1Code : match.p2Code;
  const whiteCode = match.p1Black ? match.p2Code : match.p1Code;
  const myColor = match.myColor || 'black';
  const oppName = match.mySeat === 'p1' ? match.p2 : match.p1;

  const result = useMemo(() => {
    try {
      return runVersusGame(blackCode, whiteCode, myColor);
    } catch (e) {
      return { frames: [], result: 'invalid', moves: 0, error: e.message };
    }
  }, [blackCode, whiteCode, myColor]);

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
          <b>对局无法开始</b>
          <button className="btn-small" onClick={onExit}>返回</button>
        </div>
        <div className="errors">{result.error}</div>
      </div>
    );
  }

  const frame = result.frames[cursor];
  const snap = frame?.snapshot ?? null;
  const total = result.frames.length;

  return (
    <div className="online-play">
      <div className="online-head">
        <div>
          <b>房间 {match.code}</b>
          <span className="muted small"> · 你（{myColor === 'black' ? '执黑' : '执白'}） vs {oppName || '对手'}</span>
        </div>
        <div className="row-tight">
          <button className="btn-small" onClick={() => { setCursor(0); setPlaying(true); }}>重播</button>
          <button className="btn-small" onClick={onExit}>返回房间</button>
        </div>
      </div>

      <div className="online-stage">
        <Board snapshot={snap} title={`联机对局（${cursor}/${total - 1}）`} />
      </div>

      <div className="online-controls">
        <button className="btn-small" onClick={() => setCursor((c) => Math.max(0, c - 1))}>⏮ 上一手</button>
        <button className="btn-primary" onClick={() => setPlaying((p) => !p)}>
          {playing ? '⏸ 暂停' : '▶ 继续'}
        </button>
        <button className="btn-small" onClick={() => setCursor((c) => Math.min(total - 1, c + 1))}>下一手 ⏭</button>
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
        <div className={`online-result ${result.result === 'me' ? 'win' : result.result === 'opponent' ? 'lose' : 'draw'}`}>
          {result.result === 'me' && '🏆 你赢了！'}
          {result.result === 'opponent' && '💀 你输了。'}
          {result.result === 'draw' && '🤝 平局。'}
        </div>
      )}
    </div>
  );
}
