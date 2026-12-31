# ResearchDrills Live

[打开云端投屏页](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#meet/B001) · [Open the presenter view](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=en#meet/B001)

在电脑上点 **开启实时组会**。用投屏上的二维码或「复制参与链接」邀请组员。手机可用移动网络或 Wi-Fi，无需登录。请保留主持人标签页，刷新原标签页可恢复控制。锁票后，手机会显示匿名分布。可在讨论后再投一次。要留存统计，请在「结束并清空」前导出 CSV。

Anyone with the join link can enter the meeting. Share the QR code only with your group. Keep the hosting tab open and refresh that same tab to resume. Phones can join from another network. Lock the poll to share the distribution, discuss it and optionally repeat the poll. Export the totals before ending the session.

## 数据范围与时限

- 房间链接使用随机编号。题号相同的组会各有独立的二维码。二维码里没有主持凭据。主持端在标签页的会话存储中保存控制凭据，参与端在本机为每间房生成一个随机标识。
- 云端暂存题号、步骤、过期时间、加入数、凭据摘要和匿名选择。服务不要求姓名或账号，不接收文字理由、笔记或个人练习记录。应用数据库不记录 IP，网络服务商仍可能处理连接信息。
- 每间房最多 100 个浏览器标识。每轮按标识记录首次提交，换浏览器或清空本地存储可能被当作新人。适合低风险讨论，不适合核验出勤或考试。
- 「结束并清空」会删除当前房间记录并使参与链接失效。房间自创建起最多可访问 2 小时。到期后禁止读取或写入，下次访问该房间或新建任意房间时清理过期记录。关闭标签页不会主动结束房间。

## 论文组会

在[导入页](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#paper)本机解析 PDF、DOCX 或粘贴的文字。可用本地规则、[本机千问](../ai/README.md)或[在线模型](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#paper/ai)出五道题，主持人核对题目、选项、答案、解析和出处，确认后才能开房。未经确认不会为草稿创建房间。分享范围包括题面里的原句。题组导出文件含答案，适合主持人保存。

## Paper meeting protocol

The hosting edge may make same-origin browser-check requests independently of the app. The app uses its own origin for the document parser. The [paper editor](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=en#paper) reads files in memory on the presenter’s device. The default reader builds a rule-based draft without contacting any model. An explicit AI mode uses the following separate path.

- The browser picks a bounded collection of sentences. The presenter can uncheck passages before generation. The application sends at most 64 excerpts (11,200 text characters) to a selected online provider, or 28 (4,200 characters) to the optional local helper. Titles, original files, page numbers, notes and room credentials are not included in that payload. Excerpts themselves can contain sensitive information. Review them first.
- Online generation requires a personal key and an explicit opt-in on the active page. The browser sends a single direct HTTPS request per generation to [DeepSeek](https://api-docs.deepseek.com/api/create-chat-completion/) or [Qwen Plus in Beijing](https://help.aliyun.com/zh/model-studio/qwen-structured-output). The provider may process and retain excerpts under its terms and charge for usage. Switching providers or leaving the editor clears the in-memory key. Never put a provider key in a URL, the Worker, D1 or a public build. Model requests disallow redirects, credentials from cookies, automatic retries and silent fallback.
- Local Qwen uses a [loopback helper](../ai/README.md) on the host computer. The Worker content security policy limits outgoing connections to the same origin, the two fixed HTTPS completion paths and this one loopback route. The Worker exposes no model proxy. A manually copied GPT or Claude prompt can still be used separately.
- Five named tasks cover aim, design, finding, scope and a proposed next test. Each citation is resolved against a supplied passage on the device. Unknown or ambiguous quotes are rejected. Checking source alignment does not guarantee a sound interpretation. The presenter checks the result before opening a room.

- After confirmation, the host posts six packets to `/api/paper` with a 96 KiB request limit. Only this creation route accepts packet data. All later actions and built-in meetings use `/api/live` with a 1 KiB limit.
- The browser serializes five question-only packets and one debrief packet. The latter includes the title, prompts, options, keys, explanations and references. Raw files, filenames, the editor’s evidence notes, author details and other document metadata are not sent as separate fields. Question text can contain extracts from the document. The presenter should check all of them.
- In cloud rooms, [paper-pack.js](../docs/paper-pack.js) encrypts the packets with Web Crypto AES-GCM using a new key for each room. The reading key is carried in the URL fragment and the presenter session. The voting API receives ciphertext, room metadata and anonymous answers. The server selects the packet for the current step. A client reporting a cached step can suppress unchanged data but cannot select future packets. Answer keys are issued on reveal. Ending or expiring a room follows the same policy as built-in meetings.
- Keep the full invitation private. It allows participation and access to released questions. The page must be trusted to handle the key. Participants can copy displayed material. Ending a room cannot recall those copies. For LAN mode both the packet content and votes travel over plain HTTP on the chosen trusted network.

## Local preview

From the repository root, use Node.js 22.13+ with built-in SQLite. No cloud credentials or third-party packages are required for the preview or Worker tests.

```sh
node cloud/build.mjs
node --test tests/cloud.test.mjs
node cloud/preview.mjs
```

Open [the local presenter view](http://127.0.0.1:8788/?lang=en#meet/B001) in one window. Copy the join link to a private window on the same computer. This loopback preview uses a fresh in-memory database. Closing the process clears it. For physical devices without public hosting, use the [LAN edition](../live/README.md).

With Playwright and Chromium available, set `RD_CLOUD_PREVIEW=1` and run `node --test tests/live.cjs`. To exercise your own public deployment, set `RD_LIVE_URL` to its origin and `RD_EXPECT_CLOUD=1`. The remote test opens and closes a new meeting. See [contributing](../CONTRIBUTING.md) for the other transports.

## Hosting and protocol

1. Run `node cloud/build.mjs` from the repository root with the vendored PDF reader present. The output `dist/server/index.js` is an ES module Worker. It serves the player, styles and scripts in a single HTML response. Each response gets a new script nonce.
2. Bind a D1 database as `DB`. Apply [the SQL migrations](drizzle) in filename order before serving requests. Keep existing migrations immutable. The hosted Sites source tree uses these same migrations under its root `drizzle/` directory. Maintain deployment credentials and the project-specific hosting manifest separately from this repository.
3. Serve the Worker over HTTPS at the root of one origin. Check `GET /api/health`, then open `/?lang=en#meet/B001` and create a test room. The health endpoint checks the Worker. Creating a room also checks database access.
4. Invitations use the serving origin. The official GitHub Pages player links to the public service through [wire.js](../docs/wire.js). Static forks default to direct mode. To link your own gateway, update its origin check and `cloudURL` together.

During voting the player posts small JSON messages to `/api/live` on the same origin. The invitation carries a 128-bit random room ID in its URL fragment. The presenter credential is independent and stays out of the invite. Credentials are verified by digest. The service does not require an account, store participant names or accept free-text responses. The hosting provider may process network metadata.

The Worker uses [the shared room rules](../docs/room.js). SQL checks the current stage on each change and accepts only the first choice for each browser and poll. Phones see their own selection while voting. Aggregates become available on lock. Change counts include only participants who answered both polls. The CSV contains totals only.

A submission is sent immediately. While voting, visible presenter and participant pages check for updates about 850 ms and 1,150 ms respectively after the previous response. Network latency adds to these intervals. Hidden tabs slow down and refresh on return. Requests retry after connection failures. A queued vote is only marked as submitted after acknowledgement.

Up to 100 browser identities can join a room. The service limits storage to 256 active rooms. These are application limits, not a throughput guarantee. A new browser profile may count as a different person. Ending a meeting deletes the active row. After two hours, access expires and the next request for that room or the next room creation removes expired data. These rules describe the application database. They do not control provider backups or logs.
