# Ember Cup — 5-a-side soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lili09-li/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lili09-li/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Ember Cup is a full 5-a-side soccer game that runs in a desktop browser from static
files, with no network request at all. Ember Reds meet Tide Blues for a two-minute
match under the lights: a pitch with two goals, a live scoreboard and clock, a crowd
that roars on every goal — and a result when the clock hits zero.

## How it plays

- **Move:** WASD or the arrow keys. **Sprint:** hold Shift — it drains the stamina bar
  shown under your player, and it comes back when you ease off.
- **Pass:** tap Space and the ball goes to the best-placed teammate. **Shoot:** hold
  Space to charge, release to shoot — a charged shot is fast and rises off the ground.
  **Click** the pitch to pass toward the mouse; click near the opponent goal to shoot.
- **Switch:** press C to hand control to another red outfield player — the one nearest
  the ball, or the carrier when Ember have it.
- **Defend:** get close to the ball carrier and the tackle goes in on its own; win it
  back and the attack is yours.
- Your controlled player wears a yellow ring and a marker. AI teammates hold their
  shape and support the carrier; AI opponents press, tackle, pass and shoot; both
  goalkeepers hold their line, dive across for fast shots, and step out for loose balls.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. `M` mutes, `P` pauses, `R` restarts,
and `?seed=N` in the address bar fixes the crowd and the AI's choices for a repeatable match.

## Screenshots

The three screenshots in `screenshots/` are real renders of this game's own code, staged
with `?shot=start|play|end` (see `shots.json`): kickoff under the title, a mid-match
attack, and the full-time result.

## Balance notes

Full-match simulations with the autopilot (five seeds) land at football scores —
2–1, 3–2, 2–0, 4–3, 1–2 — because keepers hold most straight shots and only
well-placed or fast rising shots beat them, while tackles (42% steal, 1.2 s
cooldown) keep possession turning over. A human player faces more threat than
the autopilot does: the blue AI shoots rarely against a perfect autopilot, but
presses and shoots whenever a human carrier dawdles near its box.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `game/index.html` + `game/style.css` — the page around the canvas.
- `game/src/config.js` — every tuning number, as flat constants.
- `game/src/random.js` — the seeded RNG that makes every match repeatable.
- `game/src/world.js` — physics, the ball, the players, the AI, goals and the clock.
- `game/src/render.js` — canvas drawing: stands, pitch, players, ball, scoreboard.
- `game/src/input.js` — keyboard and mouse. `game/src/audio.js` — synthesised crowd,
  whistle and kicks. `game/src/shots.js` — the staged screenshot scenes.
- `game/src/main.js` — boot and the game loop.

---

<sub>Entered on [make.fun](https://make.fun/?ref=brisk-finch-77-9265&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
