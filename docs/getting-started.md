# 入门教程

本文用内置的示例题走一遍完整流程：检查环境、查看进度、验题、打包，最后预演发布。跟着做大约需要十分钟，不会改动任何 OJ。
还没有安装时，先看[安装与更新](installation.md)。

文中的 `algohone` 是本项目的命令，没有全局安装时用 `npx @muyangplus/algohone` 代替。

## 1. 检查环境

```bash
algohone doctor
```

它会实际运行一次 Python、g++ 与静态编译，不能用的会给出修复方法。XeLaTeX 只用于生成整卷 PDF，没有安装也可以继续。

## 2. 准备题目

新建一个目录存放题目，它就是**工作台根目录**，以后的命令都在这里运行。把示例题复制进来：

```bash
mkdir my-problems && cd my-problems
cp -r <技能目录>/examples/demo demo
```

`<技能目录>` 是 `skills/algohone` 在你电脑上的位置，见[技能目录在哪里](installation.md#技能目录在哪里)。

想直接出新题时，在这个目录里打开 agent 会话，描述级别、知识点和测试点数量，写法见[出题指南](authoring.md#让-agent-出题)；
也可以不用 AI，在面板中[新建题目](panel.md#新建题目)。

## 3. 查看进度

```bash
algohone status
```

```text
demo  ■■■■□□ 4/6  待完成：题解、打包
```

六个阶段依次是题面、标程、数据、样例、题解与打包。进度只表示文件已经存在，对错由后面的检查判断。

## 4. 检查与验题

先核对文件是否齐全，以及题面、配置与数据是否一致：

```bash
algohone check demo
```

示例题没有附带题解，所以会有一条「缺少 `solution/solution.md`」的提醒。提醒不影响后面的步骤。

再运行全部解法，确认标程满分、错误解法确实拿不到满分：

```bash
python <技能目录>/generator/verify_solutions.py demo
```

最后一行是 `[result] 4 份解法全部符合预期` 时，说明验题通过。每项检查的含义见[检查与评测](checking.md)。

## 5. 打包

```bash
algohone build demo
```

当前目录会出现 `demo.zip`（Hydro）与 `demo-hoj.zip`（HOJ）。其他 OJ 用 `--target` 指定，例如 `--target luogu`，
支持范围见[打包与发布](publishing.md#支持范围)。

## 6. 在面板中操作

上面的步骤都可以在管理面板中点按钮完成：

```bash
algohone panel
```

在还没有题目的目录中第一次打开面板时，会先显示[引导](panel.md#引导)。这里已经有 `demo`，只在「总览」提示一次。

打开「题目」页选中 `demo`，「下一步」会提示接下来该做什么。DeepSeek Harness 用户点击侧边栏的「算砚」即可。

## 7. 预演发布

有自己的 Hydro 或 HOJ 时，在「OJ」页新增连接，再到题目的「发布」中点击预演。预演只列出将要执行的操作，确认之后才会真正发布。
第一次请选择对选手隐藏，发布后到网页上核对。

## 接下来

| 想做的事 | 文档 |
|---|---|
| 出一道自己的题 | [出题指南](authoring.md) |
| 设定计分方式、代码模板与出题要求 | [模板预设与知识点](presets.md) |
| 组织一场比赛 | [整场比赛](contests.md) |
| 发布到 OJ | [打包与发布](publishing.md) |
| 遇到报错 | [常见问题](faq.md) |
