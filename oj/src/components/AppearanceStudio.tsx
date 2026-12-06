// 外观工坊：10 套预设 + 自定义配色 + 8 种视差背景 + 壁纸 + 材质 + 排版 + 布局
import { useMemo, useRef, useState } from 'react';
import { useOj } from '../store/ojStore';
import {
  PRESETS, PRESET_BY_ID, BACKGROUNDS, rgba, mix, freshUi, loadUi,
  type UiConfig,
} from '../themes';

const SCENES = [
  { id: 'none', name: '纯净渐变' },
  { id: 'city', name: '赛博雨夜' },
  { id: 'void', name: '深空星云' },
  { id: 'ocean', name: '深海裂隙' },
  { id: 'forest', name: '幽林萤火' },
  { id: 'sakura', name: '樱落' },
  { id: 'ember', name: '熔炉余烬' },
  { id: 'matrix', name: '黑客矩阵' },
];

const FONT_OPTIONS = [
  { id: 'sans', name: '现代无衬线' },
  { id: 'serif', name: '优雅衬线' },
  { id: 'mono', name: '极客等宽' },
  { id: 'system', name: '系统默认' },
];

export default function AppearanceStudio() {
  const { theme, ui, setUi, setUiFull, resetUi, say } = useOj();
  const [tab, setTab] = useState<'preset' | 'bg' | 'material' | 'layout' | 'advanced'>('preset');
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const presets = PRESETS;
  const colors = ui.colors;

  const updateColor = (key: keyof UiConfig['colors'], value: string) => {
    setUi({ colors: { ...colors, [key]: value }, preset: 'custom' });
  };

  const applyPreset = (id: string) => {
    const p = PRESET_BY_ID.get(id);
    if (!p) return;
    setUi({
      preset: p.id,
      dark: p.dark,
      colors: {
        accent: p.accent, accent2: p.accent2,
        bg1: p.bg1, bg2: p.bg2, panel: p.panel,
        text: p.text, muted: p.muted,
      },
    });
  };

  const onWallpaperFile = (f: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1680;
        const scale = Math.min(1, maxW / img.width);
        const cvs = document.createElement('canvas');
        cvs.width = Math.round(img.width * scale);
        cvs.height = Math.round(img.height * scale);
        const ctx = cvs.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, cvs.width, cvs.height);
        let out = cvs.toDataURL('image/jpeg', 0.82);
        if (out.length > 3 * 1024 * 1024) out = cvs.toDataURL('image/jpeg', 0.6);
        setUi({ wallpaper: out });
        say('壁纸已应用');
      };
      img.onerror = () => say('图片读取失败');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(f);
  };

  const exportConfig = () => {
    const blob = new Blob([JSON.stringify(ui, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'oj-appearance.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    say('配置已导出');
  };

  const importConfig = (f: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setUiFull({ ...freshUi(parsed.preset), ...parsed });
        say('配置已导入');
      } catch {
        say('配置格式不正确');
      }
    };
    reader.readAsText(f);
  };

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 22, letterSpacing: 0.4 }}>外观工坊</h2>
        <p style={{ margin: '6px 0 0', fontSize: 12.5, color: theme.muted }}>
          配色、背景、材质、排版全部可调，设置与主页和其他游戏共享
        </p>
      </div>

      {/* 标签栏 */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16, flexWrap: 'wrap' }}>
        {([
          ['preset', '配色'],
          ['bg', '背景'],
          ['material', '材质'],
          ['layout', '布局'],
          ['advanced', '高级'],
        ] as const).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            style={{
              background: tab === k ? `${theme.accent}1e` : 'transparent',
              border: `1px solid ${tab === k ? theme.accent : theme.border}`,
              color: tab === k ? theme.accent : theme.muted,
              padding: '7px 16px', borderRadius: 9, fontSize: 12.5,
              cursor: 'pointer', font: 'inherit', fontWeight: tab === k ? 600 : 400,
            }}
          >{l}</button>
        ))}
      </div>

      {/* 实时预览卡 */}
      <PreviewCard theme={theme} ui={ui} />

      {tab === 'preset' && (
        <>
          <Card title="预设主题" theme={theme}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))', gap: 9 }}>
              {presets.map((p) => {
                const on = ui.preset === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => applyPreset(p.id)}
                    style={{
                      background: `linear-gradient(135deg, ${p.bg1}, ${p.bg2})`,
                      border: `2px solid ${on ? p.accent : 'transparent'}`,
                      borderRadius: 11, padding: 11, cursor: 'pointer', font: 'inherit',
                      textAlign: 'left', position: 'relative', overflow: 'hidden',
                      boxShadow: on ? `0 0 0 3px ${p.accent}44` : 'none',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                      <span style={{ width: 22, height: 14, borderRadius: 3, background: p.accent }} />
                      <span style={{ width: 22, height: 14, borderRadius: 3, background: p.accent2 }} />
                      <span style={{ width: 22, height: 14, borderRadius: 3, background: p.panel }} />
                    </div>
                    <div style={{ fontSize: 12, color: p.text, fontWeight: 600 }}>{p.name}</div>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card title="自定义配色" theme={theme}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
              {([
                ['accent', '主色'],
                ['accent2', '副色'],
                ['bg1', '背景深'],
                ['bg2', '背景浅'],
                ['panel', '面板底'],
                ['text', '文字色'],
                ['muted', '次要文字'],
              ] as const).map(([k, label]) => (
                <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, cursor: 'pointer' }}>
                  <input
                    type="color"
                    value={colors[k]}
                    onChange={(e) => updateColor(k, e.target.value)}
                    style={{ width: 32, height: 26, border: 0, background: 'transparent', cursor: 'pointer', padding: 0 }}
                  />
                  <span style={{ color: theme.muted }}>{label}</span>
                </label>
              ))}
            </div>
          </Card>
        </>
      )}

      {tab === 'bg' && (
        <>
          <Card title="视差场景" theme={theme}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(124px, 1fr))', gap: 9 }}>
              {SCENES.map((s) => {
                const on = ui.scene === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => setUi({ scene: s.id })}
                    style={{
                      background: on ? `${theme.accent}1e` : theme.panel2,
                      border: `1px solid ${on ? theme.accent : theme.border}`,
                      borderRadius: 9, padding: '18px 8px', cursor: 'pointer',
                      font: 'inherit', fontSize: 12.5, color: on ? theme.accent : theme.text,
                      fontWeight: on ? 600 : 400,
                    }}
                  >{s.name}</button>
                );
              })}
            </div>
            <Slider
              theme={theme}
              label="视差强度"
              value={ui.parallax}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => setUi({ parallax: v })}
            />
          </Card>

          <Card title="自定义壁纸" theme={theme}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <input
                value={ui.wallpaper.startsWith('data:') ? '' : ui.wallpaper}
                onChange={(e) => setUi({ wallpaper: e.target.value.trim() })}
                placeholder="粘贴图片 URL…"
                style={{
                  flex: 1, minWidth: 180,
                  background: theme.panel2, border: `1px solid ${theme.border}`,
                  color: theme.text, borderRadius: 8, padding: '8px 12px',
                  fontSize: 12.5, font: 'inherit', outline: 'none',
                }}
              />
              <button onClick={() => fileRef.current?.click()} style={btn(theme)}>上传本地图片</button>
              {ui.wallpaper && (
                <button onClick={() => setUi({ wallpaper: '' })} style={btn(theme)}>清除</button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onWallpaperFile(f);
                  e.target.value = '';
                }}
              />
            </div>
            {ui.wallpaper && (
              <div style={{
                height: 90, borderRadius: 9, marginBottom: 10,
                backgroundImage: `url("${ui.wallpaper}")`,
                backgroundSize: 'cover', backgroundPosition: 'center',
                border: `1px solid ${theme.border}`,
              }} />
            )}
            <Slider theme={theme} label="壁纸模糊" value={ui.wallpaperBlur} min={0} max={24} unit="px"
              onChange={(v) => setUi({ wallpaperBlur: v })} />
            <Slider theme={theme} label="暗化遮罩" value={ui.wallpaperDim} min={0} max={88} unit="%"
              onChange={(v) => setUi({ wallpaperDim: v })} />
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <Toggle theme={theme} on={ui.scanlines} label="扫描线"
                onClick={() => setUi({ scanlines: !ui.scanlines })} />
              <Toggle theme={theme} on={ui.vignette} label="暗角"
                onClick={() => setUi({ vignette: !ui.vignette })} />
            </div>
          </Card>
        </>
      )}

      {tab === 'material' && (
        <Card title="材质与质感" theme={theme}>
          <Slider theme={theme} label="毛玻璃模糊" value={ui.glass.blur} min={0} max={28} unit="px"
            onChange={(v) => setUi({ glass: { ...ui.glass, blur: v } })} />
          <Slider theme={theme} label="面板不透明度" value={ui.glass.opacity} min={35} max={98} unit="%"
            onChange={(v) => setUi({ glass: { ...ui.glass, opacity: v } })} />
          <Slider theme={theme} label="圆角" value={ui.glass.radius} min={0} max={24} unit="px"
            onChange={(v) => setUi({ glass: { ...ui.glass, radius: v } })} />
          <Slider theme={theme} label="霓虹辉光" value={ui.glass.glow} min={0} max={100} unit="%"
            onChange={(v) => setUi({ glass: { ...ui.glass, glow: v } })} />

          <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${theme.border}` }}>
            <div style={{ fontSize: 11.5, color: theme.muted, marginBottom: 8 }}>字体风格</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
              {FONT_OPTIONS.map((f) => {
                const on = ui.font === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setUi({ font: f.id })}
                    style={{
                      background: on ? `${theme.accent}1e` : 'transparent',
                      border: `1px solid ${on ? theme.accent : theme.border}`,
                      color: on ? theme.accent : theme.muted,
                      borderRadius: 8, padding: '9px 8px', cursor: 'pointer',
                      font: 'inherit', fontSize: 12.5,
                    }}
                  >{f.name}</button>
                );
              })}
            </div>
          </div>

          <Slider theme={theme} label="界面缩放" value={ui.scale} min={85} max={115} unit="%"
            onChange={(v) => setUi({ scale: v })} />
          <Slider theme={theme} label="行距密度" value={ui.density} min={85} max={125} unit="%"
            onChange={(v) => setUi({ density: v })} />

          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <Toggle theme={theme} on={ui.motion} label="悬浮动效"
              onClick={() => setUi({ motion: !ui.motion })} />
          </div>
        </Card>
      )}

      {tab === 'layout' && (
        <Card title="界面布局" theme={theme}>
          <div style={{ fontSize: 12.5, color: theme.muted, marginBottom: 10 }}>导航栏样式</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {([
              ['sidebar', '左侧编号栏', '01 题库 / 02 比赛 …'],
              ['topbar', '顶部导航栏', '横向紧凑排布'],
            ] as const).map(([k, name, desc]) => {
              const on = ui.ojLayout === k;
              return (
                <button
                  key={k}
                  onClick={() => setUi({ ojLayout: k })}
                  style={{
                    background: on ? `${theme.accent}1a` : 'transparent',
                    border: `1px solid ${on ? theme.accent : theme.border}`,
                    borderRadius: 10, padding: 14, cursor: 'pointer',
                    font: 'inherit', textAlign: 'left',
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, color: on ? theme.accent : theme.text }}>{name}</div>
                  <div style={{ fontSize: 11, color: theme.muted, marginTop: 4 }}>{desc}</div>
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 12.5, color: theme.muted, marginBottom: 8 }}>
              题目页左右分栏比例
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {[40, 50, 60].map((r) => {
                const on = ui.splitRatio === r;
                return (
                  <button
                    key={r}
                    onClick={() => setUi({ splitRatio: r })}
                    style={{
                      background: on ? `${theme.accent}1e` : 'transparent',
                      border: `1px solid ${on ? theme.accent : theme.border}`,
                      color: on ? theme.accent : theme.muted,
                      borderRadius: 8, padding: '10px 8px', cursor: 'pointer',
                      font: 'inherit', fontSize: 12.5,
                    }}
                  >{r === 40 ? '4 : 6' : r === 50 ? '5 : 5' : '6 : 4'}</button>
                );
              })}
            </div>
          </div>
        </Card>
      )}

      {tab === 'advanced' && (
        <Card title="高级" theme={theme}>
          <div style={{ fontSize: 11.5, color: theme.muted, marginBottom: 6 }}>自定义 CSS</div>
          <textarea
            value={ui.customCss}
            onChange={(e) => setUi({ customCss: e.target.value })}
            placeholder={'/* 例如：.game-card { transform: none } */'}
            style={{
              width: '100%', height: 130, resize: 'vertical',
              background: theme.code.bg, border: `1px solid ${theme.border}`,
              color: theme.text, borderRadius: 9, padding: 11,
              fontFamily: "'JetBrains Mono', Consolas, monospace",
              fontSize: 11.5, lineHeight: 1.6, outline: 'none',
              boxSizing: 'border-box',
            }}
          />

          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            <button onClick={exportConfig} style={btn(theme)}>导出配置</button>
            <button onClick={() => importRef.current?.click()} style={btn(theme)}>导入配置</button>
            <button
              onClick={() => { resetUi(); say('已恢复默认'); }}
              style={{ ...btn(theme), color: '#fca5a5', borderColor: 'rgba(239,68,68,0.4)' }}
            >恢复默认</button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importConfig(f);
                e.target.value = '';
              }}
            />
          </div>
        </Card>
      )}
    </div>
  );
}

// ---------------- 小组件 ----------------

function Card({ title, children, theme }: { title: string; children: React.ReactNode; theme: any }) {
  return (
    <div style={{
      background: theme.panel,
      border: `1px solid ${theme.border}`,
      borderRadius: 14, padding: 18, marginBottom: 14,
      backdropFilter: 'blur(18px) saturate(1.15)',
      WebkitBackdropFilter: 'blur(18px) saturate(1.15)',
      boxShadow: '0 4px 24px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)',
    }}>
      <h3 style={{ margin: '0 0 13px', fontSize: 13, color: theme.muted, fontWeight: 600 }}>{title}</h3>
      {children}
    </div>
  );
}

function Slider({
  theme, label, value, min, max, unit, onChange,
}: {
  theme: any; label: string; value: number; min: number; max: number; unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
        <span style={{ color: theme.muted }}>{label}</span>
        <span style={{ color: theme.accent, fontVariantNumeric: 'tabular-nums' }}>{value}{unit}</span>
      </div>
      <input
        type="range" min={min} max={max} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: '100%', accentColor: theme.accent }}
      />
    </div>
  );
}

function Toggle({ theme, on, label, onClick }: { theme: any; on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: on ? `${theme.accent}22` : 'transparent',
        border: `1px solid ${on ? theme.accent : theme.border}`,
        color: on ? theme.accent : theme.muted,
        borderRadius: 8, padding: '7px 14px', fontSize: 12.5,
        cursor: 'pointer', font: 'inherit',
      }}
    >{on ? '✓ ' : ''}{label}</button>
  );
}

function btn(theme: any): React.CSSProperties {
  return {
    background: 'transparent', border: `1px solid ${theme.border}`,
    color: theme.muted, padding: '8px 15px', borderRadius: 8,
    fontSize: 12.5, cursor: 'pointer', font: 'inherit',
  };
}

/** 实时预览 */
function PreviewCard({ theme, ui }: { theme: any; ui: UiConfig }) {
  const c = ui.colors;
  return (
    <div style={{
      borderRadius: 14, overflow: 'hidden', marginBottom: 16,
      border: `1px solid ${theme.border}`,
      boxShadow: `0 8px 32px ${rgba(c.accent, 0.14)}`,
    }}>
      <div style={{
        background: `linear-gradient(135deg, ${c.bg1}, ${mix(c.bg1, c.bg2, 0.6)}, ${c.bg2})`,
        padding: 18,
      }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
          <span style={{
            width: 26, height: 26, borderRadius: 7,
            background: `linear-gradient(135deg, ${c.accent}, ${c.accent2})`,
          }} />
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.text }}>信息学 OJ</div>
            <div style={{ fontSize: 9.5, color: c.muted, letterSpacing: 1 }}>PREVIEW</div>
          </div>
          <div style={{ flex: 1 }} />
          <span style={{
            fontSize: 10.5, padding: '2px 9px', borderRadius: 999,
            background: rgba(c.accent, 0.18), color: c.accent,
            border: `1px solid ${rgba(c.accent, 0.4)}`,
          }}>入门</span>
        </div>
        <div style={{
          background: rgba(c.panel, Math.min(0.98, ui.glass.opacity / 100)),
          border: `1px solid ${rgba(c.text, 0.14)}`,
          borderRadius: ui.glass.radius,
          padding: 12,
          backdropFilter: `blur(${ui.glass.blur}px)`,
        }}>
          <div style={{ fontSize: 12, color: c.text, marginBottom: 6 }}>#0001 A + B Problem</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <span style={{
              fontSize: 10, padding: '2px 8px', borderRadius: 5,
              background: rgba(c.accent2, 0.18), color: c.accent2,
            }}>输入输出</span>
            <span style={{
              fontSize: 10, padding: '2px 8px', borderRadius: 5,
              background: rgba(c.accent, 0.18), color: c.accent,
            }}>通过</span>
          </div>
        </div>
      </div>
    </div>
  );
}
