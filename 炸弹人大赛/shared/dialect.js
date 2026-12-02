// 类 C++ 子集解释器（炸弹人 / 五子棋 / 赛车共用）
//
// 支持：int/long/short/char/unsigned/bool/double/float/pair/string、
//       struct / class（字段 + 成员函数 + 构造函数）、enum / enum class、
//       函数重载、引用参数、STL（vector / map / queue / stack）、swap、
//       if/else/while/do/for/switch、cout、#include、#define。
//
// 仍然不支持：指针 / new / delete、继承、自定义模板、迭代器（begin/end）、
//             cin / printf、std:: 前缀、异常（try/catch）。
import { DialectError, TimeLimitError } from './cpp/errors.js';
import { Pair } from './cpp/values.js';
import { lex } from './cpp/lexer.js';
import { parseProgram } from './cpp/parser.js';
import { Interpreter } from './cpp/interpreter.js';
import { typeName } from './cpp/types.js';

export { DialectError, TimeLimitError, Pair };

export function createDialect({ namespace, header, label, timeLimitMs = 50 }) {
  const NS = namespace;
  const err = (msg, line) => new DialectError(msg, line);

  function parse(src) {
    const defines = new Map();
    const toks = lex(src, header, defines, err);
    return parseProgram(toks, NS, err);
  }

  function checkCode(src) {
    try {
      parse(src);
      return [];
    } catch (e) {
      if (e instanceof DialectError) return [{ line: e.line || 1, message: e.message }];
      return [{ line: 1, message: String(e && e.message) }];
    }
  }

  class BoundInterpreter extends Interpreter {
    constructor(ast) { super(ast, err, timeLimitMs); }
  }

  function makeInterpreter(src) {
    return new BoundInterpreter(parse(src));
  }

  return {
    namespace: NS,
    header,
    label,
    timeLimitMs,
    lex: (src) => lex(src, header, new Map(), err),
    parse,
    checkCode,
    Interpreter: BoundInterpreter,
    makeInterpreter,
    Pair,
    DialectError,
    TimeLimitError,
    typeName,
  };
}

export { DialectError as BombError };
