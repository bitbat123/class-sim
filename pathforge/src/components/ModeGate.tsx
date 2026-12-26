import Ico from './Ico';
/** 模式选择闸门：先选单机 / 联机，联机需先建房或加入房间 */
export default function ModeGate({
  title, subtitle, localHint, onlineHint, onPick,
}: {
  title: string;
  subtitle: string;
  localHint: string;
  onlineHint: string;
  onPick: (mode: 'solo' | 'online') => void;
}) {
  const Card = ({ k, name, desc, color }: {
    k: 'solo' | 'online'; name: string; desc: string; color: string;
  }) => (
    <button
      onClick={() => onPick(k)}
      style={{
        flex: '1 1 240px', maxWidth: 320, minHeight: 168,
        display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10,
        padding: '20px 22px', borderRadius: 16, cursor: 'pointer',
        font: 'inherit', textAlign: 'left',
        background: 'rgba(255,255,255,0.03)',
        border: `1px solid ${color}55`,
        color: '#e2e8f0',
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
      <span style={{ lineHeight: 1 }}><Ico name={k === 'solo' ? 'play' : 'portal'} color={color} size={30} /></span>
      <span style={{ fontSize: 18, fontWeight: 700, color }}>{name}</span>
      <span style={{ fontSize: 12.5, opacity: 0.72, lineHeight: 1.6 }}>{desc}</span>
    </button>
  );

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 22,
      padding: '40px 20px', boxSizing: 'border-box',
      background: 'radial-gradient(900px 480px at 20% 10%, #132030, #080f16 70%)',
      color: '#e2e8f0',
      fontFamily: "'Noto Sans SC', 'Segoe UI','PingFang SC',system-ui,sans-serif",
    }}>
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ margin: '0 0 8px', fontSize: 26, letterSpacing: 0.5 }}>{title}</h1>
        <p style={{ margin: 0, fontSize: 13.5, opacity: 0.65 }}>{subtitle}</p>
      </div>

      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', justifyContent: 'center' }}>
        <Card k="solo" name="单机模式" desc={localHint} color="#6ea8fe" />
        <Card k="online" name="联机模式" desc={onlineHint} color="#a78bfa" />
      </div>

      <p style={{ fontSize: 11.5, opacity: 0.45, margin: 0 }}>
        联机模式需要先创建或加入一个房间
      </p>
    </div>
  );
}
