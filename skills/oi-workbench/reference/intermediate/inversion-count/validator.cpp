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
    int maxN = 500;
    if (in(1, 2)) maxN = 10;
    else if (in(3, 5)) maxN = 50;
    else if (in(6, 8)) maxN = 100;
    else if (in(9, 11)) maxN = 200;
    else if (in(12, 14)) maxN = 300;

    int n = inf.readInt(1, maxN, "n");
    inf.readSpace();
    int low = 0, high = n * (n - 1) / 2;
    if (in(3, 5) || in(15, 18)) high = min(high, 10);
    else if (in(9, 11)) low = max(low, high - 10);
    inf.readInt(low, high, "k");
    inf.readEoln();
    inf.readEof();
}
