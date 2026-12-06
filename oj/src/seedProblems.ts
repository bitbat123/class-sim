// 内置题库：12 道入门到中等题，每题带测试数据
// 格式与后端 oj.problems.save 一致

export interface SeedTest { input: string; output: string; }
export interface SeedSample { input: string; output: string; note?: string; }

export interface SeedProblem {
  slug: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  statement: string;
  inputFormat: string;
  outputFormat: string;
  samples: SeedSample[];
  hint: string;
  tags: string[];
  tests: SeedTest[];
  timeLimit: number;
  memoryLimit: number;
  visible: boolean;
}

export const SEED_PROBLEMS: SeedProblem[] = [
  {
    slug: 'a-plus-b',
    title: 'A + B Problem',
    difficulty: 'easy',
    statement: '读入两个整数 A 和 B，输出它们的和。\n\n这是最基础的输入输出练习，用来确认你的环境配置正确。',
    inputFormat: '一行，两个整数 A 和 B，用空格隔开。−10^9 ≤ A, B ≤ 10^9',
    outputFormat: '一行，一个整数，表示 A + B。',
    samples: [
      { input: '3 4', output: '7' },
      { input: '-5 12', output: '7' },
    ],
    hint: '注意用 long long 存结果，int 可能溢出。',
    tags: ['入门', '输入输出'],
    tests: [
      { input: '3 4\n', output: '7\n' },
      { input: '-5 12\n', output: '7\n' },
      { input: '0 0\n', output: '0\n' },
      { input: '1000000000 1000000000\n', output: '2000000000\n' },
      { input: '-1000000000 -1000000000\n', output: '-2000000000\n' },
      { input: '123456789 -987654321\n', output: '-864197532\n' },
    ],
    timeLimit: 2000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'max-of-three',
    title: '三个数的最大值',
    difficulty: 'easy',
    statement: '输入三个整数，输出其中最大的那个。\n\n如果最大值出现多次，输出一次即可。',
    inputFormat: '一行，三个整数 a, b, c，用空格隔开。绝对值不超过 10^9。',
    outputFormat: '一行，一个整数，表示三者中的最大值。',
    samples: [
      { input: '3 7 5', output: '7' },
      { input: '-1 -5 -3', output: '-1' },
    ],
    hint: '可以用 max(a, max(b, c))。',
    tags: ['入门', '分支'],
    tests: [
      { input: '3 7 5\n', output: '7\n' },
      { input: '-1 -5 -3\n', output: '-1\n' },
      { input: '10 10 10\n', output: '10\n' },
      { input: '0 -1 1\n', output: '1\n' },
      { input: '1000000000 999999999 1000000000\n', output: '1000000000\n' },
    ],
    timeLimit: 2000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'sum-1-to-n',
    title: '1 到 N 的求和',
    difficulty: 'easy',
    statement: '给定正整数 N，计算 1 + 2 + 3 + ... + N 的结果。\n\nN 可能很大，注意数据范围。',
    inputFormat: '一行，一个正整数 N（1 ≤ N ≤ 10^9）。',
    outputFormat: '一行，一个整数，表示从 1 到 N 的和。',
    samples: [
      { input: '10', output: '55' },
      { input: '1', output: '1' },
    ],
    hint: '直接用公式 N*(N+1)/2，不要写循环（N 到 10^9 会超时）。结果用 long long。',
    tags: ['入门', '数学'],
    tests: [
      { input: '10\n', output: '55\n' },
      { input: '1\n', output: '1\n' },
      { input: '100\n', output: '5050\n' },
      { input: '1000000\n', output: '500000500000\n' },
      { input: '1000000000\n', output: '500000000500000000\n' },
    ],
    timeLimit: 2000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'even-count',
    title: '统计偶数',
    difficulty: 'easy',
    statement: '给定 N 个整数，统计其中偶数的个数。\n\n注意：0 是偶数，负偶数也是偶数（如 −4）。',
    inputFormat: '第一行一个整数 N（1 ≤ N ≤ 1000）。\n第二行 N 个整数，用空格隔开，绝对值不超过 10^9。',
    outputFormat: '一行，一个整数，表示偶数的个数。',
    samples: [
      { input: '5\n1 2 3 4 5', output: '2' },
      { input: '3\n0 -4 7', output: '2' },
    ],
    hint: '判断 x % 2 == 0。负数取模在 C++ 里结果是负数，所以要用 x % 2 == 0 而不是 x % 2 != 1。',
    tags: ['入门', '循环'],
    tests: [
      { input: '5\n1 2 3 4 5\n', output: '2\n' },
      { input: '3\n0 -4 7\n', output: '2\n' },
      { input: '1\n2\n', output: '1\n' },
      { input: '1\n3\n', output: '0\n' },
      { input: '6\n-2 -4 -6 1 3 5\n', output: '3\n' },
    ],
    timeLimit: 2000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'reverse-number',
    title: '数字反转',
    difficulty: 'easy',
    statement: '给定一个非负整数 N，把它倒过来输出。\n\n比如 1230 倒过来是 0321，输出时要去掉前导零，也就是输出 321。如果 N 是 0，输出 0。',
    inputFormat: '一行，一个非负整数 N（0 ≤ N ≤ 10^9）。',
    outputFormat: '一行，一个整数，表示反转后的结果（去掉前导零）。',
    samples: [
      { input: '1230', output: '321' },
      { input: '0', output: '0' },
    ],
    hint: '可以不断取末位再乘 10 累加。注意 1200 反转后是 21，前面的 0 要去掉。',
    tags: ['入门', '循环'],
    tests: [
      { input: '1230\n', output: '321\n' },
      { input: '0\n', output: '0\n' },
      { input: '5\n', output: '5\n' },
      { input: '1200\n', output: '21\n' },
      { input: '1000000000\n', output: '1\n' },
      { input: '987654321\n', output: '123456789\n' },
    ],
    timeLimit: 2000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'bmi-judge',
    title: 'BMI 判断',
    difficulty: 'easy',
    statement: `BMI 是常用的衡量人体胖瘦程度的指标，公式为：

$$BMI = \frac{m}{h^2}$$

其中 **m** 是体重（千克），**h** 是身高（米）。

| 范围 | 判定 | 输出 |
|---|---|---|
| < 18.5 | 体重过轻 | \`Underweight\` |
| 18.5 ≤ BMI < 24 | 正常体重 | \`Normal\` |
| ≥ 24 | 肥胖 | 先输出 BMI 值，换行，再输出 \`Overweight\` |

> 注意：肥胖时要**先输出数值**再输出单词。

给定体重和身高，请判断并输出。`,
    inputFormat: '一行，两个浮点数 m 和 h，分别表示体重（kg）与身高（m）。0 < m ≤ 300，0.5 ≤ h ≤ 2.5。',
    outputFormat: '按题目要求输出判定结果。肥胖时要先说 BMI 值再输出 Overweight。',
    samples: [
      { input: '70 1.72', output: 'Normal', note: 'BMI = 70/1.72² ≈ 23.66 < 24' },
      { input: '100 1.68', output: '35.4308\nOverweight', note: 'BMI ≈ 35.43' },
    ],
    hint: '用 double 计算，输出用默认格式即可（cout 默认 6 位有效数字）。注意肥胖时是先输出数值再换行输出单词。',
    tags: ['入门', '浮点数', '分支'],
    tests: [
      { input: '70 1.72\n', output: 'Normal\n' },
      { input: '100 1.68\n', output: '35.4308\nOverweight\n' },
      { input: '45 1.65\n', output: 'Underweight\n' },
      { input: '50 1.50\n', output: 'Normal\n' },
      { input: '120 1.60\n', output: '46.875\nOverweight\n' },
      { input: '60 1.75\n', output: 'Underweight\n' },
    ],
    timeLimit: 2000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'array-sum',
    title: '数组求和与最大值',
    difficulty: 'easy',
    statement: '给定 N 个整数，求它们的和，以及其中的最大值。',
    inputFormat: '第一行一个整数 N（1 ≤ N ≤ 10^5）。\n第二行 N 个整数，绝对值不超过 10^9。',
    outputFormat: '一行两个整数，用空格隔开：先输出总和，再输出最大值。',
    samples: [
      { input: '5\n1 2 3 4 5', output: '15 5' },
      { input: '3\n-5 -2 -8', output: '-15 -2' },
    ],
    hint: '总和用 long long（N 个 10^9 相加会超 int）。',
    tags: ['入门', '数组'],
    tests: [
      { input: '5\n1 2 3 4 5\n', output: '15 5\n' },
      { input: '3\n-5 -2 -8\n', output: '-15 -2\n' },
      { input: '1\n42\n', output: '42 42\n' },
      { input: '4\n1000000000 1000000000 1000000000 1000000000\n', output: '4000000000 1000000000\n' },
      { input: '6\n-1 -1 -1 -1 -1 -1\n', output: '-6 -1\n' },
    ],
    timeLimit: 2000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'prime-check',
    title: '判断素数',
    difficulty: 'medium',
    statement: '给定一个正整数 N，判断它是不是素数。\n\n素数是大于 1 且只能被 1 和自身整除的整数。1 不是素数。',
    inputFormat: '一行，一个正整数 N（1 ≤ N ≤ 10^12）。',
    outputFormat: '如果 N 是素数，输出 `Yes`；否则输出 `No`。',
    samples: [
      { input: '7', output: 'Yes' },
      { input: '1', output: 'No' },
    ],
    hint: '只需试除到 √N。N 到 10^12，所以 i 要用 long long，且 i*i <= N 的写法要注意 i*i 可能溢出。建议用 i <= N/i。',
    tags: ['数学', '数论'],
    tests: [
      { input: '7\n', output: 'Yes\n' },
      { input: '1\n', output: 'No\n' },
      { input: '2\n', output: 'Yes\n' },
      { input: '9\n', output: 'No\n' },
      { input: '1000000007\n', output: 'Yes\n' },
      { input: '1000000000000\n', output: 'No\n' },
      { input: '999999999989\n', output: 'Yes\n' },
    ],
    timeLimit: 2000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'gcd-lcm',
    title: '最大公约数与最小公倍数',
    difficulty: 'medium',
    statement: '给定两个正整数 a 和 b，输出它们的最大公约数（gcd）和最小公倍数（lcm）。',
    inputFormat: '一行，两个正整数 a 和 b（1 ≤ a, b ≤ 10^9）。',
    outputFormat: '一行两个整数，用空格隔开：先输出 gcd，再输出 lcm。',
    samples: [
      { input: '12 18', output: '6 36' },
      { input: '7 13', output: '1 91' },
    ],
    hint: '用辗转相除法求 gcd。lcm = a / gcd * b，先除后乘避免溢出。lcm 可能很大，用 long long。',
    tags: ['数学', '数论'],
    tests: [
      { input: '12 18\n', output: '6 36\n' },
      { input: '7 13\n', output: '1 91\n' },
      { input: '1 1\n', output: '1 1\n' },
      { input: '1000000000 999999999\n', output: '1 999999999000000000\n' },
      { input: '48 180\n', output: '12 720\n' },
      { input: '6 6\n', output: '6 6\n' },
    ],
    timeLimit: 2000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'max-subarray',
    title: '最大子段和',
    difficulty: 'medium',
    statement: '给定 N 个整数组成的序列，找出一个连续子段，使它的和最大。输出这个最大的和。\n\n子段至少要包含一个元素。',
    inputFormat: '第一行一个整数 N（1 ≤ N ≤ 10^5）。\n第二行 N 个整数，绝对值不超过 10^4。',
    outputFormat: '一行，一个整数，表示最大子段和。',
    samples: [
      { input: '8\n-2 1 -3 4 -1 2 1 -5', output: '6', note: '子段 4 -1 2 1 的和是 6' },
      { input: '3\n-1 -2 -3', output: '-1' },
    ],
    hint: '经典 Kadane 算法：维护当前和，如果变成负数就重新开始。注意全是负数时要输出最大的那个负数，所以初值别设成 0。',
    tags: ['动态规划', '数组'],
    tests: [
      { input: '8\n-2 1 -3 4 -1 2 1 -5\n', output: '6\n' },
      { input: '3\n-1 -2 -3\n', output: '-1\n' },
      { input: '1\n5\n', output: '5\n' },
      { input: '5\n1 2 3 4 5\n', output: '15\n' },
      { input: '6\n-5 4 -1 2 1 -3\n', output: '6\n' },
      { input: '4\n10000 10000 10000 10000\n', output: '40000\n' },
    ],
    timeLimit: 2000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'binary-search',
    title: '二分查找',
    difficulty: 'medium',
    statement: '给定一个严格递增的整数序列，以及 Q 次询问。每次询问一个数 x，输出 x 在序列中第一次出现的下标（下标从 1 开始）；如果不存在，输出 −1。',
    inputFormat: '第一行两个整数 N 和 Q（1 ≤ N, Q ≤ 10^5）。\n第二行 N 个严格递增的整数，绝对值不超过 10^9。\n接下来 Q 行，每行一个整数 x，表示一次询问。',
    outputFormat: '对每次询问输出一行，表示答案。',
    samples: [
      { input: '5 3\n1 3 5 7 9\n3\n1\n4', output: '2\n1\n-1' },
    ],
    hint: '用二分查找，复杂度 O(Q log N)。线性扫描 O(NQ) 会超时。',
    tags: ['二分', '算法'],
    tests: [
      { input: '5 3\n1 3 5 7 9\n3\n1\n4\n', output: '2\n1\n-1\n' },
      { input: '1 1\n100\n100\n', output: '1\n' },
      { input: '3 2\n-5 0 5\n-5\n5\n', output: '1\n3\n' },
      { input: '4 3\n10 20 30 40\n25\n10\n40\n', output: '-1\n1\n4\n' },
      { input: '6 4\n1 2 3 4 5 6\n6\n1\n3\n7\n', output: '6\n1\n3\n-1\n' },
    ],
    timeLimit: 3000,
    memoryLimit: 131072,
    visible: true,
  },
  {
    slug: 'sort-query',
    title: '排序与去重',
    difficulty: 'hard',
    statement: '给定 N 个整数，先把它们从小到大排序，然后去掉重复的元素，输出剩下的序列。',
    inputFormat: '第一行一个整数 N（1 ≤ N ≤ 10^5）。\n第二行 N 个整数，绝对值不超过 10^9。',
    outputFormat: '第一行输出不重复元素的个数 K。\n第二行输出 K 个整数，从小到大排列，用空格隔开。',
    samples: [
      { input: '6\n3 1 2 3 1 4', output: '4\n1 2 3 4' },
      { input: '1\n5', output: '1\n5' },
    ],
    hint: 'C++ 可以用 sort + unique。注意 unique 只去掉相邻重复，所以必须先排序。',
    tags: ['排序', '数组'],
    tests: [
      { input: '6\n3 1 2 3 1 4\n', output: '4\n1 2 3 4\n' },
      { input: '1\n5\n', output: '1\n5\n' },
      { input: '5\n-3 -3 -1 0 0\n', output: '3\n-3 -1 0\n' },
      { input: '4\n1000000000 -1000000000 0 0\n', output: '3\n-1000000000 0 1000000000\n' },
      { input: '8\n5 4 3 2 1 5 4 3\n', output: '5\n1 2 3 4 5\n' },
    ],
    timeLimit: 3000,
    memoryLimit: 131072,
    visible: true,
  },
];
