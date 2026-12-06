[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/M3chD09/makefun-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/M3chD09/makefun-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Word Echo

A 90-second last-letter chain game with an Echo Letter twist. Static files
only — no build step, no network, no account. Open `game/index.html` in
desktop Chrome (serve `game/` with any static server) and play with keyboard
and mouse.

Built for the [make.fun word game bounty](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).

## The twist

Every word you play must do two things at once:

1. **Match the Chain Letter** — start with the last letter of the previous word.
2. **Carry the Echo Letter** — include the first safe letter (from
   A E I O U S T R N L) still present in the previous word.

Example: `LANTERN` ends in N and its first safe letter is A, so the next word
must start with N and contain A — `NARROW` works.

## How to play

- Type a word (3–8 letters, in the built-in list of 2,091 words) and press
  Enter, or click Submit. Repeats do not count.
- Score: 10 points per letter, +15 for each rare letter (J Q X Z), times a
  combo that grows 0.1 per link up to ×2.0.
- A wrong word costs a strike and 5 seconds. Three strikes end the round.
- Hint (max 2 per round, −20 points) suggests a valid next word. If no word
  fits the Echo Letter, the hint re-draws it to the next safe letter.
- Reach a 10-word chain (start word + 9 links) before the clock runs out to
  win: **Chain complete!**
- Controls: type + Enter to submit, Esc or P to pause, Space to start again,
  mouse for every button. Best score is kept in this browser only.
- A round is short on purpose: a complete 10-word chain beats a long
  half-finished one, and every rule is visible on screen while you play.

## Files

- `game/index.html` — the page; `game/src/style.css` — all styling.
- `game/src/words.js` — the 2,091-word list and start words.
- `game/src/logic.js` — the rules, pure functions, no DOM.
- `game/src/main.js` — screens, input, clock, feedback.
- `game/src/shots.js` — the deterministic `?shot=start|play|end` scenes.
- `game/src/config.js`, `game/src/random.js` — tuning and seeded randomness.
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the vendored make.fun library.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # write dossier.json
```

Screenshots: `screenshots/1-start.jpg` (how to play), `screenshots/2-play.jpg`
(a chain in progress), `screenshots/3-end.jpg` (chain complete).
