# -*- coding: utf-8 -*-
"""
neutral_names.py —— 盲审时把英文题名换成统一的 problem。供 statement_pack.py 使用。

英文题名常常写着做法，例如 segment-tree，它会出现在附件名、压缩包内的路径、读写文件名与「见选手目录下的」一句中。

    names = Names(pdir, text)
    names.path("climb_samples.zip")    文件名与路径："problem_samples.zip"
    names.text(text)                   题面，公式、网址与样例中的普通单词不动
    names.left(text)                   仍然留在题面中的英文题名，由出题人判断

单个单词的题名可能恰好也是题面用词，例如 tree，因此在正文中只替换文件名、路径、标题与链接文字中的；
带连字符或下划线的不会是普通用词，正文中也替换。
"""

import re
import zipfile

from library import english_names
from spec_support import ZIP_LEVEL

NEUTRAL = "problem"
# 「见选手目录下的 climb/3.in」中的目录名可能与题目目录名不同
MENTIONED = re.compile(r"目录下的\s*`?([A-Za-z][\w-]*)[/\\]\w+\.(?:in|out|ans)\b", re.I)
SAMPLES_ZIP = re.compile(r"([A-Za-z][\w-]*?)[-_]samples?\.zip\b", re.I)
# 后面跟着扩展名，或跟着含扩展名的路径，才算文件名或目录名
AS_FILE = r"(?=[\w-]*(?:[/\\][\w./\\-]*)?\.(?:in|out|ans|zip|cpp|cc|h|hpp|c|py|java|kt|txt|pdf|png|jpe?g|gif|webp|svg)(?![A-Za-z0-9]))"
CODE = r"(?:^[ \t]*(?P<fence>`{3,}|~{3,}).*?^[ \t]*(?P=fence)[`~]*[ \t]*$)"
MATH = re.compile(r"\$\$.*?\$\$|\$[^$\n]+\$", re.S)
KEEP = re.compile(MATH.pattern + r"|https?://[^\s)>\"']+", re.S)
FENCED = re.compile(CODE, re.M | re.S)
LABEL = re.compile(r"^#[ \t].*$|\[[^\]\n]*\](?=\()", re.M)


def _outside(pattern, text, change):
    """只改动 pattern 匹配到的部分以外的内容。"""
    out, last = [], 0
    for match in pattern.finditer(text):
        out += [change(text[last:match.start()]), match.group(0)]
        last = match.end()
    return "".join(out + [change(text[last:])])


class Names:
    def __init__(self, pdir, text):
        found = english_names(pdir) + MENTIONED.findall(text) + SAMPLES_ZIP.findall(text)
        # p01-segment-tree 去掉题号以后，在别处常写成 segment-tree。
        found += [re.sub(r"^[A-Za-z]{0,2}\d+[-_]+", "", name) for name in found]
        # 没有字母的目录名（1001、中文）不算英文题名；长的在前，避免只换掉一半。
        names = sorted({name.lower() for name in found if re.search("[A-Za-z]", name)} - {NEUTRAL}, key=lambda name: (-len(name), name))
        self.any, self.compound = (self._pattern(group) for group in (names, [name for name in names if len(self._words(name)) > 1]))
        self.file = self._pattern(names, AS_FILE)
        self.long = self._pattern([name for name in names if len(name) > 2])

    @staticmethod
    def _words(name):
        return [word for word in re.split(r"[-_\s]+", name) if word]

    def _pattern(self, names, after=""):
        """segment-tree、segment_tree、SegmentTree 视为同一个名称。没有名称时为 None。"""
        choices = ["[-_ ]?".join(map(re.escape, self._words(name))) for name in names]
        if not choices:
            return None
        return re.compile(r"(?<![A-Za-z0-9\\])(?:%s)%s" % ("|".join(choices), after or r"(?![A-Za-z0-9])"), re.I)

    def path(self, name):
        return self.any.sub(NEUTRAL, self.file.sub(NEUTRAL, name)) if self.any else name

    def text(self, text):
        if not self.any:
            return text

        def prose(part):
            part = LABEL.sub(lambda match: self.any.sub(NEUTRAL, match.group(0)), part)
            return self.compound.sub(NEUTRAL, part) if self.compound else part

        # 样例是代码块，其中只有文件名会露出题名，普通单词可能就是数据。
        files = _outside(KEEP, text, lambda part: self.file.sub(NEUTRAL, part))
        return _outside(FENCED, files, lambda part: _outside(KEEP, part, prose))

    def left(self, text):
        """不足三个字母的名称，以及公式与代码块中的，太容易误报，不检查。"""
        text = MATH.sub("", FENCED.sub("", text))
        return sorted({match.group(0) for match in self.long.finditer(text)}) if self.long else []

    def copy_zip(self, source, target):
        """压缩包内的路径含有题名时，改名后重新打包并返回 True；不需要改时返回 False，什么也不写。"""
        with zipfile.ZipFile(source) as old:
            entries = [(info, self.path(info.filename)) for info in old.infolist()]
            if not old.comment and all(info.filename == name for info, name in entries):
                return False
            if len({name for _, name in entries}) < len(entries):
                raise ValueError("改名后有重复的文件")
            with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=ZIP_LEVEL) as new:
                for info, name in entries:
                    if info.is_dir():
                        new.writestr(zipfile.ZipInfo(name), b"")
                        continue
                    with old.open(info) as data, new.open(name, "w", force_zip64=True) as out:
                        for block in iter(lambda: data.read(1 << 20), b""):
                            out.write(block)
        return True
