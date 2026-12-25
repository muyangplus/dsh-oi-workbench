// 六种常见的完整解法，用来核对 speed_check.py 的估计，见 speed_calibration.py。
// 参数是解法名称，从标准输入读数据。
#include <algorithm>
#include <cstdio>
#include <iostream>
#include <map>
#include <queue>
#include <string>
#include <vector>
using namespace std;

typedef long long ll;

struct SegmentTree {
    vector<ll> sum, add;
    explicit SegmentTree(int n) : sum(4 * n), add(4 * n) {}
    void update(int o, int l, int r, int x, int y, ll v) {
        if (x <= l && r <= y) {
            sum[o] += v * (r - l + 1), add[o] += v;
            return;
        }
        int m = (l + r) / 2;
        if (x <= m) update(2 * o, l, m, x, y, v);
        if (y > m) update(2 * o + 1, m + 1, r, x, y, v);
        sum[o] = sum[2 * o] + sum[2 * o + 1] + add[o] * (r - l + 1);
    }
    ll query(int o, int l, int r, int x, int y, ll above) {
        if (x <= l && r <= y) return sum[o] + above * (r - l + 1);
        int m = (l + r) / 2;
        above += add[o];
        return (x <= m ? query(2 * o, l, m, x, y, above) : 0) + (y > m ? query(2 * o + 1, m + 1, r, x, y, above) : 0);
    }
};

static int segment_tree() {
    int n, m, type, x, y, v;
    if (scanf("%d%d", &n, &m) != 2) return 1;
    SegmentTree tree(n);
    while (m-- && scanf("%d%d%d%d", &type, &x, &y, &v) == 4) {
        if (x > y) swap(x, y);
        if (type) tree.update(1, 1, n, x, y, v);
        else printf("%lld\n", tree.query(1, 1, n, x, y, 0));
    }
    return 0;
}

static int dijkstra() {
    int n, m, u, v, w;
    if (scanf("%d%d", &n, &m) != 2) return 1;
    vector<vector<pair<int, int> > > edges(n + 1);
    while (m-- && scanf("%d%d%d", &u, &v, &w) == 3) edges[u].push_back({v, w}), edges[v].push_back({u, w});
    vector<ll> best(n + 1, (ll)1e18);
    priority_queue<pair<ll, int>, vector<pair<ll, int> >, greater<pair<ll, int> > > q;
    q.push({best[1] = 0, 1});
    while (!q.empty()) {
        pair<ll, int> top = q.top();
        q.pop();
        if (top.first > best[top.second]) continue;
        for (auto &e : edges[top.second])
            if (best[e.first] > top.first + e.second) q.push({best[e.first] = top.first + e.second, e.first});
    }
    printf("%lld\n", best[n]);
    return 0;
}

static int knapsack() {
    int n, m, w, v;
    if (scanf("%d%d", &n, &m) != 2) return 1;
    vector<int> f(m + 1);
    while (n-- && scanf("%d%d", &w, &v) == 2)
        for (int j = m; j >= w; j--) f[j] = max(f[j], f[j - w] + v);
    printf("%d\n", f[m]);
    return 0;
}

static int find_root(vector<int> &f, int x) { return f[x] == x ? x : f[x] = find_root(f, f[x]); }

static int kruskal() {
    int n, m;
    if (scanf("%d%d", &n, &m) != 2) return 1;
    struct Edge { int u, v, w; };
    vector<Edge> edges(m);
    for (auto &e : edges) if (scanf("%d%d%d", &e.u, &e.v, &e.w) != 3) return 1;
    sort(edges.begin(), edges.end(), [](const Edge &a, const Edge &b) { return a.w < b.w; });
    vector<int> f(n + 1);
    for (int i = 1; i <= n; i++) f[i] = i;
    ll sum = 0;
    for (auto &e : edges) {
        int a = find_root(f, e.u), b = find_root(f, e.v);
        if (a != b) f[a] = b, sum += e.w;
    }
    printf("%lld\n", sum);
    return 0;
}

static int queens() {
    int n, count = 0;
    if (scanf("%d", &n) != 1) return 1;
    struct Search {
        int all, &count;
        void go(int columns, int left, int right) {
            if (columns == all) { count++; return; }
            for (int free = all & ~(columns | left | right); free; free &= free - 1) {
                int bit = free & -free;
                go(columns | bit, (left | bit) << 1, (right | bit) >> 1);
            }
        }
    };
    Search search = {(1 << n) - 1, count};
    search.go(0, 0, 0);
    printf("%d\n", count);
    return 0;
}

static int words() {
    ios::sync_with_stdio(false), cin.tie(0);
    int n;
    string s;
    map<string, int> seen;
    for (cin >> n; n-- && cin >> s;) seen[s]++;
    printf("%d\n", (int)seen.size());
    return 0;
}

int main(int argc, char *argv[]) {
    const string name = argc > 1 ? argv[1] : "";
    if (name == "segment_tree") return segment_tree();
    if (name == "dijkstra") return dijkstra();
    if (name == "knapsack") return knapsack();
    if (name == "kruskal") return kruskal();
    if (name == "queens") return queens();
    if (name == "words") return words();
    return 1;
}
