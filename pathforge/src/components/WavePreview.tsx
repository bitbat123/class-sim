// 右侧信息面板：选中格信息 + 下一波预告 + 统计
import { useGame } from '../store/gameStore';
import { CellType } from '../game/types';
import { TERRAIN_BY_CELL } from '../game/terrain';
import Ico, { towerIcon } from './Ico';
import { TOWER_BY_KIND, towerRangeAt } from '../game/towers';
import {
  effectiveDamage, effectiveUpgradeCost, nodeBonus, auraBonus,
} from '../game/engine';
import { ENEMY_BY_KIND } from '../game/enemies';
import { waveForLevel } from '../game/waves';

const CELL_LABEL: Record<string, string> = {
  Empty: '空地',
  Path: '固定路径',
  Wall: '墙',
  Swamp: '沼泽',
  Portal: '传送门',
  Spawn: '出生点',
  Base: '基地',
  Tower: '塔',
  Conveyor: '传送带',
  Spike: '尖刺',
  Node: '能量节点',
};

export default function WavePreview() {
  const selected = useGame((s) => s.selected);
  const game = useGame((s) => s.game);
  const wave = useGame((s) => s.wave);
  const gold = useGame((s) => s.gold);
  const stats = useGame((s) => s.stats);
  const clickTowerAt = useGame((s) => s.clickTowerAt);
  const setSelected = useGame((s) => s.setSelected);
  const setBuildMode = useGame((s) => s.setBuildMode);

  const cell = selected ? game.grid[selected.y]?.[selected.x] : null;
  const tower = selected ? game.towers.find((t) => t.x === selected.x && t.y === selected.y) : null;

  const def = waveForLevel(game.totalWaves, wave);
  const nextList = def
    ? Object.entries(def.entries.reduce<Record<string, number>>((acc, e) => {
        acc[e.kind] = (acc[e.kind] || 0) + e.count;
        return acc;
      }, {}))
    : [];

  const sellValue = tower
    ? Math.floor(TOWER_BY_KIND.get(tower.kind)!.cost * 0.5)
    : 0;

  return (
    <aside className="side-panel">
      <section className="sp-block">
        <h3>格子信息</h3>
        {!cell && <p className="muted">点一个格子看看</p>}
        {cell && selected && (
          <div className="sp-cell">
            <div className="sp-row">
              <span>坐标</span><b>({selected.x}, {selected.y})</b>
            </div>
            <div className="sp-row">
              <span>类型</span>
              <b className={`t-${cell.type}`}>{CELL_LABEL[cell.type] || cell.type}</b>
            </div>

            {cell.type === CellType.Empty && !tower && (
              <p className="hint">空地：可以放地形或塔</p>
            )}
            {cell.type === CellType.Path && (
              <p className="hint">固定路径格，<b>不能建造</b></p>
            )}
            {TERRAIN_BY_CELL.has(cell.type) && (
              <>
                <p className="hint">{TERRAIN_BY_CELL.get(cell.type)?.desc}</p>
                <p className="hint small">
                  花费 {cell.spent ?? 0} 金，拆除返还 {Math.floor((cell.spent ?? 0) * 0.5)}
                </p>
              </>
            )}
            {cell.type === CellType.Spawn && <p className="hint">怪物从这里出来</p>}
            {cell.type === CellType.Base && <p className="hint">别让怪物走到这里（-1 命）</p>}

            {tower && (() => {
              const td = TOWER_BY_KIND.get(tower.kind)!;
              const maxed = tower.level >= 3;
              const cost = maxed ? 0 : effectiveUpgradeCost(game, tower);
              const nb = nodeBonus(game, tower);
              const ab = auraBonus(game, tower);
              return (
                <div className="sp-tower">
                  <div className="sp-row">
                    <span>塔</span>
                    <b style={{ color: td.color, display: 'inline-flex', alignItems: 'center', gap: 5 }}><Ico name={towerIcon(td.kind)} color={td.color} size={14} />{td.name}</b>
                  </div>
                  <div className="sp-row"><span>等级</span><b>{tower.level} / 3</b></div>
                  <div className="sp-row">
                    <span>伤害</span>
                    <b>
                      {effectiveDamage(game, tower).toFixed(1)}
                      {(nb > 0 || ab > 0) && (
                        <em className="buff"> +{Math.round((nb + ab) * 100)}%</em>
                      )}
                    </b>
                  </div>
                  <div className="sp-row">
                    <span>射程</span><b>{towerRangeAt(tower.kind, tower.level).toFixed(1)} 格</b>
                  </div>
                  {(td.slow > 0 || td.poison > 0) && (
                    <div className="sp-row">
                      <span>{td.slow > 0 ? '减速' : '毒伤'}</span>
                      <b>
                        {td.slow > 0
                          ? `${Math.round((td.slow * (1 + 0.2 * (tower.level - 1))) * 100)}%`
                          : `${(td.poison * (1 + 0.4 * (tower.level - 1))).toFixed(0)}/s`}
                      </b>
                    </div>
                  )}
                  <div className="sp-row"><span>本塔输出</span><b>{Math.round(tower.dealt)}</b></div>
                  <div className="sp-row"><span>击杀</span><b>{tower.kills}</b></div>

                  {!maxed ? (
                    <button
                      className="btn btn-primary full"
                      disabled={gold < cost}
                      onClick={() => clickTowerAt(tower.x, tower.y)}
                    >
                      升级（{cost} 金）
                    </button>
                  ) : <p className="hint">已满级</p>}

                  <button
                    className="btn btn-ghost full"
                    onClick={() => {
                      setBuildMode({ kind: 'demolish' });
                      clickTowerAt(tower.x, tower.y);
                      setBuildMode({ kind: 'none' });
                    }}
                  >
                    拆除（返还 {sellValue} 金）
                  </button>
                  <button className="btn btn-ghost full" onClick={() => setSelected(null)}>
                    取消选择
                  </button>
                </div>
              );
            })()}
          </div>
        )}
      </section>

      <section className="sp-block">
        <h3>下一波（第 {wave} 波）</h3>
        {def?.boss && <div className="sp-badge boss">BOSS 波</div>}
        {def?.elite && <div className="sp-badge elite">精英波</div>}
        <ul className="sp-list">
          {nextList.map(([kind, count]) => {
            const ed = ENEMY_BY_KIND.get(kind as never);
            return (
              <li key={kind}>
                <span className="dot" style={{ background: ed?.color }} />
                {ed?.name || kind}
                <b>×{count}</b>
              </li>
            );
          })}
        </ul>
        <p className="hint small">血量倍率 ×{Math.pow(1.06, wave - 1).toFixed(2)}</p>
      </section>

      <section className="sp-block">
        <h3>统计</h3>
        <div className="sp-row"><span>击杀</span><b>{stats.kills}</b></div>
        <div className="sp-row"><span>漏怪</span><b>{stats.leaked}</b></div>
        <div className="sp-row"><span>总伤害</span><b>{Math.round(stats.damageDealt)}</b></div>
        <div className="sp-row"><span>总收入</span><b>{stats.goldEarned}</b></div>
      </section>
    </aside>
  );
}
