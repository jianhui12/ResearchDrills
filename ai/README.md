# ResearchDrills · 本机千问

[中文出题页](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#paper/local) · [English editor](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=en#paper/local) · [下载启动器](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-AI.zip)

## 电脑上第一次使用

1. 准备 Windows x64 和 [Python 3.10+](https://www.python.org/downloads/windows/)。建议有 12 GB 或更多内存，预留 4 GB 磁盘空间。无需显卡、pip 依赖或 API Key。
2. 解压后双击 `Start-AI.cmd`。首次会从 GitHub 下载 Windows 版 llama.cpp，从 Hugging Face 下载 Qwen3 4B 的量化权重，共约 2.5 GB。完整下载后会核对两个文件的 SHA-256。下载中断可以再次启动。
3. 保持窗口打开。网页自动打开后，确认选择「本机千问」。上传可复制文字的 PDF、Word、文本，或点「用 AI 试做示例」。浏览器如询问是否允许访问本地网络，请在主持电脑上允许此站点连接本机。手机无需安装任何东西。
4. 核对五道题和出处。选「AI 换题」可单独重做一题，也可手工编辑。导出题组后可再次使用。准备好后点击「开启扫码组会」，只向本组分享二维码。

**数据范围**　文件由浏览器读取。选中的原文摘录送到这台电脑的 `127.0.0.1:17847`。模型程序按次运行，完成或取消后释放。启动器不保存论文、指令或题目。网页版仍需联网加载，开启云端组会后会发送审核过的加密题组和匿名投票。题干及材料可能直接引用原句。线上 DeepSeek 和 Qwen Plus 属于独立选项，选择它们并授权后摘录才会发给所选服务商。

**离线使用**　预先下载模型和[局域网版](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-LAN.zip)。运行 `python -I -B local.py --no-browser`，再启动局域网版并在主持人电脑打开 `http://127.0.0.1:8787/?lang=zh#paper/local`。局域网答题使用明文 HTTP，仅在可信网络使用。需要 Node.js 20+ 来启动局域网版。

**停止与清理**　按 Ctrl+C 或关闭启动器。空闲两小时后服务自动退出。未设置开机自启。模型和运行程序缓存于 `%LOCALAPPDATA%\ResearchDrills\AI`，停止服务后可删除这个目录释放空间。若文件校验失败，先检查网络和报错文件，重新下载出错的文件。

## Local inference

On Windows x64 with Python 3.10+, extract and run `Start-AI.cmd`. The first launch downloads and verifies about 2.5 GB. Choose local Qwen in the editor and grant the browser local network access when prompted. No API key is needed. The web app uses bounded excerpts. Check the proposed questions, answers and exact source passages before sharing. A source match does not establish that an inference is correct.

Run `python -I -B local.py --prepare` to prepare the verified cache, or `python -I -B local.py --no-browser` to start the listener without opening the site. Only the published ResearchDrills origin and the LAN presenter on `http://127.0.0.1:8787` can issue browser requests. The launcher binds exclusively to loopback, never accepts a provider credential and uses a temporary, separate local inference process per request. Do not forward the port. Use a trusted computer. Stop with Ctrl+C.

The launcher uses standard Python modules and the system curl executable. Models and inference binaries are downloaded separately under their upstream terms.

- [Qwen3-4B-Instruct-2507](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507) and [Unsloth Q4_K_M conversion](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/tree/a06e946bb6b655725eafa393f4a9745d460374c9)
- [llama.cpp Windows CPU build b13852](https://github.com/ggml-org/llama.cpp/releases/tag/b13852)
