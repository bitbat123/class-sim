// 语法分析：token 序列 → AST。
// 支持 struct / class（字段 + 成员函数 + 构造函数）、enum / enum class、
// 函数重载（按参数类型区分）、STL 模板类型、引用参数。
import {
  T_INT, T_DBL, T_BOOL, T_VOID, T_STR, T_PAIR,
  tStruct, tVector, tMap, tQueue, tStack, typeName, sameParams,
} from './types.js';
import { INT_TYPES, FLOAT_TYPES, STL_TYPES } from './lexer.js';
import { Dbl } from './values.js';

const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);

export class Parser {
  constructor(toks, namespace, err) {
    this.toks = toks;
    this.p = 0;
    this.prev = null;
    this.ns = namespace;
    this.err = err;
    this.structs = new Map();
    this.enums = new Map();
    this.enumConsts = new Map();
    this.funcs = new Map();
    this.globals = [];
    this.inCout = false;
  }

  peek(o = 0) { return this.toks[Math.min(this.p + o, this.toks.length - 1)]; }
  next() { const t = this.toks[this.p++]; this.prev = t; return t; }
  isOp(v, o = 0) { const t = this.peek(o); return t.t === 'op' && t.v === v; }
  isKw(v, o = 0) { const t = this.peek(o); return t.t === 'kw' && t.v === v; }
  isId(v, o = 0) { const t = this.peek(o); return t.t === 'id' && t.v === v; }
  accept(v) { if (this.isOp(v)) { this.p++; return true; } return false; }
  acceptKw(v) { if (this.isKw(v)) { this.p++; return true; } return false; }
  fail(msg, tok = this.peek()) { throw this.err(msg, tok.line); }
  describe(t) {
    if (!t) return '结尾';
    if (t.t === 'eof') return '文件结尾';
    if (t.v instanceof Dbl) return String(t.v.v);
    return `"${t.v}"`;
  }
  expectOp(v) {
    if (!this.isOp(v)) {
      if (v === ';' && this.prev && this.prev.line !== this.peek().line) {
        this.fail('上一行末尾缺少分号 ";"', this.prev);
      }
      this.fail(`这里应该是 "${v}"，但读到的是 ${this.describe(this.peek())}`);
    }
    return this.next();
  }
  ident() {
    const t = this.peek();
    if (t.t !== 'id') this.fail(`这里应该是一个名字，但读到的是 ${this.describe(t)}`);
    this.p++;
    return t.v;
  }

  // ---------------- 类型 ----------------
  atType() {
    const t = this.peek();
    if (t.t === 'kw') {
      if (INT_TYPES.has(t.v) || FLOAT_TYPES.has(t.v) || STL_TYPES.has(t.v)) return true;
      if (t.v === 'bool' || t.v === 'void' || t.v === 'pair' || t.v === 'string') return true;
      if (t.v === 'const' || t.v === 'constexpr' || t.v === 'auto') return true;
    }
    if (t.t === 'id') {
      if (this.structs.has(t.v) || this.enums.has(t.v)) return true;
      const base = t.v.split('::')[0];
      if (this.structs.has(base) || this.enums.has(base)) return true;
    }
    return false;
  }

  readType() {
    let isConst = false;
    while (this.isKw('const') || this.isKw('constexpr')) { isConst = true; this.p++; }
    if (this.isKw('auto')) { this.p++; return { type: { k: 'auto' }, isConst }; }

    const t = this.next();
    if (t.t !== 'kw' && t.t !== 'id') this.fail('这里应该是类型名', t);
    const name = t.v;

    if (INT_TYPES.has(name)) {
      while (this.peek().t === 'kw' && (INT_TYPES.has(this.peek().v) || this.peek().v === 'int')) this.p++;
      return { type: T_INT, isConst };
    }
    if (FLOAT_TYPES.has(name)) {
      while (this.peek().t === 'kw' && FLOAT_TYPES.has(this.peek().v)) this.p++;
      return { type: T_DBL, isConst };
    }
    if (name === 'bool') return { type: T_BOOL, isConst };
    if (name === 'void') return { type: T_VOID, isConst };
    if (name === 'string') return { type: T_STR, isConst };
    if (name === 'pair') return { type: T_PAIR, isConst };

    if (STL_TYPES.has(name)) {
      const args = this.readTemplateArgs();
      // vector<int>::iterator → iterator 类型
      if (this.isOp('::')) {
        this.p++;
        const inner = this.ident();
        if (inner !== 'iterator') {
          this.fail(`${name} 只有 iterator 能用，不能写 ${name}::${inner}`, t);
        }
        return { type: { k: 'iterator' }, isConst };
      }
      if (name === 'vector') return { type: tVector(args[0] || T_INT), isConst };
      if (name === 'queue') return { type: tQueue(args[0] || T_INT), isConst };
      if (name === 'stack') return { type: tStack(args[0] || T_INT), isConst };
      if (name === 'map') return { type: tMap(args[0] || T_INT, args[1] || T_INT), isConst };
    }

    if (this.structs.has(name)) return { type: tStruct(name), isConst };
    if (this.enums.has(name)) return { type: T_INT, isConst };
    const dot = name.indexOf('::');
    if (dot >= 0) {
      const base = name.slice(0, dot);
      if (this.structs.has(base)) return { type: tStruct(base), isConst };
      if (this.enums.has(base)) return { type: T_INT, isConst };
    }
    this.fail(`未知的类型 ${name}：struct / class / enum 要先定义`, t);
    return null;
  }

  readTemplateArgs() {
    const args = [];
    if (!this.isOp('<')) return args;
    this.p++;
    do { args.push(this.readType().type); } while (this.accept(','));
    this.expectOp('>');
    return args;
  }

  // ---------------- 顶层 ----------------
  program() {
    while (this.peek().t !== 'eof') this.topLevel();
    if (!this.funcs.has('main')) {
      throw this.err('缺少 void main()：每次调用都从它开始执行', 1);
    }
    const mains = this.funcs.get('main');
    const main = mains.find((f) => f.params.length === 0);
    if (!main) throw this.err('main 必须写成 void main()，不带参数', mains[0].line);
    if (main.type.k !== 'void') throw this.err('main 必须是 void main()', main.line);
    return {
      funcs: this.funcs,
      globals: this.globals,
      structs: this.structs,
      enums: this.enums,
      enumConsts: this.enumConsts,
    };
  }

  topLevel() {
    const t = this.peek();
    if (this.isKw('struct') || this.isKw('class')) return this.structDef();
    if (this.isKw('enum')) return this.enumDef();
    if (this.isId('using') || this.isId('typedef')) {
      this.fail('不支持 using / typedef，请直接用完整类型名（比如 std::vector 要写成 vector）', t);
    }
    if (this.isId('namespace') || this.isKw('namespace')) {
      this.fail('不支持自己定义 namespace，只有游戏提供的命名空间可用', t);
    }
    if (!this.atType()) {
      this.fail(`这里应该是类型名或 struct/class/enum 定义，但读到的是 ${this.describe(t)}`);
    }
    const { type, isConst } = this.readType();
    const nameTok = this.peek();
    const name = this.ident();

    if (this.isOp('(')) {
      const sig = this.funcRest(type, name, nameTok.line);
      const list = this.funcs.get(name) || [];
      if (list.some((f) => sameParams(f.params, sig.params))) {
        this.fail(`函数 ${name} 的参数类型重复了。重载必须参数类型不同`, nameTok);
      }
      list.push(sig);
      this.funcs.set(name, list);
      return;
    }
    this.globals.push(...this.varDecls(type, name, nameTok.line, isConst));
  }

  structDef() {
    const kw = this.next();
    const nameTok = this.peek();
    const name = this.ident();
    if (this.structs.has(name)) this.fail(`类型 ${name} 重复定义`, nameTok);
    const decl = {
      kind: kw.v,
      name,
      fields: [],
      methods: new Map(),
      ctors: [],
      line: nameTok.line,
      isClass: kw.v === 'class',
    };
    this.structs.set(name, decl);   // 先登记，允许自引用（链表 / 树）
    if (this.accept(':')) this.fail('不支持继承（: public Base），请用组合代替');
    this.expectOp('{');
    while (!this.isOp('}')) {
      if (this.peek().t === 'eof') this.fail(`类型 ${name} 没写完，缺少 }`, nameTok);
      this.member(decl);
    }
    this.p++;
    this.expectOp(';');
    return decl;
  }

  member(decl) {
    if (this.isKw('public') || this.isKw('private') || this.isKw('protected')) {
      this.p++;
      this.expectOp(':');
      return;
    }
    const t = this.peek();
    // 析构函数
    if (this.isOp('~')) {
      this.p++;
      const dn = this.ident();
      if (dn !== decl.name) this.fail(`析构函数必须叫 ~${decl.name}`, t);
      this.expectOp('(');
      this.expectOp(')');
      this.expectOp(';');
      return;
    }
    // 构造函数
    if (t.t === 'id' && t.v === decl.name && this.isOp('(', 1)) {
      this.p++;
      const sig = this.funcRest({ k: 'void' }, decl.name, t.line);
      if (decl.ctors.some((f) => sameParams(f.params, sig.params))) {
        this.fail(`构造函数参数类型重复了`, t);
      }
      decl.ctors.push(sig);
      return;
    }
    if (!this.atType()) {
      this.fail(`成员应该是「类型 + 名字」，但读到的是 ${this.describe(t)}`);
    }
    const { type, isConst } = this.readType();
    const nameTok = this.peek();
    const mname = this.ident();
    if (this.isOp('(')) {
      const sig = this.funcRest(type, mname, nameTok.line);
      const list = decl.methods.get(mname) || [];
      if (list.some((f) => sameParams(f.params, sig.params))) {
        this.fail(`成员函数 ${mname} 的参数类型重复了`, nameTok);
      }
      list.push(sig);
      decl.methods.set(mname, list);
      return;
    }
    let init = null;
    if (this.accept('=')) init = this.expr();
    this.expectOp(';');
    decl.fields.push({ type, name: mname, init, isConst, line: nameTok.line });
  }

  enumDef() {
    this.next();
    let scoped = false;
    if (this.isKw('class') || this.isKw('struct')) { this.p++; scoped = true; }
    const nameTok = this.peek();
    const name = this.ident();
    if (this.enums.has(name)) this.fail(`枚举 ${name} 重复定义`, nameTok);
    const members = new Map();
    let nextVal = 0;
    if (this.accept(':')) this.readType();
    this.expectOp('{');
    while (!this.isOp('}')) {
      const mTok = this.peek();
      const mName = this.ident();
      if (this.accept('=')) {
        const e = this.expr();
        if (e.k === 'lit' && typeof e.v === 'number') nextVal = e.v;
        else if (e.k === 'lit' && e.v instanceof Dbl) nextVal = Math.trunc(e.v.v);
        else this.fail('枚举值必须是整数常量', mTok);
      }
      members.set(mName, nextVal);
      if (!scoped) this.enumConsts.set(mName, { value: nextVal, enumName: name });
      nextVal++;
      if (!this.accept(',')) break;
    }
    this.expectOp('}');
    this.expectOp(';');
    this.enums.set(name, { name, members, scoped, line: nameTok.line });
  }

  funcRest(type, name, line) {
    this.expectOp('(');
    const params = [];
    if (!this.isOp(')')) {
      if (this.isKw('void') && this.isOp(')', 1)) {
        this.p++;
      } else {
        do {
          const pt = this.readType();
          if (pt.type.k === 'void') this.fail('参数不能是 void');
          let byRef = false;
          while (this.isOp('&')) { byRef = true; this.p++; }
          while (this.isKw('const')) this.p++;
          let pname = '';
          if (this.peek().t === 'id' && !this.isOp('=', 1)) pname = this.ident();
          let def = null;
          if (this.accept('=')) def = this.expr();
          params.push({ type: pt.type, name: pname, byRef, def, line: this.peek().line });
        } while (this.accept(','));
      }
    }
    this.expectOp(')');
    const body = this.block();
    return { type, name, params, body, line, isCtor: false };
  }

  varDecls(type, name, line, isConst) {
    const out = [];
    let curName = name;
    for (;;) {
      let arraySize = null;
      let initList = null;
      let ctorArgs = null;   // Obj p(1, 2) 这种直接构造
      if (this.isOp('[')) {
        this.p++;
        if (this.isOp(']')) { this.p++; arraySize = { k: 'lit', v: 0, line }; }
        else { arraySize = this.expr(); this.expectOp(']'); }
      }
      let init = null;
      // 声明时的直接初始化：Obj p(1, 2)。
      // 只有 struct / STL 才可能这样构造；int d = (int)x 里的 '(' 属于初始化表达式。
      const canCtor = type.k === 'struct' || type.k === 'vector'
        || type.k === 'queue' || type.k === 'stack' || type.k === 'map';
      if (!arraySize && canCtor && this.isOp('(')) {
        this.p++;
        ctorArgs = [];
        if (!this.isOp(')')) { do { ctorArgs.push(this.expr()); } while (this.accept(',')); }
        this.expectOp(')');
      } else if (this.accept('=')) {
        if (this.isOp('{')) {
          this.p++;
          initList = [];
          if (!this.isOp('}')) {
            do { initList.push(this.expr()); } while (this.accept(','));
          }
          this.expectOp('}');
        } else {
          init = this.expr();
        }
      }
      out.push({
        k: 'decl', type, name: curName, init, initList, ctorArgs, line, isConst, arraySize,
      });
      if (!this.accept(',')) break;
      curName = this.ident();
    }
    this.expectOp(';');
    return out;
  }

  block() {
    const open = this.expectOp('{');
    const body = [];
    while (!this.isOp('}')) {
      if (this.peek().t === 'eof') this.fail('代码没写完，缺少 }', open);
      body.push(this.stmt());
    }
    this.p++;
    return { k: 'block', body, line: open.line };
  }

  // ---------------- 语句 ----------------
  stmt() {
    const t = this.peek();
    if (this.isOp('{')) return this.block();
    if (this.isOp(';')) { this.p++; return { k: 'block', body: [], line: t.line }; }

    if (this.isKw('cout')) {
      this.p++;
      const parts = [];
      this.inCout = true;
      try {
        while (this.accept('<<')) parts.push(this.ternary());
      } finally {
        this.inCout = false;
      }
      this.expectOp(';');
      if (!parts.length) this.fail('cout 后面要写 << 表达式', t);
      return { k: 'cout', parts, line: t.line };
    }
    if (this.isKw('if')) {
      this.p++;
      this.expectOp('(');
      const cond = this.expr();
      this.expectOp(')');
      const then = this.stmt();
      let els = null;
      if (this.acceptKw('else')) els = this.stmt();
      return { k: 'if', cond, then, else: els, line: t.line };
    }
    if (this.isKw('while')) {
      this.p++;
      this.expectOp('(');
      const cond = this.expr();
      this.expectOp(')');
      return { k: 'while', cond, body: this.stmt(), line: t.line };
    }
    if (this.isKw('do')) {
      this.p++;
      const body = this.stmt();
      if (!this.acceptKw('while')) this.fail('do 后面必须跟 while (条件);');
      this.expectOp('(');
      const cond = this.expr();
      this.expectOp(')');
      this.expectOp(';');
      return { k: 'do', cond, body, line: t.line };
    }
    if (this.isKw('for')) return this.forStmt();
    if (this.isKw('switch')) return this.switchStmt();
    if (this.isKw('return')) {
      this.p++;
      let e = null;
      if (!this.isOp(';')) e = this.expr();
      this.expectOp(';');
      return { k: 'return', e, line: t.line };
    }
    if (this.isKw('break')) { this.p++; this.expectOp(';'); return { k: 'break', line: t.line }; }
    if (this.isKw('continue')) { this.p++; this.expectOp(';'); return { k: 'continue', line: t.line }; }

    if (this.atType()) {
      const { type, isConst } = this.readType();
      const n0 = this.ident();
      const decls = this.varDecls(type, n0, t.line, isConst);
      return decls.length === 1 ? decls[0] : { k: 'decls', list: decls, line: t.line };
    }

    const e = this.expr();
    this.expectOp(';');
    return { k: 'expr', e, line: t.line };
  }

  forStmt() {
    const t = this.next();
    this.expectOp('(');
    let init = null;
    if (this.isOp(';')) {
      this.p++;
    } else if (this.atType()) {
      const { type, isConst } = this.readType();
      const n0 = this.ident();
      const decls = this.varDecls(type, n0, t.line, isConst);
      init = decls.length === 1 ? decls[0] : { k: 'decls', list: decls, line: t.line };
    } else {
      const list = [this.expr()];
      while (this.accept(',')) list.push(this.expr());
      this.expectOp(';');
      init = { k: 'expr', e: list.length === 1 ? list[0] : { k: 'comma', list, line: t.line }, line: t.line };
    }
    let cond = null;
    if (!this.isOp(';')) cond = this.expr();
    this.expectOp(';');
    let step = null;
    if (!this.isOp(')')) {
      const list = [this.expr()];
      while (this.accept(',')) list.push(this.expr());
      step = list.length === 1 ? list[0] : { k: 'comma', list, line: t.line };
    }
    this.expectOp(')');
    return { k: 'for', init, cond, step, body: this.stmt(), line: t.line };
  }

  switchStmt() {
    const t = this.next();
    this.expectOp('(');
    const subject = this.expr();
    this.expectOp(')');
    this.expectOp('{');
    const cases = [];
    let def = null;
    while (!this.isOp('}')) {
      if (this.acceptKw('case')) {
        const value = this.expr();
        this.expectOp(':');
        const body = [];
        while (!this.isOp('}') && !this.isKw('case') && !this.isKw('default')) body.push(this.stmt());
        cases.push({ value, body });
      } else if (this.acceptKw('default')) {
        this.expectOp(':');
        const body = [];
        while (!this.isOp('}') && !this.isKw('case') && !this.isKw('default')) body.push(this.stmt());
        def = body;
      } else {
        this.fail('switch 里只能写 case 或 default');
      }
    }
    this.p++;
    return { k: 'switch', subject, cases, def, line: t.line };
  }

  // ---------------- 表达式 ----------------
  expr() { return this.assign(); }

  assign() {
    const left = this.ternary();
    const t = this.peek();
    if (t.t === 'op' && ASSIGN_OPS.has(t.v)) {
      this.p++;
      const value = this.assign();
      return { k: 'assign', op: t.v, target: left, value, line: t.line };
    }
    return left;
  }

  ternary() {
    const cond = this.binary(0);
    if (this.isOp('?')) {
      const t = this.next();
      const a = this.assign();
      this.expectOp(':');
      const b = this.assign();
      return { k: 'tern', cond, a, b, line: t.line };
    }
    return cond;
  }

  binary(level) {
    const LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '<=', '>', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
    if (level >= LEVELS.length) return this.unary();
    let left = this.binary(level + 1);
    for (;;) {
      const t = this.peek();
      // cout 里的 << 是流插入，不是左移
      if (this.inCout && t.t === 'op' && (t.v === '<<' || t.v === '>>')) break;
      if (t.t === 'op' && LEVELS[level].includes(t.v)) {
        this.p++;
        left = { k: 'bin', op: t.v, a: left, b: this.binary(level + 1), line: t.line };
      } else break;
    }
    return left;
  }

  unary() {
    const t = this.peek();
    // C 风格强制转换：(int)x —— 必须在 '(' 被消费前判断
    if (t.t === 'op' && t.v === '(') {
      const saved = this.p;
      this.p++;   // 吃掉 '('
      let ty = null;
      const nxt = this.peek();
      // Enum::Member 是值，不是类型，别被 readType 当成类型吃掉
      const isEnumMember = nxt.t === 'id' && nxt.v.includes('::')
        && this.enums.has(nxt.v.split('::')[0]);
      if (!isEnumMember && this.atType()) {
        try { ty = this.readType().type; } catch { ty = null; }
      }
      if (ty && this.isOp(')')) {
        this.p++;   // 吃掉 ')'
        return { k: 'cast', type: ty, a: this.unary(), line: t.line };
      }
      this.p = saved;   // 不是强制转换，回退
    }
    if (t.t === 'op' && (t.v === '++' || t.v === '--')) {
      this.p++;
      const target = this.unary();
      this.checkLvalue(target, t);
      return { k: 'preinc', op: t.v, target, line: t.line };
    }
    if (t.t === 'op' && ['-', '!', '~', '+', '*', '&'].includes(t.v)) {
      this.p++;
      const operand = this.unary();
      if (t.v === '+') return operand;
      return { k: 'un', op: t.v, a: operand, line: t.line };
    }
    return this.postfix();
  }

  checkLvalue(e, tok) {
    const ok = e.k === 'name' || e.k === 'host' || e.k === 'index' || e.k === 'member'
      || (e.k === 'un' && e.op === '*');
    if (!ok) this.fail('++ / -- 只能用在变量或迭代器上', tok);
  }

  postfix() {
    let e = this.primary();
    for (;;) {
      const t = this.peek();
      if (this.isOp('++') || this.isOp('--')) {
        this.checkLvalue(e, t);
        this.p++;
        e = { k: 'postinc', op: t.v, target: e, line: t.line };
        continue;
      }
      if (this.isOp('(')) {
        this.p++;
        const args = [];
        if (!this.isOp(')')) { do { args.push(this.expr()); } while (this.accept(',')); }
        this.expectOp(')');
        e = { k: 'call', callee: e, args, line: t.line };
        continue;
      }
      if (this.isOp('[')) {
        this.p++;
        const idx = this.expr();
        this.expectOp(']');
        e = { k: 'index', a: e, idx, line: t.line };
        continue;
      }
      if (this.isOp('.') || this.isOp('->')) {
        this.p++;
        const m = this.ident();
        if (this.isOp('(')) {
          this.p++;
          const args = [];
          if (!this.isOp(')')) { do { args.push(this.expr()); } while (this.accept(',')); }
          this.expectOp(')');
          e = { k: 'methodCall', obj: e, name: m, args, line: t.line };
        } else {
          e = { k: 'member', a: e, name: m, line: t.line };
        }
        continue;
      }
      break;
    }
    return e;
  }

  primary() {
    const t = this.next();
    if (t.t === 'num') return { k: 'lit', v: t.v, line: t.line };
    if (t.t === 'str') return { k: 'lit', v: t.v, line: t.line };
    if (t.t === 'kw' && (t.v === 'true' || t.v === 'false')) return { k: 'lit', v: t.v === 'true', line: t.line };
    if (t.t === 'kw' && t.v === 'endl') return { k: 'lit', v: '\n', line: t.line };
    if (t.t === 'kw' && t.v === 'pair') {
      this.expectOp('(');
      const a = this.expr();
      this.expectOp(',');
      const b = this.expr();
      this.expectOp(')');
      return { k: 'pairLit', a, b, line: t.line };
    }
    if (t.t === 'kw' && STL_TYPES.has(t.v)) {
      // vector<int>() 这种临时对象
      this.p--;
      const ty = this.readType().type;
      this.expectOp('(');
      const args = [];
      if (!this.isOp(')')) { do { args.push(this.expr()); } while (this.accept(',')); }
      this.expectOp(')');
      return { k: 'tempCtor', type: ty, args, line: t.line };
    }
    if (t.t === 'op' && t.v === '{') {
      const items = [];
      if (!this.isOp('}')) { do { items.push(this.expr()); } while (this.accept(',')); }
      this.expectOp('}');
      return { k: 'listLit', items, line: t.line };
    }
    if (t.t === 'id') {
      if (t.v === 'sizeof') {
        if (this.isOp('(')) {
          this.p++;
          if (this.atType()) { this.readType(); this.expectOp(')'); return { k: 'lit', v: 4, line: t.line }; }
          const inner = this.expr();
          this.expectOp(')');
          return { k: 'sizeof', a: inner, line: t.line };
        }
        return { k: 'sizeof', a: this.unary(), line: t.line };
      }
      if (t.v.startsWith(`${this.ns}::`)) {
        return { k: 'host', name: t.v.slice(this.ns.length + 2), line: t.line };
      }
      const parts = t.v.split('::');
      if (parts.length === 2) {
        const en = this.enums.get(parts[0]);
        if (en && en.members.has(parts[1])) return { k: 'lit', v: en.members.get(parts[1]), line: t.line };
        if (this.structs.has(parts[0])) this.fail(`不支持 ${t.v}（静态成员）`, t);
        this.fail(`未知的 ${t.v}：可用的只有 enum 值、struct 类型，或 ${this.ns}:: 变量`, t);
      }
      if (this.enumConsts.has(t.v)) return { k: 'lit', v: this.enumConsts.get(t.v).value, line: t.line };
      return { k: 'name', name: t.v, line: t.line };
    }
    if (t.t === 'op' && t.v === '(') {
      const e = this.expr();
      this.expectOp(')');
      return e;
    }
    this.fail(`这里缺少一个值或表达式，读到的是 ${this.describe(t)}`, t);
    return null;
  }
}

export function parseProgram(toks, namespace, err) {
  return new Parser(toks, namespace, err).program();
}

export { typeName };
