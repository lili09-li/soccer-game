# Ember Cup — 5-a-side soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lili09-li/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lili09-li/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Ember Cup is a full 5-a-side soccer game that runs in a desktop browser from static
files, with no network request at all. Ember Reds meet Tide Blues for a two-minute
match under the lights: a pitch with two goals, a live scoreboard and clock, a crowd
that roars on every goal — and a result when the clock hits zero. Every player on
the pitch is a little human figure — head, shirt, striding legs, facing the way
they run — in their team's colours. The figures are animated: legs and arms swing
while running, a leg swings through on every pass and shot, standing players sway
gently, and after a goal the scorer celebrates.

## How it plays

Two ways to play, picked on the title screen:

- **Human vs AI (press Enter):** you steer one Ember player — the yellow ring and
  marker show which one — and press C to hand control to another red player; the
  other nine players on the pitch are AI. **AI vs AI (press 2):** both teams play
  themselves and you watch.
- **Move:** WASD or the arrow keys. **Sprint:** hold Shift — it drains the stamina bar
  shown under your player, and it comes back when you ease off.
- **Pass:** tap Space and the ball goes to the best-placed teammate. **Shoot:** hold
  Space to charge, release to shoot — a charged shot is fast and rises off the ground.
  **Click** the pitch to pass toward the mouse; click near the opponent goal to shoot.
- **Switch:** press C to hand control to another red outfield player — the one nearest
  the ball, or the carrier when Ember have it.
- **Camera:** press V to switch views. GLOBAL shows the whole pitch; PERSONAL zooms
  in about 1.9x and follows your player (or the ball carrier in AI-vs-AI mode, the
  scorer during a celebration), so you see the players up close. The camera is only
  a view — the match, the clock and the rules are the same in either view, and clicks
  still pass toward the spot under the mouse.
- **Defend:** get close to the ball carrier and the tackle goes in on its own; win it
  back and the attack is yours.
- Your controlled player wears a yellow ring and a marker. AI teammates hold their
  shape and support the carrier; AI opponents press, tackle, pass and shoot; both
  goalkeepers hold their line, dive across for fast shots, and step out for loose balls.

## The players

Every shirt is a different person, drawn in code — no images, no network:

- **Looks:** each shirt number has its own skin tone and hair — No. 1 dark skin with
  a short crop, No. 2 blond with a fringe, No. 3 curly hair, No. 7 black hair with
  a yellow headband, No. 9 dark hair with a headband in
  team trim. No. 7 (blue) wears a ponytail with a team-colour band.
- **Kit:** a shirt with short sleeves, a collar and a big outlined number, white
  shorts with a team-colour hem, socks in the team kit and black boots. Keepers wear
  a bright yellow kit with black shorts and white gloves, so they read as keepers
  at a glance.
- **Animation:** legs and arms swing while running, a leg swings through on every
  pass and shot, standing players sway gently, and the goal celebrations are each
  shirt's own move (see below).

### Character art attribution

The player figures themselves live in `game/vendor/ember-characters.js` and are
**contributed character art, not code written in this project's agent sessions**:
they were drawn in code by CodeBuddy (MiniMax M4-planned) on the owner's PC and
handed over as a file. The game code that uses them — `game/src/render.js`,
which maps each player's state (action, timing, feet, facing) onto the vendor
`EmberCharacters.draw()` call — was written in this project's agent session, as
was everything else in `game/src/`. The vendor file is kept under `game/vendor/`
so the kit counts it as vendored, not as source lines of this entry.

## Goal celebrations — one per shirt

After a goal, play pauses for 3.5 seconds while the scorer celebrates and the
GOAL! banner names them and their move. There is no referee figure: the moment
belongs to the players, with only a whistle sound. Every shirt has its own
celebration, so the same scorer always does the same one — teammates who did
not score throw their arms up beside them:

| Shirt | Celebration |
|---|---|
| No. 1 (keeper) | Star Jump — legs split wide, arms in a V, bouncing |
| No. 2 (defender) | Arms-Up Jump — both arms straight up, jumping |
| No. 3 (defender) | Knee Slide — low crouch, knees down, arms spread wide, dust trail |
| No. 7 (midfield) | Backflip — a full backflip, then lands and steadies |
| No. 9 (forward) | Shirt Point — kneeling on one knee, pointing at the shirt number |

The match clock does not run during the celebration, then play resumes from kickoff.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. `M` mutes, `P` pauses, `R` restarts,
and `?seed=N` in the address bar fixes the crowd and the AI's choices for a repeatable match.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own code, staged
with `?shot=start|play|end|goal` (see `shots.json`): kickoff under the title, a mid-match
attack in the personal close-up camera, the full-time result, and the goal celebration
— the scorer mid-celebration with the GOAL! banner naming them.

## Balance notes

Full-match simulations with both teams on AI (30 seeds) average 1.80–1.33 goals and
23.9–21.9 shots per match, so both sides now shoot a similar amount — in the first
version the blue AI averaged only 6.9 shots against red's 13.0. The change is in the
ball carrier's decisions, shared by both teams: in the attacking third it decides
every 1.3–2.3 s, shoots from a wider zone with 70% intent, tries a long shot when
unmarked, passes at random less often, and teammates push deeper to support it.
Keepers hold most straight shots and only well-placed or fast rising shots beat
them, while tackles (42% steal, 1.2 s cooldown) keep possession turning over.
The camera and model changes do not touch the balance: sims skip rendering, so the
numbers are the same as v2.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `game/index.html` + `game/style.css` — the page around the canvas.
- `game/vendor/ember-characters.js` — vendored character art (see attribution above):
  the little-human figures, their looks and their per-number celebrations.
- `game/src/config.js` — every tuning number, as flat constants.
- `game/src/random.js` — the seeded RNG that makes every match repeatable.
- `game/src/world.js` — physics, the ball, the players, the AI, goals and the clock.
- `game/src/render.js` — canvas drawing: stands, pitch, ball, scoreboard, the two
  cameras, and the glue that calls the vendored character art for each player.
- `game/src/input.js` — keyboard and mouse. `game/src/audio.js` — synthesised crowd,
  whistle and kicks. `game/src/shots.js` — the staged screenshot scenes.
- `game/src/main.js` — boot and the game loop.

---

<sub>Entered on [make.fun](https://make.fun/?ref=brisk-finch-77-9265&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
