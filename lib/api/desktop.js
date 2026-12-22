/**
 * 用系统自带的程序打开网页与目录。
 *
 * @module @muyangplus/oi-workbench/api/desktop
 */
import { execFile, spawn } from 'node:child_process';
import { release } from 'node:os';
import { promisify } from 'node:util';
/** WSL 里 Windows 目录的缺省位置。 */
const WSL_WINDOWS = '/mnt/c/Windows';
/** 是否运行在 WSL 中。 */
function isWsl() {
    return process.platform === 'linux' && (Boolean(process.env.WSL_DISTRO_NAME) || /microsoft/i.test(release()));
}
/** 依次尝试，直到有一个能启动；全部失败时抛出最后一个错误。 */
async function launch(commands) {
    let failure;
    for (const [program, ...args] of commands) {
        try {
            await new Promise((done, fail) => {
                const child = spawn(program, args, { detached: true, stdio: 'ignore', windowsHide: false });
                child.once('error', (error) => fail(new Error(`${program}: ${error.message}`)));
                child.once('spawn', () => {
                    child.unref();
                    done();
                });
            });
            return;
        }
        catch (error) {
            failure = error;
        }
    }
    throw failure;
}
/**
 * 用默认浏览器打开地址。WSL 里先用 Windows 的浏览器，没有启用 Windows 互操作时再用 Linux 的。
 * @throws 没有可用的程序时。
 */
export function openUrl(url) {
    const windows = ['url.dll,FileProtocolHandler', url];
    if (process.platform === 'win32')
        return launch([['rundll32', ...windows]]);
    if (process.platform === 'darwin')
        return launch([['open', url]]);
    // 完整路径不能省：`appendWindowsPath=false` 时 PATH 里没有 Windows 的目录。
    const wsl = isWsl() ? [['rundll32.exe', ...windows], [`${WSL_WINDOWS}/System32/rundll32.exe`, ...windows]] : [];
    return launch([...wsl, ['xdg-open', url]]);
}
/**
 * 在文件管理器中打开目录。WSL 里先用 Windows 的资源管理器。
 * @param command - 指定时只用这个程序。
 * @throws 没有可用的程序时。
 */
export async function openDirectory(dir, command) {
    if (command !== undefined)
        return launch([[command, dir]]);
    if (process.platform === 'win32')
        return launch([['explorer', dir]]);
    if (process.platform === 'darwin')
        return launch([['open', dir]]);
    const wsl = [];
    if (isWsl()) {
        // 资源管理器只认 Windows 路径；转换失败时不能传 Linux 路径，它会改为打开「文档」。
        const path = await promisify(execFile)('wslpath', ['-w', dir]).then(({ stdout }) => stdout.trim(), () => '');
        if (path !== '')
            wsl.push(['explorer.exe', path], [`${WSL_WINDOWS}/explorer.exe`, path]);
    }
    return launch([...wsl, ['xdg-open', dir]]);
}
//# sourceMappingURL=desktop.js.map