// validator.cpp —— 数据校验程序：检查格式、总体范围与各测试点的范围和特殊性质
#include "testlib.h"
#include <numeric>
#include <string>
#include <vector>
using namespace std;

int main(int argc, char *argv[]) {
    registerValidation(argc, argv);
    // 测试点编号；校验样例与对拍数据时为空，只检查总体范围。
    int id = validator.group().empty() ? 0 : stoi(validator.group());
    auto in = [&](int l, int r) { return l <= id && id <= r; };
    int maxN = 1000, maxM = 5000, maxK = 5;
    if (in(1, 4)) maxN = 50, maxM = 200, maxK = 0;
    else if (in(5, 6)) maxN = 100, maxM = 300;
    else if (in(7, 8)) maxN = 200, maxM = 500;
    else if (in(9, 10)) maxN = 500, maxM = 2000;
    bool freeRelay = in(5, 6) || in(9, 14);
    const int MAX_COST = 1000000000;

    int n = inf.readInt(2, maxN, "n");
    inf.readSpace();
    int m = inf.readInt(1, maxM, "m");
    inf.readSpace();
    int k = inf.readInt(0, maxK, "k");
    inf.readEoln();

    vector<int> parent(n + 1);
    iota(parent.begin(), parent.end(), 0);
    auto find = [&](int x) {
        while (parent[x] != x) x = parent[x] = parent[parent[x]];
        return x;
    };
    int components = n;
    for (int i = 0; i < m; ++i) {
        int u = inf.readInt(1, n, "u");
        inf.readSpace();
        int v = inf.readInt(1, n, "v");
        inf.readSpace();
        inf.readInt(0, MAX_COST, "w");
        inf.readEoln();
        ensuref(u != v, "road %d is a self-loop", i + 1);
        if (find(u) != find(v)) parent[find(u)] = find(v), --components;
    }
    ensuref(components == 1, "cities are not connected by the original roads");

    for (int j = 0; j < k; ++j) {
        int c = inf.readInt(0, MAX_COST, "c");
        inf.readSpace();
        vector<int> b = inf.readInts(n, 0, MAX_COST, "b");
        inf.readEoln();
        if (freeRelay) {
            bool zero = false;
            for (int x : b) zero |= x == 0;
            ensuref(c == 0 && zero, "special property A: relay %d must be free with a zero-cost link", j + 1);
        }
    }
    inf.readEof();
}
