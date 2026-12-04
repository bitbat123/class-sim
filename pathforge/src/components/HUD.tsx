// 顶部 HUD：金币、生命、波次、倒计时
import { useGame } from '../store/gameStore';

export default function HUD() {
  const gold = useGame((s) => s.gold);
  const lives = useGame((s) => s.lives);
  const wave = useGame((s) => s.wave);
  const totalWaves = useGame((s) => s.totalWaves);
  const phase = useGame((s) => s.phase);
  const countdown = useGame((s) => s.countdown);
  const paused = useGame((s) => s.paused);
  const enemiesAlive = useGame((s) => s.enemiesAlive);
  const toast = useGame((s) => s.toast);
  const waveLabel = useGame((s) => s.waveLabel);
  const hasBoss = useGame((s) => s.hasBoss);
  const isElite = useGame((s) => s.isElite);

  const togglePause = useGame((s) => s.togglePause);

  return (
    <div className="hud">
      <div className="hud-left">
        <div className="stat">
          <span className="stat-icon">🪙</span>
          <span className="stat-val">{gold}</span>
          <span className="stat-label">金币</span>
        </div>
        <div className="stat">
          <span className="stat-icon">❤️</span>
          <span className={`stat-val ${lives <= 1 ? 'danger' : ''}`}>{lives}</span>
          <span className="stat-label">生命</span>
        </div>
        <div className="stat">
          <span className="stat-icon">🌊</span>
          <span className="stat-val">{wave}<small>/{totalWaves}</small></span>
          <span className="stat-label">波次</span>
        </div>
        {phase === 'wave' && (
          <div className="stat">
            <span className="stat-icon">👾</span>
            <span className="stat-val">{enemiesAlive}</span>
            <span className="stat-label">场上</span>
          </div>
        )}
      </div>

      <div className="hud-center">
        {phase === 'idle' && (
          <span className="hud-hint">
            下一波 <b>{countdown}</b> 秒后开始
          </span>
        )}
        {phase === 'wave' && (
          <span className="hud-hint wave-on">
            第 {wave} 波交战中
            {waveLabel && <em className="tag-boss">{waveLabel}</em>}
            {!waveLabel && hasBoss && <em className="tag-boss">BOSS</em>}
            {!waveLabel && !hasBoss && isElite && <em className="tag-elite">精英</em>}
          </span>
        )}
        {(phase === 'gameover' || phase === 'victory') && (
          <span className={`hud-hint ${phase === 'victory' ? 'win' : 'lose'}`}>
            {phase === 'victory' ? '🎉 全部守住！' : '💀 基地失守'}
          </span>
        )}
        {toast && <span className="hud-toast">{toast}</span>}
      </div>

      <div className="hud-right">
        <button className="btn btn-ghost" onClick={togglePause}>
          {paused ? '▶ 继续' : '⏸ 暂停'}
        </button>
      </div>
    </div>
  );
}
