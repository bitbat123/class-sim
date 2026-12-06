// Markdown 渲染：题目描述、题解、讨论
// 用 marked 解析，自己做了安全的 HTML 过滤（不引 DOMPurify，省体积）
import { useMemo } from 'react';
import { marked } from 'marked';
import type { Theme } from '../themes';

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
]);
const ALLOWED_ATTR = new Set(['href', 'title', 'class']);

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
      const re = /([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
      let a;
      while ((a = re.exec(attrs)) !== null) {
        const name = a[1].toLowerCase();
        if (!ALLOWED_ATTR.has(name)) continue;
        const val = a[3] ?? a[4] ?? a[5] ?? '';
        // href 只允许 http/https/相对
        if (name === 'href' && !/^(https?:|#|\/|\.)/i.test(val)) continue;
        safeAttrs += ` ${name}="${val.replace(/"/g, '&quot;')}"`;
      }
    }
    return `<${t}${safeAttrs}>`;
  });
  return out;
}

/** HTML 转义（用于公式等需要原样显示的文本） */
function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
marked.setOptions({
  gfm: true,
  breaks: true,
});

export default function Markdown({ text, theme, compact }: Props) {
  const html = useMemo(() => {
    if (!text) return '';
    try {
      // 先把数学公式包成 span，避免被 Markdown 当普通文本处理
      const prepped = text
        .replace(/\$\$([\s\S]+?)\$\$/g, (_m, body) => `\n<span class="math-block">${escapeHtml(String(body).trim())}</span>\n`)
        .replace(/\$([^$\n]+?)\$/g, (_m, body) => `<span class="math-inline">${escapeHtml(String(body).trim())}</span>`);
      const raw = marked.parse(prepped, { async: false }) as string;
      return sanitize(raw);
    } catch {
      // 解析失败就按纯文本显示
      return sanitize(text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
    }
  }, [text]);

  const css = useMemo(() => markdownCss(theme, compact), [theme, compact]);

  return (
    <>
      <style>{css}</style>
      <div
        className="md-body"
        style={{ fontSize: compact ? 13 : 13.5, lineHeight: 1.85, color: theme.text }}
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
.md-body .math-inline,
.md-body .math-block,
.md-body .katex,
.md-body mjx-container,
.md-body math {
  font-family: 'Cambria Math', 'Latin Modern Math', 'STIX Two Math', 'Times New Roman', Georgia, serif !important;
  font-style: italic;
  letter-spacing: 0.02em;
}
.md-body .math-block {
  display: block;
  text-align: center;
  margin: 14px 0;
  font-size: 1.12em;
}
.md-body a:hover { color: ${theme.accent}; }
`;
}
