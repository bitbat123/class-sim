import { useCallback, useEffect, useState } from 'react';
import GameCanvas from './components/GameCanvas';
import BuildPanel from './components/BuildPanel';
import HUD from './components/HUD';
import WavePreview from './components/WavePreview';
import LevelSelect from './components/LevelSelect';
import { useGame } from './store/gameStore';
import MultiplayerPanel from './components/MultiplayerPanel';
import ModeGate from './components/ModeGate';
import Ico from './components/Ico';
import { callApi } from './cloud';

type Mode = 'solo' | 'online' | null;

export default function App() {
  const shakeAt = useGame((s) => s.shakeAt);
  const clickCell = useGame((s) => s.clickCell);
  const setBuildMode = useGame((s) => s.setBuildMode);
  const togglePause = useGame((s) => s.togglePause);
  const cycleSpeed = useGame((s) => s.cycleSpeed);

  const [mode, setMode] = useState<Mode>(null);
  // 联机：房间建立后 mpReady = true 才显示棋盘
  const [mpReady, setMpReady] = useState(false);
  const [mpOpen, setMpOpen] = useState(false);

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

  if (!mode) {
    return (
      <ModeGate
        title="PathForge · 选择模式"
        subtitle="改路塔防 · 塔防 + 迷宫建造 + 实时寻路"
        localHint="自己造迷宫、摆塔，守住全部波次"
        onlineHint="一人放塔、一人放怪，实时对战"
        onPick={(m) => {
          setMode(m as Mode);
          if (m === 'online') { setMpReady(false); setMpOpen(true); }
        }}
      />
    );
  }

  const showBoard = mode === 'solo' || mpReady;

  return (
    <>
      {showBoard && (
        <div className="app">
          <header className="topbar">
            <div className="brand">
              <span className="logo"><Ico name="map" color="#8fbf6a" size={22} /></span>
              <div>
                <h1>PathForge</h1>
                <small>{mode === 'online' ? '联机对战' : '单机模式'}</small>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                className="home-link"
                onClick={() => { setMode(null); setMpReady(false); setMpOpen(false); }}
                style={{ cursor: 'pointer', background: 'transparent', border: '1px solid rgba(148,163,184,.3)', borderRadius: 8, padding: '5px 12px', color: '#cbd5e1', font: 'inherit', fontSize: 12.5 }}
              >← 模式</button>
              {mode === 'online' && (
                <button
                  className="home-link"
                  onClick={() => setMpOpen(true)}
                  style={{ cursor: 'pointer', background: 'transparent', border: '1px solid rgba(148,163,184,.3)', borderRadius: 8, padding: '5px 12px', color: '#cbd5e1', font: 'inherit', fontSize: 12.5 }}
                >🌐 联机</button>
              )}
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
        </div>
      )}

      {/* 只渲染一处，保证房间状态和同步循环不丢 */}
      {mode === 'online' && (
        <MultiplayerPanel
          api={callApi}
          hidden={mpReady && !mpOpen}
          onEnter={(lv) => {
            if (lv) useGame.getState().loadLevel(lv);
            setMpReady(true);
            setMpOpen(false);
          }}
          onClose={() => {
            if (mpReady) setMpOpen(false);
            else setMode(null);
          }}
        />
      )}
    </>
  );
}
