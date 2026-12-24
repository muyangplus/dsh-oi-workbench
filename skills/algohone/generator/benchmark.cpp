// 基准程序：固定的计算量，用来比较两台机器的快慢，见 benchmark.py。
// 直接运行或提交到 OJ 时做 20 轮；参数可以指定轮数。最后一行是每轮的墙钟毫秒与 CPU 毫秒。
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <vector>
using namespace std;

typedef unsigned long long ull;

int main(int argc, char *argv[]) {
    const int rounds = argc > 1 ? max(1, atoi(argv[1])) : 20;
    const int n = 1 << 20, mask = n - 1;
    vector<unsigned> a(n), b(n / 4);
    ull seed = 88172645463325252ULL, sum = 0;
    chrono::steady_clock::time_point wall = chrono::steady_clock::now();
    clock_t cpu = clock();
    for (int r = 0; r < rounds; r++) {
        for (int i = 0; i < n; i++) {
            seed ^= seed << 13, seed ^= seed >> 7, seed ^= seed << 17;
            a[i] = (unsigned)seed;
        }
        // 排序：比较与分支
        copy(a.begin(), a.begin() + n / 4, b.begin());
        sort(b.begin(), b.end());
        sum += b[n / 8];
        // 随机访问：内存延迟
        unsigned at = (unsigned)r;
        for (int i = 0; i < n; i++) at = (a[at & mask] ^ i) + at;
        sum += at;
        // 取模乘法：整数运算
        ull x = at | 1;
        for (int i = 0; i < 2 * n; i++) x = x * 48271 % 998244353 + 1;
        sum += x;
    }
    double cpuMs = 1000.0 * (clock() - cpu) / CLOCKS_PER_SEC;
    double wallMs = chrono::duration<double, milli>(chrono::steady_clock::now() - wall).count();
    printf("%llu\n%.3f %.3f\n", sum, wallMs / rounds, cpuMs / rounds);
}
