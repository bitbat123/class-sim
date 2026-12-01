// 赛车联机对局回放：拿到双方代码后在同一条赛道上本地跑。
import { useEffect, useMemo, useState } from 'react';
import { runVersusRace, SPEED_MS } from '../localRace.js';
import Track from './Track.jsx';

/**
 * @param {object} o.match matchRound 返回对象（含 p1Code / p2Code / myCar / seed）
 */
export default function OnlineVersus({ match, onExit }) {
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(true);

  const car1Code = match.p1Code;
  const car2Code = match.p2Code;
  const myCar = match.myCar || 'car1';
  const oppName = match.mySeat === 'p1' ? match.p2 : match.p1;
  const seed = Number(match.seed) || 7;

  const result = useMemo(() => {
    try {
      return runVersusRace(car1Code, car2Code, seed, myCar);
    } catch (e) {
      return { frames: [], result: 'invalid', ticks: 0, error: e.message };
    }
  }, [car1Code, car2Code, seed, myCar]);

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
          <span className="muted small"> · 你（车 {myCar === 'car1' ? '1' : '2'}） vs {oppName || '对手'}</span>
        </div>
        <div className="row-tight">
          <button className="btn-small" onClick={() => { setCursor(0); setPlaying(true); }}>重播</button>
          <button className="btn-small" onClick={onExit}>返回房间</button>
        </div>
      </div>

      <div className="online-stage">
        <Track snapshot={snap} title={`联机对局（${cursor}/${total - 1}）`} />
      </div>

      <div className="online-controls">
        <button className="btn-small" onClick={() => setCursor((c) => Math.max(0, c - 1))}>⏮ 上一帧</button>
        <button className="btn-primary" onClick={() => setPlaying((p) => !p)}>
          {playing ? '⏸ 暂停' : '▶ 继续'}
        </button>
        <button className="btn-small" onClick={() => setCursor((c) => Math.min(total - 1, c + 1))}>下一帧 ⏭</button>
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
          {result.result === 'me' && '🏆 你先到终点！'}
          {result.result === 'opponent' && '💀 对手先到终点。'}
          {result.result === 'draw' && '🤝 平局。'}
        </div>
      )}
    </div>
  );
}
