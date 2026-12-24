// validator.cpp —— 数据校验程序：检查格式、总体范围与各测试点的范围和特殊性质
#include "testlib.h"
#include <string>
#include <vector>
using namespace std;

int main(int argc, char *argv[]) {
    registerValidation(argc, argv);
    // 测试点编号；校验样例与对拍数据时为空，只检查总体范围。
    int id = validator.group().empty() ? 0 : stoi(validator.group());
    auto in = [&](int l, int r) { return l <= id && id <= r; };
    int maxN = 500000;
    if (in(1, 1)) maxN = 10;
    else if (in(2, 5)) maxN = 100;
    else if (in(6, 11)) maxN = 1000;
    else if (in(12, 17)) maxN = 100000;

    int n = inf.readInt(1, maxN, "n");
    inf.readEoln();
    vector<int> a = inf.readInts(n, 0, in(12, 14) ? 1 : (1 << 20) - 1, "a");
    inf.readEoln();
    inf.readEof();

    if (in(2, 3) || in(6, 8))
        for (int x : a) ensuref(x == a[0], "special property A: all a_i must be equal");
}
