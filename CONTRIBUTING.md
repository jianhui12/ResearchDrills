# Contributing a research decision

A good drill offers two plausible next steps and a reason to prefer one of them. A negative finding, a failed control or a decision that stayed the same can all make useful cases.

**想贡献一道题？** 可以从[制题器](https://jianhui12.github.io/ResearchDrills/?lang=zh#make)开始。请注明结果来自论文、可复跑脚本、获准分享的日志还是教学模拟。没有测过的想法保留为分支。若已有判定遗漏合理解法，请给出题目、已查实验和具体结论。公开提交前请去掉个人信息、密钥和未公开数据。

## Without code

1. Try [Create a drill](https://jianhui12.github.io/ResearchDrills/?lang=en#make). Import the exported JSON in a fresh browser profile and finish one round.
2. [Open an issue](https://github.com/jianhui12/ResearchDrills/issues/new) with a short scenario, the decision, budget and provenance. Label spoilers clearly. A proposal without observations is welcome as an open question.
3. For a disputed verdict, give the drill, ordered tests, claim, and why those observations suffice. Avoid uploading private lab notes or identifiable information.

## With code

- Read the [authoring guide](skills/research-drills/references/authoring.md) before editing cases. Keep starting facts distinct from later observations, and label invented outcomes in both the scenario and source.
- For built-ins, keep experiment IDs, answer indices, evidence routes and budgets aligned across languages. Update the case lists in `scripts/build.py` and `skills/research-drills/scripts/deal.py`, the skill catalog, web artwork and tests when adding an ID.
- Use `python scripts/build.py` to regenerate `docs/data.js`. Run the [checks](README.md#build-and-contribute) and inspect a phone-sized screen. Commit the generated data with the source. Release assets belong in `dist/` and are ignored.
- Include the source, exact controls and limitations. Publish only records you may redistribute. Cite external work and describe the task in your own words.

## Second Look rounds

The [round families](skills/research-drills/references/second-look) have stable letter codes. Within each family, eight self-contained records use the same decision rule. The four probes form two experiment-and-prediction pairs. Topic keys and positions are shared between the browser and the Python skill.

- A changed estimate can preserve the recommendation. Include both meaningful changes and equivalent presentations. Compute each answer from visible evidence and test boundary cases.
- Keep each update independent from the prior update. Check both languages for identical units, signs and complete denominators.
- Changing an answer index, record order or selection rule would reinterpret saved sessions. Use a new versioned key scheme for breaking changes. Document corrections explicitly.
- Run `node --test tests/engine.test.cjs tests/second.test.cjs tests/room.test.cjs` and `python -m unittest discover -s tests` with Node available. Check a generated student handout for spoilers. Practice links share the key only. A live invitation also grants admission to its room. Keep invitations, browser identifiers, individual ballots and response codes out of issues.

## Live sessions

The [cloud service](cloud/README.md), direct player and [LAN server](live/README.md) use the same decisions and transitions in `docs/room.js`. Only a host can advance a poll. Keep the first and second votes separate and include only matched voters in the change count. New transports should preserve the acknowledgment before showing success and keep aggregate distributions off participant screens until locking.

Run `node --test tests/live.cjs` with Playwright and Chromium for a loopback-only meeting. Set `CHROME_PATH` for an installed browser. Set `RD_CLOUD_PREVIEW=1` for the local Worker preview. Set `RD_LIVE_URL` to a deployment under your control for a live end-to-end test. Add `RD_EXPECT_CLOUD=1` to check for a hosted room or `RD_DIRECT=1` on the GitHub Pages player for WebRTC. Each remote test creates a fresh room. Avoid using a real group's invitation.

## Paper sessions

Run `node --test tests/paper.test.cjs tests/model.test.cjs tests/cloud.test.mjs` with Node.js 22.13+. With Playwright and Chromium, run `node --test tests/paper-input.cjs tests/paper-session.cjs tests/model-browser.cjs`. These default to loopback and synthetic material. Set `RD_PAPER_INPUT_URL` to test the reader on your own Worker, or `RD_PAPER_URL` to test a deployment's room flow with a synthetic example.

The AI browser tests intercept provider traffic with synthetic test fixtures. No live API keys are required. Run `python -m unittest discover -s tests` for loopback service and skill tests. They never download models. To check actual generation separately on Windows, run the [local launcher](ai/README.md), select local Qwen and try the example. Review the five source matches, then regenerate one item and undo it.

Keep the source file in the presenting browser. Send excerpts to an online model only after an explicit choice, using the fixed provider endpoint. Never store or log provider keys. Never include the original file, draft notes or the reading key in a voting request. The editor and transport share [a field allowlist](docs/paper-pack.js). A packet for an open question must contain no answers or future questions. Tests cover these assertions, expiry, presentation, the optional AI handoff and delayed debrief.
