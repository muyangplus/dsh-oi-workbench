// validator.cpp —— 数据校验程序：检查格式、总体范围与各测试点的范围和特殊性质
#include "testlib.h"
#include <set>
#include <string>
#include <vector>
using namespace std;

int main(int argc, char *argv[]) {
    registerValidation(argc, argv);
    // 测试点编号；校验样例与对拍数据时为空，只检查总体范围。
    int id = validator.group().empty() ? 0 : stoi(validator.group());
    int maxN = 100000;
    if (id >= 1 && id <= 2) maxN = 10;
    else if (id >= 3 && id <= 5) maxN = 18;
    else if (id >= 6 && id <= 11) maxN = 100;
    else if (id >= 12 && id <= 17) maxN = 5000;
    bool allEqual = (id >= 6 && id <= 8) || (id >= 18 && id <= 21);
    bool distinct = id >= 12 && id <= 14;

    int n = inf.readInt(1, maxN, "n");
    inf.readEoln();
    vector<int> a = inf.readInts(n, 1, 1000000000, "a");
    inf.readEoln();
    inf.readEof();

    set<int> values(a.begin(), a.end());
    if (allEqual) ensuref(values.size() == 1, "special property A: all a_i must be equal");
    if (distinct) ensuref((int)values.size() == n, "special property B: all a_i must be distinct");
}
