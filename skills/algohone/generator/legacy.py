"""
改名前的名字。

旧版本留下的记录、环境变量与数据目录都用旧名，需要认出来继续使用。除这里与 src/api/legacy.ts 以外，
程序与文档只使用当前的名字，两处的规则一致。
"""
import os

# 用过的系统数据目录，先写的优先。
HOMES = (".dsh-oi-workbench", ".oi-workbench")
# 0.6.4 及更早保存检查结果的目录。
STATE_FOLDER = ".oiwb"
ENV_PREFIX = "OIWB_"


def setting(name):
    """环境变量 AHO_* 的值；没有设置时用旧名 OIWB_* 的值，都没有时返回 None。"""
    value = os.environ.get(name)
    return os.environ.get(ENV_PREFIX + name[len("AHO_"):]) if value is None else value


def home_dir():
    """系统数据目录，位置规则与管理面板一致。"""
    home = setting("AHO_HOME")
    if home:
        return home
    user = os.path.expanduser("~")
    return next((path for path in (os.path.join(user, name) for name in HOMES) if os.path.isdir(path)), os.path.join(user, ".algohone"))


def adopt_state(old, new):
    """把旧目录中的检查结果搬到新目录，返回应使用的目录。

    更新后仍在运行的旧程序可能又写出旧目录，这时逐个文件比较，留下较新的。
    """
    if not os.path.isdir(old):
        return new
    try:
        os.rename(old, new)
        return new
    except OSError:
        pass
    if not os.path.isdir(new):      # 只读目录，继续读旧的
        return old
    try:
        for name in os.listdir(old):
            source, target = os.path.join(old, name), os.path.join(new, name)
            if not os.path.exists(target) or os.path.getmtime(source) > os.path.getmtime(target):
                os.replace(source, target)
            else:
                os.remove(source)
        os.rmdir(old)
    except OSError:
        pass
    return new
