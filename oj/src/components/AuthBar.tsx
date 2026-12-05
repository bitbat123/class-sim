// 登录面板：复用主站账号
import { useState } from 'react';
import { useOj } from '../store/ojStore';
import { login, restoreSession, clearToken, getToken, callOj } from '../cloud';

export default function AuthBar() {
  const { theme, me, isAdmin, setMe, say } = useOj();
  const [open, setOpen] = useState(false);
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [busy, setBusy] = useState(false);

  if (me) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 13, color: theme.accent, fontWeight: 600 }}>{me}</span>
        {isAdmin && <span style={{ fontSize: 11, color: theme.accent2, opacity: 0.8 }}>管理员</span>}
        <button
          onClick={async () => {
            clearToken();
            setMe('', '', '', false);
            say('已退出');
          }}
          style={{
            background: 'transparent', border: `1px solid ${theme.border}`,
            color: theme.muted, borderRadius: 7, padding: '4px 12px',
            fontSize: 12, cursor: 'pointer', font: 'inherit',
          }}
        >退出</button>
      </div>
    );
  }

  const doLogin = async () => {
    if (!u || !p) { say('请输入用户名和密码'); return; }
    setBusy(true);
    const r = await login(u, p);
    setBusy(false);
    if (r.ok) {
      const s = await restoreSession();
      // session 只返回 username，权限要另外查 adminWhoAmI
      const who = await callOj('adminWhoAmI', {});
      setMe(
        (s.ok && s.username) || u,
        (who && who.role) || '',
        (who && who.tier) || '',
        !!(who && who.isAdmin),
      );
      setOpen(false);
      setU(''); setP('');
      say('登录成功');
    } else {
      say(r.message || '登录失败');
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{
          background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`,
          border: 0, color: '#04141a', fontWeight: 700,
          padding: '7px 18px', borderRadius: 8, fontSize: 12.5,
          cursor: 'pointer', font: 'inherit',
        }}
      >登录</button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.68)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 200, backdropFilter: 'blur(4px)',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: theme.panel, border: `1px solid ${theme.accent}55`,
              borderRadius: 14, padding: 26, width: 340,
              boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
            }}
          >
            <h3 style={{ margin: '0 0 6px', fontSize: 17 }}>登录</h3>
            <p style={{ margin: '0 0 18px', fontSize: 12, color: theme.muted }}>
              用主站账号登录（无需单独注册）
            </p>
            <input
              value={u}
              onChange={(e) => setU(e.target.value)}
              placeholder="用户名"
              autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter') doLogin(); }}
              style={inp(theme)}
            />
            <input
              value={p}
              onChange={(e) => setP(e.target.value)}
              placeholder="密码"
              type="password"
              onKeyDown={(e) => { if (e.key === 'Enter') doLogin(); }}
              style={{ ...inp(theme), marginTop: 10 }}
            />
            <button
              onClick={doLogin}
              disabled={busy}
              style={{
                width: '100%', marginTop: 16,
                background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`,
                border: 0, color: '#04141a', fontWeight: 700,
                padding: '11px 0', borderRadius: 9, fontSize: 13.5,
                cursor: busy ? 'wait' : 'pointer', font: 'inherit',
              }}
            >{busy ? '登录中…' : '登录'}</button>
          </div>
        </div>
      )}
    </>
  );
}

function inp(theme: any): React.CSSProperties {
  return {
    width: '100%', boxSizing: 'border-box',
    background: theme.panel2, border: `1px solid ${theme.border}`,
    color: theme.text, borderRadius: 8, padding: '10px 12px',
    fontSize: 13.5, font: 'inherit', outline: 'none',
  };
}
