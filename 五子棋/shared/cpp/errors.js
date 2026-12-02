// 错误类型

export class DialectError extends Error {
  constructor(message, line) {
    super(message);
    this.name = 'DialectError';
    this.line = line;
  }
}

export class TimeLimitError extends DialectError {
  constructor(line, ms) {
    super(`运行超时（单次最多 ${ms}ms），检查是不是有死循环`, line);
    this.name = 'TimeLimitError';
  }
}
