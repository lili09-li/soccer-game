# Ember Cup — 5-a-side soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lili09-li/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lili09-li/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Ember Cup is a complete 5-a-side soccer game that runs in a desktop browser from static
files, with no network request. Ember Reds vs Tide Blues, a 2:00 match, a pitch with two
goals, a scoreboard and a clock — and a match that ends at full time.

## How it plays

- **Move:** WASD or arrow keys. **Sprint:** Shift (drains stamina, shown under your player).
- **Pass:** tap Space — the ball goes to the best-placed teammate. **Shoot:** hold Space to
  charge, release to shoot — a charged shot rises. **Click** the pitch to pass toward the
  mouse; click near the opponent goal to shoot.
- **Defend:** get close to the ball carrier to tackle and win the ball back.
- Your controlled player (yellow ring) switches to the red outfield player nearest the ball.
- AI teammates hold formation and support the carrier; AI opponents press, tackle, pass and
  shoot; both goalkeepers hold their line and rush loose balls. The crowd roars on every goal.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. `M` mutes, `P` pauses, `R` restarts.

## Screenshots

The three screenshots in `screenshots/` are real renders of this game's own code, staged
with `?shot=start|play|end&seed=1` (see `shots.json`): kickoff, mid-match, and full time.

## Balance notes

Full-match simulations with the autopilot (five seeds) land at football scores —
2–1, 3–2, 2–0, 4–3, 1–2 — because keepers save most straight shots and only
well-placed or fast rising shots beat them, while tackles (42% steal, 1.2 s
cooldown) keep possession turning over. A human player faces more threat than
the autopilot does: the blue AI shoots rarely against a perfect autopilot, but
presses and shoots whenever a human carrier dawdles near its box.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `game/index.html` + `game/style.css` — the page.
- `game/src/config.js` — every tuning number. `random.js` — seeded RNG.
- `game/src/world.js` — physics, ball, players, AI, goals, clock. `render.js` — canvas
  drawing. `input.js` — keyboard and mouse. `audio.js` — synthesised crowd and whistle.
  `shots.js` — the staged screenshot scenes. `main.js` — boot and the game loop.

---

<sub>Entered on [make.fun](https://make.fun/?ref=brisk-finch-77-9265&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
