# ResearchDrills · 科研挑战

**哪条新证据会让你改变判断？**

[**开始每日练习**](https://jianhui12.github.io/ResearchDrills/?lang=zh#daily) · [**挑战库**](https://jianhui12.github.io/ResearchDrills/?lang=zh) · [English](README.md) · [下载离线版](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills.html) · [下载 Skill](https://github.com/jianhui12/ResearchDrills/releases/latest/download/research-drills.zip)

新版模型比基线高了 3 个百分点。组会上有人翻出训练日志，发现新版多跑了一倍的步数。你还会把增益归给新模块吗？如果只够补跑一次，你会选哪一组？

[![ResearchDrills 中文首页，含每日改判与四个实验挑战](assets/preview-zh.png)](https://jianhui12.github.io/ResearchDrills/?lang=zh)

[**试试这道训练日志题**](https://jianhui12.github.io/ResearchDrills/?lang=zh#round/B001) · [**上传论文，AI 自动出题**](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#paper/ai) · [**发起云端组会**](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#meet/B001) · [查看六个主题](https://jianhui12.github.io/ResearchDrills/?lang=zh#looks)

## 每日改判

先看一份材料，独立判断。接着收到两条新消息，**每条都单独替换最初的记录**。你可能需要改两次、改一次，也可能两次都应该坚持。最后挑一个能区分不同解释的实验，预测会出现什么结果。

五步完成后一起揭晓。复盘分开核对材料判断、实验选择和结果推演。每一步都可以记下理由和把握程度。看看自己在哪一步很有把握却判断错了，也可以从最后的追问出发，设计自己的实验。

| 三分钟练习 | 练什么 |
| --- | --- |
| [谁来给稿件分类？](https://jianhui12.github.io/ResearchDrills/?lang=zh#round/M001) | 目标权重和成本变了，是否足以改变选择 |
| [那句话消失在哪一步？](https://jianhui12.github.io/ResearchDrills/?lang=zh#round/R001) | 分清检索、截断和最终输入 |
| [新模块值得留下吗？](https://jianhui12.github.io/ResearchDrills/?lang=zh#round/B001) | 对齐训练步数，或对齐总计算量 |
| [没交回的报告怎么算？](https://jianhui12.github.io/ResearchDrills/?lang=zh#round/D001) | 数据不完整时，结论能说到哪一步 |
| [五次训练，赢了几次？](https://jianhui12.github.io/ResearchDrills/?lang=zh#round/S001) | 区分配对胜负和平均收益 |
| [这句话能写进摘要吗？](https://jianhui12.github.io/ResearchDrills/?lang=zh#round/W001) | 根据研究设计选择合适的表述 |

六个主题均为原创模拟材料。每个主题有 8 份记录，按顺序选 3 份，形成 336 种排列，搭配两套交替出现的实验推演。不同题号会复用部分材料。每日练习按设备日期轮换，分享同一题号则能跨设备、跨语言复现材料与选项顺序。练习统计按题号只计第一次完成的记录。

## 用自己的论文出题

| 出题方式 | 开始使用 | 论文摘录去向 |
| --- | --- | --- |
| [在线 AI](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#paper/ai) | 选择 DeepSeek Flash 或通义千问 Qwen Plus（北京），填写自己的 API Key，确认使用范围 | 浏览器直接请求所选服务，可能计费 |
| [本机千问](ai/README.md) | Windows x64 解压[启动器](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-AI.zip)，双击 `Start-AI.cmd`。需 Python 3.10+，首次下载约 2.5 GB | 主持电脑本地运行 Qwen3 4B，免密钥 |
| [本地规则](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#paper) | 无需配置，也能在草稿页切换到 AI | 浏览器本机处理 |

1. 在主持人电脑选择可复制文字的 PDF、DOCX、TXT 或 Markdown，也可以粘贴正文或试做示例。选择 AI 后，上传即可启动生成。勾选「生成前先核对摘录」可先排除不想发送的句子。
2. 逐题核对**研究问题、研究设计、主要发现、证据边界、下一步**。点击「核对原句」查看出处，检查数字、适用范围和答案。模型可能误读原文。可以「AI 换题」、撤销、编辑题面或点字母指定参考答案。
3. 点「预览投屏」检查题面。需要留存时先「导出题组」，JSON 含参考答案。点「开启扫码组会」并确认分享范围。组员只扫一次码，按主持人进度答题。揭晓时才发放答案和解析。

在线 AI 只在本页内存中使用密钥，切换服务商或离开出题页会清除。请使用有额度限制的专用密钥，仅发送有权分享的材料。组会服务器不接收模型密钥或原文件。AI 请求失败时可以重试或手动选择规则出题。也可从 GPT 或 Claude 手动导入题组。

原文件只在本机读取。题面、选项、解析可能含原话，请核对后再分享。PDF 和 DOCX 最大 25 MB，文本文件最大 3 MB。PDF 最多读取前 120 页，正文最多约 44 万字符。扫描件需要先做文字识别。多栏、公式和表格可能提取不准，建议改贴关键段落。草稿仅在当前页面的内存中，刷新前请先导出。也可以用[局域网版](live/README.md)在可信网络开会。

## 组会实时答题

1. 在电脑上[打开云端投屏页](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#meet/B001)，点 **开启实时组会**。手机可以用移动网络或 Wi-Fi，无需登录 ChatGPT。组员扫码，或打开主持人复制的参与链接。同一题号可以开多个独立房间。
2. 手机跟随主持人逐步答题。**提交后自动计票，无需交码。** 投屏默认只显示加入和已答人数。点「实时分布」可以提前看票数，点「锁定并讨论」后，手机也会显示分布。
3. 请持不同意见的人各说一条依据。可以直接进入下一步，也可以点「讨论后再投」，用同一份材料再投一次。改判人数只统计两轮都提交的参与者。
4. 第五步锁定后点「揭晓与复盘」，投屏和手机同时展示参考答案与理由。需要保留统计时，先导出 CSV，再结束并清空房间。

从 GitHub Pages 点「开启实时组会」会进入托管在 ChatGPT Sites 的云端版。主持人刷新原标签页可以恢复房间。希望答卷保存在自己浏览器时，可选[浏览器直连](https://jianhui12.github.io/ResearchDrills/?lang=zh#meet/B001/direct)。若校园网限制访问或教室没有外网，可[下载局域网版](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-LAN.zip)，按[启动说明](live/README.md)在可信局域网内使用。只有主持人电脑需要 Node.js 20+。也可使用离线投屏和纸质练习单。

[**学员练习单**](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-worksheets.zip) · [**主持人版，含答案**](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-host-keys.zip)

两份压缩包各收录六个主题的 001 号题，中文、英文各 6 份，每份两页 A4。其他题号可在投屏页点「讲义」下载独立 HTML 文件，用浏览器打印或另存为 PDF。学员练习单只含题面和留白。离线投屏保留了旧版答题码，适合大家按各自节奏完成五步。

## 实验挑战

先提出假设，再选实验、预测结果。提交预测才扣预算并揭晓已有记录。证据够了就提前收手，选出能为之辩护的结论。

**即使每次都猜对，也可能缺了一项关键对照。** 复盘分别核对预测命中数和结论依据。点「从这一步改选」保留前面的证据，退回从这一步起的预算，最后并排对照两条路线。

| 题目 | 预算 | 结果从哪来 |
| --- | --- | --- |
| [注意力头，越多越好吗？](https://jianhui12.github.io/ResearchDrills/?lang=zh#play/attention) | 2 次实验 | [Vaswani 等人论文表 3](https://arxiv.org/pdf/1706.03762#page=9) 的开发集读数。顺序与预算由本项目设计。 |
| [读得越多，答得越差？](https://jianhui12.github.io/ResearchDrills/?lang=zh#play/retrieval) | 40 次推理和一份免费日志 | 原创模拟案例，诊断 20 道检索问答退化题。 |
| [满分模型的秘密](https://jianhui12.github.io/ResearchDrills/?lang=zh#play/devices) | 2 次实验 | 用 96 台模拟设备产生读数，可以用[随附脚本](examples/fingerprints.py)复跑。 |
| [谁该拿到上线名额？](https://jianhui12.github.io/ResearchDrills/?lang=zh#play/traffic) | 2 次核对 | 根据给定流量比例、样本成绩和成本计算的教学情境。 |

## 把自己的实验做成挑战

- **手上有结果**　打开[创建挑战](https://jianhui12.github.io/ResearchDrills/?lang=zh#make)，点「填入示例」，改成可分享的记录。勾选必要实验，设定预算，保存并试玩。回到「我的挑战」即可导出 JSON。
- **有想验证的新思路**　选择「新建分支」或「设计自己的实验」，写下假设、最小对照、预算和改判条件。实验记录保持「未测」，有读数和来源后再补录并制题。
- **拿到别人的题包**　在挑战库点「导入挑战」。自制题未经独立核验，JSON 文件包含答案。编辑器目前支持实验挑战。多条合理证据路线和不同实验费用等设置见[格式说明](skills/research-drills/references/authoring.md)。

## 安装

### 直接玩

打开[网页版](https://jianhui12.github.io/ResearchDrills/?lang=zh)，或下载 [ResearchDrills.html](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills.html) 后用浏览器打开。不用注册，不需要 API Key。网页使用本地规则和已有记录，不会训练模型或调用 AI。

### 在 ChatGPT、Claude 等普通对话中玩

点右上角「获取 Skill」，选题后点「复制陪练指令」，直接粘贴到新对话里。指令中包含本题和答案，不包含你的作答。不同模型可能提前透露结果，想严格控制揭晓顺序可以用网页。

### 在支持 Agent Skills 的工具里安装

下载并解压 [research-drills.zip](https://github.com/jianhui12/ResearchDrills/releases/latest/download/research-drills.zip)，将整个 `research-drills` 文件夹放入对应的技能目录。也可以直接复制仓库里的 [skills/research-drills](skills/research-drills)。

| 工具 | 个人安装路径示例 | 开场指令 |
| --- | --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | `~/.agents/skills/research-drills/SKILL.md` | `$research-drills 带我做今天的改判练习，每步等我回答。` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/research-drills/SKILL.md` | `/research-drills 主持一场 W001 写作组会。` |

按需新开会话。有 Python 3.9 及以上版本时，可以从仓库根目录运行下面的命令，只看开场材料。

```sh
python skills/research-drills/scripts/second.py today --lang zh
python skills/research-drills/scripts/deal.py attention brief --lang zh
```

## 数据和边界

进度、个人复盘、分支和自制挑战保存在当前浏览器。在线版与下载的文件通常各用一份存储，换设备不会自动同步。清理站点数据、移动离线文件或使用隐私模式可能导致进度丢失。重要复盘和实验计划请导出 Markdown，自制题可以导出 JSON。

复制同题链接不会带上作答。转发答题码、个人复盘或自制题之前请检查内容。静态应用和 Skill 内含答案，适合自练和组会。文字理由留给讨论，练习结果只描述具体题目中的选择。

拿到参与链接的人都能加入，请只在组内分享。每个浏览器为本场保存一个随机标识，无需填写姓名。主持人控制凭据只保留在主持人标签页。云端组会暂存题号、步骤、过期时间、凭据摘要与匿名选择，不上传个人笔记、自制挑战或文字理由。论文房间还会暂存经浏览器加密的题组，读取密钥随邀请链接分享。拿到完整邀请链接的人可以查看已开放的内容。结束组会即删除房间记录。到期后不能再访问，下次访问过期房间或创建新房间时会清理记录。浏览器直连时，主持人标签页按标识暂存选择。局域网版将选择留在组会电脑的进程内存。连接服务和通信双方可能看到网络地址。每个浏览器每轮限交一次，换浏览器可能被视为不同的人。加入人数是累计值，不能用于核验身份。房间有效期 2 小时，最多接收 100 个浏览器标识，实际连接能力取决于设备和网络。CSV 只包含汇总数据。

## 本地开发

直接打开 `docs/index.html` 即可运行。用 Python 3.9+ 标准库构建离线网页及 Skill 压缩包。网页规则和网页与 Skill 的一致性检查需 Node.js 20+。

```sh
python scripts/build.py
python scripts/build.py --check
python -m unittest discover -s tests
node --test tests/engine.test.cjs tests/second.test.cjs tests/room.test.cjs
python examples/fingerprints.py
```

最后一条命令会打印设备分类题的结果。修改[实验挑战](skills/research-drills/references/cases)或[改判题组](skills/research-drills/references/second-look)后重新构建，即可同步 `docs/data.js`。开发环境装好 Playwright 和 Chromium 后运行 `node --test tests/browser.cjs tests/meeting.cjs tests/live.cjs`。也可以用 `CHROME_PATH` 指向已有的 Chrome。运行 `node scripts/handouts.cjs` 可将入门题组讲义输出到 `dist/student` 和 `dist/host`。

云端服务、本地预览和数据结构见[服务说明](cloud/README.md)。

[贡献说明](CONTRIBUTING.md) · 项目原创部分采用 [MIT 许可证](LICENSE)。引用论文的权利归原权利人所有。二维码使用 Kazuhiko Arase 的 [qrcode-generator 2.0.4](https://github.com/kazuhikoarase/qrcode-generator) 在本地生成，MIT 声明见[随附源文件](docs/vendor/qrcode.js)。论文阅读器按需加载本地 [PDF.js](docs/vendor/pdfjs/README.md)。仅浏览器直连模式按需加载 Michelle Bu 和 Eric Zhang 的 [PeerJS 1.5.5](https://github.com/peers/peerjs)，MIT 声明见[本地副本](docs/vendor/peer.js)。
