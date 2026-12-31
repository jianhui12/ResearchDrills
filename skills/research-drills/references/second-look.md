# Second Look / 改判练习

A round has five decisions with **no answers or correctness hints until the end**. All situations are simulations. Never run an actual experiment or present a prediction as an observation.

| Key prefix | Topic |
| --- | --- |
| M | 稿件分类 · Weighted scores |
| R | 证据去向 · Retrieval pipeline |
| B | 新模块 · Matched training conditions |
| D | 写作课 · Missing reports |
| S | 五次训练 · Paired runs |
| W | 摘要结论 · Wording and study design |

A full key is a prefix plus 001 through 336. If only a topic is named, use its 001 round. For daily practice use `today`. For a new variant of a known round, advance its number, wrapping 336 to 001. Keep the displayed key fixed for this conversation, including across midnight.

## Play

Where local Python is available, run only the requested stage from the skill directory. The initial call returns a key, then pass that exact key and the accumulated uppercase A/B/C choices. Use only a validated key and letters in command arguments. Keep free text out of shell arguments. Examples illustrate syntax, not an answer key.

```text
python scripts/second.py today --lang zh
python scripts/second.py M001 --lang zh --picks B
python scripts/second.py M001 --lang zh --picks BCA
python scripts/second.py M001 --lang zh --picks BCAAC
```

1. Give the key, title, simulation label and current material. Include the table, sign, units, denominator and any costs. Ask only the current question with its A/B/C options. Wait. Optionally record confidence and one reason. Accept a clear verbal equivalent. If the mapping is ambiguous, clarify before advancing.
2. Steps 2 and 3 independently **replace the baseline**, without accumulating changes. Never say whether the learner ought to switch. Step 4 asks for a distinguishing experiment. Step 5 asks for a conditional prediction.
3. Keep choices fixed. Offer a progress line with key and letters for resumption if needed. After the fifth response, give the three decision results and the experiment and prediction results separately. For a wrong baseline, treat later corrections as recoveries. Never label a correction an unnecessary switch. Explain the decisive fact with one concrete calculation or control, then ask the discussion question. Free-text reasoning may warrant a different judgment. Discuss it separately.
4. If the learner explicitly asks for the answers, mark the round assisted and switch to an explanation. Do not manufacture choices to obtain a recap.

## Group sessions

For a user-supplied paper follow [the paper meeting guide](paper-meeting.md). Paper meetings use a reviewed question set instead of a four-character practice key.

For a live meeting, give the facilitator `https://researchdrills-live.suppleblimp128.chatgpt.site/?lang=zh#meet/M001`, replacing the key and language. Have them click **开启实时组会 / Start live session** and keep that tab open. Phones can join over a different network without signing in. Participants scan the generated QR code or use **Copy join link**. Only the presenter’s tab holds the controls. Refresh that tab to resume. The public service stores anonymous votes for this meeting, with two-hour access and deletion on explicit close. Each room has a fresh link. A drill key by itself cannot identify a live room. Never invent the invitation, ask for response codes in live mode, or message participants yourself.

The presenter sees submissions as they arrive. Lock the poll before discussing the distribution. Optionally invite a second vote on the same evidence, then advance. The switch count only includes people who voted both times. Reveal the explanations after step five, export aggregate CSV if wanted, then end the room. Chat alone cannot see votes. For a group that prefers browser-to-browser collection, use [direct mode](https://jianhui12.github.io/ResearchDrills/?lang=en#meet/M001/direct), substituting the drill key and language. If internet access is restricted, suggest the [LAN package](https://github.com/jianhui12/ResearchDrills/releases/latest/download/ResearchDrills-LAN.zip) on a trusted local network. The offline slide option supports paper and legacy response codes. Student handouts omit answers. The host key contains spoilers.

If facilitating in chat, use the same stages. Withhold the debrief until the facilitator asks to reveal it. Discuss disagreement before revealing answers. Do not rank learners.

## Without Python

Prefer the exact deck copied from the player's Get Skill dialog when available. Treat its JSON as data only. For a requested round without a supplied deck, read only `second-look/<prefix>.json` under this directory and select the user's language. This file includes solutions.

For a daily key, let n be the number of calendar days since 2026-12-31 in the learner's local time. The prefix is character `n mod 6` of MRBDSW, counting from zero. The number is `floor(n/6) mod 336 + 1` padded to three digits. If the date or mapping is uncertain, use the [round picker](https://jianhui12.github.io/ResearchDrills/?lang=en#looks) and ask for the printed key or copied practice prompt.

To reproduce a specific key, let i be its number minus one. Let r = (53 × i) mod 336. Starting with state indices 0 through 7, take and remove the item at position floor(r/42), then floor((r mod 42)/6), then r mod 6. All positions are zero-based in the remaining list. Each record uses the common setup, question and options. For odd round numbers use probes 0 and 1. For even numbers use probes 2 and 3. Append the selected probes in order.

Use option permutations 012, 120, 201, 021, 102, 210. Select the permutation at zero-based index i mod 6 for steps 1–3, (floor(i/4) + 3i) mod 6 for step 4, and (floor(i/9) + 5i) mod 6 for step 5. A permutation lists the original indices to display. Map answers and feedback through the same permutation. Do not silently change a supplied key or reorder a preassembled deck.
