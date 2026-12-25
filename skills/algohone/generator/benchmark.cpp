// 基准程序：固定的计算量，用来比较两台机器的快慢，见 benchmark.py。
// 直接运行或提交到 OJ 时做 20 轮，最后一行是平均每轮的墙钟毫秒与 CPU 毫秒。
// 参数是轮数与热身的轮数，这时逐行输出热身以后每一轮的墙钟毫秒与 CPU 毫秒。
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <vector>
using namespace std;

typedef unsigned long long ull;

int main(int argc, char *argv[]) {
    const int warm = argc > 2 ? max(0, atoi(argv[2])) : 0;
    const int rounds = warm + (argc > 1 ? max(1, atoi(argv[1])) : 20);
    vector<double> walls, cpus;
    const int n = 1 << 20, mask = n - 1;
    vector<unsigned> a(n), b(n / 4);
    ull seed = 88172645463325252ULL, sum = 0;
    for (int r = 0; r < rounds; r++) {
        chrono::steady_clock::time_point wall = chrono::steady_clock::now();
        clock_t cpu = clock();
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
        cpus.push_back(1000.0 * (clock() - cpu) / CLOCKS_PER_SEC);
        walls.push_back(chrono::duration<double, milli>(chrono::steady_clock::now() - wall).count());
    }
    printf("%llu\n", sum);
    double wallMs = 0, cpuMs = 0;
    for (int r = warm; r < rounds; r++) {
        if (argc > 1) printf("%.3f %.3f\n", walls[r], cpus[r]);
        wallMs += walls[r], cpuMs += cpus[r];
    }
    if (argc <= 1) printf("%.3f %.3f\n", wallMs / rounds, cpuMs / rounds);
}
