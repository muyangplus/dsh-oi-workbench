# 果园分装 —— 验证记录

## 题卡

- 级别：入门组（入门级）
- 难度系数：贪心法【3】+ STL 容器 stack/queue/vector【4】（入门级上限【5】合规）
- 主知识点：贪心（Huffman 合并）+ STL 堆容器
- 超纲检查：全部知识点 ≤ 入门级【5】✓
- 正解复杂度：O(n log n)

## 测试点表格（与题面"数据范围"小节一致，灵活分档）

| 测试点 | $n\le$ | 特殊性质 |
|---|---|---|
| $1,2$ | $10$ | 无 |
| $3\sim 5$ | $18$ | 无 |
| $6\sim 8$ | $10^2$ | A |
| $9\sim 11$ | $10^2$ | 无 |
| $12\sim 14$ | $5000$ | B |
| $15\sim 17$ | $5000$ | 无 |
| $18\sim 21$ | $10^5$ | A |
| $22\sim 25$ | $10^5$ | 无 |

- 特殊性质 A：所有 $a_i$ 相等（生成器按单一值输出）
- 特殊性质 B：$a_i$ 两两不同（生成器用 `random.sample`）
- 共 25 个测试点 × 4 分 = 100 分；分档自由（8 档），非固定三档

## 样例

- 样例 1/2：题面内联（小样例，覆盖不同规模）
- 样例 3（大样例）：`data/6`（满足测试点 6~8 档约束），
  完整样例打包为 `additional_file/demo_samples.zip`（平铺 `1.in/1.out`、`2.in/2.out`、`3.in/3.out`），
  题面以 `[demo_samples.zip](file://demo_samples.zip)` 引用；**不进入评测数据**

## 数据构成（25 点，每档 = 边界/极限/定向击杀/随机）

- 边界：n=1、n=2（×2）
- 极限：n=1e5 随机/单调/交替/大值
- 定向击杀（int 溢出）：#7 #12-16 #19 #21-25
- 特殊性质档：A 档 6 点（全相等，含 1e9 大值击杀）、B 档 3 点（两两不同）

## 击杀矩阵

由 `python generator/verify_solutions.py examples/demo` 核对，预期结果写在 `spec.json` 的 `solutions` 中。

| 程序 | 类型 | 预期 | 实测 |
|---|---|---|---|
| std.cpp（堆） | 正解 | 25/25 AC，最坏 ≤ TL/3 | 25/25 AC，最慢不超过时限的三分之一 ✓ |
| brute.cpp（每轮排序） | 暴力 | 1-17 AC（68 分），18-25 TLE | 1-17 全 AC，18-25 TLE ✓ |
| wrong_scan.cpp（O(n²) 扫描） | 复杂度层错解 | 1-17 AC（68 分），18-25 TLE | 1-17 全 AC，18-25 TLE ✓ |
| wrong_int.cpp（int 累加） | 实现层错解 | 大答案点 WA，小数据 AC | 7、12-16、19、21-25 WA ✓，其余 AC ✓ |

## 对拍与复现

- std vs brute：1-17 全部一致；生成器固定 seed，25 点全量可复现
- 生成器 `generator/gen_fruit.py` 按档位参数生成，特殊性质可精确制造

## 打包

- `generator/build_package.py` 生成 `P1001-果园分装.zip`（61 项）：
  problem.yaml + problem.md + testdata/（config.yaml 25 cases 等分 + 数据）
  + data/sample + std + additional_file/demo_samples.zip
- `generator/verify_package.py` 校验通过（测试点/附件齐全）
- Hydro 导入后：25 测试点自动等分 4 分/点；demo_samples.zip 为附加文件可下载

## 结论

可交付。分档灵活（8 档含 2 个特殊性质），完整样例附件引用（平铺 1/2/3），无任何做法提示。
