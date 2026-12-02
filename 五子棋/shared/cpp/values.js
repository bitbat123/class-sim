// 运行时值容器：浮点数、结构体对象、STL 容器、引用参数。
// 与 JS 原生 number / boolean / string 一起构成全部可取值。

/** 浮点数。和 int 区分开，让算术能判断要不要按浮点算。 */
export class Dbl {
  constructor(v) { this.v = Number(v); }
  toString() { return String(this.v); }
}

/** 二维坐标（兼容原有 API） */
export class Pair {
  constructor(first, second) {
    this.first = first;
    this.second = second;
  }
}

/** struct / class 实例：字段表 + 指向类型声明 */
export class Obj {
  constructor(decl) {
    this.decl = decl;
    this.fields = new Map();
  }
}

/** vector<T> */
export class Vec {
  constructor(elem) { this.elem = elem; this.arr = []; }
}

/** map<K, V>：键做规范化，因为 JS Map 区分 1 和 "1" */
export class MapC {
  constructor(key, val) {
    this.key = key;
    this.val = val;
    this.m = new globalThis.Map();
  }
}

/** queue<T>：用数组 + 头指针，避免 shift 的 O(n) */
export class QueueC {
  constructor(elem) { this.elem = elem; this.a = []; this.h = 0; }
  get len() { return this.a.length - this.h; }
  compact() {
    if (this.h > 64 && this.h * 2 > this.a.length) {
      this.a = this.a.slice(this.h);
      this.h = 0;
    }
  }
}

/** stack<T> */
export class StackC {
  constructor(elem) { this.elem = elem; this.a = []; }
}

/** 引用参数：指向调用方的变量槽，写它就等于写调用方 */
export class Ref {
  constructor(slot) { this.slot = slot; }
}

/**
 * 迭代器：指向容器里的一个位置。
 * 只存「容器 + 下标」，所以容器元素被改后迭代器仍然有效（原生 C++ 会失效，这里更宽松）。
 */
export class Iter {
  constructor(container, index) {
    this.c = container;
    this.i = index;
  }
}