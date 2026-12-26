#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""用真实的系统密码保管服务测试 password_vault.py：保存、取出、覆盖、删除，并确认记录文件不含密码。

会在当前用户的钥匙串或密钥环中临时写入两个测试密码，结束时删除。CI 在 Windows、macOS 与 Linux 上运行。
加 --plain 时，要求默认钥匙串是没有加密的，确认拒绝保存并且不留下内容。
"""

import base64
import json
import os
import subprocess
import sys
import tempfile
import uuid
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent.parent / "skills" / "algohone" / "generator" / "password_vault.py"
PASSWORDS = ["p\"a'ss $w\\ord %PATH% `x`", "密码 é " + "长" * 60]


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # Windows 重定向输出时默认不是 UTF-8
    with tempfile.TemporaryDirectory() as folder:
        record = Path(folder) / "中文 目录" / "passwords.json"
        names = ["AHO_TEST_" + uuid.uuid4().hex.upper() for _ in PASSWORDS]

        def act(action, name, value=None):
            env = {**os.environ, "PYTHONIOENCODING": "utf-8", **({} if value is None else {"AHO_VAULT_VALUE": value})}
            return subprocess.run([sys.executable, str(SCRIPT), action, name, "--file", str(record)],
                                  env=env, capture_output=True, text=True, encoding="utf-8")

        def read(name):
            done = act("get", name)
            assert done.returncode == 0, done.stderr
            return json.loads(done.stdout.split("[password] ", 1)[1])

        if "--plain" in sys.argv:
            done = act("set", names[0], PASSWORDS[0])
            assert done.returncode != 0 and "没有加密" in done.stderr, done.stderr
            assert not record.exists() and act("get", names[0]).returncode != 0
            keyrings = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share") / "keyrings"
            for path in keyrings.glob("*.keyring"):
                assert b"AHO_" not in path.read_bytes(), path
            print("[ok] 没有加密的钥匙串：拒绝保存，没有留下内容")
            return

        try:
            for name, value in zip(names, PASSWORDS):
                for text in ("old", value):
                    done = act("set", name, text)
                    assert done.returncode == 0, done.stderr
                assert value not in done.stdout + done.stderr
            assert [read(name) for name in names] == PASSWORDS
            saved = record.read_text(encoding="utf-8")
            assert set(json.loads(saved)) == set(names)
            for value in PASSWORDS:
                assert value not in saved and base64.b64encode(value.encode("utf-8")).decode("ascii") not in saved
            if sys.platform == "win32":  # 密文不能换到另一个名称上
                records = json.loads(saved)
                record.write_text(json.dumps({**records, names[0]: records[names[1]]}), encoding="utf-8")
                assert act("get", names[0]).returncode != 0
        finally:
            removed = [act("delete", name) for name in names]
        assert all(done.returncode == 0 for done in removed), [done.stderr for done in removed]
        assert json.loads(record.read_text(encoding="utf-8")) == {}
        assert act("get", names[1]).returncode != 0
    print("[ok] 系统密码保管测试通过（%s）" % sys.platform)


if __name__ == "__main__":
    main()
