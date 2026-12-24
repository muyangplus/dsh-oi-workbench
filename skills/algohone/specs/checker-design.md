# checker、interactor 与校验程序规范

本文说明三种评测程序怎样写才可靠。文件位置与 `spec.json` 的写法见 `SKILL.md` 第 0 节，本地验证见 `generator/validate_spj.py`。

## 1. 什么时候需要 checker

- 方案不唯一，题面写“输出任意一种”。
- 答案是小数。题面写绝对或相对误差不超过多少，不写“保留几位小数”：真实答案恰好在进位边缘时，正确的程序也会输出不同的结果。
- 只比较数字或单词、不关心换行时，不需要自己写，缺省比较已经足够。

checker 不能用时，把答案改成整数，例如输出分子、分母或取模后的值。

## 2. checker 的写法

用同一个函数读取选手输出与标准答案。这样标准答案不合法，或者选手比标准答案更好时，会报告题目有错，而不是判选手错误。

下面以“选出若干个互不相邻的数，使总和最大，先输出个数，再输出下标”为例：

```cpp
#include "testlib.h"
#include <vector>
using namespace std;

int n;
vector<int> a;

// 读取一份方案并检查合法性，返回它的总和。
long long readAns(InStream &in) {
    int k = in.readInt(0, n, "k");
    long long sum = 0;
    vector<bool> used(n + 2);
    for (int i = 0; i < k; i++) {
        int p = in.readInt(1, n, "index");
        if (used[p]) in.quitf(_wa, "index %d is used twice", p);
        if (used[p - 1] || used[p + 1]) in.quitf(_wa, "index %d is next to another chosen index", p);
        used[p] = true;
        sum += a[p];
    }
    return sum;
}

int main(int argc, char *argv[]) {
    registerTestlibCmd(argc, argv);
    n = inf.readInt();
    a.assign(n + 1, 0);
    for (int i = 1; i <= n; i++) a[i] = inf.readInt();
    long long jury = readAns(ans), user = readAns(ouf);
    if (user < jury) quitf(_wa, "sum is %lld, expected %lld", user, jury);
    if (user > jury) quitf(_fail, "participant has a better answer: %lld > %lld", user, jury);
    quitf(_ok, "sum is %lld", user);
}
```

- 函数里只用传入的流报错，即 `in.quitf` 或 `in.ensuref`。用全局的 `quitf(_fail, …)` 或 `ensuref` 会把选手的错误报告成题目有错。
- 从选手输出读入的每个数都写范围，尤其是个数与下标。否则负数或很大的数会让 checker 自己崩溃。
- 读错变量是常见问题：不要在 `main` 里再声明与全局变量同名的变量。
- 不检查选手的空格与换行，也不用调用 `readEof`，testlib 会自动检查多余的内容。
- 小数用 `readDouble` 与 `doubleCompare`。自己写比较时，先排除 NaN：NaN 参与的比较都不成立，写成“误差大于上限才判错”会让它通过。
- 答案为“无解”或“是/否加方案”时，放进同一个函数。选手给出合法方案而标准答案写无解时，报告 `_fail`。

写完至少试这些输出，每一种都要得到预期结果，并且 checker 不崩溃：

- [ ] 标准答案；与标准答案不同的另一种最优方案
- [ ] 合法但不是最优的方案；不合法的方案
- [ ] 空文件；个数为负数或很大；下标越界；重复的下标；字母
- [ ] 末尾有多余内容；小数题输出 `nan`、`inf`

## 3. interactor 的写法

- 每次输出后刷新缓冲区，例如 `cout << x << endl`。选手也需要这样做，题面必须写明。
- 选手的每次询问都检查范围，并计数。超过次数时先让选手能够结束，再判 `_wa`，不要一直等待。
- 选手程序可能随时退出，例如崩溃、超时或没有输出就结束。interactor 必须照常判错，不能崩溃、卡住或报告题目有错：
  - 开头忽略 SIGPIPE。选手退出后再向它输出，系统会用这个信号终止 interactor，有的 OJ 会因此显示评测机出错。
  - 选手的内容都用 `ouf.readInt(低, 高, "名称")` 这类带范围的函数读取，读到文件尾时 testlib 会自动判错。
    自己用 `cin` 或 `scanf` 读时，每次都要检查是否读取成功，否则循环不会结束。
  - 读不到内容是选手的错，用 `_wa` 或 `_pe`，不用 `_fail`。
- 选手给出最终答案后再判定，提示里写出用了多少次询问。
- 次数上限以标程在最坏数据上的实测次数为准，留出余量。随机算法多换几个种子测。
- 固定答案与随询问改变答案的 interactor 都可以用，但后者要保证前后回答始终有对应的合法答案。
- 题面写清：询问与回答的格式、次数上限、超出后的结果、是否会随询问改变，并给出一段完整的交互示例。

开头的写法：

```cpp
#include "testlib.h"
#ifndef _WIN32
#include <csignal>
#endif

int main(int argc, char *argv[]) {
#ifndef _WIN32
    signal(SIGPIPE, SIG_IGN);  // 选手程序提前退出时，不要被系统终止
#endif
    registerInteraction(argc, argv);
    // …
}
```

一键验题与 `generator/validate_spj.py` 会在每个测试点上试一次“选手程序立即退出”，interactor 没有正常判错就算失败。写完再自己试这些程序：

- [ ] 标程；询问次数恰好用完；超过次数上限
- [ ] 只读第一行就退出；询问到一半退出；一直不输出
- [ ] 询问越界、为负数或不是数字；给出答案后继续输出

## 4. 校验程序的写法

- 不假设输入有任何正确之处。读到个数后先查范围，再按它读后面的内容。
- 空格与换行逐个检查：`readSpace`、`readEoln`，最后 `readEof`。选手可能用任何方式读入。
- 每个读入函数都写变量名，条件用 `ensuref` 写清哪里不满足。报“第 5 条边的端点越界”，不要只报“不是树”。
- 树、连通、互不相同、总和上限这类保证也要检查，不只检查数的范围。
