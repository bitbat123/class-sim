import React from 'react';

/**
 * 模式选择闸门：进入游戏先选「单机 / 联机」。
 * 选联机后由调用方继续走「创建/加入房间」流程，房间成立才进游戏。
 */
export default function ModeGate({ title, subtitle, localHint, onlineHint, accent = '#6ea8fe', onPick }) {
  const card = (key, icon, name, desc, color) => (
    <button
      key={key}
      onClick={() => onPick(key)}
      style={{
        flex: '1 1 240px',
        maxWidth: 320,
        minHeight: 168,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 10,
        padding: '20px 22px',
        borderRadius: 16,
        cursor: 'pointer',
        font: 'inherit',
        textAlign: 'left',
        background: 'rgba(255,255,255,0.03)',
        border: `1px solid ${color}55`,
        color: 'inherit',
        transition: 'transform .15s, border-color .15s, background .15s',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-3px)';
        e.currentTarget.style.borderColor = color;
        e.currentTarget.style.background = `${color}14`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'none';
        e.currentTarget.style.borderColor = `${color}55`;
        e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
      }}
    >
      <span style={{ fontSize: 30, lineHeight: 1 }}>{icon}</span>
      <span style={{ fontSize: 18, fontWeight: 700, color }}>{name}</span>
      <span style={{ fontSize: 12.5, opacity: 0.72, lineHeight: 1.6 }}>{desc}</span>
    </button>
  );

  return (
    <div
      className="app"
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 22,
        padding: '40px 20px',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ margin: '0 0 8px', fontSize: 26, letterSpacing: 0.5 }}>{title}</h1>
        <p style={{ margin: 0, fontSize: 13.5, opacity: 0.65 }}>{subtitle}</p>
      </div>

      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', justifyContent: 'center' }}>
        {card('local', '🎮', '单机模式', localHint, accent)}
        {card('online', '🌐', '联机模式', onlineHint, '#a78bfa')}
      </div>

      <p style={{ fontSize: 11.5, opacity: 0.45, margin: 0 }}>
        联机模式需要先创建或加入一个房间
      </p>
    </div>
  );
}
