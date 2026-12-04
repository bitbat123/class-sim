import { useCallback, useEffect } from 'react';
import GameCanvas from './components/GameCanvas';
import BuildPanel from './components/BuildPanel';
import HUD from './components/HUD';
import WavePreview from './components/WavePreview';
import { useGame } from './store/gameStore';

export default function App() {
  const shakeAt = useGame((s) => s.shakeAt);
  const clickCell = useGame((s) => s.clickCell);
  const setBuildMode = useGame((s) => s.setBuildMode);
  const togglePause = useGame((s) => s.togglePause);

  const onCellClick = useCallback((x: number, y: number) => clickCell(x, y), [clickCell]);
  const onCancel = useCallback(() => setBuildMode({ kind: 'none' }), [setBuildMode]);

  // 打开页面默认暂停：玩家先看完说明、造好塔，再点「继续」或按空格开始。
  // 否则一打开页面就在倒计时，容易还没反应过来就漏怪。
  useEffect(() => {
    const g = useGame.getState().game;
    if (g.phase === 'idle' && !g.paused) {
      g.paused = true;
      useGame.getState().sync();
    }
  }, []);

  // ESC 取消选择，空格暂停
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
        useGame.getState().setSelected(null);
      } else if (e.code === 'Space') {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, togglePause]);

  // 建造失败抖动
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
        <a className="home-link" href="/">← 主页</a>
      </header>

      <HUD />

      <div className={`stage ${shake ? 'shake' : ''}`}>
        <GameCanvas onCellClick={onCellClick} onCellRightClick={onCancel} />
        <WavePreview />
      </div>

      <BuildPanel />

      <footer className="tips">
        <span>左键放置 · 右键 / ESC 取消 · 空格暂停</span>
        <span>塔不会自己打远处的怪 —— 用墙和沼泽把怪赶到塔的射程里</span>
      </footer>
    </div>
  );
}
