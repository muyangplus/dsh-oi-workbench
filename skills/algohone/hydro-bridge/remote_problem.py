#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
remote_problem.py —— 取回 Hydro 上的题目，与题目包比较并更新。

供 publish_problem.py（发布后核对）与 update_problem.py（更新已发布的题目）使用。
接口来自 Hydro 源码 handler/problem.ts。
"""

import json
import os
import re
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor

from hydro_api import HydroError

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator"))
import problem_diff  # noqa: E402
from yaml_lite import load as load_yaml  # noqa: E402

DATA = "测试数据"
ATTACHMENT = "附加文件"
TYPES = {DATA: "testdata", ATTACHMENT: "additional_file"}
CONFIG = "config.yaml"
# config.yaml 中由本地题目决定的键；其余（例如网页上设置的 langs）更新时原样保留
MANAGED = {"type", "time", "time_limit_rate", "memory", "score", "filename", "checker_type", "checker", "interactor", "subtasks", "cases"}
# Hydro 上传时按“已有 + 本次”计算文件数，默认上限 100，重传整套数据会被拒绝，所以分批
BATCH_FILES = 20
BATCH_BYTES = 32 * 1024 * 1024
DOWNLOADS = 4


def split_top_level(text):
    """把 YAML 切成 [(顶层键, 原文行)]；缩进与列表行归入上一个键。"""
    blocks = []
    for line in text.splitlines():
        match = re.match(r"([A-Za-z_]\w*)\s*:", line)
        if match or not blocks:
            blocks.append((match.group(1) if match else None, [line]))
        else:
            blocks[-1][1].append(line)
    return blocks


def milliseconds(value):
    match = re.fullmatch(r"([\d.]+)\s*(ms|us|s|)", str(value).strip().lower())
    if not match:
        return str(value)
    return "%g ms" % (float(match.group(1)) * {"s": 1000, "us": 0.001}.get(match.group(2), 1))


def megabytes(value):
    match = re.fullmatch(r"([\d.]+)\s*([kmg]?)i?b?", str(value).strip().lower())
    if not match:
        return str(value)
    return "%g MB" % (float(match.group(1)) * {"k": 1 / 1024, "g": 1024}.get(match.group(2), 1))


def language_rates(config):
    """各语言的时限倍数。没有写时按 Hydro 自带的设置：Java 与 Kotlin 两倍，其余不放宽。"""
    given = config.get("time_limit_rate")
    rates = {"java": 2, "kt": 2, "py": 1, "py.py3": 1, "py.pypy3": 1, **(given if isinstance(given, dict) else {})}
    return "，".join("%s %g" % (name, rates[name]) if isinstance(rates[name], (int, float)) else "%s %s" % (name, rates[name])
                    for name in sorted(rates) if name not in ("kt.jvm", "py.py2"))


def judge_settings(text):
    """config.yaml 转成 (设置, 测试点)。没有写测试点时返回 None，由 Hydro 按文件名识别。"""
    config = load_yaml(text) or {}
    if not isinstance(config, dict):
        raise ValueError("config.yaml 不是键值结构")
    fields = {
        "时限": milliseconds(config.get("time", "1000ms")),
        "语言时限倍数": language_rates(config),
        "内存限制": megabytes(config.get("memory", "256m")),
        "评测类型": config.get("type") or "default",
        "checker": "%s（%s）" % (config["checker"], config.get("checker_type") or "default") if config.get("checker") else "",
        "交互程序": config.get("interactor") or "",
        "文件读写": config.get("filename") or "",
    }

    def row(group, case):
        limits = [milliseconds(case["time"])] if case.get("time") else []
        limits += [megabytes(case["memory"])] if case.get("memory") else []
        name = "，".join(filter(None, [group, *limits]))
        return (name, case.get("score"), str(case.get("input")), str(case.get("output")))

    cases = None
    if config.get("subtasks"):
        cases = []
        for index, subtask in enumerate(config["subtasks"], 1):
            needs = subtask.get("if") or []
            name = "%s（%s，%s 分%s）" % (subtask.get("id", index), subtask.get("type") or "min", subtask.get("score", 0),
                                      "，依赖 %s" % "、".join(map(str, needs)) if needs else "")
            cases += [row(name, case) for case in subtask.get("cases") or [{"input": "自动识别", "output": "自动识别"}]]
    elif config.get("cases"):
        cases = [row("", case) for case in config["cases"]]
    return fields, cases


class LocalProblem:
    """题目包解开后的内容。"""

    def __init__(self, package, folder):
        self.files = {DATA: {}, ATTACHMENT: {}}
        with zipfile.ZipFile(package) as archive:
            names = archive.namelist()
            meta = load_yaml(archive.read("problem.yaml").decode("utf-8-sig")) or {}
            self.statement = archive.read("problem.md").decode("utf-8-sig") if "problem.md" in names else None
            for area, prefix in TYPES.items():
                target = os.path.join(folder, prefix)
                os.makedirs(target, exist_ok=True)
                for info in archive.infolist():
                    # Hydro 只导入这一层的文件
                    head, _, name = info.filename.partition("/")
                    if head != prefix or not name or "/" in name or "\\" in name or info.is_dir():
                        continue
                    path = os.path.join(target, name)
                    with archive.open(info) as source, open(path, "wb") as out:
                        for block in iter(lambda: source.read(1 << 20), b""):
                            out.write(block)
                    self.files[area][name] = path
        config = self.files[DATA].pop(CONFIG, None)
        if not config:
            raise HydroError("题目包缺少 testdata/config.yaml，请重新打包")
        with open(config, encoding="utf-8") as f:
            self.config = f.read()
        self.title = str(meta.get("title") or "").strip()
        # 没有写的标签与难度不参与比较
        self.tag = [str(tag) for tag in meta["tag"]] if meta.get("tag") else None
        self.difficulty = meta.get("difficulty") or None


def statements_of(page):
    """返回 (题面列表, 旧版格式)。旧版 Hydro 的 content 是纯文本，或“语言到正文”的 JSON。"""
    if isinstance(page.get("statements"), list):
        return page["statements"], False
    content = page["pdoc"].get("content") or ""
    try:
        parsed = json.loads(content)
    except ValueError:
        parsed = None
    if isinstance(parsed, dict) and parsed and all(isinstance(value, str) for value in parsed.values()):
        return [{"name": lang, "lang": lang, "content": value} for lang, value in parsed.items()], True
    return [{"name": "", "lang": "", "content": content if isinstance(content, str) else ""}], True


def main_statement(statements):
    """本地 problem.md 对应的那一份：中文优先，否则取第一份。"""
    written = [index for index, entry in enumerate(statements) if not entry.get("file")]
    chinese = [index for index in written if str(statements[index].get("lang", "")).lower().startswith("zh")]
    return next(iter(chinese or written), None)


class RemoteProblem:
    """线上题目；files 中大小与本地不同的文件不下载，值为 None。"""

    def __init__(self, oj, pid, folder, local):
        page = oj.get_problem_page(pid)
        if page is None:
            raise HydroError(f"没有找到题目 {pid}，请先发布，或填写实际编号")
        pdoc = self.pdoc = page["pdoc"]
        if pdoc.get("reference"):
            raise HydroError(f"题目 {pid} 引用自域 {pdoc['reference'].get('domainId')} 的题目，请到原题核对或更新")
        self.oj, self.folder = oj, folder
        self.contests = page.get("ctdocs") or []
        self.statements, self.legacy = statements_of(page)
        self.main = main_statement(self.statements)
        self.sizes = {DATA: {f["name"]: f.get("size", 0) for f in pdoc.get("data") or []},
                      ATTACHMENT: {f["name"]: f.get("size", 0) for f in pdoc.get("additional_file") or []}}
        config = next((name for name in self.sizes[DATA] if name.lower() == CONFIG), None)
        self.config_name = config or CONFIG
        self.config = ""
        if config:
            path = self.download(DATA, [config])[config]
            with open(path, encoding="utf-8", errors="replace") as f:
                self.config = f.read()
            del self.sizes[DATA][config]
        self.files = {}
        for area, sizes in self.sizes.items():
            same = [name for name, path in local.files[area].items() if sizes.get(name) == os.path.getsize(path)]
            self.files[area] = {**dict.fromkeys(sizes), **self.download(area, same)}

    def download(self, area, names):
        """下载文件，返回 {文件名: 路径}。"""
        if not names:
            return {}
        links = self.oj.file_links(self.pdoc["docId"], names, TYPES[area])
        folder = os.path.join(self.folder, TYPES[area])
        os.makedirs(folder, exist_ok=True)

        def fetch(entry):
            index, name = entry
            if not links.get(name):
                raise HydroError(f"没有取得 {name} 的下载地址")
            # 线上的文件名不直接用作本地路径
            return name, self.oj.fetch_link(links[name], os.path.join(folder, "%d.bin" % index))

        start = len(os.listdir(folder))
        with ThreadPoolExecutor(DOWNLOADS) as pool:
            return dict(pool.map(fetch, enumerate(names, start)))


def snapshots(remote, local):
    """返回 (线上, 本地) 两份 Snapshot 与提示。"""
    pdoc, warnings = remote.pdoc, []
    online = problem_diff.Snapshot({"标题": str(pdoc.get("title") or "").strip()}, files=remote.files)
    mine = problem_diff.Snapshot({"标题": local.title}, files=local.files)
    if local.tag is not None:
        online.fields["标签"] = "、".join(sorted(map(str, pdoc.get("tag") or [])))
        mine.fields["标签"] = "、".join(sorted(local.tag))
    if local.difficulty:
        online.fields["难度"], mine.fields["难度"] = pdoc.get("difficulty") or "", local.difficulty
    if local.statement is not None:
        mine.texts["题面"] = local.statement
        if remote.main is not None:
            online.texts["题面"] = remote.statements[remote.main].get("content")
        if len(remote.statements) > 1:
            other = [str(entry.get("name")) for index, entry in enumerate(remote.statements) if index != remote.main]
            warnings.append("线上还有其他题面（%s），不核对，更新时保留" % "、".join(other))
    fields, mine.cases = judge_settings(local.config)
    mine.fields.update(fields)
    try:
        fields, online.cases = judge_settings(remote.config)
        online.fields.update(fields)
    except (ValueError, AttributeError, TypeError):
        warnings.append("线上的 config.yaml 含有无法识别的写法，评测设置按原文比较")
        mine.fields = {name: value for name, value in mine.fields.items() if name not in fields}
        mine.cases = online.cases = None
        mine.texts["评测配置"], online.texts["评测配置"] = local.config, remote.config
    return online, mine, warnings


def examine(oj, package, pid, folder):
    """取回题目并比较，返回 (核对结果, (线上, 本地))。folder 是空的临时目录。"""
    local = LocalProblem(package, os.path.join(folder, "local"))
    remote = RemoteProblem(oj, pid, os.path.join(folder, "remote"), local)
    online, mine, warnings = snapshots(remote, local)
    changes, extras = problem_diff.compare(online, mine, remote.sizes)
    pdoc = remote.pdoc
    if remote.contests:
        titles = "、".join(str(tdoc.get("title")) for tdoc in remote.contests[:5])
        warnings.append(f"这道题用在比赛中（{titles}），更新会立即影响比赛")
    if extras[ATTACHMENT]:
        warnings.append("线上多出附加文件 %s，更新时保留" % "、".join(extras[ATTACHMENT][:20]))
    listed = {name: [(f["name"], f.get("size"), f.get("lastModified")) for f in pdoc.get(name) or []] for name in ("data", "additional_file")}
    mark = problem_diff.fingerprint(
        pdoc["docId"], {key: pdoc.get(key) for key in ("title", "pid", "tag", "difficulty", "hidden")}, listed,
        [entry.get("content") for entry in remote.statements], remote.config,
        local.title, local.tag, local.difficulty, local.statement, local.config, problem_diff.digest_files(local.files))
    facts = [{"label": "可见性", "value": "对选手隐藏" if pdoc.get("hidden") else "公开"},
             {"label": "数字编号", "value": str(pdoc["docId"])}]
    url = f"{oj.base}/d/{oj.domain}/p/{pdoc.get('pid') or pdoc['docId']}"
    checked = sum(len(files) for files in local.files.values())
    return problem_diff.report(pid, url, changes, extras[DATA], facts, warnings, mark, checked, False), (remote, local)


def merged_config(remote, local):
    """本地的评测设置，加上线上由网页设置的其他键。"""
    kept = [line for key, lines in split_top_level(remote.config) if key and key not in MANAGED for line in lines]
    return local.config.rstrip("\n") + "\n" + "".join(line + "\n" for line in kept)


def batches(names, paths):
    batch, size = [], 0
    for name in names:
        length = os.path.getsize(paths[name])
        if batch and (len(batch) >= BATCH_FILES or size + length > BATCH_BYTES):
            yield batch
            batch, size = [], 0
        batch.append(name)
        size += length
    if batch:
        yield batch


def back_up(remote, result, delete_extra, folder):
    """保存这次会被改动的线上内容。"""
    touched = {area: [entry["name"] for entry in result["changes"] if entry["area"] == area and entry["kind"] == "changed"] for area in TYPES}
    if delete_extra:
        touched[DATA] += result["extras"]
    files = {}
    for area, names in touched.items():
        ready = {name: remote.files[area][name] for name in names if remote.files[area].get(name)}
        ready.update(remote.download(area, [name for name in names if name not in ready]))
        files.update({"%s/%s" % (TYPES[area], os.path.basename(name)): path for name, path in ready.items()})
    documents = {"problem.json": {key: remote.pdoc.get(key) for key in ("docId", "pid", "title", "tag", "difficulty", "hidden")},
                 "testdata/config.yaml": remote.config}
    for index, entry in enumerate(remote.statements, 1):
        documents["statements/%d-%s" % (index, os.path.basename(entry.get("name") or "problem.md"))] = entry.get("content") or ""
    return problem_diff.write_backup(folder, "hydro-%s" % result["pid"], documents, files)


def update(remote, local, result, delete_extra, scratch):
    """按差异写入。先写附加文件与数据，最后写题面；中途失败时重新运行会补上剩余部分。"""
    oj, pid = remote.oj, remote.pdoc["docId"]
    changes = result["changes"]
    names = {area: [entry["name"] for entry in changes if entry["area"] == area] for area in TYPES}
    for name in names[ATTACHMENT]:
        oj.upload_file(pid, local.files[ATTACHMENT][name], name, "additional_file")
    package = os.path.join(scratch, "update.zip")
    for batch in batches(names[DATA], local.files[DATA]):
        with zipfile.ZipFile(package, "w", zipfile.ZIP_DEFLATED, compresslevel=4) as archive:
            for name in batch:
                archive.write(local.files[DATA][name], name)
        oj.upload_testdata(pid, package)
    judged = {"时限", "内存限制", "评测类型", "checker", "交互程序", "文件读写", "测试点与分值", "评测配置"}
    if any(entry["name"] in judged for entry in changes if entry["area"] in ("设置", "评测", "题面")):
        config = os.path.join(scratch, CONFIG)
        with open(config, "w", encoding="utf-8", newline="\n") as f:
            f.write(merged_config(remote, local))
        oj.upload_file(pid, config, remote.config_name)
    if delete_extra and result["extras"]:
        oj.delete_files(pid, result["extras"])
    if any(entry["name"] in ("标题", "标签", "难度", "题面") for entry in changes):
        pdoc = remote.pdoc
        oj.edit_problem(pid, local.title, new_content(remote, local), pdoc.get("pid"), bool(pdoc.get("hidden")),
                        local.difficulty or pdoc.get("difficulty"), local.tag if local.tag is not None else pdoc.get("tag"))


def new_content(remote, local):
    """编辑接口要提交全部题面：只替换与 problem.md 对应的一份，其他语言与 PDF 题面不变。"""
    entries = [{key: entry[key] for key in ("name", "lang", "content", "file") if entry.get(key)} for entry in remote.statements]
    if local.statement is not None:
        if remote.main is None:
            entries.append({"name": "zh.md", "lang": "zh", "content": local.statement})
        else:
            entries[remote.main]["content"] = local.statement
    if not remote.legacy:
        return json.dumps(entries, ensure_ascii=False)
    if len(entries) == 1 and not entries[0].get("name"):
        return entries[0].get("content", "")
    return json.dumps({entry["lang"]: entry.get("content", "") for entry in entries}, ensure_ascii=False)
