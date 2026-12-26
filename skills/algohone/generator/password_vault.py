#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
password_vault.py —— 把面板记住的 OJ 密码交给操作系统保管（纯标准库），由面板调用。

- Windows：用 DPAPI 加密，密文写在 --file 中，只有同一台电脑上的同一个系统用户能解开。
- macOS：存入登录钥匙串。
- Linux：用 secret-tool 存入桌面的密钥环（GNOME Keyring、KWallet 等），没有它时不能保存。

--file 记录记住了哪些名称，除 Windows 的密文外不含密码。密码只经环境变量 AHO_VAULT_VALUE 传入，不出现在命令行参数里。

用法：
    python password_vault.py set|get|delete <名称> --file <记录文件>
"""

import argparse
import base64
import json
import os
import subprocess
import sys
import tempfile

SERVICE = "algohone"
VALUE = "AHO_VAULT_VALUE"
TIMEOUT = 60  # 系统可能弹窗请用户解锁


class VaultError(RuntimeError):
    """系统没有保存或取出密码。"""


def run(args, text=""):
    try:
        done = subprocess.run(args, input=text, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=TIMEOUT)
    except FileNotFoundError:
        raise VaultError("这台电脑没有 %s" % args[0]) from None
    except subprocess.TimeoutExpired:
        raise VaultError("等待系统解锁超时") from None
    return done.returncode, done.stdout.strip(), done.stderr.strip()


class Keychain:
    """macOS 登录钥匙串。"""

    def set(self, name, value):
        # 命令从标准输入读取，值不会出现在进程列表里
        run(["security", "-i"], "add-generic-password -U -s %s -a %s -w %s\n" % (SERVICE, name, value))

    def get(self, name, _):
        code, out, err = run(["security", "find-generic-password", "-s", SERVICE, "-a", name, "-w"])
        if code:
            raise VaultError(err or "钥匙串里没有这个密码")
        return out

    def delete(self, name):
        run(["security", "delete-generic-password", "-s", SERVICE, "-a", name])


class SecretService:
    """Linux 桌面的密钥环。"""

    def set(self, name, value):
        code, _, err = run(["secret-tool", "store", "--label=AlgoHone", "service", SERVICE, "account", name], value)
        if code:
            raise VaultError(err or "密钥环没有保存")

    def get(self, name, _):
        code, out, err = run(["secret-tool", "lookup", "service", SERVICE, "account", name])
        if code or not out:
            raise VaultError(err or "密钥环里没有这个密码")
        return out

    def delete(self, name):
        run(["secret-tool", "clear", "service", SERVICE, "account", name])


class Dpapi:
    """Windows 的数据保护接口。名称作为附加熵，密文不能换到另一个连接上使用。"""

    def set(self, name, value):
        return self._call("CryptProtectData", name, value.encode("ascii"))

    def get(self, name, sealed):
        return base64.b64decode(self._call("CryptUnprotectData", name, base64.b64decode(sealed))).decode("ascii")

    def delete(self, name):
        pass

    @staticmethod
    def _call(function, name, data):
        import ctypes
        from ctypes import wintypes

        class Blob(ctypes.Structure):
            _fields_ = [("size", wintypes.DWORD), ("data", ctypes.POINTER(ctypes.c_char))]

        def blob(content):
            return Blob(len(content), ctypes.cast(ctypes.create_string_buffer(content, len(content)), ctypes.POINTER(ctypes.c_char)))

        call = getattr(ctypes.WinDLL("crypt32", use_last_error=True), function)
        call.argtypes = [ctypes.POINTER(Blob), ctypes.c_void_p, ctypes.POINTER(Blob), ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(Blob)]
        call.restype = wintypes.BOOL
        source, entropy, result = blob(data), blob(name.encode("utf-8")), Blob()
        if not call(ctypes.byref(source), None, ctypes.byref(entropy), None, None, 1, ctypes.byref(result)):  # 1：不弹窗
            raise VaultError("Windows 拒绝了请求，错误码 %d" % ctypes.get_last_error())
        try:
            return base64.b64encode(ctypes.string_at(result.data, result.size)).decode("ascii")
        finally:
            free = ctypes.WinDLL("kernel32").LocalFree
            free.argtypes = [ctypes.c_void_p]
            free(result.data)


def system_vault():
    return Dpapi() if sys.platform == "win32" else Keychain() if sys.platform == "darwin" else SecretService()


def read_records(path):
    try:
        with open(path, encoding="utf-8") as f:
            records = json.load(f)
    except (FileNotFoundError, ValueError):
        return {}
    return records if isinstance(records, dict) else {}


def write_records(path, records):
    folder = os.path.dirname(os.path.abspath(path))
    os.makedirs(folder, exist_ok=True)
    handle, temp = tempfile.mkstemp(dir=folder, prefix="passwords-")  # 只有本人能读
    try:
        with os.fdopen(handle, "w", encoding="utf-8") as f:
            json.dump(records, f, indent=2)
        os.replace(temp, path)
    except BaseException:
        os.unlink(temp)
        raise


def main():
    ap = argparse.ArgumentParser(description="把面板记住的 OJ 密码交给操作系统保管")
    ap.add_argument("action", choices=("set", "get", "delete"))
    ap.add_argument("name")
    ap.add_argument("--file", required=True, help="记录文件")
    args = ap.parse_args()
    value = os.environ.pop(VALUE, "")
    vault, records = system_vault(), read_records(args.file)
    try:
        if args.action == "get":
            text = base64.b64decode(vault.get(args.name, records.get(args.name, ""))).decode("utf-8")
            print("[password] " + json.dumps(text))
        elif args.action == "delete":
            vault.delete(args.name)
            if records.pop(args.name, None) is not None:
                write_records(args.file, records)
        else:
            encoded = base64.b64encode(value.encode("utf-8")).decode("ascii")
            sealed = vault.set(args.name, encoded) or ""
            if vault.get(args.name, sealed) != encoded:
                raise VaultError("系统没有保存成功")
            write_records(args.file, {**records, args.name: sealed})
    except (VaultError, OSError, ValueError) as err:
        sys.exit("[error] %s" % err)


if __name__ == "__main__":
    main()
