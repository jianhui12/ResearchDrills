# ResearchDrills · 科研挑战

**只剩两次实验机会，你会选哪两次？什么结果会让你改主意？**

[**在线试玩**](https://jianhui12.github.io/ResearchDrills/?lang=zh) · [English](README.md) · [下载离线版](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills.html) · [下载 Skill](https://github.com/jianhui12/ResearchDrills/releases/latest/download/research-drills.zip)

回到 2017 年。翻译模型从 1 个注意力头增加到 4 个、8 个，开发集分数一路上升。你还可以看两次实验结果。是顺势试 16 个头，直接跳到 32 个，还是把预算花在加深网络或扩大前馈层上？

[![ResearchDrills 中文挑战库，包含 Transformer、检索问答、设备分类和模型上线四道题](assets/preview-zh.png)](https://jianhui12.github.io/ResearchDrills/?lang=zh#play/attention)

[**从 Transformer 这道题开始，约 4 分钟 →**](https://jianhui12.github.io/ResearchDrills/?lang=zh#play/attention)

## 怎么玩

1. 看现有材料，给出初始判断。可以记下什么观察会让你改主意。
2. 选择实验，先预测结果。提交预测才扣除预算，随后揭晓这一项记录。
3. 证据够了就提前收手，选出你能为之辩护的结论。
4. 复盘会分开回答两个问题。**预测中了几次？你亲自查过的证据，够不够支持这句话？**
5. 点任意一项实验下的「从这一步改选」，保留此前的证据，退回从这一步起的预算。完成后可以并排看两条路线。

即使每一步都猜对，也可能漏掉最关键的对照。反过来，预测落空后根据观察修正结论，同样能得到证据支持。网页会按题目预设的证据组合核对选项。文字理由留给自己、组会或 AI 讨论。

## 四个挑战

| 题目 | 预算 | 结果从哪来 |
| --- | --- | --- |
| [注意力头，越多越好吗？](https://jianhui12.github.io/ResearchDrills/?lang=zh#play/attention) | 2 次实验 | [Vaswani 等人论文表 3](https://arxiv.org/pdf/1706.03762#page=9) 中的开发集读数。实验顺序与预算由本项目设计。 |
| [读得越多，答得越差？](https://jianhui12.github.io/ResearchDrills/?lang=zh#play/retrieval) | 40 次推理和一份免费日志 | 原创模拟案例，诊断 20 道检索问答退化题。 |
| [满分模型的秘密](https://jianhui12.github.io/ResearchDrills/?lang=zh#play/devices) | 2 次实验 | 用 96 台模拟设备产生读数，可以用[随附脚本](examples/fingerprints.py)复跑。 |
| [谁该拿到上线名额？](https://jianhui12.github.io/ResearchDrills/?lang=zh#play/traffic) | 2 次核对 | 根据给定的流量比例、样本成绩和成本计算的教学情境。 |

组会可以让每个人先独立选一次实验，再亮出自己的理由。主持人只追问一句，「如果结果和你预想的相反，你会改变下一步吗？」复制挑战链接不会带上个人作答。

## 把自己的实验做成挑战

- **手上有结果**　打开[创建挑战](https://jianhui12.github.io/ResearchDrills/?lang=zh#make)，点「填入示例」看看成品需要哪些信息。改成可分享的记录，勾选必要实验，设定预算，保存并试玩。回到「我的挑战」即可导出 JSON。
- **想做题目里没有的实验**　点「新建分支」，写下假设、最小对照、预算和改判条件。实验记录会显示「未测」。以后有了读数和来源，可以补录结果，制成下一道挑战。
- **拿到别人的题包**　在挑战库点「导入挑战」。自制题未经独立核验，JSON 文件包含答案。多条合理证据路线、不同实验费用等高级设置见[格式说明](skills/research-drills/references/authoring.md)。

## 安装

### 直接玩

打开[网页版](https://jianhui12.github.io/ResearchDrills/?lang=zh)，或下载 [ResearchDrills.html](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills.html) 后用浏览器打开。不用注册，不需要 API Key。网页根据已有记录回放，不会训练模型或调用 AI。

### 在 ChatGPT、Claude 等普通对话中玩

点右上角「获取 Skill」，选题后点「复制陪练指令」，直接粘贴到一个新对话里。指令末尾包含该题数据和答案，不包含你的作答。不同模型可能提前透露结果，想严格控制揭晓顺序可以用网页。

### 在支持 Agent Skills 的工具里安装

下载并解压 [research-drills.zip](https://github.com/jianhui12/ResearchDrills/releases/latest/download/research-drills.zip)，将整个 `research-drills` 文件夹放入对应的技能目录。也可以直接复制仓库里的 [skills/research-drills](skills/research-drills)。

| 工具 | 个人安装路径示例 | 开场指令 |
| --- | --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | `~/.agents/skills/research-drills/SKILL.md` | `$research-drills 带我玩一局，不要提前揭晓结果。` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/research-drills/SKILL.md` | `/research-drills 帮我主持一次检索问答组会练习。` |

按需新开一个会话。Skill 支持陪练、组会主持、复盘和制题。有 Python 3.9 及以上版本时，还可以从仓库根目录运行下面的命令，只看开场材料。

```sh
python skills/research-drills/scripts/deal.py attention brief --lang zh
```

## 数据和边界

进度、复盘、分支和自制挑战保存在当前浏览器。在线版与下载的文件通常各用一份存储，切换设备不会自动同步。清理缓存或使用隐私模式可能丢失进度。重要复盘和实验计划请导出 Markdown，自制题请导出 JSON。把内容粘贴到其他平台前，请自行检查是否适合分享。

静态题包包含答案，适合自练和组会讨论。预测命中数只反映这一轮里的选择。

## 本地开发

直接打开 `docs/index.html` 即可运行。用 Python 3.9+ 标准库构建离线网页及 Skill 压缩包。网页规则测试另需 Node.js 20+。

```sh
python scripts/build.py
python scripts/build.py --check
python -m unittest discover -s tests
node --test tests/engine.test.cjs
python examples/fingerprints.py
```

最后一条命令会打印设备分类题的实测结果。修改[中英文题库](skills/research-drills/references/cases)后重新构建，即可同步 `docs/data.js`。想贡献一道题或补充另一种合理解法，请看[贡献说明](CONTRIBUTING.md)。

浏览器端到端检查可按需运行。开发环境装好 Playwright 和 Chromium 后执行 `node --test tests/browser.cjs`。也可以用 `CHROME_PATH` 指向已有的 Chrome 可执行文件。

项目原创部分采用 [MIT 许可证](LICENSE)。引用论文的权利归原权利人所有。
