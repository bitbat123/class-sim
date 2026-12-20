// 顶部 HUD
import { useGame } from '../store/gameStore';
import Ico from './Ico';

export default function HUD() {
  const gold = useGame((s) => s.gold);
  const lives = useGame((s) => s.lives);
  const maxLives = useGame((s) => s.maxLives);
  const wave = useGame((s) => s.wave);
  const totalWaves = useGame((s) => s.totalWaves);
  const phase = useGame((s) => s.phase);
  const countdown = useGame((s) => s.countdown);
  const paused = useGame((s) => s.paused);
  const speed = useGame((s) => s.speed);
  const enemiesAlive = useGame((s) => s.enemiesAlive);
  const toast = useGame((s) => s.toast);
  const waveLabel = useGame((s) => s.waveLabel);
  const hasBoss = useGame((s) => s.hasBoss);
  const isElite = useGame((s) => s.isElite);
  const levelName = useGame((s) => s.levelName);
  const stats = useGame((s) => s.stats);

  const togglePause = useGame((s) => s.togglePause);
  const cycleSpeed = useGame((s) => s.cycleSpeed);
  const setShowLevels = useGame((s) => s.setShowLevels);

  return (
    <div className="hud">
      <div className="hud-left">
        <div className="stat">
          <span className="stat-icon"><Ico name="gold" size={15} color="#e5c86a" /></span>
          <span className="stat-val">{gold}</span>
          <span className="stat-label">金币</span>
        </div>
        <div className="stat">
          <span className="stat-icon"><Ico name="heart" size={15} color="#d9534f" /></span>
          <span className={`stat-val ${lives <= 1 ? 'danger' : ''}`}>
            {lives}<small>/{maxLives}</small>
          </span>
          <span className="stat-label">生命</span>
        </div>
        <div className="stat">
          <span className="stat-icon"><Ico name="wave" size={15} color="#7fb069" /></span>
          <span className="stat-val">{wave}<small>/{totalWaves}</small></span>
          <span className="stat-label">波次</span>
        </div>
        {phase === 'wave' && (
          <div className="stat">
            <span className="stat-icon"><Ico name="skull" size={15} color="#c98b62" /></span>
            <span className="stat-val">{enemiesAlive}</span>
            <span className="stat-label">场上</span>
          </div>
        )}
        <div className="stat stat-sm" title="累计击杀">
          <span className="stat-icon"><Ico name="skull" size={15} color="#a8957a" /></span>
          <span className="stat-val">{stats.kills}</span>
        </div>
      </div>

      <div className="hud-center">
        {phase === 'idle' && (
          <span className="hud-hint">下一波 <b>{countdown}</b> 秒后开始</span>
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
            {phase === 'victory' ? '全部守住！' : '基地失守'}
          </span>
        )}
        {toast && <span className="hud-toast">{toast}</span>}
      </div>

      <div className="hud-right">
        <span className="hud-level" title={levelName}>{levelName}</span>
        <button className="btn btn-ghost" onClick={cycleSpeed} title="切换游戏速度">
          <Ico name="speed" size={13} /> {speed}×
        </button>
        <button className="btn btn-ghost" onClick={togglePause}>
          <Ico name={paused ? 'play' : 'pause'} size={13} /> {paused ? '继续' : '暂停'}
        </button>
        <button className="btn btn-ghost" onClick={() => setShowLevels(true)}>
          <Ico name="map" size={13} /> 关卡
        </button>
      </div>
    </div>
  );
}
