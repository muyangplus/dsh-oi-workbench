// 性能比对的测速程序：四类常见的计算各做一小段，见 speed_check.py。
// 参数是类别，读写数据还要一个临时文件。每次运行只做一类，因此像真实的解法一样包含启动与申请内存的开销。
// 输出整个进程用的 CPU 毫秒。
#include <algorithm>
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
    const string name = argc > 1 ? argv[1] : "";
    if (name == "compute") compute();
    else if (name == "memory") memory();
    else if (name == "containers") containers();
    else if (name == "transfer" && argc > 2) transfer(argv[2]);
    else return 1;
    printf("%.3f %llu\n", 1000.0 * clock() / CLOCKS_PER_SEC, sink);
}
