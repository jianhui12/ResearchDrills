# ResearchDrills

**You have two experiments left. Which ones would change your mind?**

[**Play in English**](https://jianhui12.github.io/ResearchDrills/?lang=en) · [**中文试玩**](https://jianhui12.github.io/ResearchDrills/?lang=zh) · [中文说明](README.zh-CN.md) · [Offline HTML](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills.html) · [Agent Skill](https://github.com/jianhui12/ResearchDrills/releases/latest/download/research-drills.zip)

In 2017, a translation model improves as the team tries 1, 4 and 8 attention heads. You can inspect just two more configurations. Do you test 16 heads, push straight to 32, add layers, or widen the feed-forward network?

[![The ResearchDrills challenge library with the Transformer puzzle and three more cases](assets/preview-en.png)](https://jianhui12.github.io/ResearchDrills/?lang=en#play/attention)

[**Try the four-minute Transformer challenge →**](https://jianhui12.github.io/ResearchDrills/?lang=en#play/attention)

## How a round works

1. Take a position. Write down what could change it.
2. Pick a test. Predict the result before spending your budget to uncover a recorded observation.
3. Stop when you have enough evidence. Choose a claim you can defend.
4. Read two separate results. **How often were your predictions right? Does the evidence you actually saw support your claim?**
5. Choose **Replay from here** at any experiment. Keep the earlier observations, recover the remaining budget and compare the two paths side by side.

A surprising result can still give you a defensible conclusion. A perfect forecast can leave the key comparison missing. The player checks explicit evidence requirements. Free-text notes are for discussion.

## Pick a challenge

| Challenge | Budget | Where the outcomes come from |
| --- | --- | --- |
| [Are more heads always better?](https://jianhui12.github.io/ResearchDrills/?lang=en#play/attention) | 2 experiments | [Vaswani et al., Table 3](https://arxiv.org/pdf/1706.03762#page=9), reported development scores. The sequence and budget are fictional. |
| [More context, worse answers?](https://jianhui12.github.io/ResearchDrills/?lang=en#play/retrieval) | 40 calls and a free log | A fictional retrieval failure with 20 affected questions. |
| [The perfect classifier](https://jianhui12.github.io/ResearchDrills/?lang=en#play/devices) | 2 runs | A [runnable synthetic experiment](examples/fingerprints.py) with 96 devices. |
| [Who gets the rollout?](https://jianhui12.github.io/ResearchDrills/?lang=en#play/traffic) | 2 checks | Constructed outcomes calculated from task frequencies and costs. |

For a lab meeting, send everyone the same link. Have each person choose a test before discussing it. Ask which comparison would make them change their recommendation. A shared challenge link contains no responses.

## Create a drill or open a branch

- **Have results?** Open [Create a drill](https://jianhui12.github.io/ResearchDrills/?lang=en#make), choose **Use example** and replace the sample with a shareable experiment. Pick the required tests and budget. Save, play and export the drill as JSON from **My drills**.
- **Have an idea?** Choose **Open a branch**. Record the hypothesis, control, cost and what would change your mind. The notebook keeps the result **unmeasured**. Bring back an observation and source to turn it into a new drill.
- **Have a file?** Use **Import drill** in the library. Imports are local, unverified and contain answers. The [format guide](skills/research-drills/references/authoring.md) covers alternative evidence routes and unequal costs.

## Install

### Play without an AI host

Open the [web player](https://jianhui12.github.io/ResearchDrills/?lang=en) or download [ResearchDrills.html](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills.html) and open the file in a modern browser. No sign-in, account, API key or installation is required. The player uses recorded outcomes and does not train a model or request AI completions.

### Practice in ChatGPT, Claude or another chat

In the player, choose **Get Skill → Copy practice prompt**. Paste directly into a fresh chat. The prompt contains the selected drill and answer key, without your runs. Chat behavior varies by model. Use the web player when exact timing of reveals matters.

### Install the Agent Skill

Unzip [research-drills.zip](https://github.com/jianhui12/ResearchDrills/releases/latest/download/research-drills.zip) and copy the **research-drills** folder with its contents into a supported skills directory. The same folder lives in [skills/research-drills](skills/research-drills) in this repository.

| Host | Example personal install location | Example request |
| --- | --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | `~/.agents/skills/research-drills/SKILL.md` | `$research-drills Start a blind challenge in English.` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/research-drills/SKILL.md` | `/research-drills Host a retrieval drill for my lab.` |

Start a new session if needed. The skill supports play, group facilitation, review and creation. With Python 3.9+ available, the included helper deals one stage at a time. Try the opening screen from the repository root.

```sh
python skills/research-drills/scripts/deal.py attention brief --lang en
```

## Data and limitations

The player stores runs, notes, branches and custom drills in the current browser. Local storage can be cleared or unavailable, especially for downloaded files. Export important recaps as Markdown and custom drills as JSON. There is no account sync. Check a drill or transcript before pasting it into an external service. The static files include answer keys. Use them for practice and discussion.

## Build and contribute

Open `docs/index.html` directly from a checkout. To rebuild the offline file and skill archive, use Python 3.9+ with its standard library. The rule tests also use Node.js 20+.

```sh
python scripts/build.py
python scripts/build.py --check
python -m unittest discover -s tests
node --test tests/engine.test.cjs
python examples/fingerprints.py
```

The last command prints the device case outcomes. Edit [the bilingual case files](skills/research-drills/references/cases), then rebuild to update `docs/data.js`. See [Contributing](CONTRIBUTING.md) to propose a new case or a different defensible route.

For the optional browser smoke test, install Playwright and its Chromium build in your development environment. Run `node --test tests/browser.cjs` after building. Set `CHROME_PATH` to use an existing Chrome executable.

[MIT](LICENSE) covers original project materials. Cited papers remain with their respective rights holders.
