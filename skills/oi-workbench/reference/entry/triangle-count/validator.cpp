// validator.cpp —— 数据校验程序：检查格式、总体范围与各测试点的范围和特殊性质
#include "testlib.h"
#include <algorithm>
#include <set>
#include <string>
#include <vector>
using namespace std;

int main(int argc, char *argv[]) {
    registerValidation(argc, argv);
    // 测试点编号；校验样例与对拍数据时为空，只检查总体范围。
    int id = validator.group().empty() ? 0 : stoi(validator.group());
    auto in = [&](int l, int r) { return l <= id && id <= r; };
    int maxN = 5000, maxA = 1000000000;
    if (in(1, 2)) maxN = 10, maxA = 1000;
    else if (in(3, 4)) maxN = 100, maxA = 1000;
    else if (in(5, 7)) maxN = 500, maxA = 1000000;
    else if (in(8, 10)) maxN = 500;
    else if (in(11, 14)) maxN = 2000, maxA = 1000000;

    int n = inf.readInt(1, maxN, "n");
    inf.readEoln();
    vector<int> a = inf.readInts(n, 1, maxA, "a");
    inf.readEoln();
    inf.readEof();

    if (in(3, 4) || in(8, 10) || in(19, 20))
        ensuref((int)set<int>(a.begin(), a.end()).size() == n, "special property A: all a_i must be distinct");
    if (in(11, 14)) ensuref(is_sorted(a.begin(), a.end()), "special property B: a_i must be non-decreasing");
}
