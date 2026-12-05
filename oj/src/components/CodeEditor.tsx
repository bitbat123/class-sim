// 轻量代码编辑器：textarea + 语法高亮覆盖层
// 不引 Monaco（体积太大），用高亮层模拟
import { useEffect, useMemo, useRef } from 'react';
import type { Theme } from '../themes';

interface Props {
  value: string;
  onChange: (v: string) => void;
  language: string;
  theme: Theme;
  fontSize: number;
  readOnly?: boolean;
}

const KEYWORDS = new Set([
  'int', 'long', 'short', 'char', 'unsigned', 'signed', 'float', 'double', 'bool', 'void',
  'if', 'else', 'while', 'for', 'do', 'switch', 'case', 'default', 'break', 'continue',
  'return', 'struct', 'class', 'public', 'private', 'protected', 'const', 'static',
  'using', 'namespace', 'include', 'define', 'true', 'false', 'nullptr', 'NULL',
  'vector', 'map', 'set', 'queue', 'stack', 'pair', 'string', 'auto', 'template', 'typename',
  'def', 'import', 'from', 'as', 'with', 'lambda', 'None', 'True', 'False', 'and', 'or', 'not',
  'in', 'is', 'pass', 'raise', 'try', 'except', 'finally', 'yield', 'global', 'nonlocal',
  'public', 'static', 'final', 'new', 'this', 'super', 'instanceof', 'interface', 'extends',
]);

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** 极简高亮：注释 → 字符串 → 数字 → 关键字 */
function highlight(code: string, theme: Theme): string {
  const c = theme.code;
  const out: string[] = [];
  let i = 0;
  const n = code.length;

  while (i < n) {
    // 行注释
    if (code[i] === '/' && code[i + 1] === '/') {
      const e = code.indexOf('\n', i);
      const end = e < 0 ? n : e;
      out.push(`<span style="color:${c.comment}">${escapeHtml(code.slice(i, end))}</span>`);
      i = end;
      continue;
    }
    // 块注释
    if (code[i] === '/' && code[i + 1] === '*') {
      const e = code.indexOf('*/', i + 2);
      const end = e < 0 ? n : e + 2;
      out.push(`<span style="color:${c.comment}">${escapeHtml(code.slice(i, end))}</span>`);
      i = end;
      continue;
    }
    // 字符串
    if (code[i] === '"' || code[i] === "'") {
      const q = code[i];
      let j = i + 1;
      while (j < n && code[j] !== q) {
        if (code[j] === '\\') j++;
        j++;
      }
      j = Math.min(n, j + 1);
      out.push(`<span style="color:${c.string}">${escapeHtml(code.slice(i, j))}</span>`);
      i = j;
      continue;
    }
    // 数字
    if (/[0-9]/.test(code[i]) && !/[A-Za-z_]/.test(code[i - 1] || '')) {
      let j = i;
      while (j < n && /[0-9.xXa-fA-FeE+\-']/.test(code[j])) j++;
      out.push(`<span style="color:${c.number}">${escapeHtml(code.slice(i, j))}</span>`);
      i = j;
      continue;
    }
    // 标识符 / 关键字
    if (/[A-Za-z_]/.test(code[i])) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(code[j])) j++;
      const w = code.slice(i, j);
      if (KEYWORDS.has(w)) {
        out.push(`<span style="color:${c.keyword}">${escapeHtml(w)}</span>`);
      } else if (code[j] === '(') {
        out.push(`<span style="color:${c.func}">${escapeHtml(w)}</span>`);
      } else {
        out.push(escapeHtml(w));
      }
      i = j;
      continue;
    }
    // 预处理指令
    if (code[i] === '#') {
      const e = code.indexOf('\n', i);
      const end = e < 0 ? n : e;
      out.push(`<span style="color:${c.keyword}">${escapeHtml(code.slice(i, end))}</span>`);
      i = end;
      continue;
    }
    out.push(escapeHtml(code[i]));
    i++;
  }
  return out.join('');
}

export default function CodeEditor({ value, onChange, language, theme, fontSize, readOnly }: Props) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  const html = useMemo(() => highlight(value || '', theme), [value, theme]);
  const lines = useMemo(() => (value || '').split('\n').length, [value]);

  // 滚动同步
  const onScroll = () => {
    const ta = taRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (lineRef.current) lineRef.current.scrollTop = ta.scrollTop;
  };

  // Tab 插入空格
  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const nv = value.slice(0, start) + '  ' + value.slice(end);
      onChange(nv);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 2;
      });
    }
  };

  useEffect(() => { onScroll(); }, [value]);

  const shared: React.CSSProperties = {
    fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
    fontSize: `${fontSize}px`,
    lineHeight: 1.6,
    tabSize: 2,
    padding: '12px 12px 12px 0',
    margin: 0,
    border: 0,
  };

  return (
    <div style={{ position: 'relative', display: 'flex', height: '100%', background: theme.code.bg, borderRadius: 10, overflow: 'hidden' }}>
      {/* 行号 */}
      <div
        ref={lineRef}
        style={{
          width: 42, flexShrink: 0, overflow: 'hidden',
          background: 'rgba(0,0,0,0.2)', borderRight: `1px solid ${theme.border}`,
          padding: '12px 0', textAlign: 'right',
          fontFamily: "'JetBrains Mono', Consolas, monospace",
          fontSize: `${fontSize}px`, lineHeight: 1.6,
          color: theme.muted, opacity: 0.55, userSelect: 'none',
        }}
      >
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} style={{ paddingRight: 8 }}>{i + 1}</div>
        ))}
      </div>

      <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
        {/* 高亮层 */}
        <pre
          ref={preRef}
          aria-hidden
          style={{
            ...shared,
            position: 'absolute', inset: 0,
            paddingLeft: 12,
            color: theme.code.plain,
            whiteSpace: 'pre', overflow: 'auto',
            pointerEvents: 'none',
          }}
          dangerouslySetInnerHTML={{ __html: html + '\n' }}
        />
        {/* 输入层 */}
        <textarea
          ref={taRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={onScroll}
          onKeyDown={onKeyDown}
          readOnly={readOnly}
          spellCheck={false}
          style={{
            ...shared,
            position: 'absolute', inset: 0,
            paddingLeft: 12,
            width: '100%', height: '100%',
            background: 'transparent',
            color: 'transparent',
            caretColor: theme.accent,
            resize: 'none',
            outline: 'none',
            whiteSpace: 'pre', overflow: 'auto',
          }}
        />
      </div>
    </div>
  );
}
