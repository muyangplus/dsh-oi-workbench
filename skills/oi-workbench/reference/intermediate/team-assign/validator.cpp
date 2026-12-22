// validator.cpp —— 数据校验程序：检查格式、总体范围与各测试点的范围和特殊性质
#include "testlib.h"
#include <string>
using namespace std;

int main(int argc, char *argv[]) {
    registerValidation(argc, argv);
    // 测试点编号；校验样例与对拍数据时为空，只检查总体范围。
    int id = validator.group().empty() ? 0 : stoi(validator.group());
    auto in = [&](int l, int r) { return l <= id && id <= r; };
    int maxN = 100;
    if (in(1, 2)) maxN = 10;
    else if (in(3, 4)) maxN = 30;
    else if (in(5, 10)) maxN = 60;
    const int MAX_A = 20000;

    // 特殊性质 C（均匀随机）无法由单个输入判断，不检查。
    int n = inf.readInt(2, maxN, "n");
    inf.readEoln();
    ensuref(n % 2 == 0, "n must be even");
    for (int i = 0; i < n; ++i) {
        inf.readInt(0, MAX_A, "x");
        inf.readSpace();
        inf.readInt(0, in(5, 7) ? 0 : MAX_A, "y");
        inf.readSpace();
        inf.readInt(0, in(5, 7) || in(11, 13) ? 0 : MAX_A, "z");
        inf.readEoln();
    }
    inf.readEof();
}
