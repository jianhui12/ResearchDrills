# ResearchDrills

**Which piece of evidence would make you change your mind?**

[**Play today’s round**](https://jianhui12.github.io/ResearchDrills/?lang=en#daily) · [**中文试玩**](https://jianhui12.github.io/ResearchDrills/?lang=zh) · [中文说明](README.zh-CN.md) · [Offline HTML](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills.html) · [Agent Skill](https://github.com/jianhui12/ResearchDrills/releases/latest/download/research-drills.zip)

A new model beats the baseline by three points. A colleague notices that it trained for twice as long. Would you still credit the new module? What would you run with your last training budget?

[![Daily Second Look and four experiment challenges](assets/preview-en.png)](https://jianhui12.github.io/ResearchDrills/?lang=en)

[**Try the training-log puzzle**](https://jianhui12.github.io/ResearchDrills/?lang=en#round/B001) · [**Generate an AI quiz from a paper**](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=en#paper/ai) · [**Host a cloud meeting**](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=en#meet/B001) · [Browse the library](https://jianhui12.github.io/ResearchDrills/?lang=en#looks)

## Second Look

Read one record, commit a decision and reconsider it under **two independent updates**. Then pick a distinguishing experiment and predict what an explanation implies. The player waits until all five decisions are in before explaining the evidence.

A review separates decisions, experimental design and predictions. Marking a choice *Very sure* is optional. Revisit a confident mistake or turn the discussion question into your own unmeasured experiment. The notebook counts the first completion of each key in your practice statistics.

| Three-minute round | Practice |
| --- | --- |
| [Which model gets the job?](https://jianhui12.github.io/ResearchDrills/?lang=en#round/M001) | Weights, costs and when a ranking changes |
| [Where did the evidence go?](https://jianhui12.github.io/ResearchDrills/?lang=en#round/R001) | Retrieval, truncation and the final input |
| [Keep the new module?](https://jianhui12.github.io/ResearchDrills/?lang=en#round/B001) | Matching training conditions |
| [What about missing reports?](https://jianhui12.github.io/ResearchDrills/?lang=en#round/D001) | What incomplete outcomes can establish |
| [Five runs, how many wins?](https://jianhui12.github.io/ResearchDrills/?lang=en#round/S001) | Paired comparisons and unusual runs |
| [Can we put that in the abstract?](https://jianhui12.github.io/ResearchDrills/?lang=en#round/W001) | Matching a claim to the study design |

These six topics are original teaching simulations. Each has eight records and two pairs of experiment and prediction questions. A fixed key specifies an ordered selection of three records, a question pair and option order. That gives 336 sequences per topic, with recurring material. The daily key follows your local date. A copied round link keeps the same key across devices and languages.

## Run a journal club with your own paper

| Method | Setup | Where excerpts go |
| --- | --- | --- |
| [Online AI](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=en#paper/ai) | Choose DeepSeek Flash or Qwen Plus (Beijing), enter a personal API key and authorize the request | Your browser contacts the chosen provider directly. Charges may apply. |
| [Local Qwen](ai/README.md) | On Windows x64 with Python 3.10+, extract the [launcher](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-AI.zip) and run `Start-AI.cmd`. First download is about 2.5 GB. | Qwen3 4B on the presenting computer, no key required |
| [Local rules](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=en#paper) | No setup required. You can switch to AI from a draft. | Your browser |

1. Choose a text-based PDF, DOCX, Markdown or TXT file, paste text, or try the example. In AI mode, choosing the file starts generation. Enable **Review excerpts before generating** to exclude selected passages first.
2. Review five questions about **the research question, design, finding, scope and next test**. Check each quoted sentence, page, calculation and answer. Model output can be wrong. Regenerate one question, undo, edit the text or click a letter to set the key.
3. Preview the slides. Export a reusable JSON quiz before refreshing if needed. It includes the answers. Confirm **Start QR session** to share. Participants scan once and receive the key at debrief.

Use a dedicated API key with spending limits. Only authorize excerpts you can share. The key is held in page memory and cleared when you leave the editor or switch providers. The meeting server receives neither the key nor the original file. If generation fails, choose to retry or use rules. Manual GPT and Claude quiz import remains available.

The file stays on the presenting device. Check the draft for personal or unpublished passages before sharing. PDF and DOCX files can be up to 25 MB, plain text up to 3 MB. The reader processes the first 120 PDF pages and up to about 440,000 characters. Run OCR on scanned documents first. Tables, formulas and columns may need correction. Paste selected passages if extraction is poor. The editor holds the draft in memory. Save it before refreshing. The [LAN edition](live/README.md) also supports paper rooms.

## Run a live lab meeting

1. [Open the cloud projector](https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=en#meet/B001) and click **Start live session**. Phones can join over mobile data or Wi-Fi without a ChatGPT account. Participants scan the QR code or follow **Copy join link**. Each room gets a fresh link, even if two groups pick the same drill.
2. Each phone follows the host. **Votes arrive automatically.** The projector counts submissions and leaves the distribution hidden until you choose **Show live votes** or **Lock & discuss**. Phones see the breakdown only after locking.
3. Ask two people to explain different choices. Select **Revote** to try again on the same evidence, or proceed to the next step. The switch count compares only people who submitted both votes.
4. After step five, **Reveal & review** shows the reasoning on all screens. Export the aggregate CSV before **End and clear**.

Starting a meeting from the public GitHub Pages player opens **ResearchDrills Live** on ChatGPT Sites. The host can refresh the same tab to resume. To keep choices on the presenter’s browser, select [direct WebRTC](https://jianhui12.github.io/ResearchDrills/?lang=en#meet/B001/direct). For a room with limited internet, [download the LAN edition](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-LAN.zip) and [run it on a trusted network](live/README.md#english-quick-start). Only the host needs Node.js 20+. Offline slides and printable worksheets remain available.

[Printable worksheets](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-worksheets.zip) · [Host keys with answers](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-host-keys.zip)

Each pack includes six English and six Chinese two-page PDFs for the 001 rounds. For any other key use **Handouts** in the presenter view. The student download is a script-free HTML page without solutions. The offline slides retain the earlier response-code flow for groups that want to work at their own pace.

## Experiment challenges

Commit an initial hypothesis. Select a test, forecast the result, then spend the budget to reveal its recorded outcome. Stop early if you have enough evidence. At the end, choose a claim you can defend.

**A perfect forecast can still leave the key comparison missing.** The recap distinguishes prediction hits from evidence supporting your claim. Choose **Replay from here** to change a test, recover that budget and compare routes side by side.

| Challenge | Budget | Source |
| --- | --- | --- |
| [Are more heads always better?](https://jianhui12.github.io/ResearchDrills/?lang=en#play/attention) | 2 experiments | [Vaswani et al., Table 3](https://arxiv.org/pdf/1706.03762#page=9), development scores. Sequence and budget are fictional. |
| [More context, worse answers?](https://jianhui12.github.io/ResearchDrills/?lang=en#play/retrieval) | 40 calls and a free log | Fictional retrieval failure with 20 affected questions. |
| [The perfect classifier](https://jianhui12.github.io/ResearchDrills/?lang=en#play/devices) | 2 runs | A [runnable synthetic experiment](examples/fingerprints.py) with 96 devices. |
| [Who gets the rollout?](https://jianhui12.github.io/ResearchDrills/?lang=en#play/traffic) | 2 checks | Constructed outcomes calculated from task frequencies and costs. |

## Create a drill or open a branch

- **Have results?** Open [Create a drill](https://jianhui12.github.io/ResearchDrills/?lang=en#make), choose **Use example** and replace the sample with a shareable experiment. Specify required tests and a budget. Save, play and export the drill as JSON from **My drills**.
- **Have an idea?** Open a branch and record the hypothesis, control, cost and what would change your mind. The result stays **unmeasured**. Add an observation and source later to create a new drill.
- **Have a file?** Select **Import drill** in the library. Imports are local, unverified and contain answers. The [experiment format guide](skills/research-drills/references/authoring.md) covers alternative evidence routes and unequal costs. The editor currently produces experiment challenges.

## Install

### Play in a browser

Use the [web player](https://jianhui12.github.io/ResearchDrills/?lang=en) or download [ResearchDrills.html](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills.html) and open it in a modern browser. No sign-in or API key. The player uses local rules and recorded outcomes, with no AI requests or live training.

### Practice in ChatGPT, Claude or another chat

Choose **Get Skill → Copy practice prompt**. Paste directly into a fresh chat. The prompt includes the selected round and its answers, without your responses. Chat behavior varies by model. Use the web player when precise reveal timing matters.

### Install the Agent Skill

Unzip [research-drills.zip](https://github.com/jianhui12/ResearchDrills/releases/latest/download/research-drills.zip). Copy the whole **research-drills** folder into a supported skills directory. The same folder is in [skills/research-drills](skills/research-drills).

| Host | Example personal path | Request |
| --- | --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | `~/.agents/skills/research-drills/SKILL.md` | `$research-drills Play today’s Second Look. Wait after each choice.` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/research-drills/SKILL.md` | `/research-drills Host round W001 for my lab.` |

Start a new session if needed. Use the bundled Python 3.9+ helpers to see only the current stage.

```sh
python skills/research-drills/scripts/second.py today --lang en
python skills/research-drills/scripts/deal.py attention brief --lang en
```

## Data and limitations

Runs, notes, branches and custom drills stay in this browser. Clearing site storage or changing device or file location may lose progress. Export important recaps as Markdown and custom drills as JSON. Shared challenge links omit responses. Review text before pasting a personal recap or private material into an external service. The static app and skill contain answer keys. Use them for practice and discussion. There is no validation of research ability or automatic scoring of free text.

A live invitation gives anyone with the link access to that room. Share it only with the group. Only the projector tab holds the host credential. Each browser stores a random room-specific identifier. Cloud meetings store the drill key, stage, time limit, credential hashes and anonymous choices. For paper rooms, the service also stores encrypted question packets. Anyone with the full invite link can read the content released to that room. Ending the room deletes its active database record. Expired rooms are inaccessible immediately and are removed when accessed or when a new room is created. No personal notebook entries, custom drills or typed notes are submitted to the voting API. Direct WebRTC stores choices on the host tab. LAN mode uses server memory. None of the modes ask for names. Connection services and peers may see network addresses. A shared browser counts as one participant. A new browser can vote separately. The joined counter is cumulative. Rooms expire after two hours and accept up to 100 browser IDs, subject to device and network capacity. Live voting is for discussion, without identity checks. The CSV contains counts only.

## Build and contribute

Open `docs/index.html` from a checkout. To build, use Python 3.9+ with its standard library. Node.js 20+ runs the web rules and enables the cross-language parity test.

```sh
python scripts/build.py
python scripts/build.py --check
python -m unittest discover -s tests
node --test tests/engine.test.cjs tests/second.test.cjs tests/room.test.cjs
python examples/fingerprints.py
```

The last command reveals device outcomes. Edit the [experiment](skills/research-drills/references/cases) or [Second Look](skills/research-drills/references/second-look) files and rebuild `docs/data.js`. With Playwright and Chromium installed, run `node --test tests/browser.cjs tests/meeting.cjs tests/live.cjs` after building. Set `CHROME_PATH` to use an existing Chrome. Run `node scripts/handouts.cjs` to print starter PDFs under `dist/student` and `dist/host`.

For the cloud Worker, room schema and local preview see [the service guide](cloud/README.md).

[Contribute](CONTRIBUTING.md) · [MIT license](LICENSE). Cited papers remain with their rights holders. Local QR rendering uses [qrcode-generator 2.0.4](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, with the MIT notice in [the bundled file](docs/vendor/qrcode.js). The paper reader loads a local copy of [PDF.js](docs/vendor/pdfjs/README.md) on demand. Only direct sessions load [PeerJS 1.5.5](https://github.com/peers/peerjs) by Michelle Bu and Eric Zhang. The [local copy](docs/vendor/peer.js) includes its MIT notice.
