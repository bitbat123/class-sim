// AI 对话页 Markdown 渲染
// marked 解析 + KaTeX 数学公式 + highlight.js 代码高亮 + 安全 HTML 过滤
// （和 OJ 的 Markdown 渲染同一套方案）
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
const LANG_ALIAS = {
  'c++': 'cpp', cxx: 'cpp', cc: 'cpp', hpp: 'cpp',
  py: 'python', python3: 'python',
  js: 'javascript', ts: 'typescript',
  sh: 'bash', shell: 'bash', console: 'bash',
  text: 'plaintext', txt: 'plaintext', '': 'plaintext',
};

// 只允许安全标签
const ALLOWED_TAGS = new Set([
  'p', 'br', 'strong', 'em', 'del', 'code', 'pre', 'blockquote',
  'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'a', 'span',
  // 图片
  'img', 'figure', 'figcaption',
  // 代码块外壳 / 复制按钮
  'div', 'button',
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
  // 代码块复制按钮
  'type', 'data-code', 'data-copy',
  // KaTeX / MathML 属性
  'xmlns', 'display', 'encoding', 'mathvariant', 'stretchy', 'fence',
  'separator', 'lspace', 'rspace', 'viewbox', 'd',
  'fill', 'stroke', 'stroke-width', 'x1', 'y1', 'x2', 'y2', 'preserveaspectratio',
]);

/** src 白名单：只允许 https、站内相对路径、以及我们上传的 base64 图片 */
function isSafeSrc(v) {
  const s = String(v || '').trim();
  if (/^https?:\/\//i.test(s)) return true;
  if (/^\/(?!\/)/.test(s)) return true;              // /xxx
  if (/^\.{1,2}\//.test(s)) return true;             // ./xxx ../xxx
  // base64 图片（上传功能产生）
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(s)) return true;
  return false;
}

/** 极简 HTML 清洗：白名单标签 + 属性，去掉 script/style/on* 事件 */
function sanitize(html) {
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
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 用 KaTeX 渲染一段 TeX；失败时回退成行内代码 */
function renderTex(tex, displayMode) {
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
 * 支持：
 *   $$...$$  / $...$      标准
 *   \(...\)  / \[...\]    标准
 *   裸 LaTeX            例如 BMI = \frac{m}{h^2}、n \le 10^9
 * 代码块与行内代码会被保护，不会误伤。
 *
 * 关键：KaTeX 输出本身含有大量 \ 和标签，绝不能再被后续步骤解析，
 * 所以每渲染一段就塞进槽位，用占位符代替。
 */
function replaceMath(src) {
  // 历史数据里的 `\frac` 等写法在普通模板字符串中被 JS 转义成了控制字符，
  // 这里按常见映射还原，避免公式整段失效。
  const ctrlMap = {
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

  const slots = [];
  const stash = (s) => {
    slots.push(s);
    return `\u0000C${slots.length - 1}\u0000`;
  };
  const tex = (s, display) => stash(renderTex(s, display));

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
function splitByTexFragments(line, tex) {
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
function highlightCode(code, rawLang) {
  const langKey = String(rawLang || '').toLowerCase().trim();
  const lang = LANG_ALIAS[langKey] || langKey || 'plaintext';
  let body;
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
    code(token, infostring) {
      const isObj = token && typeof token === 'object';
      const text = isObj ? String(token.text ?? '') : String(token ?? '');
      const lang = isObj ? String(token.lang ?? '') : String(infostring ?? '');
      return highlightCode(text, lang);
    },
  },
});

/** 渲染 Markdown 并消毒，避免 XSS。返回可直接塞进 dangerouslySetInnerHTML 的 HTML。 */
export function renderMarkdown(text) {
  if (!text) return '';
  try {
    const prepped = replaceMath(text);
    const raw = marked.parse(prepped, { async: false });
    return sanitize(raw);
  } catch {
    return sanitize(escapeHtml(String(text)));
  }
}
