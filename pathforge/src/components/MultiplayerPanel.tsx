// PathForge 联机：放塔方（房主）vs 放怪方（客人）
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { LEVELS } from '../game/levels';
import { ENEMY_BY_KIND } from '../game/enemies';

const SYNC_MS = 600;
const MATCH_SECONDS = 300;

interface RoomSnap {
  code: string;
  levelId: string;
  host: string;
  guest: string;
  state: any;
  spawns: any[];
  paused: boolean;
  pausedBy: string;
  status: string;
  winner: string;
  startedAt: number;
}

type Role = 'host' | 'guest';

interface Props {
  api: (action: string, data?: any) => Promise<any>;
  me?: string;
  onClose: () => void;
  /** 房间建立成功时回调（用于进入游戏） */
  onEnter?: (levelId: string) => void;
  /** 隐藏面板但保持挂载（同步循环不能停） */
  hidden?: boolean;
}

/** 可放的怪物与价格 */
const MONSTERS: { kind: string; name: string; cost: number }[] = [
  { kind: 'grunt', name: '小兵', cost: 8, },
  { kind: 'runner', name: '快跑', cost: 12, },
  { kind: 'tank', name: '坦克', cost: 20, },
  { kind: 'flyer', name: '飞行', cost: 24, },
  { kind: 'splitter', name: '分裂', cost: 28, },
  { kind: 'healer', name: '治疗', cost: 34, },
  { kind: 'shielded', name: '护盾', cost: 40, },
  { kind: 'boss', name: 'BOSS', cost: 90, },
];

export default function MultiplayerPanel({ api, me, onClose, onEnter, hidden }: Props) {
  const [code, setCode] = useState('');
  const [role, setRole] = useState<Role | null>(null);
  const [room, setRoom] = useState<RoomSnap | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [budget, setBudget] = useState(120);
  const [elapsed, setElapsed] = useState(0);

  const game = useGame((s) => s.game);
  const paused = useGame((s) => s.paused);
  const togglePause = useGame((s) => s.togglePause);
  const timerRef = useRef<any>(null);
  const roleRef = useRef<Role | null>(null);
  const codeRef = useRef('');
  const lastFlushRef = useRef(0);
  const budgetRef = useRef(120);
  // 已经进入过哪一局（code:levelId）。之前每次同步都调 onEnter → loadLevel，游戏每 600ms 被重置一次
  const enteredRef = useRef('');

  roleRef.current = role;
  codeRef.current = code;
  budgetRef.current = budget;

  // 预算随时间增长（放怪方的资源）
  useEffect(() => {
    if (role !== 'guest') return;
    const t = setInterval(() => {
      setBudget((b) => Math.min(400, b + 3));
      setElapsed((e) => e + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [role]);

  const createRoom = async () => {
    setBusy(true);
    const r = await api('pfCreate', { levelId: 'l1' });
    setBusy(false);
    if (!r.ok) { setMsg(r.message || '创建失败'); return; }
    enteredRef.current = '';
    setCode(r.code);
    setRole('host');
    setMsg('把房间号告诉对手');
  };

  const joinRoom = async () => {
    const c = code.trim().toUpperCase();
    if (!c) { setMsg('请输入房间号'); return; }
    setBusy(true);
    const r = await api('pfJoin', { code: c });
    setBusy(false);
    if (!r.ok) { setMsg(r.message || '加入失败'); return; }
    enteredRef.current = '';
    setCode(c);
    setRole('guest');
    setMsg('');
  };

  /** 选关卡：先到先得，发出后由云端锁定 */
  const pickLevel = async (id: string) => {
    const r = await api('pfSync', { code, levelId: id });
    if (!r.ok) setMsg(r.message || '选关失败');
  };

  const sendMonster = (kind: string, cost: number) => {
    if (budget < cost) { setMsg('点数不够'); return; }
    setBudget((b) => b - cost);
    // 立即推送
    api('pfSync', { code, spawns: [{ kind, n: 1 }] }).then((r) => {
      if (!r.ok) setMsg(r.message || '发送失败');
    });
  };

  // 同步循环
  const sync = useCallback(async () => {
    const c = codeRef.current;
    const r = roleRef.current;
    if (!c || !r) return;

    if (r === 'host') {
      const g: any = game;
      const state = {
        lives: g.lives,
        maxLives: g.maxLives,
        wave: g.wave,
        totalWaves: g.totalWaves,
        phase: g.phase,
        enemiesAlive: g.enemies ? g.enemies.length : 0,
        gold: g.gold,
        levelName: g.level ? g.level.name : '',
      };
      const over = g.phase === 'gameover' || g.phase === 'victory';
      const res = await api('pfSync', {
        code: c,
        state,
        paused: g.paused,
        winner: over ? (g.phase === 'victory' ? 'host' : 'guest') : '',
        status: over ? 'over' : 'playing',
      });
      if (res?.ok) {
        setRoom(res.room);
        // 关卡已选定 → 进入游戏（房主也要进）。只进一次，不能每次同步都 loadLevel
        if (res.room?.status === 'playing' && res.room.levelId) {
          const key = `${res.room.code}:${res.room.levelId}`;
          if (enteredRef.current !== key) {
            enteredRef.current = key;
            onEnter?.(res.room.levelId);
          }
        }
        // 收到放怪指令 → 注入引擎
        const pending = res.pendingSpawns || [];
        if (pending.length) {
          const gg: any = useGame.getState().game;
          let delay = 0;
          for (const p of pending) {
            const n = Math.min(20, Number(p.n) || 1);
            for (let i = 0; i < n; i++) {
              gg.spawnQueue.push({ kind: p.kind, at: gg.time + 0.3 + delay });
              delay += 0.25;
            }
          }
          if (gg.phase === 'idle') gg.phase = 'wave';
        }
      }
    } else {
      const res = await api('pfSync', { code: c });
      if (res?.ok) {
        setRoom(res.room);
        if (res.room?.status === 'playing' && res.room.levelId) {
          const key = `${res.room.code}:${res.room.levelId}`;
          if (enteredRef.current !== key) {
            enteredRef.current = key;
            onEnter?.(res.room.levelId);
          }
        }
      }
    }
  }, [api, game]);

  useEffect(() => {
    if (!role) return;
    sync();
    timerRef.current = setInterval(sync, SYNC_MS);
    return () => clearInterval(timerRef.current);
  }, [role, sync]);

  // 客人跟随房主的暂停状态
  useEffect(() => {
    if (role !== 'guest' || !room) return;
    const shouldPause = !!room.paused;
    if (shouldPause !== paused) togglePause();
  }, [role, room?.paused, paused, togglePause]);

  // 房主暂停时云端同步（暂停按钮点击后立即推）
  useEffect(() => {
    if (role !== 'host' || !code) return;
    api('pfSync', { code, paused });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  const leave = async () => {
    await api('pfLeave', { code });
    enteredRef.current = '';
    setRole(null);
    setRoom(null);
    setCode('');
    setMsg('');
  };

  const remain = Math.max(0, MATCH_SECONDS - elapsed);
  const oppOnline = room ? (role === 'host' ? !!room.guest : !!room.host) : false;
  const winnerText = room?.winner === 'host' ? '放塔方胜' : room?.winner === 'guest' ? '放怪方胜' : '';

  return (
    <div style={hidden ? { ...wrap, display: 'none' } : wrap}>
      <div style={panel}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>🌐 联机对战</h3>
          {role && <span style={badge}>{role === 'host' ? '放塔方' : '放怪方'}</span>}
          {role && <span style={{ ...badge, background: '#1e3a8a' }}>房间 {code}</span>}
          <div style={{ flex: 1 }} />
          <button onClick={onClose} style={btn}>关闭</button>
          {role && <button onClick={leave} style={{ ...btn, color: '#fca5a5' }}>离开</button>}
        </div>

        {msg && <div style={msgBox}>{msg}</div>}

        {/* 大厅 */}
        {!role && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>你是放塔方 → 创建房间</div>
              <button onClick={createRoom} disabled={busy} style={primary}>
                {busy ? '创建中…' : '创建房间'}
              </button>
            </div>
            <div style={{ borderTop: '1px solid rgba(148,163,184,.18)', paddingTop: 16 }}>
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>你是放怪方 → 输入房间号加入</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="如 A3K9P"
                  maxLength={6}
                  style={{ ...inp, flex: 1, letterSpacing: 3, textTransform: 'uppercase' }}
                />
                <button onClick={joinRoom} disabled={busy} style={primary}>加入</button>
              </div>
            </div>
          </div>
        )}

        {/* 房间内 */}
        {role && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* 等待对手：只显示房间号和倒计时 */}
            {!room?.guest && (
              <div style={{
                textAlign: 'center', padding: '26px 12px',
                border: '1px dashed rgba(148,163,184,.35)', borderRadius: 12,
              }}>
                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>
                  把房间号告诉对手
                </div>
                <div style={{
                  fontSize: 34, fontWeight: 800, letterSpacing: 8,
                  color: '#a78bfa', fontFamily: "'JetBrains Mono',Consolas,monospace",
                }}>{code}</div>
                <div style={{ marginTop: 14, fontSize: 12.5, color: '#f59e0b' }}>
                  ○ 等待对手加入…
                </div>
              </div>
            )}

            {/* 双方到齐：选关卡（谁先选谁决定） */}
            {room?.guest && room.status !== 'playing' && (
              <div>
                <div style={{ fontSize: 12.5, color: '#a3e635', marginBottom: 4, fontWeight: 600 }}>
                  ● 对手已就位，选择关卡
                </div>
                <div style={{ fontSize: 11.5, color: '#94a3b8', marginBottom: 10 }}>
                  谁先点就采用谁的关卡，两人会进入同一张地图
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {LEVELS.map((lv, i) => (
                    <button
                      key={lv.id}
                      onClick={() => pickLevel(lv.id)}
                      style={{
                        textAlign: 'left', cursor: 'pointer', font: 'inherit',
                        background: 'rgba(255,255,255,.03)',
                        border: '1px solid rgba(148,163,184,.28)',
                        borderRadius: 10, padding: '10px 12px', color: '#e2e8f0',
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 3 }}>
                        {i + 1}. {lv.name.replace(/^第 \d+ 关 ?·? ?/, '')}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#94a3b8', lineHeight: 1.5 }}>
                        {lv.desc}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 5 }}>
                        💰 {lv.gold} ❤️ {lv.lives} 🌊 {lv.waves}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 12.5 }}>
              <span style={{ color: oppOnline ? '#22c55e' : '#f59e0b' }}>
                {oppOnline ? '● 对手已就位' : '○ 等待对手加入'}
              </span>
              {role === 'guest' && (
                <span style={{ color: remain < 60 ? '#ef4444' : '#94a3b8' }}>
                  剩余 {Math.floor(remain / 60)}:{String(remain % 60).padStart(2, '0')}
                </span>
              )}
              {room?.paused && <span style={{ color: '#fbbf24' }}>⏸ 已暂停</span>}
              {winnerText && <span style={{ color: '#a3e635', fontWeight: 700 }}>{winnerText}</span>}
            </div>

            {/* 房主：显示对手动作 + 战场状态 */}
            {role === 'host' && (
              <div style={card}>
                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>战场</div>
                <div style={{ fontSize: 13, lineHeight: 1.9 }}>
                  生命 {room?.state?.lives ?? '—'} / {room?.state?.maxLives ?? '—'}
                  <br />
                  波次 {room?.state?.wave ?? 0} / {room?.state?.totalWaves ?? 0}
                  <br />
                  金币 {room?.state?.gold ?? 0}　场上敌人 {room?.state?.enemiesAlive ?? 0}
                </div>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 8 }}>
                  对手会往你的场上放怪。守住基地、活过全部波次就赢；
                  被攻破基地或超过 5 分钟未清完则判负。
                </div>
              </div>
            )}

            {/* 客人：看到房主战场 + 放怪 */}
            {role === 'guest' && (
              <>
                <div style={card}>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>对手战场</div>
                  <div style={{ fontSize: 13, lineHeight: 1.9 }}>
                    生命 {room?.state?.lives ?? '—'} / {room?.state?.maxLives ?? '—'}
                    <br />
                    波次 {room?.state?.wave ?? 0} / {room?.state?.totalWaves ?? 0}
                    <br />
                    场上敌人 {room?.state?.enemiesAlive ?? 0}
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <span style={{ fontSize: 12, color: '#94a3b8' }}>放怪点数</span>
                    <span style={{ fontSize: 15, fontWeight: 700, color: '#a3e635' }}>{budget}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 8 }}>
                    {MONSTERS.map((m) => (
                      <button
                        key={m.kind}
                        onClick={() => sendMonster(m.kind, m.cost)}
                        disabled={budget < m.cost}
                        style={{
                          ...btn,
                          opacity: budget < m.cost ? 0.4 : 1,
                          display: 'flex', flexDirection: 'column', gap: 2,
                          alignItems: 'center', padding: '8px 4px',
                        }}
                      >
                        <span style={{ width: 13, height: 13, borderRadius: '50%', display: 'block', background: ENEMY_BY_KIND.get(m.kind as any)?.color ?? '#888' }} />
                        <span style={{ fontSize: 11.5 }}>{m.name}</span>
                        <span style={{ fontSize: 10, color: '#a3e635' }}>{m.cost}</span>
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 8 }}>
                    攻破对手基地即获胜；超过 5 分钟未攻破则判负。
                  </div>
                </div>
              </>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={togglePause} style={btn}>
                {paused ? '▶ 继续' : '⏸ 暂停'}
              </button>
              <span style={{ fontSize: 11, color: '#64748b', alignSelf: 'center' }}>
                任一玩家暂停，双方都会暂停
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const wrap: React.CSSProperties = {
  position: 'fixed', inset: 0, zIndex: 200,
  background: 'rgba(2,6,23,.82)', backdropFilter: 'blur(6px)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
};
const panel: React.CSSProperties = {
  width: 'min(560px, 94vw)', maxHeight: '88vh', overflow: 'auto',
  background: '#0f172a', border: '1px solid rgba(148,163,184,.22)',
  borderRadius: 16, padding: 20, color: '#e2e8f0',
  fontFamily: "'Noto Sans SC', 'Segoe UI','PingFang SC',system-ui,sans-serif",
  boxShadow: '0 24px 80px rgba(0,0,0,.7)',
};
const card: React.CSSProperties = {
  background: 'rgba(30,41,59,.6)', border: '1px solid rgba(148,163,184,.16)',
  borderRadius: 10, padding: 12,
};
const badge: React.CSSProperties = {
  fontSize: 10.5, padding: '2px 9px', borderRadius: 999,
  background: 'rgba(139,92,246,.2)', color: '#c4b5fd',
  border: '1px solid rgba(139,92,246,.4)',
};
const msgBox: React.CSSProperties = {
  fontSize: 12, color: '#fbbf24', marginBottom: 12,
  padding: '7px 11px', borderRadius: 8,
  background: 'rgba(251,191,36,.1)', border: '1px solid rgba(251,191,36,.3)',
};
const btn: React.CSSProperties = {
  background: 'transparent', border: '1px solid rgba(148,163,184,.3)',
  color: '#cbd5e1', padding: '7px 14px', borderRadius: 8,
  fontSize: 12.5, cursor: 'pointer', font: 'inherit',
};
const primary: React.CSSProperties = {
  background: 'linear-gradient(135deg,#8b5cf6,#06b6d4)',
  border: 0, color: '#04141a', fontWeight: 700,
  padding: '9px 20px', borderRadius: 9, fontSize: 13,
  cursor: 'pointer', font: 'inherit',
};
const inp: React.CSSProperties = {
  background: 'rgba(15,23,42,.9)', border: '1px solid rgba(148,163,184,.25)',
  color: '#e2e8f0', borderRadius: 8, padding: '8px 12px',
  fontSize: 13, font: 'inherit', outline: 'none',
};
