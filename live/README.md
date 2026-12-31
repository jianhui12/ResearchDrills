# ResearchDrills · 局域网实时组会

适用于组会教室没有外网、校园网限制 WebRTC，或希望答卷只在局域网内传输的场景。只需主持人电脑有 [Node.js 20 或更新版本](https://nodejs.org/)。无需安装依赖，不用配置数据库。

## 开始

1. 电脑和手机接入同一可信局域网。Windows 解压后双击 `Start-ResearchDrills.cmd`。macOS 和 Linux 在解压目录运行 `node live/serve.mjs --lan --open`。保持启动窗口打开。
2. 电脑自动打开 B001。也可以回到练习库，任选一题点击「实时组会」。点「开启实时组会」，让同学扫码。**手机应使用投屏二维码，不要复制电脑地址栏中的 127.0.0.1 地址。**
3. 手机选择后点「提交选择」。主持人查看已答人数，点「锁定并讨论」。每一步可以再投一次。五步后点「揭晓与复盘」。需要记录时，在结束组会前导出汇总 CSV。
4. 结束时点「结束并清空」。在启动窗口按 Ctrl+C 停止服务。服务退出会清空所有房间。

如果手机打不开，先检查手机能否访问启动窗口中 `Participants` 对应的地址。访客 Wi-Fi 可能禁止设备互访。可以改用允许设备互访的可信网络。电脑有多个网卡时，用下列命令选择连接教室网络的地址。第二条命令中的地址只是示例。

```sh
node live/serve.mjs --list
node live/serve.mjs --address 192.168.1.25 --port 8787 --open
```

## 论文组会

在组会电脑点「用自己的论文出题」。选择带文字层的 PDF、DOCX、TXT、Markdown，或粘贴正文。浏览器会生成五道题。核对原文、选项和参考答案后，点「开启扫码组会」。主持人可先导出含答案的 JSON 题组，供下次导入。原文件不离开主持人电脑，题面可能包含原句。局域网版不加密传输，务必使用可信网络。手机端逐题显示，揭晓时才收到参考答案。

默认按本地规则出题。需要本机大模型时，先在有网环境准备好[本机千问启动器](https://github.com/jianhui12/ResearchDrills/tree/main/ai)。运行 `python -I -B local.py --no-browser` 后，在本机打开 `http://127.0.0.1:8787/?lang=zh#paper/local`。在线模型模式需要外网，由主持人填入个人 API Key 及授权。浏览器会直接将摘录发给所选模型，可能计费。

## 数据与限制

- 仅在可信局域网使用。局域网版通过 HTTP 传输，无传输层加密。不要映射到公网。参与页面只需浏览器。限制在本机回环地址的主持端还有单独的控制凭据。
- 每间房最多 100 个随机浏览器标识，有效期 2 小时。已加入人数是累计值。刷新同一浏览器可以继续作答。换浏览器、清空存储或使用新的隐私窗口可能被视为另一人。这套机制适合讨论，无法验证真实身份。
- 房间保存在主持电脑进程的内存里。学员浏览器为本场保存一个随机标识，主持人标签页保存房间控制凭据。导出的 CSV 只包含汇总，不包含凭据和个人答案。请仅向参会者分享二维码。
- 直接运行 `node live/serve.mjs` 只在本机监听，适用于单机测试。`--lan` 会额外监听所选网卡，默认端口为 8787。直接双击 HTML 文件只会打开离线投屏模式。

## English quick start

Select **Quiz from a paper** on the local presenter to draft questions from PDF, DOCX, plain text or Markdown. Review the draft and select **Start QR session**. The source file stays local. Rules use no external model. The optional local Qwen helper requires the presenter origin on 127.0.0.1 at port 8787. Online AI requires internet access, your own key and consent to send excerpts to the selected provider. The approved quiz and answers travel over HTTP, so use a trusted network.

Use this edition when the internet or WebRTC is unavailable. The presenting computer needs [Node.js 20+](https://nodejs.org/). Connect all devices to one trusted local network. Extract the archive, then double-click `Start-ResearchDrills.cmd` on Windows or run `node live/serve.mjs --lan --open` from the project root. Keep the terminal open. Switch the page to English, click **Start live session**, and project the QR code. Participants scan the QR or follow **Copy join link**. The computer’s loopback URL is for the host only.

Lock each poll for discussion. Optionally revote before advancing. Reveal explanations after the final poll. Export the aggregate CSV before ending the room. Ctrl+C stops the server and discards all rooms. If the wrong adapter was selected, run `node live/serve.mjs --list` and restart with `--address` as shown above. Some guest networks isolate devices.

This mode uses unencrypted HTTP. Keep it on a trusted network and never expose it publicly. Rooms last two hours in process memory, with a limit of 100 browser IDs. Rejoining in the same browser resumes an existing ballot. Separate browsers can count separately. These are discussion polls without identity checks.
