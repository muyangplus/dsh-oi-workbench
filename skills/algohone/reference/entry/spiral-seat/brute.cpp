#include <bits/stdc++.h>
using namespace std;

int main() {
    long long n, m, k;
    cin >> n >> m >> k;
    // 逐个座位走到编号 k，只记录还没有走过的矩形，不保存整个座位表。
    long long top = 1, bottom = n, left = 1, right = m;
    long long r = 1, c = 1;
    int d = 0;  // 0 向右，1 向下，2 向左，3 向上
    for (long long i = 1; i < k; ++i) {
        // 走到边上时，去掉刚走完的一行或一列，再转弯。
        if (d == 0 && c == right) { top++; d = 1; }
        else if (d == 1 && r == bottom) { right--; d = 2; }
        else if (d == 2 && c == left) { bottom--; d = 3; }
        else if (d == 3 && r == top) { left++; d = 0; }
        if (d == 0) c++;
        else if (d == 1) r++;
        else if (d == 2) c--;
        else r--;
    }
    cout << r << ' ' << c << '\n';
    return 0;
}
