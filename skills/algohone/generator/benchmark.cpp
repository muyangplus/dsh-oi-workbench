// 基准程序：固定的计算量，用来比较两台机器的快慢，见 benchmark.py。
// 每轮依次做四类常见的计算，各占约四分之一：整数运算、内存访问、排序与 STL、整数与文本的转换。负载与 speed_check.cpp 相近。
// 直接运行或提交到 OJ 时做 10 轮，最后一行是平均每轮的墙钟毫秒与 CPU 毫秒。
// 参数是轮数与热身的轮数，这时逐行输出热身以后每一轮的墙钟毫秒与 CPU 毫秒。
// 修改计算量后，要增加 benchmark.py 与 src/api/judging.ts 中的版本，让以前填写的标准环境用时失效。
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <map>
#include <queue>
#include <string>
#include <vector>
using namespace std;

typedef unsigned long long ull;

static ull seed = 88172645463325252ULL, sink = 0;

static unsigned next_random() {
    seed ^= seed << 13, seed ^= seed >> 7, seed ^= seed << 17;
    return (unsigned)(seed >> 16);
}

// 整数运算：取模的递推与二维动态规划。
static void compute() {
    static int a[2005], b[2005], f[2][2005];
    ull x = seed | 1;
    for (int i = 0; i < 6000000; i++) x = x * 48271 % 998244353 + 1;
    for (int i = 0; i < 2005; i++) a[i] = next_random() % 50, b[i] = next_random() % 50;
    for (int i = 1; i <= 2000; i++)
        for (int j = 1; j <= 2000; j++)
            f[i & 1][j] = a[i] == b[j] ? f[~i & 1][j - 1] + 1 : max(f[~i & 1][j], f[i & 1][j - 1]);
    sink += x + f[0][2000];
}

// 内存访问：在两个 8 MB 的数组里沿随机的链走，再按不连续的顺序更新。
static void memory() {
    const unsigned n = 1u << 21;
    vector<unsigned> next(n), sum(n);
    for (unsigned i = 0; i < n; i++) next[i] = i;
    for (unsigned i = n - 1; i > 0; i--) swap(next[i], next[next_random() % i]);
    unsigned at = 0;
    for (int i = 0; i < 400000; i++) at = next[at], sum[at] += i;
    for (unsigned i = 0; i < n; i++) sum[i * 7919u & (n - 1)] += next[i];
    sink += at + sum[n / 2];
}

// 排序与 STL：sort、优先队列与 map。
static void containers() {
    vector<pair<int, int> > a(200000);
    for (size_t i = 0; i < a.size(); i++) a[i] = make_pair((int)(next_random() >> 2), (int)i);
    sort(a.begin(), a.end());
    priority_queue<pair<int, int> > q;
    for (size_t i = 0; i < a.size(); i++) {
        q.push(make_pair(a[i].second, a[i].first));
        if (i % 3 == 2) sink += q.top().second, q.pop();
    }
    map<string, int> count;
    for (int i = 0; i < 60000; i++) {
        string word(6, 'a');
        for (char &c : word) c += next_random() % 5;
        count[word]++;
    }
    sink += count.size();
}

// 整数与文本的转换：读写数据的主要开销。不使用文件，因为 OJ 可能禁止。
static void convert() {
    char text[16];
    int value = 0;
    for (int i = 0; i < 300000; i++) {
        snprintf(text, sizeof text, "%d", (int)(next_random() % 1000000000));
        if (sscanf(text, "%d", &value) == 1) sink += value;
    }
}

int main(int argc, char *argv[]) {
    const int warm = argc > 2 ? max(0, atoi(argv[2])) : 0;
    const int rounds = warm + (argc > 1 ? max(1, atoi(argv[1])) : 10);
    vector<double> walls, cpus;
    for (int r = 0; r < rounds; r++) {
        chrono::steady_clock::time_point wall = chrono::steady_clock::now();
        clock_t cpu = clock();
        compute(), memory(), containers(), convert();
        cpus.push_back(1000.0 * (clock() - cpu) / CLOCKS_PER_SEC);
        walls.push_back(chrono::duration<double, milli>(chrono::steady_clock::now() - wall).count());
    }
    printf("%llu\n", sink);
    double wallMs = 0, cpuMs = 0;
    for (int r = warm; r < rounds; r++) {
        if (argc > 1) printf("%.3f %.3f\n", walls[r], cpus[r]);
        wallMs += walls[r], cpuMs += cpus[r];
    }
    if (argc <= 1) printf("%.3f %.3f\n", wallMs / rounds, cpuMs / rounds);
}
