# ResearchDrills Live

[打开云端投屏页](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#meet/B001) · [Open the presenter view](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=en#meet/B001)

在电脑上点 **开启实时组会**。用投屏上的二维码或「复制参与链接」邀请组员。手机可用移动网络或 Wi-Fi，无需登录。请保留主持人标签页，刷新原标签页可恢复控制。锁票后，手机会显示匿名分布。可在讨论后再投一次。要留存统计，请在「结束并清空」前导出 CSV。

Anyone with the join link can enter the meeting. Share the QR code only with your group. Keep the hosting tab open and refresh that same tab to resume. Phones can join from another network. Lock the poll to share the distribution, discuss it and optionally repeat the poll. Export the totals before ending the session.

## 数据范围与时限

- 房间链接使用随机编号。题号相同的组会各有独立的二维码。二维码里没有主持凭据。主持端在标签页的会话存储中保存控制凭据，参与端在本机为每间房生成一个随机标识。
- 云端暂存题号、步骤、过期时间、加入数、凭据摘要和匿名选择。服务不要求姓名或账号，不接收文字理由、笔记或个人练习记录。应用数据库不记录 IP，网络服务商仍可能处理连接信息。
- 每间房最多 100 个浏览器标识。每轮按标识记录首次提交，换浏览器或清空本地存储可能被当作新人。适合低风险讨论，不适合核验出勤或考试。
- 「结束并清空」会删除当前房间记录并使参与链接失效。房间自创建起最多可访问 2 小时。到期后禁止读取或写入，下次访问该房间或新建任意房间时清理过期记录。关闭标签页不会主动结束房间。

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

1. Build from the repository root with `node cloud/build.mjs`. The output `dist/server/index.js` is an ES module Worker. It serves the player, styles and scripts in a single HTML response. Each response gets a new script nonce.
2. Bind a D1 database as `DB`. Apply [the SQL migrations](drizzle) in filename order before serving requests. Keep existing migrations immutable. The hosted Sites source tree uses these same migrations under its root `drizzle/` directory. Maintain deployment credentials and the project-specific hosting manifest separately from this repository.
3. Serve the Worker over HTTPS at the root of one origin. Check `GET /api/health`, then open `/?lang=en#meet/B001` and create a test room. The health endpoint checks the Worker. Creating a room also checks database access.
4. Invitations use the serving origin. The official GitHub Pages player links to the public service through [wire.js](../docs/wire.js). Static forks default to direct mode. To link your own gateway, update its origin check and `cloudURL` together.

The player posts small JSON messages to `/api/live` on the same origin. The invitation carries a 128-bit random room ID in its URL fragment. The presenter credential is independent and stays out of the invite. Credentials are verified by digest. The service does not require an account, store participant names or accept free-text responses. The hosting provider may process network metadata.

The Worker uses [the shared room rules](../docs/room.js). SQL checks the current stage on each change and accepts only the first choice for each browser and poll. Phones see their own selection while voting. Aggregates become available on lock. Change counts include only participants who answered both polls. The CSV contains totals only.

A submission is sent immediately. While voting, visible presenter and participant pages check for updates about 850 ms and 1,150 ms respectively after the previous response. Network latency adds to these intervals. Hidden tabs slow down and refresh on return. Requests retry after connection failures. A queued vote is only marked as submitted after acknowledgement.

Up to 100 browser identities can join a room. The service limits storage to 256 active rooms. These are application limits, not a throughput guarantee. A new browser profile may count as a different person. Ending a meeting deletes the active row. After two hours, access expires and the next request for that room or the next room creation removes expired data. These rules describe the application database. They do not control provider backups or logs.
