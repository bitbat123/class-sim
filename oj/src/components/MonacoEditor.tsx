// Monaco 编辑器：括号匹配、自动补全、Tab 缩进、语法高亮
// 用 CDN 加载 Monaco（体积大，本地打包会让首屏多等很久）
import { useEffect, useRef, useState } from 'react';
import type { Theme } from '../themes';

interface Props {
  value: string;
  onChange: (v: string) => void;
  language: string;
  theme: Theme;
  fontSize: number;
  readOnly?: boolean;
}

declare global {
  interface Window {
    monaco?: any;
    require?: any;
    __monacoLoading?: Promise<any>;
  }
}

const MONACO_CDN = 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs';

/** 加载 Monaco（只加载一次） */
function loadMonaco(): Promise<any> {
  if (window.monaco) return Promise.resolve(window.monaco);
  if (window.__monacoLoading) return window.__monacoLoading;

  window.__monacoLoading = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Monaco 加载超时')), 25000);

    // AMD loader
    const script = document.createElement('script');
    script.src = `${MONACO_CDN}/loader.js`;
    script.onload = () => {
      try {
        window.require.config({ paths: { vs: MONACO_CDN } });
        window.require(['vs/editor/editor.main'], () => {
          clearTimeout(timer);
          resolve(window.monaco);
        });
      } catch (e) {
        clearTimeout(timer);
        reject(e);
      }
    };
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Monaco 脚本加载失败'));
    };
    document.head.appendChild(script);
  });

  return window.__monacoLoading;
}

/** Monaco 语言 id */
function monacoLang(lang: string): string {
  switch (lang) {
    case 'cpp':
    case 'c': return 'cpp';
    case 'python': return 'python';
    case 'java': return 'java';
    default: return 'plaintext';
  }
}

/** 把主题转成 Monaco 主题定义 */
function applyTheme(monaco: any, theme: Theme) {
  const name = `oj-${theme.id}`;
  monaco.editor.defineTheme(name, {
    base: theme.id === 'light' ? 'vs' : 'vs-dark',
    inherit: true,
    rules: [
      { token: 'keyword', foreground: theme.code.keyword.replace('#', '') },
      { token: 'string', foreground: theme.code.string.replace('#', '') },
      { token: 'comment', foreground: theme.code.comment.replace('#', ''), fontStyle: 'italic' },
      { token: 'number', foreground: theme.code.number.replace('#', '') },
      { token: 'type', foreground: theme.code.func.replace('#', '') },
      { token: 'identifier', foreground: theme.code.plain.replace('#', '') },
    ],
    colors: {
      'editor.background': toHex(theme.code.bg),
      'editor.foreground': theme.code.plain,
      'editorLineNumber.foreground': `${theme.muted}99`,
      'editorLineNumber.activeForeground': theme.accent,
      'editor.selectionBackground': `${theme.accent}44`,
      'editorCursor.foreground': theme.accent,
      'editor.lineHighlightBackground': `${theme.accent}11`,
      'editorBracketMatch.background': `${theme.accent}33`,
      'editorBracketMatch.border': theme.accent,
      'editorIndentGuide.background': `${theme.muted}22`,
    },
  });
  return name;
}

/** rgba(...) → #rrggbb（Monaco 要求十六进制） */
function toHex(c: string): string {
  if (c.startsWith('#')) return c.slice(0, 7);
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (!m) return '#0b1220';
  const parts = m[1].split(',').map((x) => Number(x.trim()));
  const [r, g, b] = parts;
  const h = (n: number) => n.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export default function CodeEditor({ value, onChange, language, theme, fontSize, readOnly }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const suppressRef = useRef(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errMsg, setErrMsg] = useState('');

  // 初始化
  useEffect(() => {
    let disposed = false;

    (async () => {
      try {
        const monaco = await loadMonaco();
        if (disposed || !hostRef.current) return;
        monacoRef.current = monaco;

        const themeName = applyTheme(monaco, theme);

        const editor = monaco.editor.create(hostRef.current, {
          value,
          language: monacoLang(language),
          theme: themeName,
          fontSize,
          lineHeight: Math.round(fontSize * 1.6),
          fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 4,
          insertSpaces: true,
          // 括号匹配 + 自动闭合
          matchBrackets: 'always',
          autoClosingBrackets: 'always',
          autoClosingQuotes: 'always',
          autoIndent: 'full',
          formatOnPaste: true,
          formatOnType: true,
          // 自动补全
          quickSuggestions: { other: true, comments: false, strings: false },
          suggestOnTriggerCharacters: true,
          wordBasedSuggestions: 'currentDocument',
          parameterHints: { enabled: true },
          // 其他
          readOnly: !!readOnly,
          renderWhitespace: 'selection',
          smoothScrolling: true,
          cursorBlinking: 'smooth',
          bracketPairColorization: { enabled: true },
          guides: { bracketPairs: true, indentation: true },
          scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
        });
        editorRef.current = editor;
        // 供自动化测试用：直接设置编辑器内容
        (window as any).__ojSetCode = (v: string) => {
          editor.setValue(v);
          onChange(v);
        };
        (window as any).__ojGetCode = () => editor.getValue();

        editor.onDidChangeModelContent(() => {
          if (suppressRef.current) return;
          onChange(editor.getValue());
        });

        // Tab 键：插入缩进而不是移出焦点
        editor.addCommand(monaco.KeyCode.Tab, () => {
          const sel = editor.getSelection();
          const model = editor.getModel();
          if (!model) return;
          if (sel && !sel.isEmpty()) {
            // 多行选中：整体缩进
            editor.trigger('keyboard', 'tab', null);
          } else {
            editor.executeEdits('tab', [{
              range: sel,
              text: '    ',
              forceMoveMarkers: true,
            }]);
          }
        });

        // Shift+Tab 减少缩进
        editor.addCommand(monaco.KeyMod.Shift | monaco.KeyCode.Tab, () => {
          editor.trigger('keyboard', 'outdent', null);
        });

        // Ctrl+Enter 提交（由外部决定行为，这里只抛出事件）
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
          window.dispatchEvent(new CustomEvent('oj-submit'));
        });

        setStatus('ready');
      } catch (e: any) {
        if (disposed) return;
        setStatus('error');
        setErrMsg(e && e.message ? e.message : String(e));
      }
    })();

    return () => {
      disposed = true;
      try { editorRef.current && editorRef.current.dispose(); } catch { /* ignore */ }
      editorRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 外部 value 变化（如切换题目）→ 同步进编辑器
  useEffect(() => {
    const ed = editorRef.current;
    if (!ed) return;
    if (ed.getValue() === value) return;
    suppressRef.current = true;
    const pos = ed.getPosition();
    ed.setValue(value);
    if (pos) ed.setPosition(pos);
    suppressRef.current = false;
  }, [value]);

  // 语言切换
  useEffect(() => {
    const ed = editorRef.current;
    const monaco = monacoRef.current;
    if (!ed || !monaco) return;
    const model = ed.getModel();
    if (model) monaco.editor.setModelLanguage(model, monacoLang(language));
  }, [language]);

  // 主题 / 字号
  useEffect(() => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    const name = applyTheme(monaco, theme);
    monaco.editor.setTheme(name);
  }, [theme]);

  useEffect(() => {
    const ed = editorRef.current;
    if (!ed) return;
    ed.updateOptions({ fontSize, lineHeight: Math.round(fontSize * 1.6) });
  }, [fontSize]);

  return (
    <div style={{ position: 'relative', height: '100%', borderRadius: 10, overflow: 'hidden' }}>
      <div ref={hostRef} style={{ width: '100%', height: '100%' }} />
      {status === 'loading' && (
        <div style={overlay(theme)}>
          <span style={{ color: theme.muted, fontSize: 13 }}>编辑器加载中…</span>
        </div>
      )}
      {status === 'error' && (
        <div style={overlay(theme)}>
          <div style={{ textAlign: 'center', padding: 24 }}>
            <div style={{ color: '#fca5a5', fontSize: 13, marginBottom: 8 }}>编辑器加载失败</div>
            <div style={{ color: theme.muted, fontSize: 11.5, marginBottom: 14 }}>{errMsg}</div>
            <div style={{ color: theme.muted, fontSize: 11.5 }}>下面的文本框可以继续写代码</div>
          </div>
        </div>
      )}
      {status === 'error' && (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          style={{
            width: '100%', height: '100%', boxSizing: 'border-box',
            background: theme.code.bg, color: theme.text,
            border: 0, outline: 'none', resize: 'none',
            padding: 14,
            fontFamily: "'JetBrains Mono', Consolas, monospace",
            fontSize, lineHeight: 1.6, tabSize: 4,
          }}
        />
      )}
    </div>
  );
}

function overlay(theme: Theme): React.CSSProperties {
  return {
    position: 'absolute', inset: 0,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: theme.code.bg,
    pointerEvents: 'none',
  };
}
