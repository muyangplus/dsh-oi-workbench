// 加速内核：启动程序并限制时间与内存，以及比较大输出。由 runner.py 编译和调用，不支持 Windows。
//
//   native_core check                                      输出版本，用来确认能在本机运行
//   native_core run <结果文件> <秒> <地址空间字节> <命令...>   运行一次，与 run_limited.py 的用法、结果相同
//   native_core serve                                      从标准输入逐个读取请求并运行，格式见 serve()
//   native_core compare <方式> <文件> <文件>                 退出码 0 相同，1 不同，2 无法判断
//
// 地址空间为 0 表示不限制。只依赖 POSIX，不使用线程。
#include <cerrno>
#include <chrono>
#include <csignal>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#include <fcntl.h>
#include <sys/resource.h>
#include <sys/time.h>
#include <sys/wait.h>
#include <unistd.h>
using namespace std;

namespace {

volatile sig_atomic_t child = 0, expired = 0;

void onAlarm(int) {
    expired = 1;
    if (child > 0) kill((pid_t)child, SIGKILL);
}

void onTerminate(int) {
    if (child > 0) kill((pid_t)child, SIGKILL);
    _exit(1);
}

struct Task {
    double seconds = 0;
    unsigned long long space = 0;
    // 空字符串表示沿用当前的目录与标准输入输出；err 为空而 out 不为空时，两者写到同一个文件。
    string folder, in, out, err;
    vector<string> command;
};

struct Result {
    int error = 0, code = 0;
    double milliseconds = 0, megabytes = 0, cpu = 0;
    bool expired = false;
};

// 在子进程中执行，返回时一定是出错了。
int launch(const Task &task, vector<char *> &argv) {
    // 先打开文件再切换目录，相对路径以调用者的目录为准。
    int in = -1, out = -1, err = -1;
    if (!task.in.empty() && (in = open(task.in.c_str(), O_RDONLY | O_CLOEXEC)) < 0) return errno;
    const int create = O_WRONLY | O_CREAT | O_TRUNC | O_CLOEXEC;
    if (!task.out.empty() && (out = open(task.out.c_str(), create, 0666)) < 0) return errno;
    if (!task.err.empty() && (err = open(task.err.c_str(), create, 0666)) < 0) return errno;
    if (err < 0) err = out;
    if (in >= 0 && dup2(in, 0) < 0) return errno;
    if (out >= 0 && dup2(out, 1) < 0) return errno;
    if (err >= 0 && dup2(err, 2) < 0) return errno;
    if (!task.folder.empty() && chdir(task.folder.c_str()) != 0) return errno;
    if (task.space > 0) {
        // 远高于题目内存限制，只防止失控的程序耗尽整机内存；是否超限看峰值。
        struct rlimit limit;
        limit.rlim_cur = limit.rlim_max = (rlim_t)task.space;
        setrlimit(RLIMIT_AS, &limit);
    }
    execvp(argv[0], argv.data());
    return errno;
}

Result execute(const Task &task) {
    Result result;
    vector<char *> argv;
    for (const string &word : task.command) argv.push_back(const_cast<char *>(word.c_str()));
    argv.push_back(nullptr);
    int report[2];
    if (pipe(report) != 0) {
        result.error = errno;
        return result;
    }
    fcntl(report[0], F_SETFD, FD_CLOEXEC);
    fcntl(report[1], F_SETFD, FD_CLOEXEC);

    expired = 0;
    const chrono::steady_clock::time_point start = chrono::steady_clock::now();
    const pid_t pid = fork();
    if (pid < 0) {
        result.error = errno;
        close(report[0]);
        close(report[1]);
        return result;
    }
    if (pid == 0) {
        signal(SIGTERM, SIG_DFL);
        signal(SIGALRM, SIG_DFL);
        const int error = launch(task, argv);
        ssize_t ignored = write(report[1], &error, sizeof error);
        (void)ignored;
        _exit(127);
    }
    child = pid;
    struct itimerval timer = {}, off = {};
    timer.it_value.tv_sec = (time_t)task.seconds;
    timer.it_value.tv_usec = (suseconds_t)((task.seconds - (double)timer.it_value.tv_sec) * 1e6);
    if (timer.it_value.tv_sec == 0 && timer.it_value.tv_usec == 0) timer.it_value.tv_usec = 1;
    setitimer(ITIMER_REAL, &timer, nullptr);

    // 只等待、不回收：回收以后进程号可能被别的程序使用，那时计时器才到期就会误杀。
    siginfo_t info;
    while (waitid(P_PID, (id_t)pid, &info, WEXITED | WNOWAIT) != 0 && errno == EINTR) {}
    result.milliseconds = chrono::duration<double, milli>(chrono::steady_clock::now() - start).count();
    setitimer(ITIMER_REAL, &off, nullptr);
    child = 0;
    int status = 0;
    struct rusage usage;
    while (wait4(pid, &status, 0, &usage) < 0 && errno == EINTR) {}

    close(report[1]);
    int error = 0;
    if (read(report[0], &error, sizeof error) == (ssize_t)sizeof error) result.error = error;
    close(report[0]);
    result.code = WIFSIGNALED(status) ? -WTERMSIG(status) : WEXITSTATUS(status);
#ifdef __APPLE__
    result.megabytes = usage.ru_maxrss / 1048576.0;
#else
    result.megabytes = usage.ru_maxrss / 1024.0;
#endif
    result.cpu = (usage.ru_utime.tv_sec + usage.ru_stime.tv_sec) * 1000.0 + (usage.ru_utime.tv_usec + usage.ru_stime.tv_usec) / 1000.0;
    result.expired = expired != 0;
    return result;
}

int runOnce(int argc, char *argv[]) {
    if (argc < 6) return 2;
    Task task;
    task.seconds = atof(argv[3]);
    task.space = strtoull(argv[4], nullptr, 10);
    task.command.assign(argv + 5, argv + argc);
    const Result result = execute(task);
    if (result.error != 0) {
        fprintf(stderr, "%s: %s\n", argv[5], strerror(result.error));
        return 1;
    }
    FILE *file = fopen(argv[2], "w");
    if (file == nullptr) return 1;
    fprintf(file, "{\"returncode\": %d, \"elapsed_ms\": %.6f, \"peak_mb\": %.6f, \"timeout\": %s, \"cpu_ms\": %.6f}",
            result.code, result.milliseconds, result.megabytes, result.expired ? "true" : "false", result.cpu);
    return fclose(file) == 0 ? 0 : 1;
}

// 请求：字段数一行，随后每个字段以 \0 结尾，依次为 秒、地址空间、目录、标准输入、标准输出、错误输出、命令…。
// 回复一行：0 退出码 毫秒 峰值MB 是否超时，或者 错误号 0 0 0 0。标准输入关闭后退出。
int serve() {
    int count;
    while (scanf("%d", &count) == 1) {
        if (getchar() != '\n' || count < 7) return 2;
        vector<string> fields(count);
        for (string &field : fields) {
            int c;
            while ((c = getchar()) != EOF && c != '\0') field += (char)c;
            if (c == EOF) return 2;
        }
        Task task;
        task.seconds = atof(fields[0].c_str());
        task.space = strtoull(fields[1].c_str(), nullptr, 10);
        task.folder = fields[2];
        task.in = fields[3];
        task.out = fields[4];
        task.err = fields[5];
        task.command.assign(fields.begin() + 6, fields.end());
        const Result result = execute(task);
        printf("%d %d %.6f %.6f %d\n", result.error, result.code, result.milliseconds, result.megabytes,
               result.expired ? 1 : 0);
        fflush(stdout);
    }
    return 0;
}

// 逐行读取一个文件，并按比较方式整理，规则与 local_judge.normalize_output 一致：
// \r\n 与单独的 \r 都算换行；trailing_spaces 去掉行末空白，trailing_newlines 忽略文末空行。
class Lines {
public:
    Lines(const char *path, bool trim) : file(fopen(path, "rb")), trim(trim), buffer(1 << 16) {}
    ~Lines() {
        if (file) fclose(file);
    }
    bool ok() const { return file != nullptr && !ferror(file); }
    // 出现非 ASCII 字符。Python 按 Unicode 判断空白并替换非法编码，这里不重复实现，交回给它处理。
    bool foreign = false;

    // 读一行，没有更多行时返回 false。文件末尾没有换行时，最后一段也算一行，可以为空。
    bool next(string &line) {
        line.clear();
        if (finished) return false;
        for (;;) {
            if (at == size && !fill()) {
                finished = true;
                break;
            }
            const char c = buffer[at++];
            if (c == '\n') break;
            if (c == '\r') {
                if ((at < size || fill()) && buffer[at] == '\n') at++;
                break;
            }
            if ((unsigned char)c >= 128) foreign = true;
            line += c;
        }
        if (trim)
            while (!line.empty() && blank(line.back())) line.pop_back();
        return true;
    }

private:
    static bool blank(char c) { return c == ' ' || (c >= '\t' && c <= '\r') || (c >= 0x1c && c <= 0x1f); }
    bool fill() {
        at = 0;
        size = fread(buffer.data(), 1, buffer.size(), file);
        return size > 0;
    }
    FILE *file;
    bool trim, finished = false;
    vector<char> buffer;
    size_t at = 0, size = 0;
};

int compare(const string &mode, const char *first, const char *second) {
    const bool spaces = mode == "both" || mode == "trailing_spaces";
    const bool newlines = mode == "both" || mode == "trailing_newlines";
    Lines a(first, spaces), b(second, spaces);
    if (!a.ok() || !b.ok()) return 2;
    string x, y;
    bool same = true;
    for (;;) {
        const bool left = a.next(x), right = b.next(y);
        if (a.foreign || b.foreign || !a.ok() || !b.ok()) return 2;
        if (left && right) {
            if (x != y) {
                same = false;
                break;
            }
            continue;
        }
        if (left != right) {
            // 一个文件已经结束，另一个剩下的必须全是可以忽略的空行。
            Lines &rest = left ? a : b;
            string &line = left ? x : y;
            same = newlines;
            while (same) {
                if (!line.empty()) same = false;
                else if (!rest.next(line)) break;
            }
            if (rest.foreign || !rest.ok()) return 2;
        }
        break;
    }
    return same ? 0 : 1;
}

}  // namespace

int main(int argc, char *argv[]) {
    const string mode = argc > 1 ? argv[1] : "";
    if (mode == "check") {
        puts("algohone-core 1");
        return 0;
    }
    if (mode == "compare" && argc == 5) return compare(argv[2], argv[3], argv[4]);
    signal(SIGALRM, onAlarm);
    signal(SIGTERM, onTerminate);
    if (mode == "run") return runOnce(argc, argv);
    if (mode == "serve") return serve();
    fputs("usage: native_core check | run | serve | compare\n", stderr);
    return 2;
}
