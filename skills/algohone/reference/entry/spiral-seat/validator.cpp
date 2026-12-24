// validator.cpp —— 数据校验程序：检查格式、总体范围与各测试点的范围和特殊性质
#include "testlib.h"
#include <algorithm>
#include <string>
using namespace std;

int main(int argc, char *argv[]) {
    registerValidation(argc, argv);
    // 测试点编号；校验样例与对拍数据时为空，只检查总体范围。
    int id = validator.group().empty() ? 0 : stoi(validator.group());
    auto in = [&](int l, int r) { return l <= id && id <= r; };
    int limit = 1000000000;
    if (in(1, 2)) limit = 10;
    else if (in(3, 4)) limit = 100;
    else if (in(5, 7)) limit = 1000;
    else if (in(8, 10)) limit = 100000;

    int n = inf.readInt(1, limit, "n");
    inf.readSpace();
    int m = inf.readInt(1, limit, "m");
    inf.readSpace();
    long long k = inf.readLong(1LL, 1LL * n * m, "k");
    inf.readEoln();
    inf.readEof();

    if (in(3, 4) || in(8, 10)) ensuref(n == m, "special property A: n must equal m");
    long long ring = min(n, m) == 1 ? 1LL * n * m : 2LL * (n + m) - 4;
    if (in(11, 14)) ensuref(k <= ring, "special property B: k must be on the outermost ring");
}
