// 右侧信息面板：选中格信息 + 下一波预告
import { useGame } from '../store/gameStore';
import { CellType } from '../game/types';
import { TERRAIN_BY_CELL } from '../game/terrain';
import { TOWER_BY_KIND, upgradeCost, towerDamageAt, towerRangeAt } from '../game/towers';
import { ENEMY_BY_KIND } from '../game/enemies';
import { WAVES } from '../game/waves';

const CELL_LABEL: Record<string, string> = {
  Empty: '空地',
  Path: '固定路径',
  Wall: '墙',
  Swamp: '沼泽',
  Portal: '传送门',
  Spawn: '出生点',
  Base: '基地',
  Tower: '塔',
};

export default function WavePreview() {
  const selected = useGame((s) => s.selected);
  const game = useGame((s) => s.game);
  const wave = useGame((s) => s.wave);
  const gold = useGame((s) => s.gold);
  const clickTowerAt = useGame((s) => s.clickTowerAt);
  const setSelected = useGame((s) => s.setSelected);

  const cell = selected ? game.grid[selected.y]?.[selected.x] : null;
  const tower = selected ? game.towers.find((t) => t.x === selected.x && t.y === selected.y) : null;

  const def = WAVES[wave - 1];
  const nextList = def
    ? Object.entries(def.entries.reduce<Record<string, number>>((acc, e) => {
        acc[e.kind] = (acc[e.kind] || 0) + e.count;
        return acc;
      }, {}))
    : [];

  return (
    <aside className="side-panel">
      <section className="sp-block">
        <h3>格子信息</h3>
        {!cell && <p className="muted">点一个格子看看</p>}
        {cell && selected && (
          <div className="sp-cell">
            <div className="sp-row">
              <span>坐标</span>
              <b>({selected.x}, {selected.y})</b>
            </div>
            <div className="sp-row">
              <span>类型</span>
              <b className={`t-${cell.type}`}>{CELL_LABEL[cell.type] || cell.type}</b>
            </div>

            {cell.type === CellType.Empty && !tower && (
              <p className="hint">空地：可以放地形或塔</p>
            )}
            {(cell.type === CellType.Wall || cell.type === CellType.Swamp || cell.type === CellType.Portal) && (
              <>
                <p className="hint">{TERRAIN_BY_CELL.get(cell.type)?.desc}</p>
                <p className="hint small">
                  建造花了 {cell.spent ?? 0} 金，拆除返还 {Math.floor((cell.spent ?? 0) * 0.5)}
                </p>
              </>
            )}
            {cell.type === CellType.Path && (
              <p className="hint">固定路径格，<b>不能建造</b>。只能在空地上改路。</p>
            )}
            {cell.type === CellType.Spawn && <p className="hint">怪物从这里出来</p>}
            {cell.type === CellType.Base && <p className="hint">别让怪物走到这里（-1 命）</p>}

            {tower && (() => {
              const td = TOWER_BY_KIND.get(tower.kind)!;
              const maxed = tower.level >= 3;
              const cost = maxed ? 0 : upgradeCost(tower.kind, tower.level);
              return (
                <div className="sp-tower">
                  <div className="sp-row">
                    <span>塔</span>
                    <b style={{ color: td.color }}>{td.icon} {td.name}</b>
                  </div>
                  <div className="sp-row">
                    <span>等级</span>
                    <b>{tower.level} / 3</b>
                  </div>
                  <div className="sp-row">
                    <span>伤害</span>
                    <b>{towerDamageAt(tower.kind, tower.level).toFixed(1)}</b>
                  </div>
                  <div className="sp-row">
                    <span>射程</span>
                    <b>{towerRangeAt(tower.kind, tower.level).toFixed(1)} 格</b>
                  </div>
                  {!maxed ? (
                    <button
                      className="btn btn-primary full"
                      disabled={gold < cost}
                      onClick={() => clickTowerAt(tower.x, tower.y)}
                    >
                      升级（{cost} 金）
                    </button>
                  ) : (
                    <p className="hint">已满级</p>
                  )}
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
        <p className="hint small">
          血量倍率 ×{Math.pow(1.1, wave - 1).toFixed(2)}
        </p>
      </section>
    </aside>
  );
}
