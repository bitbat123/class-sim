import { useCallback, useEffect, useState } from 'react';
import GameCanvas from './components/GameCanvas';
import BuildPanel from './components/BuildPanel';
import HUD from './components/HUD';
import WavePreview from './components/WavePreview';
import LevelSelect from './components/LevelSelect';
import { useGame } from './store/gameStore';
import MultiplayerPanel from './components/MultiplayerPanel';
import { callApi, currentUser } from './cloud';

export default function App() {
  const shakeAt = useGame((s) => s.shakeAt);
  const clickCell = useGame((s) => s.clickCell);
  const setBuildMode = useGame((s) => s.setBuildMode);
  const togglePause = useGame((s) => s.togglePause);
  const cycleSpeed = useGame((s) => s.cycleSpeed);
  const [mp, setMp] = useState(false);
  const me = currentUser();

  const onCellClick = useCallback((x: number, y: number) => clickCell(x, y), [clickCell]);
  const onCancel = useCallback(() => setBuildMode({ kind: 'none' }), [setBuildMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useGame.getState();
      if (e.key === 'Escape') {
        onCancel();
        st.setSelected(null);
        st.setShowLevels(false);
      } else if (e.code === 'Space') {
        e.preventDefault();
        togglePause();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        cycleSpeed();
      } else if (e.key >= '1' && e.key <= '9') {
        // 数字键快速选塔
        const map = ['arrow', 'cannon', 'frost', 'poison', 'laser', 'chain', 'missile', 'aura', 'lava'] as const;
        const k = map[Number(e.key) - 1];
        if (k) st.setBuildMode({ kind: 'tower', tower: k });
      } else if (e.key === '0') {
        st.setBuildMode({ kind: 'terrain', cell: 'Wall' as never });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, togglePause, cycleSpeed]);

  const shake = shakeAt > 0 && Date.now() - shakeAt < 320;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">🗺️</span>
          <div>
            <h1>PathForge</h1>
            <small>改路塔防 · 塔防 + 迷宫建造 + 实时寻路</small>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="home-link" onClick={() => setMp(true)} style={{ cursor: 'pointer', background: 'transparent', border: '1px solid rgba(148,163,184,.3)', borderRadius: 8, padding: '5px 12px', color: '#cbd5e1', font: 'inherit', fontSize: 12.5 }}>🌐 联机</button>
          <a className="home-link" href="/">← 主页</a>
        </div>
      </header>

      <HUD />

      <div className={`stage ${shake ? 'shake' : ''}`}>
        <GameCanvas onCellClick={onCellClick} onCellRightClick={onCancel} />
        <WavePreview />
      </div>

      <BuildPanel />

      <footer className="tips">
        <span>左键放置 · 右键/ESC 取消 · 空格暂停 · Tab 变速 · 1-9 选塔</span>
        <span>塔不会自己打远处的怪 —— 用墙和沼泽把怪赶进塔的射程里</span>
      </footer>

      <LevelSelect />

      {mp && <MultiplayerPanel api={callApi} me={me} onClose={() => setMp(false)} />}
    </div>
  );
}
