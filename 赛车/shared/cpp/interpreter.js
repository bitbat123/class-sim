// 解释执行：AST → 实际行为。
// 值用 JS 原生 number / boolean / string，加上 Dbl / Pair / Obj / Vec / MapC / QueueC / StackC。
import {
  T_INT, T_DBL, T_BOOL, T_VOID, T_STR, T_PAIR,
  tStruct, tVector, tMap, tQueue, tStack, typeName,
} from './types.js';
import { Dbl, Pair, Obj, Vec, MapC, QueueC, StackC, Ref, Iter } from './values.js';

const STEP_LIMIT = 400000;
const RECURSION_LIMIT = 200;
const MAX_CONSOLE_LINES = 200;
const MAX_ARRAY = 10000;

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** int / double / bool 都归成数字；其它返回 null */
function numOf(v) {
  if (typeof v === 'number') return v;
  if (v instanceof Dbl) return v.v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return null;
}

export class Interpreter {
  /**
   * @param {object} ast parseProgram 的返回值
   * @param {function} err 错误工厂 (msg, line) => Error
   * @param {number} timeLimitMs 单次调用时限
   */
  constructor(ast, err, timeLimitMs) {
    this.ast = ast;
    this.err = err;
    this.timeLimitMs = timeLimitMs;
    this.globals = new Map();
    this.inited = false;
    this.env = [];
    this.host = null;
    this.depth = 0;
    this.steps = 0;
    this.deadline = 0;
    this.out = [];
    this.self = null;
  }

  fail(msg, line) { throw this.err(msg, line); }

  budget(line) {
    this.steps++;
    if ((this.steps & 127) === 0 && now() > this.deadline) {
      this.fail(`运行超时（单次最多 ${this.timeLimitMs}ms），检查是不是有死循环`, line);
    }
    if (this.steps > STEP_LIMIT) this.fail('单次运行步数过多，可能是死循环', line);
  }

  // ---------------- 类型转换 ----------------
  typeOf(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'number') return 'int';
    if (typeof v === 'boolean') return 'bool';
    if (typeof v === 'string') return 'string';
    if (v instanceof Dbl) return 'double';
    if (v instanceof Pair) return 'pair';
    if (v instanceof Obj) return v.decl.name;
    if (v instanceof Vec) return `vector<${typeName(v.elem)}>`;
    if (v instanceof QueueC) return `queue<${typeName(v.elem)}>`;
    if (v instanceof StackC) return `stack<${typeName(v.elem)}>`;
    if (v instanceof MapC) return `map<${typeName(v.key)}, ${typeName(v.val)}>`;
    if (v instanceof Iter) return 'iterator';
    return 'unknown';
  }

  coerce(t, v, line) {
    if (v instanceof Ref) v = v.slot.value;
    switch (t.k) {
      case 'int':
        if (typeof v === 'number') return Math.trunc(v);
        if (v instanceof Dbl) return Math.trunc(v.v);
        if (typeof v === 'boolean') return v ? 1 : 0;
        if (typeof v === 'string' && v.length === 1) return v.charCodeAt(0);
        this.fail(`类型错误：这里需要 ${typeName(t)}，但拿到的是 ${this.typeOf(v)}`, line);
        return 0;
      case 'double':
        if (v instanceof Dbl) return v;
        if (typeof v === 'number') return new Dbl(v);
        if (typeof v === 'boolean') return new Dbl(v ? 1 : 0);
        this.fail(`类型错误：这里需要 double，但拿到的是 ${this.typeOf(v)}`, line);
        return new Dbl(0);
      case 'bool':
        if (typeof v === 'boolean') return v;
        if (typeof v === 'number') return v !== 0;
        if (v instanceof Dbl) return v.v !== 0;
        this.fail(`类型错误：这里需要 bool，但拿到的是 ${this.typeOf(v)}`, line);
        return false;
      case 'string':
        if (typeof v === 'string') return v;
        this.fail(`类型错误：这里需要 string，但拿到的是 ${this.typeOf(v)}`, line);
        return '';
      case 'pair':
        if (v instanceof Pair) return v;
        this.fail(`类型错误：这里需要 pair，但拿到的是 ${this.typeOf(v)}`, line);
        return null;
      case 'iterator':
        if (v instanceof Iter) return v;
        this.fail('类型错误：这里需要迭代器', line);
        return null;
      case 'void':
        return undefined;
      case 'struct': {
        if (v instanceof Obj) {
          if (v.decl.name !== t.name) this.fail(`类型错误：需要 ${t.name}，拿到的是 ${v.decl.name}`, line);
          return v;
        }
        if (v === null || v === undefined) return this.newObj(t, [], line);
        this.fail(`类型错误：这里需要 ${t.name}，但拿到的是 ${this.typeOf(v)}`, line);
        return null;
      }
      case 'vector':
        if (v instanceof Vec) return v;
        this.fail(`类型错误：这里需要 ${typeName(t)}，但拿到的是 ${this.typeOf(v)}`, line);
        return null;
      case 'queue':
        if (v instanceof QueueC) return v;
        this.fail(`类型错误：这里需要 queue，但拿到的是 ${this.typeOf(v)}`, line);
        return null;
      case 'stack':
        if (v instanceof StackC) return v;
        this.fail(`类型错误：这里需要 stack，但拿到的是 ${this.typeOf(v)}`, line);
        return null;
      case 'map':
        if (v instanceof MapC) return v;
        this.fail(`类型错误：这里需要 map，但拿到的是 ${this.typeOf(v)}`, line);
        return null;
      default:
        this.fail(`类型错误：未知类型 ${typeName(t)}`, line);
        return v;
    }
  }

  defaultValue(t, line) {
    switch (t.k) {
      case 'int': return 0;
      case 'double': return new Dbl(0);
      case 'bool': return false;
      case 'string': return '';
      case 'pair': return new Pair(0, 0);
      case 'void': return undefined;
      case 'vector': return new Vec(t.of);
      case 'queue': return new QueueC(t.of);
      case 'stack': return new StackC(t.of);
      case 'map': return new MapC(t.key, t.val);
      case 'struct': return this.newObj(t, [], line);
      default:
        this.fail(`无法初始化类型 ${typeName(t)}`, line);
        return undefined;
    }
  }

  needNum(v, line) {
    const n = numOf(v);
    if (n === null) this.fail(`类型错误：这里需要数字，但拿到的是 ${this.typeOf(v)}`, line);
    return n;
  }

  needInt(v, line) {
    const n = numOf(v);
    if (n === null) this.fail(`类型错误：这里需要整数，但拿到的是 ${this.typeOf(v)}`, line);
    return Math.trunc(n);
  }

  truthy(v, line) {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    if (v instanceof Dbl) return v.v !== 0;
    this.fail(`条件必须是 bool / int / double，但拿到的是 ${this.typeOf(v)}`, line);
    return false;
  }

  // ---------------- 作用域 ----------------
  findVar(name, line) {
    for (let i = this.env.length - 1; i >= 0; i--) {
      const v = this.env[i].get(name);
      if (v) return v;
    }
    const g = this.globals.get(name);
    if (g) return g;
    // 成员函数里可以直接写字段名（等价于 this->字段）
    if (this.self) {
      const f = this.self.fields.get(name);
      if (f) return f;
    }
    this.fail(`没有定义名为 ${name} 的变量（检查拼写或作用域）`, line);
    return null;
  }

  // ---------------- struct ----------------
  newObj(t, argNodes, line) {
    const decl = this.ast.structs.get(t.name);
    if (!decl) this.fail(`未知的类型 ${t.name}`, line);
    const o = new Obj(decl);
    const savedEnv = this.env;
    const savedSelf = this.self;
    this.env = [new Map()];
    this.self = o;
    try {
      for (const f of decl.fields) {
        let v;
        if (f.init) v = this.coerce(f.type, this.eval(f.init), f.line);
        else v = this.defaultValue(f.type, f.line);
        o.fields.set(f.name, { type: f.type, value: v, isConst: f.isConst });
      }
      if (decl.ctors.length) {
        const args = argNodes.map((a) => this.eval(a));
        const fn = this.pickOverload(decl.ctors, args, line);
        if (fn) this.runFunction(fn, argNodes, o, line);
        else if (argNodes.length) {
          this.fail(`${decl.name} 没有匹配 ${argNodes.length} 个参数的构造函数`, line);
        }
      } else if (argNodes.length) {
        this.fail(`${decl.name} 没有定义构造函数，不能带参数构造`, line);
      }
    } finally {
      this.env = savedEnv;
      this.self = savedSelf;
    }
    return o;
  }

  // ---------------- 函数调用 ----------------
  pickOverload(list, args, line) {
    if (!list || !list.length) return null;
    const byCount = list.filter((f) => args.length === f.params.length
      || (args.length < f.params.length && f.params.slice(args.length).every((p) => p.def)));
    let best = null;
    let bestScore = -1;
    for (const f of byCount) {
      let score = 0;
      let ok = true;
      for (let i = 0; i < args.length; i++) {
        const want = f.params[i].type;
        const got = args[i];
        if (want.k === 'int' && (typeof got === 'number' || typeof got === 'boolean')) { score += 3; continue; }
        if (want.k === 'double' && got instanceof Dbl) { score += 3; continue; }
        if (want.k === 'double' && (typeof got === 'number' || typeof got === 'boolean')) { score += 1; continue; }
        if (want.k === 'bool' && typeof got === 'boolean') { score += 3; continue; }
        if (want.k === 'bool' && typeof got === 'number') { score += 1; continue; }
        if (want.k === 'string' && typeof got === 'string') { score += 3; continue; }
        if (want.k === 'pair' && got instanceof Pair) { score += 3; continue; }
        if (want.k === 'struct' && got instanceof Obj && got.decl.name === want.name) { score += 3; continue; }
        if (want.k === 'vector' && got instanceof Vec) { score += 3; continue; }
        if (want.k === 'queue' && got instanceof QueueC) { score += 3; continue; }
        if (want.k === 'stack' && got instanceof StackC) { score += 3; continue; }
        if (want.k === 'map' && got instanceof MapC) { score += 3; continue; }
        ok = false;
        break;
      }
      if (ok && score > bestScore) { best = f; bestScore = score; }
    }
    return best;
  }

  runFunction(fn, argNodes, self, line, preVals) {
    if (++this.depth > RECURSION_LIMIT) this.fail('递归太深（超过 200 层），检查递归出口', line);
    // 引用参数必须在切作用域之前解析——它要拿到调用方的变量槽
    const refSlots = [];
    fn.params.forEach((p, i) => {
      if (!p.byRef || i >= argNodes.length) { refSlots.push(null); return; }
      const node = argNodes[i];
      if (!node || node.k === 'lit') this.fail('引用参数不能传常量或字面量，要传变量', line);
      refSlots.push(this.lvalueSlot(node, line));
    });

    // 参数值必须在切作用域之前算完：递归/嵌套调用时 argNodes 引用的是外层变量
    const argVals = preVals || argNodes.map((a) => this.eval(a));
    const defVals = fn.params.map((p, i) => (i >= argNodes.length && p.def ? this.eval(p.def) : undefined));

    const savedEnv = this.env;
    const savedSelf = this.self;
    const scope = new Map();
    this.env = [scope];
    this.self = self;
    try {
      fn.params.forEach((p, i) => {
        if (!p.name) return;
        const ref = refSlots[i];
        if (ref) { scope.set(p.name, ref); return; }
        if (i < argNodes.length) {
          scope.set(p.name, { type: p.type, value: this.coerce(p.type, argVals[i], line), isConst: false });
        } else if (p.def) {
          scope.set(p.name, { type: p.type, value: this.coerce(p.type, defVals[i], line), isConst: false });
        } else {
          scope.set(p.name, { type: p.type, value: this.defaultValue(p.type, line), isConst: false });
        }
      });
      let ret;
      const sig = this.execBlock(fn.body.body);
      if (sig && sig.kind === 'return') ret = sig.value;
      if (fn.type.k === 'void') return undefined;
      if (ret === undefined) this.fail(`函数 ${fn.name} 缺少 return 返回值`, fn.line);
      return this.coerce(fn.type, ret, fn.line);
    } finally {
      this.env = savedEnv;
      this.self = savedSelf;
      this.depth--;
    }
  }

  callUser(name, argNodes, line) {
    const list = this.ast.funcs.get(name);
    if (!list || !list.length) {
      this.fail(`没有这个函数：${name}（检查拼写，或者需要先定义）`, line);
    }
    const args = argNodes.map((a) => this.eval(a));
    let fn = this.pickOverload(list, args, line);
    if (!fn) {
      const sigs = list.map((f) => `${name}(${f.params.map((p) => typeName(p.type)).join(', ')})`).join('  或  ');
      this.fail(`没有匹配参数的 ${name}。可用写法：${sigs}`, line);
    }
    return this.runFunction(fn, argNodes, null, line);
  }

  // ---------------- 执行 ----------------
  execBlock(stmts) {
    this.env.push(new Map());
    try {
      for (const s of stmts) {
        const sig = this.exec(s);
        if (sig) return sig;
      }
      return null;
    } finally {
      this.env.pop();
    }
  }

  exec(s) {
    this.budget(s.line);
    switch (s.k) {
      case 'block': return this.execBlock(s.body);
      case 'decls':
        for (const d of s.list) this.exec(d);
        return null;
      case 'decl': return this.execDecl(s);
      case 'cout': return this.execCout(s);
      case 'expr': this.eval(s.e); return null;
      case 'if':
        if (this.truthy(this.eval(s.cond), s.line)) return this.exec(s.then);
        if (s.else) return this.exec(s.else);
        return null;
      case 'while':
        while (this.truthy(this.eval(s.cond), s.line)) {
          const sig = this.exec(s.body);
          if (sig) {
            if (sig.kind === 'break') break;
            if (sig.kind === 'return') return sig;
          }
        }
        return null;
      case 'do':
        do {
          const sig = this.exec(s.body);
          if (sig) {
            if (sig.kind === 'break') break;
            if (sig.kind === 'return') return sig;
          }
        } while (this.truthy(this.eval(s.cond), s.line));
        return null;
      case 'for': {
        this.env.push(new Map());
        try {
          if (s.init) this.exec(s.init);
          while (!s.cond || this.truthy(this.eval(s.cond), s.line)) {
            const sig = this.exec(s.body);
            if (sig) {
              if (sig.kind === 'break') break;
              if (sig.kind === 'return') return sig;
            }
            if (s.step) this.eval(s.step);
          }
          return null;
        } finally {
          this.env.pop();
        }
      }
      case 'switch': {
        const subject = numOf(this.eval(s.subject));
        let matched = false;
        for (const c of s.cases) {
          if (!matched && numOf(this.eval(c.value)) === subject) matched = true;
          if (matched) {
            const sig = this.execBlock(c.body);
            if (sig) {
              if (sig.kind === 'break') return null;
              if (sig.kind === 'return') return sig;
            }
          }
        }
        if (!matched && s.def) {
          const sig = this.execBlock(s.def);
          if (sig) {
            if (sig.kind === 'break') return null;
            if (sig.kind === 'return') return sig;
          }
        }
        return null;
      }
      case 'break': return { kind: 'break' };
      case 'continue': return { kind: 'continue' };
      case 'return': return { kind: 'return', value: s.e ? this.eval(s.e) : undefined };
      default:
        this.fail('内部错误：未知语句', s.line);
        return null;
    }
  }

  execDecl(s) {
    let type = s.type;
    let probed;
    let probedFlag = false;
    if (type.k === 'auto') {
      if (s.initList) {
        type = T_INT;
      } else if (s.init) {
        probed = this.eval(s.init);
        probedFlag = true;
        type = this.typeRefOf(probed, s.line);
      } else {
        this.fail('auto 必须带初始值', s.line);
      }
    }

    let value;
    if (s.arraySize || s.initList) {
      let size;
      if (s.arraySize) {
        const raw = this.needInt(this.eval(s.arraySize), s.line);
        size = raw === 0 ? (s.initList ? s.initList.length : 0) : raw;
      } else {
        size = s.initList.length;
      }
      if (size <= 0 || size > MAX_ARRAY) {
        this.fail(`数组长度必须在 1–${MAX_ARRAY} 之间（当前 ${size}）`, s.line);
      }
      const arr = Array.from({ length: size }, () => this.defaultValue(type, s.line));
      if (s.initList) {
        if (s.initList.length > size) {
          this.fail(`初始化列表有 ${s.initList.length} 项，超过数组长度 ${size}`, s.line);
        }
        s.initList.forEach((item, i) => { arr[i] = this.coerce(type, this.eval(item), s.line); });
      }
      value = { array: arr, elemType: type };
    } else if (s.ctorArgs) {
      value = this.constructValue(type, s.ctorArgs, s.line);
    } else if (probedFlag) {
      value = this.coerce(type, probed, s.line);
    } else if (s.init) {
      value = this.coerce(type, this.eval(s.init), s.line);
    } else {
      value = this.defaultValue(type, s.line);
    }
    const scope = this.env[this.env.length - 1];
    if (scope.has(s.name)) this.fail(`变量 ${s.name} 已经定义过了`, s.line);
    scope.set(s.name, { type, value, isConst: s.isConst });
    return null;
  }

  /** 用参数列表构造一个值：struct 走构造函数，STL 走默认构造 */
  constructValue(type, argNodes, line) {
    if (type.k === 'struct') return this.newObj(type, argNodes, line);
    if (type.k === 'vector' || type.k === 'queue' || type.k === 'stack' || type.k === 'map') {
      if (argNodes.length) {
        this.fail(`${typeName(type)} 只能在声明时留空，或用 push_back / push 填数据`, line);
      }
      return this.defaultValue(type, line);
    }
    if (argNodes.length === 1) return this.coerce(type, this.eval(argNodes[0]), line);
    if (!argNodes.length) return this.defaultValue(type, line);
    this.fail(`${typeName(type)} 不是这样构造的`, line);
    return undefined;
  }

  typeRefOf(v, line) {
    if (typeof v === 'boolean') return T_BOOL;
    if (typeof v === 'string') return T_STR;
    if (typeof v === 'number') return T_INT;
    if (v instanceof Dbl) return T_DBL;
    if (v instanceof Pair) return T_PAIR;
    if (v instanceof Obj) return tStruct(v.decl.name);
    if (v instanceof Vec) return tVector(v.elem);
    if (v instanceof QueueC) return tQueue(v.elem);
    if (v instanceof StackC) return tStack(v.elem);
    if (v instanceof MapC) return tMap(v.key, v.val);
    if (v instanceof Iter) return { k: 'iterator' };
    this.fail('auto 无法推断这个类型', line);
    return T_INT;
  }

  execCout(s) {
    let text = '';
    for (const p of s.parts) text += this.toText(this.eval(p));
    if (this.out.length >= MAX_CONSOLE_LINES) {
      this.fail(`cout 输出超过 ${MAX_CONSOLE_LINES} 行，请减少调试输出`, s.line);
    }
    this.out.push(text);
    if (this.host && typeof this.host.console === 'function') this.host.console(text);
    return null;
  }

  toText(v) {
    if (v instanceof Ref) v = v.slot.value;
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (v instanceof Dbl) return String(Number(v.v.toPrecision(6)));
    if (v instanceof Pair) return `(${v.first}, ${v.second})`;
    if (v instanceof Obj) {
      const parts = [];
      for (const [k, f] of v.fields) parts.push(`${k}=${this.toText(f.value)}`);
      return `${v.decl.name}{${parts.join(', ')}}`;
    }
    if (v instanceof Vec) return `[${v.arr.map((x) => this.toText(x)).join(', ')}]`;
    if (v instanceof MapC) {
      const parts = [];
      for (const [k, val] of v.m) parts.push(`${this.toText(k)}: ${this.toText(val)}`);
      return `{${parts.join(', ')}}`;
    }
    if (v instanceof QueueC) return `queue(${v.a.slice(v.h).map((x) => this.toText(x)).join(', ')})`;
    if (v instanceof StackC) return `stack(${v.a.map((x) => this.toText(x)).join(', ')})`;
    if (v === null || v === undefined) return '';
    return String(v);
  }

  // ---------------- 左值 ----------------
  lvalueSlot(target, line) {
    if (target.k === 'name') {
      let slot = this.findVar(target.name, line);
      if (slot.value instanceof Ref) slot = slot.value.slot;
      return slot;
    }
    if (target.k === 'host') {
      const host = this.host;
      const name = target.name;
      const ty = host.writableType(name);
      if (!ty) this.fail(`${this.nsName()}::${name} 是只读的，不能修改`, line);
      return {
        type: ty.k === 'double' ? T_DBL : (ty.k === 'bool' ? T_BOOL : T_INT),
        isConst: false,
        get value() { return host.read(name, line); },
        set value(v) { host.write(name, v, line); },
      };
    }
    // *it = x：解引用赋值
    if (target.k === 'un' && target.op === '*') {
      const it = this.eval(target.a);
      return this.iterSlot(it, line);
    }
    if (target.k === 'member') {
      const obj = this.eval(target.a);
      if (!(obj instanceof Obj)) this.fail('只有 struct / class 对象才有成员', line);
      const f = obj.fields.get(target.name);
      if (!f) this.fail(`${obj.decl.name} 没有成员 ${target.name}`, line);
      return f;
    }
    if (target.k === 'index') {
      const container = this.eval(target.a);
      if (container instanceof MapC) {
        const kk = this.keyOf(this.eval(target.idx));
        return {
          type: container.val,
          isConst: false,
          get value() {
            if (!container.m.has(kk)) container.m.set(kk, this.defaultValue(container.val, line));
            return container.m.get(kk);
          },
          set value(v) { container.m.set(kk, v); },
        };
      }
      const idx = this.needInt(this.eval(target.idx), line);
      if (container instanceof Vec) {
        if (idx < 0 || idx >= container.arr.length) {
          this.fail(`vector 下标越界：${idx}（长度 ${container.arr.length}）`, line);
        }
        return { type: container.elem, isConst: false, get value() { return container.arr[idx]; }, set value(v) { container.arr[idx] = v; } };
      }
      if (container && Array.isArray(container.array)) {
        if (idx < 0 || idx >= container.array.length) {
          this.fail(`数组下标越界：${idx}（长度 ${container.array.length}）`, line);
        }
        return { type: container.elemType, isConst: false, get value() { return container.array[idx]; }, set value(v) { container.array[idx] = v; } };
      }
      this.fail('不能给这个下标赋值', line);
    }
    this.fail('赋值的左边只能是变量、成员或数组元素', line);
    return null;
  }

  nsName() { return this.ast.ns || ''; }

  keyOf(v) {
    if (v instanceof Dbl) return `d:${v.v}`;
    if (typeof v === 'string') return `s:${v}`;
    if (typeof v === 'boolean') return `b:${v}`;
    return `n:${v}`;
  }

  arith(op, a, b, line) {
    const useFloat = a instanceof Dbl || b instanceof Dbl;
    const na = this.needNum(a, line);
    const nb = this.needNum(b, line);
    switch (op) {
      case '+': return useFloat ? new Dbl(na + nb) : na + nb;
      case '-': return useFloat ? new Dbl(na - nb) : na - nb;
      case '*': return useFloat ? new Dbl(na * nb) : na * nb;
      case '/':
        if (nb === 0) this.fail(useFloat ? '除数不能为 0' : '整数除法不能除以 0', line);
        return useFloat ? new Dbl(na / nb) : Math.trunc(na / nb);
      case '%':
        if (nb === 0) this.fail('取模不能除以 0', line);
        return Math.trunc(na) % Math.trunc(nb);
      case '&': return Math.trunc(na) & Math.trunc(nb);
      case '|': return Math.trunc(na) | Math.trunc(nb);
      case '^': return Math.trunc(na) ^ Math.trunc(nb);
      case '<<': return Math.trunc(na) << Math.trunc(nb);
      case '>>': return Math.trunc(na) >> Math.trunc(nb);
      default:
        this.fail(`未知运算符 ${op}`, line);
        return 0;
    }
  }

  equal(a, b, line) {
    if (a instanceof Ref) a = a.slot.value;
    if (b instanceof Ref) b = b.slot.value;
    if (typeof a === 'string' && typeof b === 'string') return a === b;
    if (typeof a === 'boolean' && typeof b === 'boolean') return a === b;
    const na = numOf(a);
    const nb = numOf(b);
    if (na !== null && nb !== null) return na === nb;
    if (a instanceof Pair && b instanceof Pair) return a.first === b.first && a.second === b.second;
    return a === b;
  }

  compare(op, a, b, line) {
    if (typeof a === 'string' && typeof b === 'string') {
      const c = a < b ? -1 : a > b ? 1 : 0;
      return op === '<' ? c < 0 : op === '<=' ? c <= 0 : op === '>' ? c > 0 : c >= 0;
    }
    const na = this.needNum(a, line);
    const nb = this.needNum(b, line);
    return op === '<' ? na < nb : op === '<=' ? na <= nb : op === '>' ? na > nb : na >= nb;
  }

  // ---------------- 求值 ----------------
  eval(e) {
    this.budget(e.line);
    switch (e.k) {
      case 'lit': return e.v;
      case 'pairLit': {
        const a = this.needInt(this.eval(e.a), e.line);
        const b = this.needInt(this.eval(e.b), e.line);
        return new Pair(a, b);
      }
      case 'listLit': return e.items.map((x) => this.eval(x));
      case 'name': return this.findVar(e.name, e.line).value;
      case 'host': return this.host.read(e.name, e.line);
      case 'un': {
        const v = this.eval(e.a);
        if (e.op === '*') return this.derefIterator(v, e.line);
        if (e.op === '-') return v instanceof Dbl ? new Dbl(-v.v) : -this.needInt(v, e.line);
        if (e.op === '~') return ~this.needInt(v, e.line);
        return !this.truthy(v, e.line);
      }
      case 'tern':
        return this.truthy(this.eval(e.cond), e.line) ? this.eval(e.a) : this.eval(e.b);
      case 'bin': return this.binop(e);
      case 'assign': return this.doAssign(e);
      case 'preinc': {
        const slot = this.lvalueSlot(e.target, e.line);
        if (slot.isConst) this.fail('常量不能修改', e.line);
        if (slot.value instanceof Iter) {
          slot.value = new Iter(slot.value.c, slot.value.i + (e.op === '++' ? 1 : -1));
          return slot.value;
        }
        slot.value = this.coerce(slot.type, this.arith('+', slot.value, 1, e.line), e.line);
        return slot.value;
      }
      case 'postinc': {
        const slot = this.lvalueSlot(e.target, e.line);
        if (slot.isConst) this.fail('常量不能修改', e.line);
        const old = slot.value;
        if (old instanceof Iter) {
          slot.value = new Iter(old.c, old.i + (e.op === '++' ? 1 : -1));
          return old;
        }
        slot.value = this.coerce(slot.type, this.arith('+', old, 1, e.line), e.line);
        return old;
      }
      case 'comma': {
        let last;
        for (const x of e.list) last = this.eval(x);
        return last;
      }
      case 'call': return this.evalCall(e);
      case 'methodCall': return this.evalMethodCall(e);
      case 'sizeof': {
        const v = this.eval(e.a);
        if (v && Array.isArray(v.array)) return v.array.length * 4;
        if (Array.isArray(v)) return v.length * 4;
        if (v instanceof Dbl) return 8;
        if (v instanceof Obj) {
          let n = 0;
          for (const f of v.fields.values()) n += f.type.k === 'double' ? 8 : (f.type.k === 'string' ? 32 : 4);
          return n;
        }
        return 4;
      }
      case 'cast': return this.coerce(e.type, this.eval(e.a), e.line);
      case 'index': return this.evalIndex(e);
      case 'member': return this.evalMember(e);
      case 'tempCtor': {
        const t = e.type;
        if (t.k === 'struct') return this.newObj(t, e.args, e.line);
        if (t.k === 'vector' || t.k === 'queue' || t.k === 'stack' || t.k === 'map') {
          return this.defaultValue(t, e.line);
        }
        return this.coerce(t, e.args.length ? this.eval(e.args[0]) : 0, e.line);
      }
      default:
        this.fail('内部错误：未知表达式', e.line);
        return 0;
    }
  }

  binop(e) {
    // 迭代器的比较与相减：必须先求值再判断类型
    if (['==', '!=', '<', '<=', '>', '>=', '-'].includes(e.op)) {
      const a0 = this.eval(e.a);
      const b0 = this.eval(e.b);
      if (a0 instanceof Iter || b0 instanceof Iter) {
        return this.iterOp(e.op, a0, b0, e.line);
      }
      return this.applyCompare(e.op, a0, b0, e.line);
    }
    if (e.op === '&&') {
      if (!this.truthy(this.eval(e.a), e.line)) return false;
      return this.truthy(this.eval(e.b), e.line);
    }
    if (e.op === '||') {
      if (this.truthy(this.eval(e.a), e.line)) return true;
      return this.truthy(this.eval(e.b), e.line);
    }
    const a = this.eval(e.a);
    const b = this.eval(e.b);
    return this.applyCompare(e.op, a, b, e.line);
  }

  /** 迭代器之间 / 迭代器与整数之间的运算 */
  iterOp(op, a, b, line) {
    // it != v.end() / it == v.end()
    if (op === '==' || op === '!=') {
      const same = (a instanceof Iter && b instanceof Iter) && a.c === b.c && a.i === b.i;
      return op === '==' ? same : !same;
    }
    // it2 - it1 → 距离
    if (op === '-') {
      if (a instanceof Iter && b instanceof Iter) {
        if (a.c !== b.c) this.fail('两个迭代器不属于同一个容器，不能相减', line);
        return a.i - b.i;
      }
      // it - n
      if (a instanceof Iter) {
        return new Iter(a.c, a.i - this.needInt(b, line));
      }
      this.fail('迭代器不能这样相减', line);
    }
    // 大小比较：看下标
    if (a instanceof Iter && b instanceof Iter) {
      if (a.c !== b.c) this.fail('两个迭代器不属于同一个容器，不能比较', line);
      return this.compare(op, a.i, b.i, line);
    }
    this.fail(`迭代器不支持这个运算：${op}`, line);
    return undefined;
  }

  /** 非迭代器的比较/算术（原来 binop 里的逻辑） */
  applyCompare(op, a, b, line) {
    switch (op) {
      case '==': return this.equal(a, b, line);
      case '!=': return !this.equal(a, b, line);
      case '<': case '<=': case '>': case '>=': return this.compare(op, a, b, line);
      default: return this.arith(op, a, b, line);
    }
  }

  doAssign(e) {
    const baseOp = e.op === '=' ? null : e.op.slice(0, -1);
    const slot = this.lvalueSlot(e.target, e.line);
    if (slot.isConst) this.fail('常量不能修改', e.line);
    const raw = this.eval(e.value);
    const rhs = raw instanceof Ref ? raw.slot.value : raw;
    const nv = baseOp ? this.arith(baseOp, slot.value, rhs, e.line) : rhs;
    slot.value = this.coerce(slot.type, nv, e.line);
    return slot.value;
  }

  /** 迭代器解引用：返回容器里那个位置的元素 */
  derefIterator(v, line) {
    if (!(v instanceof Iter)) {
      this.fail(`* 只能用在迭代器上，但拿到的是 ${this.typeOf(v)}`, line);
    }
    const c = v.c;
    if (c instanceof Vec) {
      if (v.i < 0 || v.i >= c.arr.length) this.fail('迭代器越界了', line);
      return c.arr[v.i];
    }
    if (c instanceof MapC) {
      const kk = Array.from(c.m.keys())[v.i];
      if (kk === undefined) this.fail('迭代器越界了', line);
      return c.m.get(kk);
    }
    this.fail('这个容器不支持迭代器', line);
    return undefined;
  }

  /** 迭代器的可写槽（*it = x） */
  iterSlot(v, line) {
    if (!(v instanceof Iter)) this.fail('只能对迭代器赋值', line);
    const c = v.c;
    if (c instanceof Vec) {
      return {
        type: c.elem,
        isConst: false,
        get value() { return c.arr[v.i]; },
        set value(x) { c.arr[v.i] = x; },
      };
    }
    if (c instanceof MapC) {
      const kk = Array.from(c.m.keys())[v.i];
      return {
        type: c.val,
        isConst: false,
        get value() { return c.m.get(kk); },
        set value(x) { c.m.set(kk, x); },
      };
    }
    this.fail('这个容器不支持迭代器赋值', line);
    return null;
  }

  evalIndex(e) {
    const container = this.eval(e.a);
    if (container instanceof MapC) {
      const kk = this.keyOf(this.eval(e.idx));
      if (!container.m.has(kk)) {
        container.m.set(kk, this.defaultValue(container.val, e.line));
      }
      return container.m.get(kk);
    }
    const idx = this.needInt(this.eval(e.idx), e.line);
    if (container instanceof Vec) {
      if (idx < 0 || idx >= container.arr.length) {
        this.fail(`vector 下标越界：${idx}（长度 ${container.arr.length}）`, e.line);
      }
      return container.arr[idx];
    }
    if (container && Array.isArray(container.array)) {
      if (idx < 0 || idx >= container.array.length) {
        this.fail(`数组下标越界：${idx}（长度 ${container.array.length}）`, e.line);
      }
      return container.array[idx];
    }
    this.fail(`只有数组 / vector / map 能用 [ ]，但拿到的是 ${this.typeOf(container)}`, e.line);
    return 0;
  }

  evalMember(e) {
    const obj = this.eval(e.a);
    if (obj instanceof Pair) {
      if (e.name === 'first') return obj.first;
      if (e.name === 'second') return obj.second;
      this.fail(`pair 没有成员 ${e.name}（只有 first / second）`, e.line);
    }
    if (obj instanceof Obj) {
      const f = obj.fields.get(e.name);
      if (!f) this.fail(`${obj.decl.name} 没有成员 ${e.name}`, e.line);
      return f.value;
    }
    this.fail(`没有成员 ${e.name}（${this.typeOf(obj)} 不支持 .${e.name}）`, e.line);
    return 0;
  }

  evalCall(e) {
    const callee = e.callee;
    const line = e.line;
    // swap 需要左值，不能先把参数求值
    if (callee.k === 'name' && callee.name === 'swap') return this.doSwap(e.args, line);

    const args = e.args.map((a) => this.eval(a));
    if (callee.k === 'host') return this.host.call(callee.name, args, line);
    if (callee.k !== 'name') this.fail('只能调用函数名', line);
    const name = callee.name;

    // 用户函数优先于内置
    if (this.ast.funcs.has(name)) return this.callUser(name, e.args, line);
    if (BUILTINS[name]) return BUILTINS[name](args, line, this);
    // 类型名当构造函数：Obj(...) / string(...)
    if (this.ast.structs.has(name)) return this.newObj(tStruct(name), e.args, line);
    this.fail(`没有这个函数：${name}`, line);
    return undefined;
  }

  doSwap(argNodes, line) {
    if (argNodes.length !== 2) this.fail('swap 需要两个参数', line);
    const sa = this.lvalueSlot(argNodes[0], line);
    const sb = this.lvalueSlot(argNodes[1], line);
    if (sa.isConst || sb.isConst) this.fail('swap 不能用在常量上', line);
    if (typeName(sa.type) !== typeName(sb.type)) {
      this.fail(`swap 的两个参数类型必须相同（${typeName(sa.type)} 和 ${typeName(sb.type)}）`, line);
    }
    const t = sa.value;
    sa.value = sb.value;
    sb.value = t;
  }

  evalMethodCall(e) {
    const obj = this.eval(e.obj);
    const line = e.line;
    const name = e.name;
    const argNodes = e.args;
    const arg = (i) => this.eval(argNodes[i]);

    if (obj instanceof Vec) return this.vecMethod(obj, name, arg, line);
    if (obj instanceof QueueC) return this.queueMethod(obj, name, arg, line);
    if (obj instanceof StackC) return this.stackMethod(obj, name, arg, line);
    if (obj instanceof MapC) return this.mapMethod(obj, name, arg, line);
    if (typeof obj === 'string') return this.stringMethod(obj, name, arg, line);
    if (obj instanceof Obj) {
      const list = obj.decl.methods.get(name);
      if (!list) this.fail(`${obj.decl.name} 没有成员函数 ${name}()`, line);
      return this.runFunction(this.pickOverload(list, argNodes.map((a) => this.eval(a)), line) || list[0], argNodes, obj, line);
    }
    this.fail(`${this.typeOf(obj)} 没有方法 ${name}()`, line);
    return undefined;
  }

  vecMethod(o, name, arg, line) {
    switch (name) {
      case 'size': return o.arr.length;
      case 'empty': return o.arr.length === 0;
      case 'push_back': o.arr.push(this.coerce(o.elem, arg(0), line)); return undefined;
      case 'pop_back':
        if (!o.arr.length) this.fail('pop_back() 时 vector 已经是空的', line);
        o.arr.pop();
        return undefined;
      case 'clear': o.arr.length = 0; return undefined;
      case 'front':
        if (!o.arr.length) this.fail('front() 时 vector 是空的', line);
        return o.arr[0];
      case 'back':
        if (!o.arr.length) this.fail('back() 时 vector 是空的', line);
        return o.arr[o.arr.length - 1];
      case 'at': {
        const i = this.needInt(arg(0), line);
        if (i < 0 || i >= o.arr.length) this.fail(`at(${i}) 越界（长度 ${o.arr.length}）`, line);
        return o.arr[i];
      }
      case 'resize': {
        const n = this.needInt(arg(0), line);
        if (n < 0 || n > MAX_ARRAY) this.fail(`resize 长度必须在 0–${MAX_ARRAY}`, line);
        while (o.arr.length < n) o.arr.push(this.defaultValue(o.elem, line));
        o.arr.length = n;
        return undefined;
      }
      case 'erase': {
        const i = this.needInt(arg(0), line);
        if (i < 0 || i >= o.arr.length) this.fail(`erase(${i}) 越界`, line);
        o.arr.splice(i, 1);
        return undefined;
      }
      case 'insert': {
        const i = this.needInt(arg(0), line);
        if (i < 0 || i > o.arr.length) this.fail(`insert(${i}) 越界`, line);
        o.arr.splice(i, 0, this.coerce(o.elem, arg(1), line));
        return undefined;
      }
      case 'begin': return new Iter(o, 0);
      case 'end': return new Iter(o, o.arr.length);
      default:
        this.fail(`vector 没有方法 ${name}()`, line);
        return undefined;
    }
  }

  queueMethod(o, name, arg, line) {
    switch (name) {
      case 'size': return o.len;
      case 'empty': return o.len === 0;
      case 'push': o.a.push(this.coerce(o.elem, arg(0), line)); return undefined;
      case 'pop':
        if (o.len === 0) this.fail('pop() 时 queue 是空的', line);
        o.h++;
        o.compact();
        return undefined;
      case 'front':
        if (o.len === 0) this.fail('front() 时 queue 是空的', line);
        return o.a[o.h];
      case 'back':
        if (o.len === 0) this.fail('back() 时 queue 是空的', line);
        return o.a[o.a.length - 1];
      default:
        this.fail(`queue 没有方法 ${name}()`, line);
        return undefined;
    }
  }

  stackMethod(o, name, arg, line) {
    switch (name) {
      case 'size': return o.a.length;
      case 'empty': return o.a.length === 0;
      case 'push': o.a.push(this.coerce(o.elem, arg(0), line)); return undefined;
      case 'pop':
        if (!o.a.length) this.fail('pop() 时 stack 是空的', line);
        o.a.pop();
        return undefined;
      case 'top':
        if (!o.a.length) this.fail('top() 时 stack 是空的', line);
        return o.a[o.a.length - 1];
      default:
        this.fail(`stack 没有方法 ${name}()`, line);
        return undefined;
    }
  }

  mapMethod(o, name, arg, line) {
    switch (name) {
      case 'size': return o.m.size;
      case 'empty': return o.m.size === 0;
      case 'count': return o.m.has(this.keyOf(arg(0))) ? 1 : 0;
      case 'erase': o.m.delete(this.keyOf(arg(0))); return undefined;
      case 'clear': o.m.clear(); return undefined;
      case 'at': {
        const kk = this.keyOf(arg(0));
        if (!o.m.has(kk)) this.fail('map::at() 的键不存在', line);
        return o.m.get(kk);
      }
      case 'begin': return new Iter(o, 0);
      case 'end': return new Iter(o, o.m.size);
      default:
        this.fail(`map 没有方法 ${name}()`, line);
        return undefined;
    }
  }

  stringMethod(o, name, arg, line) {
    switch (name) {
      case 'size': case 'length': return o.length;
      case 'empty': return o.length === 0;
      case 'substr': {
        const start = this.needInt(arg(0), line);
        const len = argNodesLen(arg) ? this.needInt(arg(1), line) : undefined;
        return o.substr(start, len);
      }
      case 'at': {
        const i = this.needInt(arg(0), line);
        if (i < 0 || i >= o.length) this.fail(`string::at(${i}) 越界（长度 ${o.length}）`, line);
        return o[i];
      }
      case 'find': return o.indexOf(String(arg(0)));
      case 'c_str': return o;
      default:
        this.fail(`string 没有方法 ${name}()`, line);
        return undefined;
    }
  }

  // ---------------- 入口 ----------------
  runMain(host) {
    this.host = host;
    this.env = [];
    this.depth = 0;
    this.steps = 0;
    this.out = [];
    this.deadline = now() + this.timeLimitMs;

    if (!this.inited) {
      this.inited = true;
      for (const g of this.ast.globals) {
        let v;
        if (g.init) {
          const saved = this.env;
          this.env = [new Map()];
          try { v = this.coerce(g.type, this.eval(g.init), g.line); }
          finally { this.env = saved; }
        } else {
          v = this.defaultValue(g.type, g.line);
        }
        this.globals.set(g.name, { type: g.type, value: v, isConst: g.isConst });
      }
    }
    this.callUser('main', [], 0);
    return this.out;
  }
}

function argNodesLen() { return true; }

// ---------------- 内置函数 ----------------
const BUILTINS = {
  abs(x, line, vm) {
    if (x.length !== 1) vm.fail('abs 需要 1 个参数', line);
    return x[0] instanceof Dbl ? new Dbl(Math.abs(x[0].v)) : Math.abs(vm.needInt(x[0], line));
  },
  labs(x, line, vm) { return Math.abs(vm.needInt(x[0], line)); },
  fabs(x, line, vm) { return new Dbl(Math.abs(vm.needNum(x[0], line))); },
  min(x, line, vm) { return vm.needNum(x[0], line) <= vm.needNum(x[1], line) ? x[0] : x[1]; },
  max(x, line, vm) { return vm.needNum(x[0], line) >= vm.needNum(x[1], line) ? x[0] : x[1]; },
  sqrt(x, line, vm) { return new Dbl(Math.sqrt(vm.needNum(x[0], line))); },
  pow(x, line, vm) { return new Dbl(Math.pow(vm.needNum(x[0], line), vm.needNum(x[1], line))); },
  floor(x, line, vm) { return new Dbl(Math.floor(vm.needNum(x[0], line))); },
  ceil(x, line, vm) { return new Dbl(Math.ceil(vm.needNum(x[0], line))); },
  round(x, line, vm) { return new Dbl(Math.round(vm.needNum(x[0], line))); },
  to_string(x, line, vm) { return vm.toText(x[0]); },
  stoi(x) { return parseInt(String(x[0]), 10) || 0; },
  sort(x, line, vm) {
    if (x.length !== 2 || !(x[0] instanceof Iter) || !(x[1] instanceof Iter)) {
      vm.fail('sort 需要两个迭代器，例如 sort(v.begin(), v.end())', line);
    }
    const c = x[0].c;
    if (!(c instanceof Vec)) vm.fail('sort 目前只支持 vector', line);
    const lo = x[0].i;
    const hi = x[1].i;
    if (lo < 0 || hi > c.arr.length || lo > hi) vm.fail('sort 的迭代器范围不合法', line);
    const slice = c.arr.slice(lo, hi);
    slice.sort((p, q) => vm.needNum(p, line) - vm.needNum(q, line));
    for (let i = 0; i < slice.length; i++) c.arr[lo + i] = slice[i];
  },
  reverse(x, line, vm) {
    if (x.length !== 2 || !(x[0] instanceof Iter) || !(x[1] instanceof Iter)) {
      vm.fail('reverse 需要两个迭代器，例如 reverse(v.begin(), v.end())', line);
    }
    const c = x[0].c;
    if (!(c instanceof Vec)) vm.fail('reverse 目前只支持 vector', line);
    let lo = x[0].i;
    let hi = x[1].i - 1;
    while (lo < hi) {
      const t = c.arr[lo];
      c.arr[lo] = c.arr[hi];
      c.arr[hi] = t;
      lo++; hi--;
    }
  },
};
