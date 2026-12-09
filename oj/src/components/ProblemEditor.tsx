// 题目编辑表单：多组样例 + 5 种测试数据来源（自动/半自动/手动/上传/SPJ）
import { useMemo, useRef, useState } from 'react';
import { callOj } from '../cloud';
import type { Theme } from '../themes';
import { DIFF_BANDS, diffBandOf } from '../types';
import ImageUploader from './ImageUploader';

export interface SampleRow { input: string; output: string; note?: string }
export interface TestRow { input: string; output: string }

export interface ProblemForm {
  slug?: string;
  code?: string;
  title: string;
  /** 难度分 0~1000 */
  difficulty: number;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  hint: string;
  tags: string[];
  samples: SampleRow[];
  tests: TestRow[];
  timeLimit: number;
  memoryLimit: number;
  visible: boolean;
  spjSource: string;
  spjLanguage: string;
  /** normal = 普通题；contest = 比赛赛题 */
  problemType: 'normal' | 'contest';
}

interface Props {
  theme: Theme;
  form: ProblemForm;
  setForm: (f: ProblemForm) => void;
  onSave: () => void;
  onDelete?: () => void;
  onClose: () => void;
  saving: boolean;
  canDelete: boolean;
  say: (type: 'ok' | 'err', text: string) => void;
}

type SrcTab = 'auto' | 'semi' | 'manual' | 'upload' | 'spj';

const SRC_TABS: { key: SrcTab; label: string; hint: string }[] = [
  { key: 'auto', label: '自动生成', hint: '给一份 AC 代码和数据范围，自动造数据' },
  { key: 'semi', label: '半自动', hint: '自己给输入，用 AC 代码跑出输出' },
  { key: 'manual', label: '手动填写', hint: '一行一组，自己写输入和输出' },
  { key: 'upload', label: '上传数据', hint: '上传 01.in / 01.out … 最多 99 组' },
  { key: 'spj', label: 'Special Judge', hint: '答案不唯一时用 checker 判题' },
];

export default function ProblemEditor({
  theme, form, setForm, onSave, onDelete, onClose, saving, canDelete, say,
}: Props) {
  const [srcTab, setSrcTab] = useState<SrcTab>('auto');
  const set = (patch: Partial<ProblemForm>) => setForm({ ...form, ...patch });

  // ---- 自动生成 ----
  const [genRef, setGenRef] = useState('');
  const [genSpec, setGenSpec] = useState('n');
  const [varRanges, setVarRanges] = useState<Record<string, { min: string; max: string }>>({});
  const [valMin, setValMin] = useState('1');
  const [valMax, setValMax] = useState('100');
  const [genCount, setGenCount] = useState(10);
  const [generating, setGenerating] = useState(false);

  // ---- 半自动 ----
  const [semiRef, setSemiRef] = useState('');
  const [semiInputs, setSemiInputs] = useState('');
  const [semiRunning, setSemiRunning] = useState(false);

  // ---- 手动 ----
  const [manualText, setManualText] = useState('');

  // ---- 上传 ----
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadInfo, setUploadInfo] = useState('');

  // ---- SPJ ----
  const [spjRunning, setSpjRunning] = useState(false);
  const [delConfirm, setDelConfirm] = useState(false);

  const testCount = form.tests.length;

  // ---------------- 样例 ----------------
  const addSample = () => set({ samples: [...form.samples, { input: '', output: '' }] });
  const updSample = (i: number, patch: Partial<SampleRow>) => {
    const arr = form.samples.slice();
    arr[i] = { ...arr[i], ...patch };
    set({ samples: arr });
  };
  const delSample = (i: number) => set({ samples: form.samples.filter((_, k) => k !== i) });


  // ---------------- 自动生成 ----------------
  /** 本地解析「输入结构」文本，取出变量 */
  const parsedSpec = useMemo(() => {
    const counts = new Set<string>();
    const scalars = new Set<string>();
    const datas: string[] = [];
    for (const line of genSpec.split('\n')) {
      for (const tok of line.trim().split(/[\s,]+/).filter(Boolean)) {
        const m = tok.match(/^([A-Za-z_][A-Za-z0-9_]*)((?:\[[^\]]+\])*)$/);
        if (!m) continue;
        const dims = (m[2].match(/\[([^\]]+)\]/g) || []).map((s) => s.slice(1, -1));
        if (!dims.length) { scalars.add(m[1]); continue; }
        datas.push(m[1]);
        for (const d of dims) if (!/^\d+$/.test(d)) counts.add(d);
      }
    }
    return { counts: [...counts], scalars: [...scalars], datas };
  }, [genSpec]);

  /** 需要显示范围卡片的变量：计数变量 + 标量 */
  const rangeVars = useMemo(
    () => [...new Set([...parsedSpec.counts, ...parsedSpec.scalars])],
    [parsedSpec],
  );

  const inferVars = async () => {
    if (!genRef.trim()) { say('err', '先填参考解法代码'); return; }
    const r = await callOj('ojInferVars', { code: genRef });
    if (r.ok && r.specText) {
      setGenSpec(r.specText);
      const init: Record<string, { min: string; max: string }> = {};
      for (const v of (r.vars || [])) {
        init[v] = { min: '1', max: /^(n|m|k|t|q|len|size|cnt)$/i.test(v) ? '10' : '100' };
      }
      setVarRanges(init);
      say('ok', `识别到 ${(r.vars || []).length} 个输入项，可手动调整`);
    } else {
      say('err', '没能识别出输入结构，请在「输入结构」里手动写');
    }
  };

  const doAutoGen = async () => {
    if (!genRef.trim()) { say('err', '请填写参考解法'); return; }
    if (!genSpec.trim()) { say('err', '请填写「输入结构」'); return; }
    setGenerating(true);
    const ranges: Record<string, { min: number; max: number }> = {};
    for (const v of rangeVars) {
      const r = varRanges[v];
      ranges[v] = { min: Number(r?.min) || 1, max: Number(r?.max) || 10 };
    }
    const r = await callOj('ojGenerateTests', {
      reference: genRef,
      language: 'cpp',
      spec: {
        specText: genSpec,
        varRanges: ranges,
        value: { min: Number(valMin) || 1, max: Number(valMax) || 100 },
      },
      count: genCount,
      timeLimit: form.timeLimit,
    });
    setGenerating(false);
    if (r.ok) {
      const merged = [...form.tests, ...(r.tests || [])];
      set({ tests: merged.slice(0, 99) });
      say('ok', r.message || `已生成 ${r.tests?.length || 0} 组`);
    } else {
      say('err', r.message || '生成失败');
    }
  };

  // ---------------- 半自动 ----------------
  const doSemiGen = async () => {
    const inputs = semiInputs.split('\n---\n').map((s) => s).filter((s) => s.trim().length > 0);
    if (!semiRef.trim()) { say('err', '请填写 AC 代码'); return; }
    if (!inputs.length) { say('err', '请填写至少一组输入（用 --- 分隔多组）'); return; }
    setSemiRunning(true);
    const r = await callOj('ojGenerateOutputs', {
      reference: semiRef,
      language: 'cpp',
      inputs,
    });
    setSemiRunning(false);
    if (r.ok) {
      const merged = [...form.tests, ...(r.tests || [])];
      set({ tests: merged.slice(0, 99) });
      say('ok', r.message || '已生成');
      if (r.failed?.length) {
        say('err', `${r.failed.length} 组失败，已跳过`);
      }
    } else {
      say('err', r.message || '生成失败');
    }
  };

  // ---------------- 手动 ----------------
  const applyManual = () => {
    // 格式：每组用 --- 分隔，组内先输入，再一行 ===，再输出
    const blocks = manualText.split('\n---\n');
    const rows: TestRow[] = [];
    for (const b of blocks) {
      if (!b.trim()) continue;
      const idx = b.indexOf('\n===\n');
      if (idx < 0) continue;
      rows.push({
        input: b.slice(0, idx),
        output: b.slice(idx + 5),
      });
    }
    if (!rows.length) { say('err', '没解析出数据，请检查格式'); return; }
    set({ tests: [...form.tests, ...rows].slice(0, 99) });
    setManualText('');
    say('ok', `添加 ${rows.length} 组`);
  };

  /** 把当前测试数据导出成手动编辑的文本格式 */
  const dumpToManual = () => {
    setManualText(
      form.tests.map((t) => `${t.input}\n===\n${t.output}`).join('\n---\n'),
    );
    say('ok', `已载入 ${form.tests.length} 组到编辑框`);
  };

  // ---------------- 上传 ----------------
  const onUpload = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const map: Record<string, { in?: string; out?: string }> = {};
    const names = Array.from(files).map((f) => f.name);

    // 检查命名是否合法
    const valid = names.filter((n) => /^\d{2}\.(in|out)$/i.test(n));
    if (!valid.length) {
      setUploadInfo('❌ 没有找到 01.in / 01.out 这类文件。请检查命名与后缀。');
      return;
    }

    for (const f of Array.from(files)) {
      const m = f.name.match(/^(\d{2})\.(in|out)$/i);
      if (!m) continue;
      const key = m[1];
      const text = await f.text();
      map[key] = map[key] || {};
      if (m[2].toLowerCase() === 'in') map[key].in = text;
      else map[key].out = text;
    }

    const keys = Object.keys(map).sort();
    const rows: TestRow[] = [];
    const problems: string[] = [];
    for (const k of keys) {
      const e = map[k];
      if (e.in == null) { problems.push(`${k}.in 缺失`); continue; }
      if (e.out == null) { problems.push(`${k}.out 缺失`); continue; }
      rows.push({ input: e.in, output: e.out });
    }

    if (!rows.length) {
      setUploadInfo('❌ 没有成对的 .in/.out 文件。' + (problems.length ? '\n' + problems.join('；') : ''));
      return;
    }

    set({ tests: rows.slice(0, 99) });
    setUploadInfo(
      `✅ 读取 ${rows.length} 组数据`
      + (problems.length ? `\n⚠ ${problems.join('；')}` : '')
      + (rows.length > 99 ? '\n⚠ 超过 99 组，已截断' : ''),
    );
    say('ok', `导入 ${Math.min(rows.length, 99)} 组`);
  };

  // ---------------- 测试数据表格 ----------------
  const testRows = useMemo(() => form.tests, [form.tests]);

  return (
    <div style={panel(theme)}>
      {/* 头部 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>
          {form.slug ? `编辑 ${form.code || ''}` : '新建题目'}
        </h3>
        {!form.slug && (
          <span style={{ fontSize: 11.5, color: theme.muted }}>
            题号会自动分配
          </span>
        )}
        <div style={{ flex: 1 }} />
        <button onClick={onClose} style={btn(theme)}>关闭</button>
      </div>

      {/* 基本信息 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Field label="标题" theme={theme}>
          <input value={form.title} onChange={(e) => set({ title: e.target.value })}
            placeholder="如：A + B Problem" style={inp(theme)} />
        </Field>
        <div>
          <div style={{ fontSize: 11, color: theme.muted, marginBottom: 4 }}>
            难度分（0–1000）
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input
              type="number"
              min={0}
              max={1000}
              value={Number(form.difficulty) || 0}
              onChange={(e) => set({ difficulty: Math.max(0, Math.min(1000, Number(e.target.value) || 0)) })}
              style={{ ...inp(theme), width: 78, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}
            />
            <span style={{
              fontSize: 11.5, padding: '3px 10px', borderRadius: 999,
              color: diffBandOf(Number(form.difficulty) || 0).color,
              background: `${diffBandOf(Number(form.difficulty) || 0).color}1e`,
              border: `1px solid ${diffBandOf(Number(form.difficulty) || 0).color}55`,
              whiteSpace: 'nowrap',
            }}>{diffBandOf(Number(form.difficulty) || 0).label}</span>
          </div>
          <input
            type="range" min={0} max={1000} step={1}
            value={Number(form.difficulty) || 0}
            onChange={(e) => set({ difficulty: Number(e.target.value) })}
            style={{ width: '100%', marginTop: 8, accentColor: diffBandOf(Number(form.difficulty) || 0).color }}
          />
          {/* 12 档刻度提示 */}
          <div style={{
            display: 'flex', marginTop: 2,
            fontSize: 8.5, color: theme.muted,
          }}>
            {DIFF_BANDS.map((b) => (
              <span key={b.key} style={{
                flex: (b.max - b.min + 1),
                textAlign: 'center',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                color: diffBandOf(Number(form.difficulty) || 0).key === b.key ? b.color : theme.muted,
              }}>{b.label}</span>
            ))}
          </div>
        </div>
        <Field label="时限（毫秒）" theme={theme}>
          <input type="number" value={form.timeLimit}
            onChange={(e) => set({ timeLimit: Number(e.target.value) })} style={inp(theme)} />
        </Field>
        <Field label="内存（KB）" theme={theme}>
          <input type="number" value={form.memoryLimit}
            onChange={(e) => set({ memoryLimit: Number(e.target.value) })} style={inp(theme)} />
        </Field>
      </div>

      {/* 题目类型 */}
      <div style={{ marginTop: 10 }}>
        <div style={{ fontSize: 11, color: theme.muted, marginBottom: 5 }}>题目类型</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {([
            { k: 'normal' as const, label: '普通题', desc: '直接进题单，所有人都能看到' },
            { k: 'contest' as const, label: '比赛赛题', desc: '只进赛题池，不进题单，仅超管可见' },
          ]).map((o) => {
            const on = (form.problemType || 'normal') === o.k;
            return (
              <button
                key={o.k}
                onClick={() => set({ problemType: o.k })}
                style={{
                  flex: 1, textAlign: 'left', cursor: 'pointer', font: 'inherit',
                  background: on ? `${theme.accent}1e` : 'transparent',
                  border: `1px solid ${on ? theme.accent : theme.border}`,
                  borderRadius: 9, padding: '8px 11px',
                  color: on ? theme.accent : theme.text,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                  {on ? '● ' : '○ '}{o.label}
                </div>
                <div style={{ fontSize: 10.5, color: theme.muted, marginTop: 2 }}>{o.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ marginTop: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: theme.muted }}>题目描述（支持 Markdown / LaTeX）</span>
          <div style={{ flex: 1 }} />
          <ImageUploader
            theme={theme}
            compact
            onInsert={(md) => set({ statement: (form.statement || '') + '\n' + md })}
          />
        </div>
        <textarea value={form.statement} onChange={(e) => set({ statement: e.target.value })}
          style={{ ...inp(theme), height: 96, resize: 'vertical', fontFamily: 'inherit' }} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 11, color: theme.muted }}>输入格式</span>
            <div style={{ flex: 1 }} />
            <ImageUploader theme={theme} compact
              onInsert={(md) => set({ inputFormat: (form.inputFormat || '') + '\n' + md })} />
          </div>
          <textarea value={form.inputFormat} onChange={(e) => set({ inputFormat: e.target.value })}
            style={{ ...inp(theme), height: 58, resize: 'vertical', fontFamily: 'inherit' }} />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 11, color: theme.muted }}>输出格式</span>
            <div style={{ flex: 1 }} />
            <ImageUploader theme={theme} compact
              onInsert={(md) => set({ outputFormat: (form.outputFormat || '') + '\n' + md })} />
          </div>
          <textarea value={form.outputFormat} onChange={(e) => set({ outputFormat: e.target.value })}
            style={{ ...inp(theme), height: 58, resize: 'vertical', fontFamily: 'inherit' }} />
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 11, color: theme.muted }}>提示</span>
          <div style={{ flex: 1 }} />
          <ImageUploader theme={theme} compact
            onInsert={(md) => set({ hint: (form.hint || '') + '\n' + md })} />
        </div>
        <textarea value={form.hint} onChange={(e) => set({ hint: e.target.value })}
          style={{ ...inp(theme), height: 48, resize: 'vertical', fontFamily: 'inherit' }} />
      </div>

      {/* ================= 样例（可任意多组） ================= */}
      <div style={section(theme)}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: theme.accent }}>
            输入 / 输出样例（{form.samples.length} 组）
          </span>
          <div style={{ flex: 1 }} />
          <button onClick={addSample} style={mini(theme)}>+ 添加一组</button>
        </div>

        {form.samples.length === 0 && (
          <div style={{ fontSize: 11.5, color: theme.muted, padding: '8px 0' }}>
            还没有样例，点「+ 添加一组」
          </div>
        )}

        {form.samples.map((s, i) => (
          <div key={i} style={{
            border: `1px solid ${theme.border}`, borderRadius: 9,
            padding: 10, marginBottom: 9, background: `${theme.accent}06`,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span style={{ fontSize: 11.5, color: theme.muted }}>样例 {i + 1}</span>
              <div style={{ flex: 1 }} />
              <button onClick={() => delSample(i)} style={{ ...mini(theme), color: '#fca5a5' }}>删除</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <div style={{ fontSize: 10.5, color: theme.muted, marginBottom: 3 }}>输入</div>
                <textarea value={s.input} onChange={(e) => updSample(i, { input: e.target.value })}
                  spellCheck={false}
                  style={{ ...inp(theme), height: 68, resize: 'vertical', fontFamily: "'JetBrains Mono',Consolas,monospace", fontSize: 12 }} />
              </div>
              <div>
                <div style={{ fontSize: 10.5, color: theme.muted, marginBottom: 3 }}>输出</div>
                <textarea value={s.output} onChange={(e) => updSample(i, { output: e.target.value })}
                  spellCheck={false}
                  style={{ ...inp(theme), height: 68, resize: 'vertical', fontFamily: "'JetBrains Mono',Consolas,monospace", fontSize: 12 }} />
              </div>
            </div>
            <input value={s.note || ''} onChange={(e) => updSample(i, { note: e.target.value })}
              placeholder="说明（可选）"
              style={{ ...inp(theme), marginTop: 6, fontSize: 11.5 }} />
          </div>
        ))}
      </div>

      {/* ================= 测试数据 ================= */}
      <div style={section(theme)}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: theme.accent }}>
            测试数据（{testCount} 组）
          </span>
          {form.spjSource && (
            <span style={{
              fontSize: 10, padding: '1px 8px', borderRadius: 999,
              background: 'rgba(168,85,247,0.18)', color: '#d8b4fe',
              border: '1px solid rgba(168,85,247,0.4)',
            }}>SPJ</span>
          )}
          <div style={{ flex: 1 }} />
          {testCount > 0 && (
            <button onClick={() => {
              if (confirm(`确定清空全部 ${testCount} 组测试数据？`)) set({ tests: [] });
            }} style={{ ...mini(theme), color: '#fca5a5' }}>清空全部</button>
          )}
        </div>

        {/* 来源标签 */}
        <div style={{ display: 'flex', gap: 5, marginBottom: 12, flexWrap: 'wrap' }}>
          {SRC_TABS.map((t) => (
            <button key={t.key} onClick={() => setSrcTab(t.key)} style={{
              background: srcTab === t.key ? `${theme.accent}1e` : 'transparent',
              border: `1px solid ${srcTab === t.key ? theme.accent : theme.border}`,
              color: srcTab === t.key ? theme.accent : theme.muted,
              padding: '6px 12px', borderRadius: 8, fontSize: 12,
              cursor: 'pointer', font: 'inherit',
              fontWeight: srcTab === t.key ? 600 : 400,
            }}>{t.label}</button>
          ))}
        </div>
        <div style={{ fontSize: 11, color: theme.muted, marginBottom: 10 }}>
          {SRC_TABS.find((t) => t.key === srcTab)?.hint}
        </div>

        {/* ---- 自动生成 ---- */}
        {srcTab === 'auto' && (
          <div>
            <Field label="参考解法（AC 代码）" theme={theme}>
              <textarea value={genRef} onChange={(e) => setGenRef(e.target.value)}
                placeholder="粘贴一份能 AC 的代码，用来生成标准输出"
                spellCheck={false}
                style={{ ...inp(theme), height: 96, resize: 'vertical', fontFamily: "'JetBrains Mono',Consolas,monospace", fontSize: 11.5 }} />
            </Field>
            <Field label="输入结构（每行 = 输出的一行）" theme={theme}>
              <textarea value={genSpec} onChange={(e) => setGenSpec(e.target.value)}
                placeholder={'n\narr[n]\nmat[m][n]'}
                spellCheck={false}
                style={{ ...inp(theme), height: 92, resize: 'vertical', fontFamily: "'JetBrains Mono',Consolas,monospace", fontSize: 12, lineHeight: 1.7 }} />
            </Field>
            <div style={{ fontSize: 11, color: theme.muted, marginTop: 6, lineHeight: 1.9 }}>
              写法：<code style={{ color: theme.accent2 }}>n</code> 一个整数　
              <code style={{ color: theme.accent2 }}>n m</code> 同一行两个　
              <code style={{ color: theme.accent2 }}>a[n]</code> 一行 n 个数　
              <code style={{ color: theme.accent2 }}>g[m][n]</code> m 行每行 n 个数
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <button onClick={inferVars} style={mini(theme)}>从代码识别</button>
              <div style={{ flex: 1 }} />
              <Field label="生成数量" theme={theme}>
                <input type="number" value={genCount} min={1} max={99}
                  onChange={(e) => setGenCount(Number(e.target.value))}
                  style={{ ...inp(theme), width: 80 }} />
              </Field>
            </div>

            {/* 计数变量 / 标量的范围 */}
            {rangeVars.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 11, color: theme.muted, marginBottom: 6 }}>
                  各变量的取值范围
                  {parsedSpec.counts.length > 0 && (
                    <span style={{ color: theme.accent2 }}>
                      　（带 [n] 的是数据规模，建议小一点）
                    </span>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 8 }}>
                  {rangeVars.map((v) => {
                    const isCount = parsedSpec.counts.includes(v);
                    const def = isCount ? { min: '1', max: '10' } : { min: '1', max: '100' };
                    const cur = varRanges[v] || def;
                    return (
                      <div key={v} style={{
                        border: `1px solid ${theme.border}`, borderRadius: 8, padding: 8,
                        background: `${theme.accent}06`,
                      }}>
                        <div style={{
                          fontSize: 11.5, color: isCount ? theme.accent2 : theme.accent,
                          marginBottom: 5, fontFamily: "'JetBrains Mono',Consolas,monospace",
                        }}>
                          {v}{isCount ? ' · 规模' : ''}
                        </div>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <input type="number" value={cur.min}
                            onChange={(e) => setVarRanges({ ...varRanges, [v]: { ...cur, min: e.target.value } })}
                            placeholder="最小"
                            style={{ ...inp(theme), minWidth: 0, fontSize: 11.5 }} />
                          <input type="number" value={cur.max}
                            onChange={(e) => setVarRanges({ ...varRanges, [v]: { ...cur, max: e.target.value } })}
                            placeholder="最大"
                            style={{ ...inp(theme), minWidth: 0, fontSize: 11.5 }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 元素取值范围（数组/矩阵里的数） */}
            {parsedSpec.datas.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 11, color: theme.muted, marginBottom: 6 }}>
                  元素取值范围（{parsedSpec.datas.join('、')} 里的数）
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', maxWidth: 280 }}>
                  <input type="number" value={valMin} onChange={(e) => setValMin(e.target.value)}
                    placeholder="最小" style={{ ...inp(theme), minWidth: 0, fontSize: 11.5 }} />
                  <span style={{ color: theme.muted, fontSize: 11 }}>~</span>
                  <input type="number" value={valMax} onChange={(e) => setValMax(e.target.value)}
                    placeholder="最大" style={{ ...inp(theme), minWidth: 0, fontSize: 11.5 }} />
                </div>
              </div>
            )}

            <button onClick={doAutoGen} disabled={generating}
              style={{ ...btnPrimary(theme), marginTop: 12 }}>
              {generating ? '生成中…（约 10-40 秒）' : '⚡ 生成并追加'}
            </button>
          </div>
        )}

        {/* ---- 半自动 ---- */}
        {srcTab === 'semi' && (
          <div>
            <Field label="AC 代码（会用它算出每组的输出）" theme={theme}>
              <textarea value={semiRef} onChange={(e) => setSemiRef(e.target.value)}
                placeholder="粘贴一份能 AC 的代码"
                spellCheck={false}
                style={{ ...inp(theme), height: 96, resize: 'vertical', fontFamily: "'JetBrains Mono',Consolas,monospace", fontSize: 11.5 }} />
            </Field>
            <Field label="输入数据（多组用单独一行 --- 分隔）" theme={theme}>
              <textarea value={semiInputs} onChange={(e) => setSemiInputs(e.target.value)}
                placeholder={'3 4\n---\n-5 12\n---\n0 0'}
                spellCheck={false}
                style={{ ...inp(theme), height: 110, resize: 'vertical', fontFamily: "'JetBrains Mono',Consolas,monospace", fontSize: 11.5 }} />
            </Field>
            <button onClick={doSemiGen} disabled={semiRunning}
              style={{ ...btnPrimary(theme), marginTop: 10 }}>
              {semiRunning ? '运行中…' : '▶ 生成输出并追加'}
            </button>
          </div>
        )}

        {/* ---- 手动 ---- */}
        {srcTab === 'manual' && (
          <div>
            <div style={{ fontSize: 11.5, color: theme.muted, marginBottom: 8, lineHeight: 1.8 }}>
              格式：每组数据先写<b>输入</b>，然后单独一行 <code>===</code>，再写<b>输出</b>；
              多组之间用单独一行 <code>---</code> 分隔。
            </div>
            <Field label="数据内容" theme={theme}>
              <textarea value={manualText} onChange={(e) => setManualText(e.target.value)}
                placeholder={'3 4\n===\n7\n---\n-5 12\n===\n7'}
                spellCheck={false}
                style={{ ...inp(theme), height: 150, resize: 'vertical', fontFamily: "'JetBrains Mono',Consolas,monospace", fontSize: 11.5 }} />
            </Field>
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <button onClick={applyManual} style={btnPrimary(theme)}>添加这些数据</button>
              <button onClick={dumpToManual} style={btn(theme)}>把现有 {testCount} 组载入编辑框</button>
            </div>
          </div>
        )}

        {/* ---- 上传 ---- */}
        {srcTab === 'upload' && (
          <div>
            <div style={{ fontSize: 11.5, color: theme.muted, marginBottom: 10, lineHeight: 1.9 }}>
              把数据文件一起选中上传（可以一次框选多个文件）：<br />
              <code style={{ color: theme.accent2 }}>01.in</code>、
              <code style={{ color: theme.accent2 }}>01.out</code>、
              <code style={{ color: theme.accent2 }}>02.in</code>、
              <code style={{ color: theme.accent2 }}>02.out</code> …<br />
              要求：<b>两位数字、带前导零</b>，后缀必须是 <code>.in</code> 和 <code>.out</code>，
              最多 99 组。上传后会<b>替换</b>当前全部测试数据。
            </div>
            <input
              ref={fileRef}
              type="file"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => { onUpload(e.target.files); e.target.value = ''; }}
            />
            <button onClick={() => fileRef.current?.click()} style={btnPrimary(theme)}>
              📁 选择数据文件
            </button>
            {uploadInfo && (
              <div style={{
                marginTop: 10, fontSize: 11.5, whiteSpace: 'pre-wrap',
                color: uploadInfo.startsWith('✅') ? '#86efac' : '#fca5a5',
              }}>{uploadInfo}</div>
            )}
          </div>
        )}

        {/* ---- SPJ ---- */}
        {srcTab === 'spj' && (
          <div>
            <div style={{ fontSize: 11.5, color: theme.muted, marginBottom: 10, lineHeight: 1.9 }}>
              Special Judge 用于<b>答案不唯一</b>的题目。写一个 checker 程序，
              它从标准输入依次读三段（用单独一行 <code>===</code> 分隔）：<br />
              ① 测试输入　② 标准答案　③ 用户输出<br />
              <b>exit code 0 判通过</b>，非 0 判错误（stdout 会作为错误说明展示）。
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 8 }}>
              <Field label="checker 语言" theme={theme}>
                <select value={form.spjLanguage || 'cpp'}
                  onChange={(e) => set({ spjLanguage: e.target.value })}
                  style={{ ...inp(theme), width: 120 }}>
                  <option value="cpp">C++</option>
                  <option value="c">C</option>
                  <option value="python">Python</option>
                  <option value="java">Java</option>
                </select>
              </Field>
              <div style={{ flex: 1 }} />
              {form.spjSource && (
                <button onClick={() => set({ spjSource: '' })}
                  style={{ ...mini(theme), color: '#fca5a5' }}>移除 SPJ</button>
              )}
            </div>
            <Field label="checker 代码" theme={theme}>
              <textarea value={form.spjSource || ''}
                onChange={(e) => set({ spjSource: e.target.value })}
                placeholder={'// 示例：读三段，判断用户输出是否与标准答案等价\n#include <bits/stdc++.h>\nusing namespace std;\nint main(){\n  string a, b, c, line;\n  int seg = 0;\n  while (getline(cin, line)) {\n    if (line == "===") { seg++; continue; }\n    // seg 0=输入 1=标准答案 2=用户输出\n  }\n  return 0; // 0 表示通过\n}'}
                spellCheck={false}
                style={{ ...inp(theme), height: 160, resize: 'vertical', fontFamily: "'JetBrains Mono',Consolas,monospace", fontSize: 11.5 }} />
            </Field>
            {form.spjSource && (
              <div style={{
                marginTop: 8, fontSize: 11, color: '#86efac',
                padding: '5px 10px', borderRadius: 7,
                background: 'rgba(34,197,94,0.1)',
                border: '1px solid rgba(34,197,94,0.3)',
              }}>
                ✓ 已启用 Special Judge，判题时会用此 checker 代替逐字节比对
              </div>
            )}
          </div>
        )}

        {/* ---- 数据预览 ---- */}
        {testRows.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 11, color: theme.muted, marginBottom: 6 }}>
              数据预览（{testRows.length} 组）
            </div>
            <div style={{ maxHeight: 220, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 5 }}>
              {testRows.map((t, i) => (
                <div key={i} style={{
                  display: 'flex', gap: 8, alignItems: 'flex-start',
                  border: `1px solid ${theme.border}`, borderRadius: 7, padding: 7,
                  background: theme.code.bg, fontSize: 10.5,
                }}>
                  <span style={{ color: theme.muted, minWidth: 34, fontVariantNumeric: 'tabular-nums' }}>
                    #{String(i + 1).padStart(2, '0')}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ color: theme.accent2, marginBottom: 2 }}>IN</div>
                    <pre style={pre(theme)}>{String(t.input).slice(0, 200) || '（空）'}</pre>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ color: theme.accent, marginBottom: 2 }}>OUT</div>
                    <pre style={pre(theme)}>{String(t.output).slice(0, 200) || '（空）'}</pre>
                  </div>
                  <button onClick={() => set({ tests: form.tests.filter((_, k) => k !== i) })}
                    style={{ ...mini(theme), flexShrink: 0 }}>删</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 底部按钮 */}
      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button onClick={onSave} disabled={saving} style={btnPrimary(theme)}>
          {saving ? '保存中…' : '保存'}
        </button>
        {form.slug && canDelete && onDelete && (
          delConfirm ? (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, color: '#fca5a5' }}>确定删除 {form.code}？</span>
              <button
                onClick={() => { setDelConfirm(false); onDelete(); }}
                style={{ ...btn(theme), color: '#fecaca', borderColor: '#ef4444', background: 'rgba(239,68,68,0.18)' }}
              >确认删除</button>
              <button onClick={() => setDelConfirm(false)} style={btn(theme)}>取消</button>
            </div>
          ) : (
            <button
              onClick={() => setDelConfirm(true)}
              style={{ ...btn(theme), color: '#fca5a5', borderColor: 'rgba(239,68,68,0.4)' }}
            >
              删除题目
            </button>
          )
        )}
      </div>
    </div>
  );
}

// ---------------- 样式工具 ----------------

function panel(theme: any): React.CSSProperties {
  return {
    background: theme.panel,
    border: `1px solid ${theme.border}`,
    borderRadius: 14,
    padding: 18,
    backdropFilter: 'var(--oj-panel-filter, none)',
    WebkitBackdropFilter: 'var(--oj-panel-filter, none)',
    contain: 'paint',
    boxShadow: '0 4px 24px rgba(0,0,0,0.28)',
  };
}

function section(theme: any): React.CSSProperties {
  return {
    marginTop: 16,
    paddingTop: 14,
    borderTop: `1px solid ${theme.border}`,
  };
}

function Field({ label, children, theme }: { label: string; children: React.ReactNode; theme: any }) {
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ fontSize: 11, color: theme.muted, marginBottom: 4 }}>{label}</div>
      {children}
    </div>
  );
}

function inp(theme: any): React.CSSProperties {
  return {
    width: '100%', boxSizing: 'border-box',
    background: theme.panel2,
    border: `1px solid ${theme.border}`,
    color: theme.text,
    borderRadius: 8,
    padding: '7px 11px',
    fontSize: 12.5,
    font: 'inherit',
    outline: 'none',
  };
}

function pre(theme: any): React.CSSProperties {
  return {
    margin: 0, maxHeight: 70, overflow: 'auto',
    background: 'transparent', color: theme.muted,
    fontFamily: "'JetBrains Mono',Consolas,monospace",
    fontSize: 10, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-all',
  };
}

function btn(theme: any): React.CSSProperties {
  return {
    background: 'transparent', border: `1px solid ${theme.border}`,
    color: theme.muted, padding: '8px 15px', borderRadius: 8,
    fontSize: 12.5, cursor: 'pointer', font: 'inherit',
  };
}

function btnPrimary(theme: any): React.CSSProperties {
  return {
    background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`,
    border: 0, color: '#04141a', fontWeight: 700,
    padding: '9px 20px', borderRadius: 8, fontSize: 12.5,
    cursor: 'pointer', font: 'inherit',
  };
}

function mini(theme: any): React.CSSProperties {
  return {
    background: 'transparent', border: `1px solid ${theme.border}`,
    color: theme.muted, borderRadius: 6, padding: '3px 9px',
    fontSize: 11, cursor: 'pointer', font: 'inherit',
  };
}
