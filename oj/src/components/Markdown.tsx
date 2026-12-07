// Markdown 渲染：题目描述、题解、讨论
// marked 解析 + KaTeX 数学公式 + highlight.js 代码高亮 + 安全 HTML 过滤
import { useMemo } from 'react';
import { marked } from 'marked';
import katex from 'katex';
import hljs from 'highlight.js/lib/core';
import cpp from 'highlight.js/lib/languages/cpp';
import cLang from 'highlight.js/lib/languages/c';
import python from 'highlight.js/lib/languages/python';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';
import plaintext from 'highlight.js/lib/languages/plaintext';
import 'katex/dist/katex.min.css';
import type { Theme } from '../themes';

// 注册需要的语言（按需注册，避免打整个包）
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('c', cLang);
hljs.registerLanguage('python', python);
hljs.registerLanguage('java', java);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('json', json);
hljs.registerLanguage('plaintext', plaintext);

/** 常见别名 → hljs 语言名 */
const LANG_ALIAS: Record<string, string> = {
  'c++': 'cpp', cxx: 'cpp', cc: 'cpp', hpp: 'cpp',
  py: 'python', python3: 'python',
  js: 'javascript', ts: 'typescript',
  sh: 'bash', shell: 'bash', console: 'bash',
  text: 'plaintext', txt: 'plaintext', '': 'plaintext',
};

interface Props {
  text: string;
  theme: Theme;
  /** 紧凑模式：题解/讨论用 */
  compact?: boolean;
}

// 只允许安全标签
const ALLOWED_TAGS = new Set([
  'p', 'br', 'strong', 'em', 'del', 'code', 'pre', 'blockquote',
  'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'a', 'span',
  // 图片
  'img', 'figure', 'figcaption',
  // KaTeX / MathML 输出用到的标签
  'math', 'semantics', 'annotation', 'mrow', 'mi', 'mo', 'mn', 'ms', 'mtext',
  'msup', 'msub', 'msubsup', 'mfrac', 'msqrt', 'mroot', 'mtable', 'mtr', 'mtd',
  'mspace', 'mover', 'munder', 'munderover', 'mpadded', 'mphantom', 'menclose',
  'svg', 'path', 'line', 'g', 'defs', 'use', 'rect',
]);
const ALLOWED_ATTR = new Set([
  'href', 'title', 'class', 'style',
  'aria-hidden', 'aria-label', 'role',
  // 图片属性
  'src', 'alt', 'width', 'height', 'loading',
  // KaTeX / MathML 属性
  'xmlns', 'display', 'encoding', 'mathvariant', 'stretchy', 'fence',
  'separator', 'lspace', 'rspace', 'viewbox', 'd',
  'fill', 'stroke', 'stroke-width', 'x1', 'y1', 'x2', 'y2', 'preserveaspectratio',
]);

/** src 白名单：只允许 https、站内相对路径、以及我们上传的 base64 图片 */
function isSafeSrc(v: string): boolean {
  const s = String(v || '').trim();
  if (/^https?:\/\//i.test(s)) return true;
  if (/^\/(?!\/)/.test(s)) return true;              // /xxx
  if (/^\.{1,2}\//.test(s)) return true;             // ./xxx ../xxx
  // base64 图片（上传功能产生）
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(s)) return true;
  return false;
}

/** 极简 HTML 清洗：白名单标签 + 属性，去掉 script/style/on* 事件 */
function sanitize(html: string): string {
  // 先移除危险块
  let out = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[^>]*>/gi, '');

  // 逐个标签过滤
  out = out.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^>]*)?)\/?>/g, (m, slash, tag, attrs) => {
    const t = tag.toLowerCase();
    if (!ALLOWED_TAGS.has(t)) return '';
    if (slash) return `</${t}>`;
    // 属性过滤
    let safeAttrs = '';
    if (attrs) {
      const re = /([a-zA-Z][a-zA-Z0-9:-]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
      let a;
      while ((a = re.exec(attrs)) !== null) {
        const name = a[1];
        if (!ALLOWED_ATTR.has(name.toLowerCase())) continue;
        const val = a[3] ?? a[4] ?? a[5] ?? '';
        // href 只允许 http/https/相对
        if (name === 'href' && !/^(https?:|#|\/|\.)/i.test(val)) continue;
        // src 只允许图片白名单（防 javascript: / data:text/html 等 XSS）
        if (name.toLowerCase() === 'src' && !isSafeSrc(val)) continue;
        // style 里禁止表达式注入
        if (name.toLowerCase() === 'style' && /expression|behavior|javascript:|url\s*\(/i.test(val)) continue;
        safeAttrs += ` ${name}="${val.replace(/"/g, '&quot;')}"`;
      }
    }
    return `<${t}${safeAttrs}>`;
  });
  return out;
}
/** HTML 转义（用于公式渲染失败时回退） */
function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 用 KaTeX 渲染一段 TeX；失败时回退成行内代码 */
function renderTex(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
      output: 'htmlAndMathml',
    });
  } catch {
    return `<code>${escapeHtml(tex)}</code>`;
  }
}

/** 常见 LaTeX 命令 → 用于识别「没有 $ 包裹」的裸公式 */
const TEX_CMD = /\\(?:frac|dfrac|tfrac|sqrt|sum|prod|int|le|leq|ge|geq|ne|neq|approx|times|div|cdot|pm|mp|infty|alpha|beta|gamma|delta|theta|lambda|mu|pi|sigma|omega|phi|to|rightarrow|leftarrow|Rightarrow|forall|exists|in|notin|subset|cup|cap|log|ln|exp|sin|cos|tan|max|min|lfloor|rfloor|lceil|rceil|begin|end|text|mathrm|mathbf|overline|underline|vec|hat|bar|cdots|ldots|dots|quad|qquad|bmod|pmod)\b/;

/**
 * 把文本里的数学公式替换成 KaTeX 输出。
 * 支持四种写法：
 *   $$...$$  / $...$      标准
 *   \(...\)  / \[...\]    标准
 *   裸 LaTeX            例如 BMI = \frac{m}{h^2}、n \le 10^9
 * 代码块与行内代码会被保护，不会误伤。
/**
 * 把文本里的数学公式替换成 KaTeX 输出。
 * 支持四种写法：
 *   $$...$$  / $...$      标准
 *   \(...\)  / \[...\]    标准
 *   裸 LaTeX            例如 BMI = \frac{m}{h^2}、n \le 10^9
 * 代码块与行内代码会被保护，不会误伤。
 *
 * 关键：KaTeX 输出本身含有大量 \ 和标签，绝不能再被后续步骤解析，
 * 所以每渲染一段就塞进槽位，用占位符代替。
 */
function replaceMath(src: string): string {
  // 历史数据里的 `\frac` 等写法在普通模板字符串中被 JS 转义成了控制字符，
  // 这里按常见映射还原，避免公式整段失效。
  const ctrlMap: Record<string, string> = {
    '\u000C': '\\f', // \frac \forall
    '\u0008': '\\b', // \begin \beta
    '\u0007': '\\a', // \approx
    '\u000B': '\\v', // \vec
    '\u000D': '\\r', // \rightarrow
    '\u0009': '\\t', // \theta \times
    '\u0000': '',
  };
  // eslint-disable-next-line no-control-regex
  src = String(src).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, (ch) => ctrlMap[ch] ?? '');

  const slots: string[] = [];
  const stash = (s: string) => {
    slots.push(s);
    return `\u0000C${slots.length - 1}\u0000`;
  };
  const tex = (s: string, display: boolean) => stash(renderTex(s, display));

  // 先保护代码块与行内代码
  let out = String(src)
    .replace(/```[\s\S]*?```/g, (m) => stash(m))
    .replace(/`[^`\n]*`/g, (m) => stash(m));

  // ---- 1. 显式包裹 ----
  out = out
    .replace(/\$\$([\s\S]+?)\$\$/g, (_m, b) => `\n${tex(String(b).trim(), true)}\n`)
    .replace(/\\\[([\s\S]+?)\\\]/g, (_m, b) => `\n${tex(String(b).trim(), true)}\n`)
    .replace(/\$([^$\n]+?)\$/g, (_m, b) => tex(String(b).trim(), false))
    .replace(/\\\(([\s\S]+?)\\\)/g, (_m, b) => tex(String(b).trim(), false));

  // ---- 2. 裸 LaTeX：整行只有公式 ----
  out = out.split('\n').map((line) => {
    const t = line.trim();
    if (!t) return line;
    // 已有占位符 / 表格 / 列表 / 标题不动
    if (t.includes('\u0000C') || /^[|>#*]|^\d+\.|^-\s/.test(t)) return line;
    if (TEX_CMD.test(t) && !/[。！？；]$/.test(t) && !/[\u4e00-\u9fa5]/.test(t)) {
      return `\n${tex(t, true)}\n`;
    }
    return line;
  }).join('\n');

  // ---- 3. 裸 LaTeX：行内片段（如「0 < m \le 300」） ----
  out = out.split('\n').map((line) => (
    line.includes('\u0000C') ? line : splitByTexFragments(line, tex)
  )).join('\n');

  // 还原
  return out.replace(/\u0000C(\d+)\u0000/g, (_m, i) => slots[Number(i)] ?? '');
}

/**
 * 找出句子里含裸 LaTeX 的片段并渲染成 KaTeX。
 * 逐字符扫描：从出现反斜杠命令的位置扩展，直到遇到中文标点/句末/行尾。
 */
function splitByTexFragments(
  line: string,
  tex: (s: string, display: boolean) => string,
): string {
  const ENDERS = '，。；！？、）】》”"，,;)]';
  let out = '';
  let i = 0;
  while (i < line.length) {
    const bs = line.indexOf('\\', i);
    if (bs < 0) { out += line.slice(i); break; }

    const rest = line.slice(bs);
    if (!TEX_CMD.test(rest.slice(0, 24))) {
      out += line.slice(i, bs + 1);
      i = bs + 1;
      continue;
    }

    // 向前扩展：吃掉紧邻的变量名/数字/运算符（但不越过中文）
    let s = bs;
    while (s > i) {
      const ch = line[s - 1];
      if (/[\u4e00-\u9fa5]/.test(ch)) break;
      if (/[A-Za-z0-9_{}^+\-*/=<>().,\s]/.test(ch)) s--;
      else break;
    }

    // 向后扩展：跟踪花括号层级
    let e = bs + 1;
    let depth = 0;
    while (e < line.length) {
      const ch = line[e];
      if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth < 0) break; }
      if (depth === 0) {
        if (ENDERS.includes(ch)) break;
        // 遇到中文也停（公式里不会出现中文）
        if (/[\u4e00-\u9fa5]/.test(ch)) break;
      }
      e++;
    }

    const frag = line.slice(s, e).trim();
    if (frag && TEX_CMD.test(frag) && frag.length <= 140) {
      out += line.slice(i, s);
      out += tex(frag, false);
      i = e;
    } else {
      out += line.slice(i, bs + 1);
      i = bs + 1;
    }
  }
  return out;
}

marked.setOptions({
  gfm: true,
  breaks: true,
});

/**
 * 代码块高亮：用 highlight.js 处理，并加上语言标签。
 * 返回带 .hl-block 外壳的 HTML，便于 CSS 加标题栏。
 */
function highlightCode(code: string, rawLang: string): string {
  const langKey = String(rawLang || '').toLowerCase().trim();
  const lang = LANG_ALIAS[langKey] || langKey || 'plaintext';
  let body: string;
  let detected = lang;

  try {
    if (hljs.getLanguage(lang)) {
      body = hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
    } else {
      // 未知语言：自动检测
      const auto = hljs.highlightAuto(code);
      body = auto.value;
      detected = auto.language || 'plaintext';
    }
  } catch {
    body = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    detected = 'plaintext';
  }

  const label = rawLang || (detected === 'plaintext' ? 'code' : detected);
  // 用 data 属性存原始代码，供复制按钮读取
  const encoded = encodeURIComponent(code);
  return `<div class="hl-block" data-code="${encoded}">`
    + `<div class="hl-head"><span class="hl-lang">${escapeHtml(String(label))}</span>`
    + `<button class="hl-copy" type="button" data-copy="${encoded}">复制</button></div>`
    + `<pre class="hl-pre"><code class="hljs language-${escapeHtml(detected)}">${body}</code></pre>`
    + `</div>`;
}

// 覆盖 marked 默认的 code 渲染
// marked 14 传对象 {text, lang}；老版本传 (code, infostring)，这里都兼容
marked.use({
  renderer: {
    code(token: any, infostring?: string) {
      const isObj = token && typeof token === 'object';
      const text = isObj ? String(token.text ?? '') : String(token ?? '');
      const lang = isObj ? String(token.lang ?? '') : String(infostring ?? '');
      return highlightCode(text, lang);
    },
  } as any,
});

export default function Markdown({ text, theme, compact }: Props) {
  const html = useMemo(() => {
    if (!text) return '';
    try {
      const prepped = replaceMath(text);
      const raw = marked.parse(prepped, { async: false }) as string;
      return sanitize(raw);
    } catch {
      return sanitize(String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
    }
  }, [text]);

  const css = useMemo(() => markdownCss(theme, compact), [theme, compact]);

  return (
    <>
      <style>{css}</style>
      <div
        className="md-body"
        style={{ fontSize: compact ? 13 : 13.5, lineHeight: 1.85, color: theme.text }}
        onClick={(e) => {
          const btn = (e.target as HTMLElement).closest('.hl-copy') as HTMLElement | null;
          if (!btn) return;
          const code = decodeURIComponent(btn.getAttribute('data-copy') || '');
          try {
            navigator.clipboard.writeText(code).then(() => {
              const old = btn.textContent || '复制';
              btn.textContent = '已复制';
              setTimeout(() => { btn.textContent = old; }, 1200);
            }).catch(() => { /* 忽略 */ });
          } catch { /* 忽略 */ }
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </>
  );
}

function markdownCss(theme: Theme, compact?: boolean): string {
  return `
.md-body > *:first-child { margin-top: 0; }
.md-body > *:last-child { margin-bottom: 0; }
.md-body p { margin: ${compact ? '0 0 8px' : '0 0 12px'}; }
.md-body h1, .md-body h2, .md-body h3, .md-body h4 {
  margin: ${compact ? '14px 0 7px' : '22px 0 10px'};
  font-weight: 700; line-height: 1.4;
  color: ${theme.accent};
}
.md-body h1 { font-size: ${compact ? '16px' : '19px'}; }
.md-body h2 { font-size: ${compact ? '15px' : '17px'}; }
.md-body h3 { font-size: ${compact ? '14px' : '15px'}; }
.md-body h4 { font-size: 13px; color: ${theme.text}; }
.md-body strong { color: ${theme.accent2}; font-weight: 700; }
.md-body em { color: ${theme.muted}; font-style: italic; }
.md-body code {
  background: ${theme.code.bg};
  border: 1px solid ${theme.border};
  border-radius: 4px;
  padding: 1px 6px;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.9em;
  color: ${theme.code.string};
}
/* ---- 代码块（highlight.js）---- */
.md-body .hl-block {
  background: ${theme.code.bg};
  border: 1px solid ${theme.border};
  border-radius: 9px;
  overflow: hidden;
  margin: ${compact ? '8px 0' : '12px 0'};
}
.md-body .hl-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  background: ${theme.accent}0d;
  border-bottom: 1px solid ${theme.border};
  font-size: 10.5px;
}
.md-body .hl-lang {
  color: ${theme.accent};
  font-family: 'JetBrains Mono', Consolas, monospace;
  letter-spacing: 0.5px;
  text-transform: lowercase;
}
.md-body .hl-copy {
  margin-left: auto;
  background: transparent;
  border: 1px solid ${theme.border};
  color: ${theme.muted};
  border-radius: 5px;
  padding: 1px 8px;
  font: inherit;
  font-size: 10px;
  cursor: pointer;
  transition: all .13s;
}
.md-body .hl-copy:hover {
  border-color: ${theme.accent};
  color: ${theme.accent};
  background: ${theme.accent}14;
}
.md-body .hl-pre {
  margin: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  padding: 11px 14px !important;
}
.md-body .hl-pre code {
  background: transparent !important;
  border: 0 !important;
  padding: 0 !important;
  font-size: 12.3px;
  line-height: 1.7;
  color: ${theme.code.plain};
}
/* highlight.js token 配色，跟随主题 */
.md-body .hljs-keyword,
.md-body .hljs-selector-tag,
.md-body .hljs-built_in { color: ${theme.code.keyword}; font-weight: 600; }
.md-body .hljs-string,
.md-body .hljs-attr { color: ${theme.code.string}; }
.md-body .hljs-comment,
.md-body .hljs-quote { color: ${theme.code.comment}; font-style: italic; }
.md-body .hljs-number,
.md-body .hljs-literal { color: ${theme.code.number}; }
.md-body .hljs-title,
.md-body .hljs-function,
.md-body .hljs-title.function_ { color: ${theme.code.func}; }
.md-body .hljs-type,
.md-body .hljs-class .hljs-title { color: ${theme.code.func}; }
.md-body .hljs-variable,
.md-body .hljs-name { color: ${theme.code.plain}; }
.md-body .hljs-meta,
.md-body .hljs-preprocessor { color: ${theme.accent2}; }
.md-body .hljs-params { color: ${theme.code.plain}; }
.md-body .hljs-symbol,
.md-body .hljs-bullet { color: ${theme.code.number}; }
.md-body .hljs-addition { color: #22c55e; }
.md-body .hljs-deletion { color: #ef4444; }
/* ---- 图片 ---- */
.md-body img {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  border: 1px solid ${theme.border};
  background: ${theme.code.bg};
  display: block;
  margin: ${compact ? '8px 0' : '12px 0'};
}
/* 行内小图（例如公式旁的小图标） */
.md-body p > img:only-child {
  margin-left: auto;
  margin-right: auto;
}
.md-body figure { margin: ${compact ? '8px 0' : '12px 0'}; }
.md-body figcaption {
  font-size: 11.5px;
  color: ${theme.muted};
  text-align: center;
  margin-top: 5px;
}
/* 图片加载失败的占位 */
.md-body img:not([src]), .md-body img[src=""] {
  min-height: 40px;
  border-style: dashed;
}
.md-body pre {
  background: ${theme.code.bg};
  border: 1px solid ${theme.border};
  border-radius: 8px;
  padding: 12px 14px;
  overflow-x: auto;
  margin: ${compact ? '8px 0' : '12px 0'};
}
.md-body pre code {
  background: transparent; border: 0; padding: 0;
  color: ${theme.text}; font-size: 12.5px; line-height: 1.7;
}
.md-body ul, .md-body ol {
  margin: ${compact ? '6px 0' : '10px 0'};
  padding-left: 22px;
}
.md-body li { margin: 3px 0; }
.md-body blockquote {
  margin: ${compact ? '8px 0' : '12px 0'};
  padding: 6px 14px;
  border-left: 3px solid ${theme.accent};
  background: ${theme.accent}0d;
  color: ${theme.muted};
  border-radius: 0 6px 6px 0;
}
.md-body table {
  border-collapse: collapse;
  margin: ${compact ? '8px 0' : '12px 0'};
  font-size: 12.5px;
  width: auto;
}
.md-body th, .md-body td {
  border: 1px solid ${theme.border};
  padding: 6px 12px;
  text-align: left;
}
.md-body th { background: ${theme.accent}14; color: ${theme.accent}; font-weight: 600; }
.md-body hr {
  border: 0; border-top: 1px solid ${theme.border};
  margin: ${compact ? '12px 0' : '18px 0'};
}
.md-body a { color: ${theme.accent2}; text-decoration: underline; }
/* 数学公式：衬线字体（Times / Cambria Math 风格），区别于界面默认无衬线体 */
/* KaTeX 数学公式：跟随主题 */
.md-body .katex { font-size: 1.04em; color: ${theme.text}; }
.md-body .katex-display {
  margin: 14px 0;
  overflow-x: auto;
  overflow-y: hidden;
  padding: 4px 0;
}
.md-body .katex-display > .katex { display: block; text-align: center; }
/* 公式里的运算符/分式线跟随主题色，避免深色主题下偏灰 */
.md-body .katex .mord,
.md-body .katex .mbin,
.md-body .katex .mrel,
.md-body .katex .mopen,
.md-body .katex .mclose,
.md-body .katex .mpunct,
.md-body .katex .minner { color: ${theme.text}; }
.md-body .katex .frac-line { border-bottom-color: ${theme.text}; }
.md-body .katex .sqrt > .sqrt-line { border-top-color: ${theme.text}; }
/* 行内公式不撑高行距 */
.md-body .katex .base { vertical-align: baseline; }
/* 兼容旧版公式 span（若历史数据里有） */
.md-body .math-inline,
.md-body .math-block {
  font-family: 'Cambria Math', 'Latin Modern Math', 'STIX Two Math', 'Times New Roman', Georgia, serif;
  font-style: italic;
}

.md-body a:hover { color: ${theme.accent}; }
`;
}
