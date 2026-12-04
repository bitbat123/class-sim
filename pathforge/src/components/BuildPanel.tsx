// 底部建造面板：地形块 + 塔 + 拆除 + 开始下一波
import { useGame } from '../store/gameStore';
import { CellType, type BuildMode } from '../game/types';
import { TERRAINS } from '../game/terrain';
import { TOWERS } from '../game/towers';
import { WAVES } from '../game/waves';

export default function BuildPanel() {
  const gold = useGame((s) => s.gold);
  const phase = useGame((s) => s.phase);
  const paused = useGame((s) => s.paused);
  const mode = useGame((s) => s.buildMode);
  const wave = useGame((s) => s.wave);
  const setBuildMode = useGame((s) => s.setBuildMode);
  const startNextWave = useGame((s) => s.startNextWave);
  const restart = useGame((s) => s.restart);

  const pick = (m: BuildMode) => {
    setBuildMode(mode.kind === m.kind
      && (mode.kind !== 'terrain' || (m.kind === 'terrain' && mode.cell === m.cell))
      && (mode.kind !== 'tower' || (m.kind === 'tower' && mode.tower === m.tower))
      ? { kind: 'none' } : m);
  };

  const isOn = (m: BuildMode) => {
    if (mode.kind !== m.kind) return false;
    if (m.kind === 'terrain' && mode.kind === 'terrain') return mode.cell === m.cell;
    if (m.kind === 'tower' && mode.kind === 'tower') return mode.tower === m.tower;
    return true;
  };

  const nextDef = WAVES[wave - 1];
  const nextCount = nextDef ? nextDef.entries.reduce((s, e) => s + e.count, 0) : 0;

  return (
    <div className="build-panel">
      <div className="bp-group">
        <div className="bp-title">地形改造</div>
        <div className="bp-row">
          {TERRAINS.map((t) => (
            <button
              key={t.cell}
              className={`bp-item ${isOn({ kind: 'terrain', cell: t.cell }) ? 'on' : ''}`}
              onClick={() => pick({ kind: 'terrain', cell: t.cell })}
              disabled={gold < t.cost}
              title={t.desc}
            >
              <span className="bp-icon" style={{ color: t.border }}>{t.icon}</span>
              <span className="bp-name">{t.name}</span>
              <span className={`bp-cost ${gold < t.cost ? 'no' : ''}`}>{t.cost}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bp-divider" />

      <div className="bp-group">
        <div className="bp-title">防御塔</div>
        <div className="bp-row">
          {TOWERS.map((t) => (
            <button
              key={t.kind}
              className={`bp-item ${isOn({ kind: 'tower', tower: t.kind }) ? 'on' : ''}`}
              onClick={() => pick({ kind: 'tower', tower: t.kind })}
              disabled={gold < t.cost}
              title={`${t.desc} · 射程 ${t.range} 格`}
            >
              <span className="bp-icon">{t.icon}</span>
              <span className="bp-name">{t.name}</span>
              <span className={`bp-cost ${gold < t.cost ? 'no' : ''}`}>{t.cost}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bp-divider" />

      <div className="bp-group">
        <div className="bp-title">操作</div>
        <div className="bp-row">
          <button
            className={`bp-item ${isOn({ kind: 'demolish' }) ? 'on' : ''}`}
            onClick={() => pick({ kind: 'demolish' })}
            title="点击已建造的东西，返还 50%"
          >
            <span className="bp-icon">🔨</span>
            <span className="bp-name">拆除</span>
            <span className="bp-cost">50%</span>
          </button>
        </div>
      </div>

      <div className="bp-spacer" />

      <div className="bp-actions">
        {phase === 'idle' && (
          <button className="btn btn-primary big" onClick={startNextWave}>
            开始第 {wave} 波（{nextCount} 只）
          </button>
        )}
        {phase === 'wave' && (
          <div className="bp-waveinfo">
            第 {wave} 波交战中…
          </div>
        )}
        {(phase === 'gameover' || phase === 'victory') && (
          <button className="btn btn-primary big" onClick={restart}>
            重新开始
          </button>
        )}
        {paused && <span className="bp-paused">已暂停</span>}
      </div>
    </div>
  );
}
