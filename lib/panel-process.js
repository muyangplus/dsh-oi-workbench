/**
 * `algohone panel` 的进程：启动面板服务，更新后换成新版本的程序。
 *
 * 重启时，原来的进程关闭服务，再启动一个新版本的子进程，沿用同一个端口与令牌，浏览器里的页面因此可以直接接上。
 * 原来的进程留下来等子进程结束，所以终端里的 Ctrl+C 与启动它的程序都照常起作用。以后再更新时，由它再换一次子进程。
 *
 * @module @muyangplus/algohone/panel-process
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { packageVersion } from './api/environments.js';
import { openBrowser, startPanel } from './server.js';
const CLI = fileURLToPath(new URL('./cli.js', import.meta.url));
/** 子进程以此退出码请求换成新版本。 */
const RESTART_CODE = 75;
/** 令牌经环境变量交给子进程，不出现在进程列表里。 */
const TOKEN_ENV = 'AHO_PANEL_TOKEN';
/** 关闭服务后端口可能要稍等才能再次使用。 */
async function start(options, attempts) {
    for (;;) {
        try {
            return await startPanel(options);
        }
        catch (error) {
            attempts -= 1;
            if (attempts <= 0 || error.code !== 'EADDRINUSE')
                throw error;
            await new Promise((done) => setTimeout(done, 250));
        }
    }
}
/** 启动新版本的面板并等它结束；它请求重启时再启动一次。 */
async function supervise(args, token) {
    for (;;) {
        const code = await new Promise((done) => {
            // 本进程退出时通道断开，子进程随之退出。
            const child = spawn(process.execPath, [...process.execArgv, CLI, ...args], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'], env: { ...process.env, [TOKEN_ENV]: token }, windowsHide: true });
            child.once('error', () => done(1));
            child.once('exit', done);
        });
        if (code === RESTART_CODE)
            continue;
        if (code !== 0)
            console.error('[ERROR] 面板已停止，请重新运行 algohone panel');
        process.exitCode = code ?? 1;
        return;
    }
}
/** 运行面板，直到用户停止。 */
export async function runPanel(options) {
    const { open, ...rest } = options;
    const inherited = process.env[TOKEN_ENV];
    // 面板启动的其他程序不需要它。
    delete process.env[TOKEN_ENV];
    const restarted = inherited !== undefined && process.send !== undefined;
    const panel = await start({
        ...rest,
        ...(restarted ? { token: inherited } : {}),
        onRestart: () => {
            const next = () => {
                if (restarted)
                    process.exit(RESTART_CODE);
                void supervise(['panel', '--no-open', '--port', String(panel.port), '--root', rest.root], panel.token);
            };
            panel.server.close(next);
            panel.server.closeAllConnections();
        },
    }, restarted ? 40 : 1);
    if (restarted) {
        process.once('disconnect', () => process.exit());
        console.log(`面板已重新启动，正在运行 v${packageVersion()}，地址不变。`);
        return;
    }
    console.log(`管理面板：${panel.url}\n按 Ctrl+C 停止。`);
    if (open)
        openBrowser(panel.url);
}
//# sourceMappingURL=panel-process.js.map