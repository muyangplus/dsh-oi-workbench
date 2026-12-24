#include <bits/stdc++.h>
using namespace std;

int main() {
    int n, m, k;
    cin >> n >> m >> k;
    vector<tuple<int,int,long long>> edges;
    for (int i = 0; i < m; ++i) {
        int u, v; long long w;
        cin >> u >> v >> w;
        --u; --v;
        edges.push_back({u, v, w});
    }
    vector<long long> c(k);
    vector<vector<long long>> b(k, vector<long long>(n));
    for (int j = 0; j < k; ++j) {
        cin >> c[j];
        for (int i = 0; i < n; ++i) cin >> b[j][i];
    }
    const long long INF = (1LL << 60);
    long long ans = INF;
    for (int mask = 0; mask < (1 << k); ++mask) {
        int N = n + k;
        vector<vector<long long>> g(N, vector<long long>(N, INF));
        for (int i = 0; i < N; ++i) g[i][i] = 0;
        for (auto [u, v, w] : edges) g[u][v] = g[v][u] = min(g[u][v], w);
        for (int j = 0; j < k; ++j) if (mask >> j & 1) {
            for (int i = 0; i < n; ++i) {
                g[i][n + j] = g[n + j][i] = min(g[i][n + j], b[j][i]);
            }
        }
        // 选中的中继站必须全部连上，建设费用固定，因此剩下的是一次普通的 Prim。
        vector<char> used(N, 0);
        for (int j = 0; j < k; ++j) if (!(mask >> j & 1)) used[n + j] = 1;
        vector<long long> dis(N, INF);
        dis[0] = 0;
        long long cost = 0;
        for (int j = 0; j < k; ++j) if (mask >> j & 1) cost += c[j];
        for (int it = 0; it < n + __builtin_popcount(mask); ++it) {
            int u = -1;
            for (int i = 0; i < N; ++i)
                if (!used[i] && (u == -1 || dis[i] < dis[u])) u = i;
            used[u] = 1;
            cost += dis[u];
            for (int v = 0; v < N; ++v)
                if (!used[v]) dis[v] = min(dis[v], g[u][v]);
        }
        ans = min(ans, cost);
    }
    cout << ans << '\n';
    return 0;
}
