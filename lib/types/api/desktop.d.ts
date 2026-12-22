/**
 * 用默认浏览器打开地址。WSL 里先用 Windows 的浏览器，没有启用 Windows 互操作时再用 Linux 的。
 * @throws 没有可用的程序时。
 */
export declare function openUrl(url: string): Promise<void>;
/**
 * 在文件管理器中打开目录。WSL 里先用 Windows 的资源管理器。
 * @param command - 指定时只用这个程序。
 * @throws 没有可用的程序时。
 */
export declare function openDirectory(dir: string, command?: string): Promise<void>;
