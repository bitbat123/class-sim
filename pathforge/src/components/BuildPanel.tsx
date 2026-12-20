// 底部建造面板：地形 / 基础塔 / 进阶塔 / 拆除 / 开始下一波
import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { type BuildMode } from '../game/types';
import { TERRAINS } from '../game/terrain';
import { TOWERS_T1, TOWERS_T2 } from '../game/towers';
import Ico, { terrainIcon, towerIcon } from './Ico';

export default function BuildPanel() {
  const gold = useGame((s) => s.gold);
  const phase = useGame((s) => s.phase);
  const paused = useGame((s) => s.paused);
  const mode = useGame((s) => s.buildMode);
  const wave = useGame((s) => s.wave);
  const setBuildMode = useGame((s) => s.setBuildMode);
  const startNextWave = useGame((s) => s.startNextWave);
  const restart = useGame((s) => s.restart);
  const unlockedT2 = useGame((s) => s.game.level.unlockedT2);
  const spawnLeft = useGame((s) => s.remaining);
  const alive = useGame((s) => s.enemiesAlive);
  const [tab, setTab] = useState<'terrain' | 't1' | 't2'>('t1');

  const isOn = (m: BuildMode) => {
    if (mode.kind !== m.kind) return false;
    if (m.kind === 'terrain' && mode.kind === 'terrain') return mode.cell === m.cell;
    if (m.kind === 'tower' && mode.kind === 'tower') return mode.tower === m.tower;
    return true;
  };

  const pick = (m: BuildMode) => setBuildMode(isOn(m) ? { kind: 'none' } : m);

  return (
    <div className="build-panel">
      <div className="bp-tabs">
        <button className={`bp-tab ${tab === 'terrain' ? 'on' : ''}`} onClick={() => setTab('terrain')}>
          <Ico name="wall" size={14} /> 地形
        </button>
        <button className={`bp-tab ${tab === 't1' ? 'on' : ''}`} onClick={() => setTab('t1')}>
          <Ico name="arrow" size={14} /> 基础塔
        </button>
        <button className={`bp-tab ${tab === 't2' ? 'on' : ''}`} onClick={() => setTab('t2')}>
          <Ico name="laser" size={14} /> 进阶塔
        </button>
      </div>

      <div className="bp-items">
        {tab === 'terrain' && TERRAINS.map((t) => (
          <button
            key={t.cell}
            className={`bp-item ${isOn({ kind: 'terrain', cell: t.cell }) ? 'on' : ''}`}
            onClick={() => pick({ kind: 'terrain', cell: t.cell })}
            title={t.desc}
          >
            <span className="bp-icon">
              <Ico name={terrainIcon(t.cell)} color={t.border} size={19} />
            </span>
            <span className="bp-name">{t.name}</span>
            <span className={`bp-cost ${gold < t.cost ? 'no' : ''}`}>{t.cost}</span>
          </button>
        ))}

        {tab === 't1' && TOWERS_T1.map((t) => (
          <button
            key={t.kind}
            className={`bp-item ${isOn({ kind: 'tower', tower: t.kind }) ? 'on' : ''}`}
            onClick={() => pick({ kind: 'tower', tower: t.kind })}
            title={`${t.desc} · 射程 ${t.range} 格 · 伤害 ${t.damage} · ${t.rate} 次/秒`}
          >
            <span className="bp-icon">
              <Ico name={towerIcon(t.kind)} color={t.color} size={19} />
            </span>
            <span className="bp-name">{t.name}</span>
            <span className={`bp-cost ${gold < t.cost ? 'no' : ''}`}>{t.cost}</span>
          </button>
        ))}

        {tab === 't2' && TOWERS_T2.map((t, i) => {
          const locked = i >= unlockedT2;
          return (
            <button
              key={t.kind}
              className={`bp-item ${isOn({ kind: 'tower', tower: t.kind }) ? 'on' : ''} ${locked ? 'locked' : ''}`}
              onClick={() => { if (!locked) pick({ kind: 'tower', tower: t.kind }); }}
              disabled={locked}
              title={locked ? '本关未解锁（通关更多关卡解锁）' : `${t.desc} · 射程 ${t.range} 格 · 伤害 ${t.damage} · ${t.rate} 次/秒`}
            >
              <span className="bp-icon">
                <Ico name={towerIcon(t.kind)} color={locked ? '#8a8a8a' : t.color} size={19} />
              </span>
              <span className="bp-name">{t.name}</span>
              <span className={`bp-cost ${gold < t.cost ? 'no' : ''}`}>{locked ? '锁' : t.cost}</span>
            </button>
          );
        })}

        <button
          className={`bp-item ${isOn({ kind: 'demolish' }) ? 'on' : ''}`}
          onClick={() => pick({ kind: 'demolish' })}
          title="点击已建造的东西，返还 50%"
        >
          <span className="bp-icon">
            <Ico name="hammer" size={19} />
          </span>
          <span className="bp-name">拆除</span>
          <span className="bp-cost">50%</span>
        </button>
      </div>

      <div className="bp-actions">
        {phase === 'idle' && (
          <button className="btn btn-primary big" onClick={startNextWave}>
            <Ico name="play" size={14} /> 开始第 {wave} 波
          </button>
        )}
        {phase === 'wave' && (
          <div className="bp-waveinfo">第 {wave} 波 · 剩 {spawnLeft + alive} 只</div>
        )}
        {(phase === 'gameover' || phase === 'victory') && (
          <button className="btn btn-primary big" onClick={restart}>重新开始</button>
        )}
        {paused && phase === 'idle' && <span className="bp-paused">已暂停</span>}
      </div>
    </div>
  );
}
