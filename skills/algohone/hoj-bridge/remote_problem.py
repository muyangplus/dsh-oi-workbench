#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
remote_problem.py —— 取回 HOJ 上的题目，与本地题目比较并更新。

供 publish_problem.py（发布后核对）与 update_problem.py（更新已发布的题目）使用。
接口来自 HOJ 源码 AdminProblemController、TestCaseController 与 CommonController。
"""

import json
import os
import shutil
import sys
import time
import zipfile

from hoj_api import HojError

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator"))
import problem_diff  # noqa: E402
from build_hoj_package import (build_case_list, build_hoj_payload, data_pairs,  # noqa: E402
                               load_spec, validate_spec)

DATA = "测试数据"
PAGE = 100
# HOJ 在响应之后才整理测试数据，最多等待这么久
SETTLE_TIMEOUT = 60
VISIBILITY = {1: "公开", 2: "私有", 3: "仅比赛"}
YES_NO = {True: "是", False: "否"}

# (名称, problem 中的字段, 显示方式, 只在 spec.json 写了这些键时比较)
FIELDS = (
    ("标题", "title", str, None),
    ("时限", "timeLimit", "{} ms".format, None),
    ("内存限制", "memoryLimit", "{} MB".format, None),
    ("栈限制", "stackLimit", "{} MB".format, ("stackLimit",)),
    ("题型", "type", lambda value: "OI" if value == 1 else "ACM", None),
    ("评测类型", "judgeMode", str, None),
    ("计分方式", "judgeCaseMode", str, None),
    ("难度", "difficulty", str, ("difficulty",)),
    ("文件读写", "isFileIO", lambda value: YES_NO[bool(value)], None),
    ("输入文件", "ioReadFileName", str, None),
    ("输出文件", "ioWriteFileName", str, None),
    ("checker 语言", "spjLanguage", str, None),
    ("来源", "source", str, ("source",)),
    ("忽略行末空白", "isRemoveEndBlank", lambda value: YES_NO[bool(value)], ("isRemoveEndBlank",)),
    ("公开测试点结果", "openCaseResult", lambda value: YES_NO[bool(value)], ("openCaseResult",)),
    ("允许分享代码", "codeShare", lambda value: YES_NO[bool(value)], ("codeShare",)),
)
TEXTS = (("题目描述", "description"), ("输入格式", "input"), ("输出格式", "output"), ("样例", "examples"),
         ("提示", "hint"), (problem_diff.JUDGE_TEXTS[0], "spjCode"))
# 改动这些设置后，HOJ 要重新生成评测信息
JUDGE_KEYS = ("type", "judgeMode", "judgeCaseMode", "spjCode", "spjLanguage")


def find_problem(oj, display_id):
    """按展示编号查找题目，返回数据库 id。关键字查询是模糊匹配，所以要逐条比较。"""
    page = 1
    while True:
        result = oj.list_problems(limit=PAGE, current_page=page, keyword=display_id) or {}
        records = result.get("records") or []
        for record in records:
            if str(record.get("problemId", "")).lower() == str(display_id).lower():
                return record["id"]
        if len(records) < PAGE:
            return None
        page += 1


def make_testcase_zip(problem_dir, out_zip):
    """data/ 中的文件。HOJ 只整理 zip 根目录的文件，不进入子目录。"""
    data_dir = os.path.join(problem_dir, "data")
    with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED, compresslevel=4) as z:
        for name in sorted(os.listdir(data_dir)):
            if os.path.isfile(os.path.join(data_dir, name)):
                z.write(os.path.join(data_dir, name), name)
    return out_zip


def load_local(problem_dir, pid=None):
    """读取并校验题目，返回 (spec, payload, 测试点)；有错误时退出。"""
    pdir = os.path.normpath(problem_dir)
    spec = load_spec(pdir)
    if pid:
        spec["pid"] = str(pid)
    data_dir = os.path.join(pdir, "data")
    cases = build_case_list(spec, data_pairs(data_dir))
    errors = validate_spec(spec, cases, data_dir)
    if errors:
        for e in errors:
            print(f"[error] {e}", file=sys.stderr)
        sys.exit("spec/数据校验失败")
    payload, ordered = build_hoj_payload(spec, cases, pdir)
    return spec, payload, ordered


class RemoteProblem:
    def __init__(self, oj, pid, folder):
        self.oj, self.folder = oj, folder
        key = find_problem(oj, pid)
        if key is None:
            raise HojError(f"没有找到题目 {pid}，请先发布，或填写实际编号")
        self.key = key
        self.problem = oj.get_problem(key)
        if self.problem.get("isRemote"):
            raise HojError(f"题目 {pid} 来自其他 OJ，不能核对或更新")
        self.tags = oj._request_data("GET", "api/get-problem-tags", params={"pid": key}) or []
        self.languages = oj._request_data("GET", "api/get-problem-languages", params={"pid": key}) or []
        self.templates = oj._request_data("GET", "api/get-problem-code-template", params={"pid": key}) or []
        self.cases = oj.get_problem_cases(key) or []
        self.archive, self.files, self.info = None, {}, None
        self.settled = self.fetch_data()

    def fetch_data(self):
        """下载测试数据。HOJ 整理完成后才写入与题目版本一致的 info，返回是否等到了它。"""
        deadline = time.monotonic() + SETTLE_TIMEOUT
        while True:
            failure = None
            try:
                self.read_archive()
            except (HojError, zipfile.BadZipFile) as e:
                failure = e
                self.files, self.info = {}, None
            version = str((self.info or {}).get("version"))
            if not failure and version == str(self.problem.get("caseVersion")):
                return True
            # 版本不一致且不是刚刚写入的题目，等待没有意义
            if time.monotonic() > deadline or not self.recent():
                if failure:
                    self.failure = str(failure)
                return False
            time.sleep(1)

    failure = None

    def recent(self):
        try:
            return abs(time.time() * 1000 - int(self.problem.get("caseVersion") or 0)) < 10 * 60 * 1000
        except ValueError:
            return False

    def read_archive(self):
        shutil.rmtree(self.folder, ignore_errors=True)
        os.makedirs(self.folder)
        self.archive = self.oj.download_testcase(self.key, os.path.join(self.folder, "testcase.zip"))
        self.files, self.info = {}, None
        with zipfile.ZipFile(self.archive) as z:
            for index, info in enumerate(z.infolist()):
                if info.is_dir():
                    continue
                name = info.filename.replace("\\", "/").split("/")[-1]
                if name == "info":
                    self.info = json.loads(z.read(info).decode("utf-8", "replace"))
                    continue
                # 线上的文件名不直接用作本地路径
                path = os.path.join(self.folder, "%d.bin" % index)
                with z.open(info) as source, open(path, "wb") as out:
                    shutil.copyfileobj(source, out)
                self.files[name] = path


def shown_cases(samples, oi, grouped, uploaded=True):
    rows = []
    for index, case in enumerate(samples, 1):
        # 在网页上手动填写的测试点保存的是内容，不是文件名
        names = (case.get("input"), case.get("output")) if uploaded else ("%d.in" % index, "%d.out" % index)
        rows.append((case.get("groupNum") if grouped else None, case.get("score") if oi else None, *map(str, names)))
    return sorted(rows, key=lambda row: problem_diff.natural(row[2]))


def snapshots(remote, spec, payload, pdir):
    wanted, current = payload["problem"], remote.problem
    online, mine = problem_diff.Snapshot(), problem_diff.Snapshot()
    for label, key, show, needs in FIELDS:
        if needs and not any(name in spec for name in needs):
            continue
        online.fields[label], mine.fields[label] = ("" if value in (None, "") else show(value) for value in (current.get(key), wanted.get(key)))
    if spec.get("tags"):
        online.fields["标签"] = "、".join(sorted(str(tag.get("name")) for tag in remote.tags))
        mine.fields["标签"] = "、".join(sorted(map(str, spec["tags"])))
    for label, key in TEXTS:
        online.texts[label], mine.texts[label] = current.get(key), wanted.get(key)
    grouped = wanted["judgeCaseMode"] in ("subtask_lowest", "subtask_average")
    oi = wanted["type"] == 1
    online.cases = shown_cases(remote.cases, oi, grouped, current.get("isUploadCase") is not False)
    mine.cases = shown_cases(payload["samples"], oi, grouped)
    used = {name for case in payload["samples"] for name in (case["input"], case["output"])}
    # HOJ 只保留测试点用到的文件，checker 源码存在 spjCode 中
    mine.files = {DATA: {name: os.path.join(pdir, "data", name) for name in used}}
    online.files = {DATA: remote.files}
    return online, mine


def examine(oj, problem_dir, pid, folder):
    """取回题目并比较，返回 (核对结果, (线上, spec, payload))。"""
    pdir = os.path.normpath(problem_dir)
    spec, payload, _ = load_local(pdir, pid)
    pid = payload["problem"]["problemId"]
    remote = RemoteProblem(oj, pid, folder)
    online, mine = snapshots(remote, spec, payload, pdir)
    changes, extras = problem_diff.compare(online, mine, newlines=True)
    warnings = []
    if remote.failure:
        warnings.append(f"没有取回线上的测试数据: {remote.failure}")
    elif not remote.settled:
        warnings.append("线上测试数据与题目记录的版本不一致，HOJ 可能还在整理，或上次保存没有完成")
    if remote.problem.get("auth") == 3:
        warnings.append("这道题用在比赛中，更新会立即影响比赛")
    problem = {key: value for key, value in remote.problem.items() if key != "gmtModified"}
    mark = problem_diff.fingerprint(problem, remote.cases, sorted(str(tag.get("name")) for tag in remote.tags),
                                    spec, payload, problem_diff.digest_files({**online.files, "本地": mine.files[DATA]}))
    facts = [{"label": "可见性", "value": VISIBILITY.get(remote.problem.get("auth"), "未知")},
             {"label": "数据库编号", "value": str(remote.key)}]
    url = f"{oj.base}/problem/{remote.problem.get('problemId')}"
    return problem_diff.report(pid, url, changes, extras[DATA], facts, warnings, mark, len(mine.files[DATA]), True), (remote, spec, payload)


def language_ids(oj):
    """HOJ 自己的语言。其他 OJ 的同名语言（例如 POJ 的 C++）也在总表中，不能用。"""
    return {entry.get("name"): entry for entry in oj.get_languages(all=False) or [] if entry.get("oj") in (None, "ME")}


def tag_entries(oj, names):
    """标签名换成标签；没有的交给后端创建。"""
    known = {tag.get("name"): tag for tag in oj.get_tags() or [] if tag.get("oj") in (None, "ME")}
    return [{"id": known[name].get("id"), "name": name} if name in known else {"name": name, "oj": "ME"} for name in map(str, names)]


def upload_cases(oj, problem_dir, payload, scratch, gid=None):
    """上传测试数据，返回 (临时目录, samples)。"""
    mode = payload["problem"]["judgeCaseMode"]
    upload = oj.upload_testcase_zip(make_testcase_zip(problem_dir, os.path.join(scratch, "testcase.zip")), mode=mode, gid=gid) or {}
    if not upload.get("fileListDir"):
        raise HojError("HOJ 未返回 fileListDir，上传测试数据失败")
    uploaded = {entry.get("input") for entry in upload.get("fileList") or []}
    missing = [case["input"] for case in payload["samples"] if uploaded and case["input"] not in uploaded]
    if missing:
        raise HojError("HOJ 没有识别这些测试点: %s" % "、".join(missing[:10]))
    return upload["fileListDir"], [dict(case) for case in payload["samples"]]


def back_up(remote, folder, pid):
    documents = {"problem.json": remote.problem, "cases.json": remote.cases, "tags.json": remote.tags,
                 "languages.json": remote.languages, "code-templates.json": remote.templates}
    files = {"testcase.zip": remote.archive} if remote.files else {}
    return problem_diff.write_backup(folder, "hoj-%s" % pid, documents, files)


def update(sides, problem_dir, result, scratch):
    """按差异更新。没有列出的设置、语言与代码模板保持线上的值。"""
    remote, spec, payload = sides
    oj = remote.oj
    changed = {entry["name"] for entry in result["changes"]}
    problem, wanted = dict(remote.problem), payload["problem"]
    keys = [key for label, key, _, _ in FIELDS if label in changed] + [key for label, key in TEXTS if label in changed]
    for key in keys:
        problem[key] = wanted.get(key)
    dto = {"problem": problem, "samples": [], "isUploadTestCase": True, "uploadTestcaseDir": "",
           "judgeMode": problem.get("judgeMode"), "changeModeCode": False, "changeJudgeCaseMode": False,
           "languages": remote.languages, "codeTemplates": remote.templates,
           "tags": tag_entries(oj, spec["tags"]) if "标签" in changed else remote.tags}
    touched = any(entry["area"] == DATA or entry["name"] == "测试点与分值" for entry in result["changes"])
    if touched or result["extras"] or any(key in JUDGE_KEYS for key in keys):
        dto["uploadTestcaseDir"], dto["samples"] = upload_cases(oj, problem_dir, payload, scratch, problem.get("gid"))
        problem["isUploadCase"] = True
    oj.update_problem(dto)
