#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
password_vault.py —— 把面板记住的 OJ 密码交给操作系统保管（纯标准库），由面板调用。

- Windows：用 DPAPI 加密，密文写在 --file 中，只有同一台电脑上的同一个系统用户能解开。
- macOS：存入登录钥匙串。
- Linux：用 secret-tool 存入 GNOME 钥匙串。密码为空的钥匙串是明文文件，所以保存前先试写一个随机值，
  确认写进的文件已加密；没有加密或确认不了时拒绝保存。

--file 记录记住了哪些名称，除 Windows 的密文外不含密码。密码只经环境变量 AHO_VAULT_VALUE 传入，不出现在命令行参数里。

用法：
    python password_vault.py set|get|delete <名称> --file <记录文件>
"""

import argparse
import base64
import json
import os
import secrets
import subprocess
import sys
import tempfile
from pathlib import Path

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
        code, _, err = run(["security", "delete-generic-password", "-s", SERVICE, "-a", name])
        if code not in (0, 44):  # 44：本来就没有
            raise VaultError(err or "钥匙串没有删除，错误码 %d" % code)


class SecretService:
    """Linux 的 GNOME 钥匙串。"""

    ENCRYPTED = b"GnomeKeyring\n\r\0\n"  # 加密的钥匙串文件的开头，明文的以 [keyring] 开头

    @staticmethod
    def _files():
        folder = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share") / "keyrings"
        return {path: path.read_bytes() for path in folder.glob("*.keyring")}

    def _require_encrypted(self):
        name, value = "AHO_CHECK_" + secrets.token_hex(8), secrets.token_hex(16)
        before = self._files()
        self._store(name, value)
        try:
            after = self._files()
        finally:
            self.delete(name)
        changed = [content for path, content in after.items() if before.get(path) != content]
        if any(value.encode("ascii") in content for content in changed):
            raise VaultError("这台电脑的默认钥匙串没有加密，密码会以明文写进文件，所以没有保存。请用「密码和密钥」程序（软件包名 seahorse）给默认钥匙串设置一个非空的密码，再重新登录")
        if not changed or not all(content.startswith(self.ENCRYPTED) for content in changed):
            raise VaultError("确认不了这台电脑的钥匙串是否加密，所以没有保存。目前只支持 GNOME 钥匙串")

    def set(self, name, value):
        self._require_encrypted()
        self._store(name, value)

    @staticmethod
    def _store(name, value):
        code, _, err = run(["secret-tool", "store", "--label=AlgoHone", "service", SERVICE, "account", name], value)
        if code:
            raise VaultError(err or "钥匙串没有保存，可能是没有解锁")

    def get(self, name, _):
        code, out, err = run(["secret-tool", "lookup", "service", SERVICE, "account", name])
        if code or not out:
            raise VaultError(err or ("钥匙串没有解锁" if self._holds(name) else "钥匙串里没有这个密码"))
        return out

    @staticmethod
    def _holds(name):
        """是否还存着这个名称。钥匙串锁定时 clear 与 lookup 都不说明原因，search 仍会列出条目。"""
        code, out, err = run(["secret-tool", "search", "--all", "service", SERVICE, "account", name])
        if code and not out:
            raise VaultError(err or "钥匙串没有回应")
        return bool(out)

    def delete(self, name):
        _, _, err = run(["secret-tool", "clear", "service", SERVICE, "account", name])
        if self._holds(name):
            raise VaultError(err or "密码还在钥匙串里，可能是钥匙串没有解锁。解锁后请再试一次")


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
