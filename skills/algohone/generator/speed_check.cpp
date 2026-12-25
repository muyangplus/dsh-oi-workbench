// 性能比对的测速程序：四类常见的计算各做一小段，见 speed_check.py。
// 每行是一类的名称与各轮的 CPU 毫秒，最后一行是全程的墙钟毫秒与 CPU 毫秒。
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
    static vector<unsigned> next, sum;
    const unsigned n = 1u << 21;
    if (next.empty()) {
        next.resize(n), sum.resize(n);
        for (unsigned i = 0; i < n; i++) next[i] = i;
        for (unsigned i = n - 1; i > 0; i--) swap(next[i], next[next_random() % i]);
    }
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
    map<int, int> count;
    for (int i = 0; i < 100000; i++) count[next_random() % 50000]++;
    sink += count.size();
}

// 读写数据：用 scanf 与 printf 写出再读入整数。
static void transfer(const char *path) {
    FILE *file = fopen(path, "w+");
    if (!file) exit(1);
    for (int i = 0; i < 300000; i++) fprintf(file, "%d%c", (int)(next_random() % 1000000000), i % 10 == 9 ? '\n' : ' ');
    rewind(file);
    int value = 0;
    while (fscanf(file, "%d", &value) == 1) sink += value;
    fclose(file);
}

int main(int argc, char *argv[]) {
    if (argc < 3) return 1;
    const int rounds = max(1, atoi(argv[1]));
    const char *names[] = {"compute", "memory", "containers", "transfer"};
    vector<double> used[4];
    chrono::steady_clock::time_point wall = chrono::steady_clock::now();
    clock_t begin = clock();
    // 第 0 轮只用来预热，让处理器升到正常频率。各类轮流做，避免某一类独自遇上降频。
    for (int r = 0; r <= rounds; r++)
        for (int k = 0; k < 4; k++) {
            clock_t start = clock();
            if (k == 0) compute();
            if (k == 1) memory();
            if (k == 2) containers();
            if (k == 3) transfer(argv[2]);
            if (r > 0) used[k].push_back(1000.0 * (clock() - start) / CLOCKS_PER_SEC);
        }
    for (int k = 0; k < 4; k++) {
        printf("%s", names[k]);
        for (size_t i = 0; i < used[k].size(); i++) printf(" %.3f", used[k][i]);
        puts("");
    }
    double cpu = 1000.0 * (clock() - begin) / CLOCKS_PER_SEC;
    printf("total %.3f %.3f %llu\n", chrono::duration<double, milli>(chrono::steady_clock::now() - wall).count(), cpu, sink);
}
