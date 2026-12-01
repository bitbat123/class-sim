import React, { useCallback, useEffect, useRef, useState } from 'react';
import { callAuth, getToken } from './cloud.js';
import { renderMarkdown, renderPlain } from './markdown.js';

const POLL_MS = 1500;
const MAX_TEXT = 20000;
const MAX_FILES = 6;
const MAX_FILE_BYTES = 900 * 1024;

function fmtSize(n) {
  if (!n) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const i = s.indexOf(',');
      resolve(i >= 0 ? s.slice(i + 1) : s);
    };
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.readAsDataURL(file);
  });
}

function downloadBase64(name, mime, b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const isImage = (mime) => /^image\//.test(mime || '');
const fmtTime = (ts) => (ts
  ? new Date(Number(ts)).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
  : '');

/**
 * 聊天室（微信风格）
 * - 左侧：公共频道 + 群聊 + 私聊 三组
 * - 自己发的在右，别人在左
 * - 只有好友能私聊；没加好友的人不出现在侧栏
 */
export default function App() {
  const [me, setMe] = useState(null);
  const [checking, setChecking] = useState(true);

  const [convs, setConvs] = useState({ friends: [], groups: [] });
  const [pending, setPending] = useState({ incoming: [], outgoing: [] });

  const [active, setActive] = useState({ type: 'public', id: null, name: '公共频道' });

  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [format, setFormat] = useState('markdown');
  const [err, setErr] = useState(null);
  const [sending, setSending] = useState(false);
  const [attachments, setAttachments] = useState([]);

  const [dialog, setDialog] = useState(null);

  const lastIdRef = useRef(0);
  const listRef = useRef(null);
  const taRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    const token = getToken();
    if (!token) { setChecking(false); return; }
    callAuth('session', { token })
      .then((r) => { if (r.ok) setMe(r.username); })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  const loadConvs = useCallback(async () => {
    if (!me) return;
    const f = await callAuth('friendList', {});
    if (f.ok) {
      // visible = 实际能聊天的人（管理员 + 真好友）
      setConvs((c) => ({ ...c, friends: f.visible || f.friends || [] }));
      setPending({ incoming: f.incoming || [], outgoing: f.outgoing || [] });
    }
    const g = await callAuth('groupList', {});
    if (g.ok) setConvs((c) => ({ ...c, groups: g.groups || [] }));
  }, [me]);

  useEffect(() => { loadConvs(); }, [loadConvs]);

  useEffect(() => {
    if (!me) return;
    const t = setInterval(loadConvs, 5000);
    return () => clearInterval(t);
  }, [me, loadConvs]);

  const fetchMessages = useCallback(async (reset) => {
    if (!me) return;
    try {
      const payload = reset ? {} : { after: lastIdRef.current, limit: 80 };
      if (active.type === 'dm' && active.id) payload.to = active.id;
      if (active.type === 'group' && active.id) payload.groupId = active.id;

      const r = await callAuth('chatFetch', payload);
      if (!r.ok) { setErr(r.message); return; }
      setErr(null);
      const list = r.messages || [];
      if (reset) {
        lastIdRef.current = 0;
        setMessages(list);
      } else if (list.length) {
        setMessages((m) => [...m, ...list]);
      }
      const last = list[list.length - 1];
      if (last) lastIdRef.current = Math.max(lastIdRef.current, Number(last.id));
    } catch (e) {
      setErr(e.message);
    }
  }, [active, me]);

  useEffect(() => {
    setMessages([]);
    lastIdRef.current = 0;
    fetchMessages(true);
  }, [active.type, active.id, fetchMessages]);

  useEffect(() => {
    const t = setInterval(() => fetchMessages(false), POLL_MS);
    return () => clearInterval(t);
  }, [fetchMessages]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    // 进聊天页就把未读清零，并把 lastId 同步出去，避免主页继续累加
    try {
      localStorage.setItem('dshChatUnread', '0');
      const last = messages[messages.length - 1];
      if (last) localStorage.setItem('dshChatLastId', String(last.id));
    } catch (e) { /* 忽略 */ }
    document.title = '聊天室 · 中预三班';
  }, [messages]);

  const send = async () => {
    if ((!body.trim() && !attachments.length) || sending) return;
    setSending(true);
    setErr(null);
    try {
      const payload = {
        body,
        format,
        attachments: attachments.map((a) => ({ name: a.name, mime: a.mime, size: a.size, data: a.data })),
      };
      if (active.type === 'dm') payload.to = active.id;
      if (active.type === 'group') payload.groupId = active.id;

      const r = await callAuth('chatSend', payload);
      if (!r.ok) { setErr(r.message); return; }
      setBody('');
      setAttachments([]);
      lastIdRef.current = 0;
      await fetchMessages(true);
      taRef.current?.focus();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      if (!e.nativeEvent.isComposing) send();
    }
  };

  const pickFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const next = [...attachments];
    for (const f of files) {
      if (next.length >= MAX_FILES) { setErr(`最多 ${MAX_FILES} 个文件`); break; }
      if (f.size > MAX_FILE_BYTES) { setErr(`「${f.name}」超过 900KB`); continue; }
      try {
        const data = await readAsBase64(f);
        next.push({ name: f.name, mime: f.type || 'application/octet-stream', size: f.size, data });
      } catch (e) { setErr(e.message); }
    }
    setAttachments(next);
  };

  const download = async (f) => {
    const r = await callAuth('chatFile', { id: f.id });
    if (!r.ok) { setErr(r.message); return; }
    downloadBase64(r.file.name, r.file.mime, r.file.data);
  };

  const preview = async (f) => {
    const r = await callAuth('chatFile', { id: f.id });
    if (!r.ok) { setErr(r.message); return; }
    const bin = atob(r.file.data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: r.file.mime });
    window.open(URL.createObjectURL(blob), '_blank', 'noopener');
  };

  const acceptFriend = async (username) => {
    const r = await callAuth('friendAccept', { username });
    if (r.ok) loadConvs(); else setErr(r.message);
  };
  const rejectFriend = async (username) => {
    const r = await callAuth('friendReject', { username });
    if (r.ok) loadConvs(); else setErr(r.message);
  };

  if (checking) {
    return <div className="wx-app"><p className="muted center">加载中…</p></div>;
  }

  if (!me) {
    return (
      <div className="wx-app">
        <div className="wx-needlogin">
          <h1>💬 聊天室</h1>
          <p>请先在主页登录，再打开这个页面。</p>
          <a className="wx-btn primary" href="/">回主页登录</a>
        </div>
      </div>
    );
  }

  const incomingCount = pending.incoming.length;

  return (
    <div className="wx-app">
      <aside className="wx-side">
        <div className="wx-side-head">
          <div className="wx-avatar me">{me.slice(0, 1).toUpperCase()}</div>
          <div className="wx-side-info">
            <div className="wx-name">{me}</div>
            <div className="wx-sub">在线</div>
          </div>
        </div>

        <div className="wx-side-actions">
          <button className="wx-btn small" onClick={() => setDialog('friend')}>
            ＋ 加好友{incomingCount > 0 && <span className="wx-dot">{incomingCount}</span>}
          </button>
          <button className="wx-btn small" onClick={() => setDialog('group')}>＋ 建群</button>
        </div>

        <div className="wx-conv-scroll">
          <button
            className={`wx-conv ${active.type === 'public' ? 'on' : ''}`}
            onClick={() => setActive({ type: 'public', id: null, name: '公共频道' })}
          >
            <div className="wx-avatar pub">🌐</div>
            <div className="wx-conv-info">
              <div className="wx-name">公共频道</div>
              <div className="wx-preview">所有人可见</div>
            </div>
          </button>

          {convs.groups.length > 0 && (
            <>
              <div className="wx-group-title">群聊（{convs.groups.length}）</div>
              {convs.groups.map((g) => (
                <button
                  key={`g${g.id}`}
                  className={`wx-conv ${active.type === 'group' && active.id === g.id ? 'on' : ''}`}
                  onClick={() => setActive({ type: 'group', id: g.id, name: g.name })}
                >
                  <div className="wx-avatar grp">{g.name.slice(0, 1)}</div>
                  <div className="wx-conv-info">
                    <div className="wx-name">{g.name}</div>
                    <div className="wx-preview">{g.memberCount} 人{g.owner === me ? ' · 群主' : ''}</div>
                  </div>
                </button>
              ))}
            </>
          )}

          <div className="wx-group-title">私聊 / 联系人（{convs.friends.length}）</div>
          {convs.friends.length === 0 && (
            <div className="wx-empty-hint">还没有联系人，点上面「＋ 加好友」</div>
          )}
          {convs.friends.map((u) => (
            <button
              key={`d${u}`}
              className={`wx-conv ${active.type === 'dm' && active.id === u ? 'on' : ''}`}
              onClick={() => setActive({ type: 'dm', id: u, name: u })}
            >
              <div className="wx-avatar">{u.slice(0, 1).toUpperCase()}</div>
              <div className="wx-conv-info">
                <div className="wx-name">{u}</div>
                <div className="wx-preview">好友</div>
              </div>
            </button>
          ))}
        </div>

        <a className="wx-back" href="/">← 回主页</a>
      </aside>

      <main className="wx-main">
        <header className="wx-head">
          <h2>{active.name}</h2>
          <span className="muted small">
            {active.type === 'public' && '所有人可见'}
            {active.type === 'dm' && `与 ${active.id} 的私聊`}
            {active.type === 'group' && '群聊'}
            {' · Enter 换行，Ctrl+Enter 发送'}
          </span>
          {active.type === 'group' && (
            <button className="wx-btn small" onClick={() => setDialog('groupInfo')}>群设置</button>
          )}
        </header>

        <div className="wx-stream" ref={listRef}>
          {messages.length === 0 && (
            <p className="muted center" style={{ marginTop: 40 }}>还没有消息。</p>
          )}
          {messages.map((m) => {
            const mine = m.sender === me;
            return (
              <div key={m.id} className={`wx-msg-row ${mine ? 'mine' : ''}`}>
                {!mine && <div className="wx-avatar sm">{m.sender.slice(0, 1).toUpperCase()}</div>}
                <div className="wx-bubble-wrap">
                  {!mine && <div className="wx-sender">{m.sender}</div>}
                  <div className="wx-bubble">
                    {m.body && (
                      <div
                        className="wx-body"
                        dangerouslySetInnerHTML={{
                          __html: m.format === 'plain' ? renderPlain(m.body) : renderMarkdown(m.body),
                        }}
                      />
                    )}
                    {Array.isArray(m.files) && m.files.length > 0 && (
                      <div className="wx-files">
                        {m.files.map((f) => (
                          <button
                            key={f.id}
                            className="wx-file"
                            onClick={() => (isImage(f.mime) ? preview(f) : download(f))}
                          >
                            <span>{isImage(f.mime) ? '🖼' : '📄'}</span>
                            <span className="wx-file-name">{f.name}</span>
                            <span className="muted small">{fmtSize(f.size)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="wx-time">{fmtTime(m.at)}</div>
                </div>
                {mine && <div className="wx-avatar sm me">{me.slice(0, 1).toUpperCase()}</div>}
              </div>
            );
          })}
        </div>

        {err && <div className="wx-error">{err}</div>}

        {active.type === 'dm' && !convs.friends.includes(active.id) ? (
          <div className="wx-blocked">你们还不是好友，无法发送消息。</div>
        ) : (
          <footer className="wx-compose">
            <div className="wx-format-row">
              <label><input type="radio" checked={format === 'markdown'} onChange={() => setFormat('markdown')} /> Markdown</label>
              <label><input type="radio" checked={format === 'plain'} onChange={() => setFormat('plain')} /> 纯文本</label>
            </div>

            {attachments.length > 0 && (
              <div className="wx-attach-list">
                {attachments.map((a, i) => (
                  <span key={`${a.name}-${i}`} className="wx-attach">
                    📎 {a.name} <small className="muted">{fmtSize(a.size)}</small>
                    <button onClick={() => setAttachments((l) => l.filter((_, j) => j !== i))} aria-label="移除">×</button>
                  </span>
                ))}
              </div>
            )}

            <div className="wx-input-row">
              <textarea
                ref={taRef}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={format === 'markdown' ? '输入 Markdown，Ctrl+Enter 发送' : '输入纯文本，Ctrl+Enter 发送'}
                rows={3}
                maxLength={MAX_TEXT}
              />
              <div className="wx-send-col">
                <button className="wx-btn small" onClick={() => fileRef.current?.click()} disabled={sending || attachments.length >= MAX_FILES}>📎</button>
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => { pickFiles(e.target.files); e.target.value = ''; }}
                />
                <button
                  className="wx-btn primary"
                  onClick={send}
                  disabled={(!body.trim() && !attachments.length) || sending}
                >
                  {sending ? '发送中…' : '发送'}
                </button>
              </div>
            </div>
            <div className="wx-hint muted small">
              {body.length} / {MAX_TEXT}
              {attachments.length > 0 && ` · ${attachments.length}/${MAX_FILES} 个文件`}
            </div>
          </footer>
        )}
      </main>

      {dialog === 'friend' && (
        <FriendDialog
          me={me}
          pending={pending}
          onClose={() => setDialog(null)}
          onChanged={loadConvs}
          onAccept={acceptFriend}
          onReject={rejectFriend}
        />
      )}

      {dialog === 'group' && (
        <GroupDialog
          friends={convs.friends}
          onClose={() => setDialog(null)}
          onCreated={(g) => {
            setDialog(null);
            loadConvs();
            setActive({ type: 'group', id: g.id, name: g.name });
          }}
        />
      )}

      {dialog === 'groupInfo' && active.type === 'group' && (
        <GroupInfoDialog
          gid={active.id}
          me={me}
          friends={convs.friends}
          onClose={() => setDialog(null)}
          onChanged={loadConvs}
          onLeft={() => { setDialog(null); loadConvs(); setActive({ type: 'public', id: null, name: '公共频道' }); }}
        />
      )}
    </div>
  );
}

/* ---------------- 加好友 ---------------- */
function FriendDialog({ me, pending, onClose, onChanged, onAccept, onReject }) {
  const [name, setName] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const add = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await callAuth('friendRequest', { username: name.trim() });
      if (r.ok) {
        setMsg({
          type: 'ok',
          text: r.status === 'accepted' ? '对方也申请过你，已自动成为好友' : '申请已发送，等对方同意',
        });
        setName('');
        onChanged();
      } else {
        setMsg({ type: 'err', text: r.message });
      }
    } finally { setBusy(false); }
  };

  return (
    <div className="wx-mask" onClick={onClose}>
      <div className="wx-dialog" onClick={(e) => e.stopPropagation()}>
        <h3>加好友</h3>

        {msg && <div className={msg.type === 'ok' ? 'wx-ok' : 'wx-err'}>{msg.text}</div>}

        <div className="wx-row">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="输入对方的用户名"
            onKeyDown={(e) => { if (e.key === 'Enter') add(); }}
          />
          <button className="wx-btn primary" onClick={add} disabled={busy || !name.trim()}>申请</button>
        </div>

        {pending.incoming.length > 0 && (
          <>
            <h4>收到的申请（{pending.incoming.length}）</h4>
            <div className="wx-pending-list">
              {pending.incoming.map((p) => (
                <div key={p.username} className="wx-pending">
                  <span>{p.username}</span>
                  <div className="wx-row-tight">
                    <button className="wx-btn small" onClick={() => onAccept(p.username)}>同意</button>
                    <button className="wx-btn small danger" onClick={() => onReject(p.username)}>拒绝</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {pending.outgoing.length > 0 && (
          <>
            <h4>已发送（{pending.outgoing.length}）</h4>
            <div className="wx-pending-list">
              {pending.outgoing.map((p) => (
                <div key={p.username} className="wx-pending">
                  <span>{p.username}</span>
                  <span className="muted small">等待对方同意</span>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="wx-dialog-foot">
          <button className="wx-btn" onClick={onClose}>关闭</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 建群 ---------------- */
function GroupDialog({ friends, onClose, onCreated }) {
  const [name, setName] = useState('');
  const [picked, setPicked] = useState([]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const toggle = (u) => setPicked((p) => (p.includes(u) ? p.filter((x) => x !== u) : [...p, u]));

  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await callAuth('groupCreate', { name: name.trim(), members: picked });
      if (r.ok) onCreated(r.group);
      else setMsg({ type: 'err', text: r.message });
    } finally { setBusy(false); }
  };

  return (
    <div className="wx-mask" onClick={onClose}>
      <div className="wx-dialog" onClick={(e) => e.stopPropagation()}>
        <h3>建群</h3>

        {msg && <div className="wx-err">{msg.text}</div>}

        <label>群名</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="例如：三班摸鱼群" maxLength={30} />

        <label>选成员（只能选好友）</label>
        {friends.length === 0 ? (
          <p className="muted small">你还没有好友，先加好友。</p>
        ) : (
          <div className="wx-friend-pick">
            {friends.map((u) => (
              <button
                key={u}
                className={`wx-pick ${picked.includes(u) ? 'on' : ''}`}
                onClick={() => toggle(u)}
                type="button"
              >
                <span className="wx-avatar xs">{u.slice(0, 1).toUpperCase()}</span>
                {u}
                {picked.includes(u) && <span className="wx-check">✓</span>}
              </button>
            ))}
          </div>
        )}

        <div className="wx-dialog-foot">
          <span className="muted small">已选 {picked.length} 人</span>
          <div className="wx-row-tight">
            <button className="wx-btn" onClick={onClose}>取消</button>
            <button className="wx-btn primary" onClick={create} disabled={busy || !name.trim()}>建群</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 群设置 ---------------- */
function GroupInfoDialog({ gid, me, friends, onClose, onChanged, onLeft }) {
  const [group, setGroup] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await callAuth('groupGet', { groupId: gid });
    if (r.ok) setGroup(r.group);
    else setMsg({ type: 'err', text: r.message });
  }, [gid]);

  useEffect(() => { load(); }, [load]);

  const isOwner = group?.owner === me;
  const candidates = friends.filter((f) => !group?.members.includes(f));

  const doAdd = async (username) => {
    setBusy(true);
    try {
      const r = await callAuth('groupAdd', { groupId: gid, username });
      if (r.ok) { setGroup(r.group); onChanged(); } else setMsg({ type: 'err', text: r.message });
    } finally { setBusy(false); }
  };

  const doKick = async (username) => {
    setBusy(true);
    try {
      const r = await callAuth('groupKick', { groupId: gid, username });
      if (r.ok) { setGroup(r.group); onChanged(); } else setMsg({ type: 'err', text: r.message });
    } finally { setBusy(false); }
  };

  const doLeave = async () => {
    setBusy(true);
    try {
      const r = await callAuth('groupLeave', { groupId: gid });
      if (r.ok) onLeft(); else setMsg({ type: 'err', text: r.message });
    } finally { setBusy(false); }
  };

  const doDissolve = async () => {
    setBusy(true);
    try {
      const r = await callAuth('groupDissolve', { groupId: gid });
      if (r.ok) onLeft(); else setMsg({ type: 'err', text: r.message });
    } finally { setBusy(false); }
  };

  return (
    <div className="wx-mask" onClick={onClose}>
      <div className="wx-dialog" onClick={(e) => e.stopPropagation()}>
        <h3>{group ? group.name : '群设置'}</h3>
        {msg && <div className="wx-err">{msg.text}</div>}
        {!group && <p className="muted small">加载中…</p>}

        {group && (
          <>
            <p className="muted small">群主：{group.owner} · {group.members.length} 人</p>

            <h4>成员</h4>
            <div className="wx-pending-list">
              {group.members.map((u) => (
                <div key={u} className="wx-pending">
                  <span>{u}{u === group.owner && <span className="muted small">（群主）</span>}</span>
                  {isOwner && u !== me && (
                    <button className="wx-btn small danger" onClick={() => doKick(u)} disabled={busy}>踢出</button>
                  )}
                </div>
              ))}
            </div>

            {candidates.length > 0 && (
              <>
                <h4>拉好友进群</h4>
                <div className="wx-friend-pick">
                  {candidates.map((u) => (
                    <button key={u} className="wx-pick" onClick={() => doAdd(u)} disabled={busy} type="button">
                      <span className="wx-avatar xs">{u.slice(0, 1).toUpperCase()}</span>
                      {u}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="wx-dialog-foot">
              <button className="wx-btn" onClick={onClose}>关闭</button>
              <div className="wx-row-tight">
                {isOwner ? (
                  <button className="wx-btn small danger" onClick={doDissolve} disabled={busy}>解散群</button>
                ) : (
                  <button className="wx-btn small danger" onClick={doLeave} disabled={busy}>退群</button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
