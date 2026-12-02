import React, { useState } from 'react';

/**
 * 语法速查：给完全不会写 C++ 的同学看的入门卡。
 * 每条都是「能直接抄进编辑器」的最小片段。
 */
export const SYNTAX_CARDS = [
  {
    title: '1. 最小可运行程序',
    note: '复制粘贴就能跑。所有代码都写在大括号里，句尾分号不能少。',
    code: `#include<bomb.h>

void main() {
  bomb::player_dir = 1;
}`,
  },
  {
    title: '2. 变量：类型 名字 = 初值;',
    note: '还能写 double（小数）、string（字符串）。不用写 using namespace，直接用 命名空间::变量。',
    code: `int hp = 100;
bool alive = true;
double rate = 1.5;
string name = "小明";
char c = 'A';`,
  },
  {
    title: '3. 算数运算符',
    note: '整数相除会舍去小数（7/2 = 3）；只要有一个是 double 就按小数算（7.0/2 = 3.5）。',
    code: `int a = 7 + 3;
int b = 7 - 3;
int c = 7 * 3;
int d = 7 / 3;
int e = 7 % 3;
a = a + 1;
a += 5;`,
  },
  {
    title: '4. 比较与逻辑',
    note: '结果只有 true / false，可以塞进 int（1 或 0）。',
    code: `bool ok = a > 3 && b < 10;
bool either = a == 3 || b != 3;
bool notIt = !ok;`,
  },
  {
    title: '5. if / else if / else',
    note: '花括号不能省，即使只有一行。',
    code: `if (hp > 50) {
  hp = 50;
} else if (hp > 20) {
  hp = 20;
} else {
  hp = 0;
}`,
  },
  {
    title: '6. for 循环',
    note: '最常用的循环。三个部分用分号隔开。',
    code: `for (int i = 0; i < 10; i++) {
  if (i % 2 == 0) {
    cout << i << endl;
  }
}`,
  },
  {
    title: '7. while / do-while',
    note: 'while 先判断再执行；do-while 至少执行一次。',
    code: `int i = 0;
while (i < 10) {
  i++;
}

int k = 0;
do {
  k++;
} while (k < 5);`,
  },
  {
    title: '8. switch',
    note: '每个 case 后必须写 break，否则会往下继续执行。',
    code: `int d = 2;
switch (d) {
  case 0: cout << "上" << endl; break;
  case 1: cout << "右" << endl; break;
  default: cout << "其它" << endl;
}`,
  },
  {
    title: '9. 数组',
    note: '长度必须是常量，最大 10000。下标从 0 开始。想要可变长度就用 vector。',
    code: `int arr[5];
arr[0] = 10;
arr[1] = 20;
int a[3] = {1, 2, 3};
int s = arr[0] + arr[1];`,
  },
  {
    title: '10. 函数',
    note: '写在 main 前面。可以递归（上限 200 层）。同名不同参数就是重载。',
    code: `int add(int x, int y) {
  return x + y;
}

bool isEven(int x) {
  return x % 2 == 0;
}

// 重载：同名、参数不同
double add(double a, double b) {
  return a + b;
}

void main() {
  int n = add(3, 4);        // 7
  double d = add(1.5, 2.5); // 4
}`,
  },
  {
    title: '11. pair（坐标）',
    note: 'pair 用 .first / .second 取值。自定义 struct 用法类似，但字段名自己起。',
    code: `pair p = bomb::player_pos;
int x = p.first;
int y = p.second;
pair q = pair(x + 1, y);`,
  },
  {
    title: '12. cout 打印',
    note: '输出显示在「控制台」面板，调试用。endl 表示换行。<< 后面可以接任意表达式。',
    code: `cout << "x = " << 123 << endl;
int a = 2, b = 3;
cout << "a+b=" << a + b << ", a*b=" << a * b << endl;`,
  },
  {
    title: '13. 数组初始化列表',
    note: '花括号一次填完；[] 留空表示长度由列表推断。没写的元素自动为 0。',
    code: `int a[4] = {10, 20, 30};     // a[3] 自动是 0
int b[] = {1, 2, 3, 4, 5};   // 长度自动推断成 5
int n = sizeof(b);           // 20（每个 int 算 4 字节）`,
  },
  {
    title: '14. 各种数字写法',
    note: '十六进制、二进制、八进制、数字分隔符、整数后缀都支持。字符用单引号。',
    code: `int hex = 0xFF;        // 255
int bin = 0b1010;      // 10
int oct = 010;         // 8
int big = 1'000'000;   // 1000000
long l = 100L;         // 后缀会忽略
int c = 'A';           // 65
int nl = '\\n';         // 10`,
  },
  {
    title: '15. auto 与 constexpr',
    note: 'auto 按初始值推断类型（必须给初值）；constexpr 等于 const，可以当数组长度。',
    code: `auto x = 42;          // int
auto flag = true;     // bool
constexpr int N = 8;  // 常量，可当数组长度
int board[N];`,
  },
  {
    title: '16. 前缀自增 / 复合赋值',
    note: '++i 和 i++ 都能用。位运算也有复合赋值。',
    code: `int i = 5;
int a = ++i;      // i 先加 1，a = 6
int b = i++;      // b = 6，i 变成 7

int m = 1;
m <<= 4;          // 16
m |= 3;           // 19
m &= 0x0F;        // 3`,
  },
  {
    title: '17. 内置 abs / min / max',
    note: '不用 include 直接用，和原生 C++ 的 <cstdlib> / <algorithm> 一致。自己定义同名函数会覆盖内置。',
    code: `cout << abs(-7) << endl;      // 7
cout << min(3, 9) << endl;    // 3
cout << max(3, 9) << endl;    // 9`,
  },
  {
    title: '18. 浮点数 double',
    note: '写小数就是 double。int 与 double 混算会自动变成浮点；纯整数除法仍然向下取整。',
    code: `double x = 1.5;
double y = 2.25;
cout << x + y << endl;          // 3.75

int a = 7, b = 2;
cout << a / b << endl;          // 3   （整数除法）
cout << (double)a / b << endl;  // 3.5 （强制转浮点）`,
  },
  {
    title: '19. struct（字段 + 构造函数 + 成员函数）',
    note: 'struct 里可以放字段、构造函数和成员函数。成员函数里可以直接写字段名。',
    code: `struct Point {
  int x;
  int y;
  Point(int a, int b) { x = a; y = b; }
  int sum() { return x + y; }
};

Point p(3, 4);
cout << p.sum() << endl;   // 7
p.x = 10;
cout << p.x + p.y;         // 14`,
  },
  {
    title: '20. enum / enum class',
    note: '普通 enum 的成员可以直接当整数；enum class 必须写 Enum::Value，更安全。',
    code: `enum Dir { UP, RIGHT, DOWN, LEFT };
int d = RIGHT;              // 1

enum class Color { Red = 1, Green = 2 };
int c = (int)Color::Green;  // 2`,
  },
  {
    title: '21. 函数重载',
    note: '同名函数只要参数类型不同就能共存，按你传的类型自动选。',
    code: `int area(int side) { return side * side; }
int area(int w, int h) { return w * h; }
double area(double r) { return 3.14159 * r * r; }

cout << area(5) << endl;     // 25
cout << area(3, 4) << endl;  // 12
cout << area(2.0) << endl;   // 12.5664`,
  },
  {
    title: '22. vector（动态数组）',
    note: '最常用的容器。push_back 追加，size 取长度，[i] 读写元素。',
    code: `vector<int> v;
v.push_back(10);
v.push_back(20);
cout << v.size() << endl;   // 2
cout << v[0] << endl;       // 10

for (int i = 0; i < v.size(); i++) {
  cout << v[i] << " ";
}`,
  },
  {
    title: '23. map（键值表）',
    note: '用方括号取值时，键不存在会自动建一个默认值。',
    code: `map<int, int> cnt;
cnt[5] = 1;
cnt[5] = cnt[5] + 1;
cout << cnt[5] << endl;       // 2
cout << cnt.size() << endl;   // 1
cout << cnt.count(5) << endl; // 1`,
  },
  {
    title: '24. queue / stack',
    note: 'queue 先进先出（BFS 常用），stack 后进先出（DFS / 括号匹配常用）。',
    code: `queue<int> q;
q.push(1); q.push(2);
cout << q.front() << endl;  // 1
q.pop();
cout << q.front() << endl;  // 2

stack<int> s;
s.push(1); s.push(2);
cout << s.top() << endl;    // 2
s.pop();
cout << s.top() << endl;    // 1`,
  },
  {
    title: '25. swap 与引用参数',
    note: 'swap(a, b) 直接交换两个变量。自己写交换函数一定要加 &，否则改不到外面。',
    code: `int a = 1, b = 2;
swap(a, b);
cout << a << "," << b << endl;   // 2,1

void mySwap(int &x, int &y) {
  int t = x; x = y; y = t;
}`,
  },
  {
    title: '26. 迭代器（遍历容器）',
    note: 'begin() 指向第一个，end() 指向最后一个的后面。!= end() 就继续，++ 往前走，*it 取值。',
    code: `vector<int> v;
v.push_back(1); v.push_back(2); v.push_back(3);

// auto 版（推荐）
for (auto it = v.begin(); it != v.end(); ++it) {
  cout << *it << " ";
}

// 显式写类型也行
for (vector<int>::iterator it = v.begin(); it != v.end(); it++) {
  cout << *it << " ";
}`,
  },
  {
    title: '27. sort / reverse（排序与反转）',
    note: '两个函数都吃「迭代器区间」，左闭右开。sort 从小到大排。',
    code: `vector<int> v;
v.push_back(3); v.push_back(1); v.push_back(2);

sort(v.begin(), v.end());
cout << v[0] << v[1] << v[2] << endl;  // 123

reverse(v.begin(), v.end());
cout << v[0] << v[1] << v[2] << endl;  // 321

// 只想排前两个：sort(v.begin(), v.begin() + 2)`,
  },
  {
    title: '28. 迭代器改值 / 求长度',
    note: '*it 可以直接赋值。end() - begin() 就是元素个数。',
    code: `vector<int> v;
v.push_back(1); v.push_back(2);

auto it = v.begin();
*it = 99;              // 改第一个元素
cout << v[0] << endl;  // 99

int n = v.end() - v.begin();
cout << n << endl;     // 2

it = it + 1;
cout << *it << endl;   // 2`,
  },
  {
    title: '29. map 迭代器',
    note: 'map 的 *it 拿到的是「值」，不是键值对（这里做了简化）。',
    code: `map<int, int> m;
m[1] = 10;
m[2] = 20;

int sum = 0;
for (auto it = m.begin(); it != m.end(); ++it) {
  sum += *it;          // 累加所有值
}
cout << sum << endl;   // 30`,
  },
  {
    title: '30. string 字符串',
    note: 'string 可以用 + 拼接，有 size / substr / at / find。',
    code: `string s = "hello";
cout << s.size() << endl;       // 5
cout << s.substr(1, 3) << endl; // ell
cout << s.at(0) << endl;        // h
cout << s.find("ll") << endl;   // 2
string t = s + " world";`,
  },
];

// 最容易踩的 10 个坑（每条都是真实报错）
export const PITFALLS = [
  ['int main()', '必须是 void main()'],
  ['return 0;', 'void main 里不能 return'],
  ['#include<iostream>', '只能 include 游戏指定头文件'],
  ['std::cout', '没有 std，直接写 cout'],
  ["cout << \"a\" + 1", '不支持字符串拼接'],
  ['int a = 1, b = 2;', '支持，但很多同学漏写类型 → 用 int a = 1; int b = 2;'],
  ['if (x > 1) a = 2;', '必须加 {}，即使只有一行'],
  ['int a[n] 里 n 是变量', '数组长度必须是编译期常量；要动态大小请用 vector<int>'],
  ['double 和 int 混着比大小', '可以，会自动升格；但 cout 默认只留 6 位有效数字'],
  ['pass / def / print', '这是 C++，不是 Python'],
  ['sizeof(a) / sizeof(a[0])', '第二项能算但没意义，直接写数组长度更清楚'],
  ['自己写的交换函数忘了加 &', 'void mySwap(int x, int y) 改不到外面；要写 int &x, int &y'],
  ['a[b[1]]', '支持嵌套下标，但下标越界会直接报错（比原生 C++ 严格）'],
];
// 与原生 C++ 的完整差异对照表（三款游戏通用）
export const DIFF_TABLE = [
  ['执行方式', '编译成机器码后运行', '自研解释器逐句解释执行', '没有编译产物'],
  ['运行时间', '无限制（除非题目要求）', '每次 main() 最多 50ms', '超时本次调用作废'],
  ['死循环', '程序会挂住', '约 20 万步上限后中止', '不会卡死页面'],
  ['头文件', '任意 #include<x>', '只允许该游戏的唯一头文件', '写 iostream 直接报错'],
  ['宏 / 预处理', '#define、#pragma、#if 等', '支持 #include 与简单的 #define', '#pragma / #if / 带参宏不支持'],
  ['标准库', 'std:: 全部可用', 'vector / map / queue / stack + 迭代器 + sort / reverse + abs / min / max / sqrt / pow', '其它 STL 算法（find / count / accumulate 等）仍需自己写'],
  ['输入输出', 'cout / cin / printf', '支持 cout（调试用）', 'cin 和 printf 不支持；输出显示在「控制台」面板'],
  ['可用类型', '全部内置类型', 'int / double / bool / char / string / pair / struct / class / vector 等', '整数类型统一按 int 处理'],
  ['浮点数', 'float / double', '支持', 'double 与 int 混算会自动升格为浮点'],
  ['字符类型', 'char', '支持', "'A' 会转成 65，可直接参与运算"],
  ['字符串', 'std::string', '支持 string 类型与 "abc" 字面量', '有 size / length / substr / at / find / empty'],
  ['无符号类型', 'unsigned / size_t', '支持（等同 int）', '没有真正的无符号语义'],
  ['指针', 'int*、&、new、delete', '不支持', '无解引用、无取地址、无动态分配'],
  ['引用', 'int&', '支持（仅参数）', '可以写 void f(int &x)，函数内改 x 会影响调用方'],
  ['数组', 'int a[10]、std::vector', '支持 int a[10]; int a[]={1,2,3};', '长度 1–1000；[] 由初始化列表推断'],
  ['结构体 / 类', 'struct / class', '支持（字段 + 成员函数 + 构造函数）', '不支持继承、虚函数、静态成员'],
  ['枚举', 'enum / enum class', '都支持', 'enum class 的成员要用 Enum::Value'],
  ['类型别名', 'typedef / using', '不支持', '—'],
  ['常量修饰', 'const / constexpr', '都支持', '—'],
  ['auto 推导', '支持', '支持', '必须带初始值，按值的类型推断'],
  ['static / extern / inline', '支持', '不支持', '—'],
  ['sizeof', '支持', '支持', 'int / bool 按 4 字节；数组返回总字节数'],
  ['main 签名', 'int main(int argc, char** argv)', '必须 void main()', '不能带参数、不能 return 0'],
  ['main 调用次数', '启动时 1 次', '每回合 / 每帧 1 次', '要在每次调用里决定动作'],
  ['do-while', '支持', '支持', '—'],
  ['switch / case / default', '支持', '支持（含贯穿）', '每个 case 后记得 break'],
  ['goto', '支持', '不支持', '—'],
  ['三元运算符', 'a ? b : c', '支持', '—'],
  ['位运算', '& | ^ ~ << >>', '支持', '按 32 位整数运算'],
  ['逗号声明', 'int a = 1, b = 2;', '支持', '—'],
  ['数字字面量', '十进制 / 0x / 0 / 0b / 1\'000', '全部支持', '后缀 u L LL 可写但无实际作用'],
  ['类型转换', '(int)x、static_cast', '支持 (int)x / (double)x', 'static_cast 不支持'],
  ['自增自减', 'i++、--i', '支持（前缀/后缀均可）', '—'],
  ['复合赋值', '+= -= *= /= %= &= |= ^= <<= >>=', '全部支持', '—'],
  ['数组越界', '未定义行为', '直接报错并作废本次调用', '比 C++ 安全'],
  ['函数', '支持', '支持（可递归，深度 200）', '返回值可以是任意类型'],
  ['函数重载', '支持', '支持（按参数类型区分）', '参数类型完全相同时才算重复定义'],
  ['默认参数', '支持', '支持', '—'],
  ['可变参数', '支持', '不支持', '—'],
  ['lambda', '支持', '不支持', '改写成普通函数'],
  ['自定义模板', '支持', '不支持', '只有 vector / map / queue / stack 四个内置模板可以用'],
  ['迭代器', 'begin / end / ++ / *it', '支持（vector 与 map）', '不支持随机访问 it[i]，用 *(it+i)'],
  ['函数指针', '支持', '不支持', '—'],
  ['命名空间', '任意 namespace', '只允许游戏规定的那一个', '不能用 using namespace'],
  ['异常', 'try / catch / throw', '不支持', '出错即本次调用失败'],
  ['多线程', 'std::thread', '不支持', '单线程执行'],
  ['内存管理', '手动或智能指针', '不需要也不能管理', '无法申请 / 释放内存'],
  ['多文件 / 链接', '支持', '不支持', '只有一份代码'],
  ['整数溢出', '未定义行为', '不溢出（JS 双精度）', '超大数不建议'],
  ['整除负数', '向零取整（C++11 起）', '向零取整', '与 C++ 一致'],
  ['取模负数', '符号跟随被除数', '同 C++', '与 C++ 一致'],
  ['全局变量', '支持', '支持（跨调用保留状态）', '可用来缓存地图等'],
];

/**
 * 文档抽屉：默认折叠，右下角悬浮按钮打开，点遮罩或 × 关闭。
 * 内容 = 与原生 C++ 的 50 项差异 + 本游戏全部 API。
 */
export default function DocsPanel({ api }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('api');

  return (
    <>
      {/* 折叠状态：右下角悬浮按钮（明显的打开提示） */}
      {!open && (
        <button className="docs-fab" onClick={() => setOpen(true)} title="查看语言说明与本游戏全部变量">
          <span className="docs-fab-icon">📘</span>
          <span className="docs-fab-text">语言说明 / API</span>
          <span className="docs-fab-badge">{DIFF_TABLE.length + api.writable.length + api.readonly.length + api.funcs.length}</span>
        </button>
      )}

      {open && (
        <div className="docs-drawer-mask" onClick={() => setOpen(false)}>
          <aside className="docs-drawer" onClick={(e) => e.stopPropagation()}>
            <header className="docs-drawer-head">
              <h3>📘 语言说明与 {api.ns}:: API</h3>
              <button className="docs-close" onClick={() => setOpen(false)} aria-label="关闭">×</button>
            </header>

            <div className="docs-tabs">
              <button className={tab === 'api' ? 'on' : ''} onClick={() => setTab('api')}>
                {api.ns}:: 变量与函数
              </button>
              <button className={tab === 'diff' ? 'on' : ''} onClick={() => setTab('diff')}>
                与原生 C++ 的差异（{DIFF_TABLE.length} 项）
              </button>
              <button className={tab === 'syntax' ? 'on' : ''} onClick={() => setTab('syntax')}>
                语法速查（{SYNTAX_CARDS.length} 条）
              </button>
            </div>

            <div className="docs-drawer-body">
              {tab === 'api' ? (
                <div className="docs-body">
                  <p className="muted small">
                    头文件 <code>#include&lt;{api.header}&gt;</code>，命名空间 <code>{api.ns}::</code>，
                    入口 <code>void main()</code>，{api.freq}。
                  </p>

                  <h4>✅ 可写变量（只有这些）</h4>
                  <table className="docs-table">
                    <thead><tr><th>变量</th><th>类型</th><th>范围</th><th>说明</th></tr></thead>
                    <tbody>
                      {api.writable.map(([n, t, r, d], i) => (
                        <tr key={i}><td><code>{api.ns}::{n}</code></td><td>{t}</td><td>{r}</td><td>{d}</td></tr>
                      ))}
                    </tbody>
                  </table>

                  <h4>📖 只读变量</h4>
                  <table className="docs-table">
                    <thead><tr><th>变量</th><th>类型</th><th>说明</th></tr></thead>
                    <tbody>
                      {api.readonly.map(([n, t, d], i) => (
                        <tr key={i}><td><code>{api.ns}::{n}</code></td><td>{t}</td><td>{d}</td></tr>
                      ))}
                    </tbody>
                  </table>

                  <h4>🔧 只读函数</h4>
                  <table className="docs-table">
                    <thead><tr><th>函数</th><th>返回</th><th>说明</th></tr></thead>
                    <tbody>
                      {api.funcs.map(([sig, ret, d], i) => (
                        <tr key={i}><td><code>{api.ns}::{sig}</code></td><td>{ret}</td><td>{d}</td></tr>
                      ))}
                    </tbody>
                  </table>

                  <h4>❌ 常见错误</h4>
                  <table className="docs-table">
                    <thead><tr><th>写法</th><th>结果</th></tr></thead>
                    <tbody>
                      {api.errors.map(([w, r], i) => (
                        <tr key={i}><td><code>{w}</code></td><td>{r}</td></tr>
                      ))}
                    </tbody>
                  </table>

                  <h4>规则要点</h4>
                  <ul className="rules-ul">{api.rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
              ) : tab === 'syntax' ? (
                <div className="docs-body">
                  <p className="muted small">
                    第一次写 C++ 就从这里抄。每张卡片都是能直接跑的最小例子，
                    点「复制」可以整段粘进编辑器。
                  </p>

                  {SYNTAX_CARDS.map((card) => (
                    <details key={card.title} className="syntax-card" open>
                      <summary>
                        <span>{card.title}</span>
                        <button
                          type="button"
                          className="syntax-copy"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            try { navigator.clipboard.writeText(card.code); } catch (err) { /* 忽略 */ }
                          }}
                        >
                          复制
                        </button>
                      </summary>
                      <p className="muted small">{card.note}</p>
                      <pre className="subset">{card.code}</pre>
                    </details>
                  ))}

                  <h4>⚠️ 最容易写错的 {PITFALLS.length} 处</h4>
                  <table className="docs-table">
                    <thead><tr><th>你写的</th><th>为什么错</th></tr></thead>
                    <tbody>
                      {PITFALLS.map(([w, r], i) => (
                        <tr key={i}><td><code>{w}</code></td><td>{r}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="docs-body">
                  <p className="muted small">
                    本游戏使用自研的类 C++ 解释器，不是真正的 C++ 编译器。下表是全部差异，未列出的特性一律不支持。
                  </p>
                  <table className="docs-table">
                    <thead>
                      <tr><th>项目</th><th>原生 C++</th><th>本方言</th><th>说明</th></tr>
                    </thead>
                    <tbody>
                      {DIFF_TABLE.map(([item, cpp, ours, note], i) => (
                        <tr key={i}><td>{item}</td><td>{cpp}</td><td className="ours">{ours}</td><td className="muted">{note}</td></tr>
                      ))}
                    </tbody>
                  </table>
                  <h4>支持的语言子集</h4>
                  <pre className="subset">{`类型：      int  bool  pair  void
字面量：    非负整数   true   false   pair(a, b)
运算符：    + - * / %    < <= > >= == !=    && || !    ++ --    = += -= *= /= %=
语句：      if / else    while    for (;;)    return    break    continue    { }
函数：      int|bool|pair|void  名称(参数) { ... }
访问：      变量   命名空间::变量    arr[i]    p.first    p.second    arr.size()
注释：      // 行注释    /* 块注释 */
预处理：    #include<${api.header}>`}</pre>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
