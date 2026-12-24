// validator.cpp —— 数据校验程序：检查格式、总体范围与各测试点的范围和特殊性质
#include "testlib.h"
#include <string>
using namespace std;

int main(int argc, char *argv[]) {
    registerValidation(argc, argv);
    // 测试点编号；校验样例与对拍数据时为空，只检查总体范围。
    int id = validator.group().empty() ? 0 : stoi(validator.group());
    auto in = [&](int l, int r) { return l <= id && id <= r; };
    int maxN = 100000, maxSum = 1000000;
    if (in(1, 1)) maxN = 2, maxSum = 20;
    else if (in(2, 3)) maxN = 10, maxSum = 100;
    else if (in(4, 8)) maxN = 1000, maxSum = 10000;
    else if (in(9, 12)) maxSum = 100000;
    bool sameLength = in(4, 5) || in(9, 12);
    int maxLength = in(13, 16) ? 3 : 10;

    int n = inf.readInt(1, maxN, "n");
    inf.readEoln();
    int sum = 0;
    size_t first = 0;
    for (int i = 0; i < n; ++i) {
        string s = inf.readToken(format("[1-9][0-9]{0,%d}", maxLength - 1), "s");
        inf.readEoln();
        sum += (int)s.size();
        if (i == 0) first = s.size();
        if (sameLength) ensuref(s.size() == first, "special property A: all lengths must be equal");
    }
    ensuref(sum <= maxSum, "sum of lengths is %d, exceeds %d", sum, maxSum);
    inf.readEof();
}
