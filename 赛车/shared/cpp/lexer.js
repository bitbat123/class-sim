// 词法分析：把源码拆成 token。
// 相比初版增加了：字符字面量、浮点数、0x/0b/0 进制、数字分隔符、整数/浮点后缀、A::B 整体标识符。
import { DialectError } from './errors.js';
import { Dbl } from './values.js';

export const INT_TYPES = new Set([
  'int', 'long', 'short', 'char', 'unsigned', 'signed', 'size_t', 'long long',
  'int64_t', 'uint32_t', 'int32_t', 'uint8_t',
]);
export const FLOAT_TYPES = new Set(['double', 'float', 'long double']);
export const STL_TYPES = new Set(['vector', 'map', 'queue', 'stack']);

export const KEYWORDS = new Set([
  ...INT_TYPES, ...FLOAT_TYPES, ...STL_TYPES,
  'bool', 'void', 'pair', 'string', 'auto', 'const', 'constexpr',
  'struct', 'class', 'enum', 'public', 'private', 'protected',
  'if', 'else', 'while', 'do', 'for', 'switch', 'case', 'default',
  'break', 'continue', 'return', 'true', 'false', 'cout', 'endl',
]);

const OPS3 = ['<<=', '>>='];
const OPS2 = [
  '<=', '>=', '==', '!=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '<<', '>>', '++', '--',
  '&=', '|=', '^=', '->', '::',
];
const OPS1 = '+-*/%<>=!(){}[];,.&|^~?:';

const MAX_STRING = 4000;

/**
 * @param {string} src
 * @param {string} header 该游戏唯一允许的头文件名（如 bomb.h）
 * @param {Map} defines  宏表，会被就地填充
 * @param {function} err 构造错误的工厂 (msg, line) => Error
 */
export function lex(src, header, defines, err) {
  const HEADER_RE = new RegExp(`^#\\s*include\\s*<\\s*${header.replace('.', '\\.')}\\s*>$`);
  const toks = [];
  const n = src.length;
  let i = 0;
  let line = 1;
  let sawInclude = false;
  const push = (t, v) => toks.push({ t, v, line });
  const isIdStart = (c) => /[A-Za-z_]/.test(c);
  const isIdChar = (c) => /[A-Za-z0-9_]/.test(c);

  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }

    // 行注释
    if (c === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }
    // 块注释
    if (c === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') line++;
        i++;
      }
      if (i >= n) throw err('块注释没有结束（缺少 */）', line);
      i += 2;
      continue;
    }
    // 预处理指令
    if (c === '#') {
      let end = src.indexOf('\n', i);
      if (end < 0) end = n;
      const directive = src.slice(i, end).trim();
      if (HEADER_RE.test(directive)) {
        sawInclude = true;
      } else if (/^#\s*define\s+[A-Za-z_]\w*\s+.+$/.test(directive)) {
        const m = directive.match(/^#\s*define\s+([A-Za-z_]\w*)\s+(.+)$/);
        defines.set(m[1], m[2].trim());
      } else if (/^#\s*define\s+[A-Za-z_]\w*$/.test(directive)) {
        const m = directive.match(/^#\s*define\s+([A-Za-z_]\w*)$/);
        defines.set(m[1], '1');
      } else {
        throw err(`只允许 #include<${header}> 和 #define，不要引入其他头文件`, line);
      }
      i = end;
      continue;
    }
    // 字符串
    if (c === '"') {
      let j = i + 1;
      let out = '';
      while (j < n && src[j] !== '"') {
        if (src[j] === '\\') {
          const e = src[j + 1];
          out += e === 'n' ? '\n' : e === 't' ? '\t' : e === 'r' ? '\r'
            : e === '0' ? '\0' : e === '"' ? '"' : e === '\\' ? '\\' : e;
          j += 2;
          continue;
        }
        if (src[j] === '\n') throw err('字符串不能跨行', line);
        out += src[j];
        j++;
      }
      if (j >= n) throw err('字符串没有结束（缺少引号）', line);
      if (out.length > MAX_STRING) throw err('字符串太长', line);
      push('str', out);
      i = j + 1;
      continue;
    }
    // 字符字面量
    if (c === "'") {
      let j = i + 1;
      let ch;
      if (j >= n) throw err('字符字面量没有结束（缺少引号）', line);
      if (src[j] === '\\') {
        const e = src[j + 1];
        const ESC = { n: 10, t: 9, r: 13, '0': 0, '\\': 92, "'": 39, '"': 34 };
        if (e === 'x') {
          const m = src.slice(j + 2).match(/^[0-9a-fA-F]{1,2}/);
          if (!m) throw err('\\x 后面要跟十六进制数', line);
          ch = parseInt(m[0], 16);
          j += 2 + m[0].length;
        } else if (e === 'u' || e === 'U') {
          const len = e === 'u' ? 4 : 8;
          const hex = src.slice(j + 2, j + 2 + len);
          if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length !== len) {
            throw err(`\\${e} 后面要跟 ${len} 位十六进制数`, line);
          }
          ch = parseInt(hex, 16);
          j += 2 + len;
        } else if (e in ESC) {
          ch = ESC[e];
          j += 2;
        } else {
          throw err(`不支持的转义 \\${e}`, line);
        }
      } else {
        ch = src.charCodeAt(j);
        j += 1;
      }
      if (src[j] !== "'") throw err('字符字面量只能有一个字符', line);
      push('num', ch);
      i = j + 1;
      continue;
    }
    // 标识符 / 关键字（A::B 合成一个 token）
    if (isIdStart(c)) {
      let j = i;
      while (j < n && isIdChar(src[j])) j++;
      let word = src.slice(i, j);
      if (defines.has(word)) word = defines.get(word);
      while (src.startsWith('::', j)) {
        const m0 = j + 2;
        let k = m0;
        while (k < n && isIdChar(src[k])) k++;
        if (k === m0) break;
        word = `${word}::${src.slice(m0, k)}`;
        j = k;
      }
      if (KEYWORDS.has(word)) push('kw', word);
      else push('id', word);
      i = j;
      continue;
    }
    // 数字：整数 / 浮点 / 各进制
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i;
      let isFloat = false;
      let value;
      if (c === '0' && (src[i + 1] === 'x' || src[i + 1] === 'X')) {
        j = i + 2;
        while (j < n && /[0-9a-fA-F]/.test(src[j])) j++;
        if (j === i + 2) throw err('0x 后面要跟十六进制数字', line);
        value = parseInt(src.slice(i + 2, j), 16);
      } else if (c === '0' && (src[i + 1] === 'b' || src[i + 1] === 'B')) {
        j = i + 2;
        while (j < n && /[01]/.test(src[j])) j++;
        if (j === i + 2) throw err('0b 后面要跟二进制数字', line);
        value = parseInt(src.slice(i + 2, j), 2);
      } else if (c === '0' && /[0-7]/.test(src[i + 1] || '')) {
        j = i + 1;
        while (j < n && /[0-7]/.test(src[j])) j++;
        value = parseInt(src.slice(i, j), 8);
      } else {
        while (j < n && /[0-9]/.test(src[j])) j++;
        while (j + 1 < n && src[j] === "'" && /[0-9]/.test(src[j + 1])) {
          j += 1;
          while (j < n && /[0-9]/.test(src[j])) j++;
        }
        if (src[j] === '.' && /[0-9]/.test(src[j + 1] || '')) {
          isFloat = true;
          j++;
          while (j < n && /[0-9]/.test(src[j])) j++;
        } else if (src[j] === '.' && !isIdStart(src[j + 1] || '') && src[j + 1] !== '.') {
          isFloat = true;
          j++;
        }
        const raw = src.slice(i, j).replace(/'/g, '');
        if (src[j] === 'e' || src[j] === 'E') {
          let k = j + 1;
          if (src[k] === '+' || src[k] === '-') k++;
          if (/[0-9]/.test(src[k] || '')) {
            isFloat = true;
            k++;
            while (k < n && /[0-9]/.test(src[k])) k++;
            j = k;
          }
        }
        const text = src.slice(i, j).replace(/'/g, '');
        value = isFloat ? parseFloat(text) : parseInt(raw, 10);
      }
      // 后缀
      while (j < n && /[uUlLfF]/.test(src[j])) {
        if (/[fF]/.test(src[j])) isFloat = true;
        j++;
      }
      push('num', isFloat ? new Dbl(value) : value);
      i = j;
      continue;
    }

    const three = src.slice(i, i + 3);
    if (OPS3.includes(three)) { push('op', three); i += 3; continue; }
    const two = src.slice(i, i + 2);
    if (OPS2.includes(two)) { push('op', two); i += 2; continue; }
    if (OPS1.includes(c)) { push('op', c); i++; continue; }
    throw err(`无法识别的字符 "${c}"`, line);
  }

  if (!sawInclude) throw err(`第一行必须写 #include<${header}>`, 1);
  push('eof', null);
  return toks;
}
