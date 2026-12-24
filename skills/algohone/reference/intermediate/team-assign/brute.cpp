#include <bits/stdc++.h>
using namespace std;

int n, cnt[3];
long long best = 0;
vector<array<int, 3>> a;

// 枚举每个物品放入哪一组，共 3^n 种方案。
void dfs(int i, long long sum) {
    if (i == n) {
        best = max(best, sum);
        return;
    }
    for (int g = 0; g < 3; ++g) {
        if (cnt[g] == n / 2) continue;
        cnt[g]++;
        dfs(i + 1, sum + a[i][g]);
        cnt[g]--;
    }
}

int main() {
    cin >> n;
    a.resize(n);
    for (int i = 0; i < n; ++i) cin >> a[i][0] >> a[i][1] >> a[i][2];
    dfs(0, 0);
    cout << best << '\n';
    return 0;
}
