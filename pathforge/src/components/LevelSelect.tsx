// 关卡选择界面
import { useGame } from '../store/gameStore';
import { LEVELS } from '../game/levels';
import Ico from './Ico';

export default function LevelSelect() {
  const showLevels = useGame((s) => s.showLevels);
  const levelId = useGame((s) => s.levelId);
  const loadLevel = useGame((s) => s.loadLevel);
  const setShowLevels = useGame((s) => s.setShowLevels);

  if (!showLevels) return null;

  return (
    <div className="level-overlay" onClick={() => setShowLevels(false)}>
      <div className="level-panel" onClick={(e) => e.stopPropagation()}>
        <div className="level-head">
          <h2>选择关卡</h2>
          <button className="btn btn-ghost" onClick={() => setShowLevels(false)}>关闭</button>
        </div>
        <div className="level-grid">
          {LEVELS.map((l, i) => (
            <button
              key={l.id}
              className={`level-card ${l.id === levelId ? 'on' : ''}`}
              onClick={() => loadLevel(l.id)}
            >
              <div className="level-num">{i + 1}</div>
              <div className="level-body">
                <h3>{l.name}</h3>
                <p>{l.desc}</p>
                <div className="level-meta">
                  <span><Ico name="gold" size={12} /> {l.gold}</span>
                  <span><Ico name="heart" size={12} /> {l.lives}</span>
                  <span><Ico name="wave" size={12} /> {l.waves}</span>
                  <span><Ico name="laser" size={12} /> 进阶塔 {l.unlockedT2}/8</span>
                </div>
              </div>
            </button>
          ))}
        </div>
        <p className="level-tip">提示：进阶塔会随着关卡推进逐步解锁。第 1 关只有 2 种。</p>
      </div>
    </div>
  );
}
