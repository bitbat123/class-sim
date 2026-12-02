// 类型系统：描述每个值的「类型」。
// 数字分 int 与 double 两类；struct / STL 是结构化类型。

export const T_INT = { k: 'int' };
export const T_DBL = { k: 'double' };
export const T_BOOL = { k: 'bool' };
export const T_VOID = { k: 'void' };
export const T_STR = { k: 'string' };
export const T_PAIR = { k: 'pair' };

export const tStruct = (name) => ({ k: 'struct', name });
export const tVector = (of) => ({ k: 'vector', of });
export const tMap = (key, val) => ({ k: 'map', key, val });
export const tQueue = (of) => ({ k: 'queue', of });
export const tStack = (of) => ({ k: 'stack', of });

export function typeName(t) {
  if (!t) return '?';
  switch (t.k) {
    case 'struct': return t.name;
    case 'vector': return `vector<${typeName(t.of)}>`;
    case 'map': return `map<${typeName(t.key)}, ${typeName(t.val)}>`;
    case 'queue': return `queue<${typeName(t.of)}>`;
    case 'stack': return `stack<${typeName(t.of)}>`;
    case 'auto': return 'auto';
    case 'iterator': return 'iterator';
    default: return t.k;
  }
}

export function sameType(a, b) {
  if (!a || !b) return false;
  if (a.k !== b.k) return false;
  if (a.k === 'struct') return a.name === b.name;
  if (a.k === 'vector' || a.k === 'queue' || a.k === 'stack') return sameType(a.of, b.of);
  if (a.k === 'map') return sameType(a.key, b.key) && sameType(a.val, b.val);
  return true;
}

/** 参数签名比较：只看类型不看名字，用于函数重载判定 */
export function sameParams(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (typeName(a[i].type) !== typeName(b[i].type)) return false;
  }
  return true;
}
