// Ember Cup world: five-a-side, a keeper and four outfield players per side, on a
// 1000 by 640 pitch. The ball is dribbled by its owner, passed, shot with lift, or
// loose; defenders press and tackle, keepers guard their line, and the clock ends
// the match. Everything here is deterministic for a given seed: the same seed plays
// the same match, which is what makes the screenshot scenes repeatable.
import {
  ACCEL, AI_ATTACK_PASS_CHANCE, AI_ATTACK_THIRD, AI_DECISION_MAX, AI_DECISION_MIN,
  AI_LONG_SHOT_CENTRAL, AI_LONG_SHOT_CHANCE, AI_LONG_SHOT_DIST, AI_SHOT_CENTRAL,
  AI_SHOT_CHANCE, BALL_FRICTION, BALL_RADIUS, BLUE_ATTACK, CENTER_X, CENTER_Y,
  DRIBBLE_SPEED, GOAL_HALF_WIDTH, GOAL_SEGMENT_SECONDS, GRAVITY, KICK_ANIM_SECONDS, MATCH_LEN,
  PASS_INTERVAL_MAX, PASS_INTERVAL_MIN, PASS_SPEED, PITCH_HEIGHT, PITCH_WIDTH,
  PLAYER_RADIUS, RED_ATTACK, SHOT_SPEED,
  SPRINT_DRAIN, SPRINT_SPEED, STAMINA_MAX, STAMINA_REGEN, STEAL_CHANCE,
  TACKLE_COOLDOWN, TACKLE_RANGE, WALK_SPEED,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_KICK = 1;
export const EVENT_GOAL_RED = 2;
export const EVENT_GOAL_BLUE = 4;
export const EVENT_OVER = 8;
export const EVENT_TACKLE = 16;

// Where each shirt lines up at kickoff: role, x and y as fractions of the pitch,
// and the number on the back. The left side lists Ember's shape; Tide mirror it.
const FORMATION = [
  ['GK', 0.07, 0.5, 1],
  ['DF', 0.28, 0.28, 2],
  ['DF', 0.28, 0.72, 3],
  ['MF', 0.48, 0.5, 7],
  ['FW', 0.65, 0.5, 9],
];

// Keep a value inside its bounds, without calling Math.min and Math.max.
const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);

// Straight-line distance between two things on the pitch.
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createWorld(random) {
  const state = {
    // The teams on the pitch and the ball between them.
    players: [],
    ball: { x: CENTER_X, y: CENTER_Y, vx: 0, vy: 0, z: 0, vz: 0, owner: null },
    // The scoreboard, the clock and what is happening right now.
    scoreRed: 0, scoreBlue: 0,
    clock: MATCH_LEN,
    phase: 'title',
    banner: '', bannerTime: 0,
    goalFlash: 0,
    // Who the human is steering, how hard the shot is charging, and the stats.
    controlled: 4,
    charge: 0,
    shotsRed: 0, shotsBlue: 0,
    passes: 0,
    crowdExcite: 0,
    lastScorer: 1,
    seed: 0,
    // Who scored the last goal, and who took the last shot: the renderer uses
    // the scorer to pick that shirt's own celebration. Cleared at kickoff.
    scorer: null,
    lastShooter: null,
  };

  // Build both teams from the formation: Ember first, then Tide mirrored.
  const makePlayers = () => {
    const squad = [];
    for (let team = 0; team < 2; team += 1) {
      const attackX = team === 0 ? RED_ATTACK : BLUE_ATTACK;
      for (const slot of FORMATION) {
        const role = slot[0];
        const fracX = slot[1];
        const fracY = slot[2];
        const num = slot[3];
        const homeX = attackX === 1 ? fracX * PITCH_WIDTH : (1 - fracX) * PITCH_WIDTH;
        const homeY = fracY * PITCH_HEIGHT;
        squad.push({
          team, role, num,
          x: homeX, y: homeY,
          vx: 0, vy: 0,
          homeX, homeY,
          stamina: STAMINA_MAX,
          tackleCd: 0,
          passCd: random.range(PASS_INTERVAL_MIN, PASS_INTERVAL_MAX),
          // Kick animation timer: set when the player shoots or passes, counted
          // down in step(); render.js swings the kicking leg while it runs.
          kickT: 0,
          faceX: attackX, faceY: 0,
        });
      }
    }
    return squad;
  };

  // Reset the teams and give the ball to a forward at the centre spot. The side
  // that just conceded kicks off, and the human steers Ember's number 9.
  const kickoff = (concededBy) => {
    state.players = makePlayers();
    const kicker = concededBy === 0 ? state.players[4] : state.players[9];
    state.ball = { x: CENTER_X, y: CENTER_Y, vx: 0, vy: 0, z: 0, vz: 0, owner: kicker };
    state.controlled = 4;
    state.charge = 0;
    state.scorer = null;
    state.lastShooter = null;
  };

  // A fresh match: wipe the scoreboard and the stats, then kick off with Tide.
  const reset = () => {
    const fresh = {
      scoreRed: 0, scoreBlue: 0,
      clock: MATCH_LEN,
      phase: 'play',
      banner: '', bannerTime: 0,
      goalFlash: 0,
      shotsRed: 0, shotsBlue: 0,
      passes: 0,
      crowdExcite: 0,
    };
    Object.assign(state, fresh);
    kickoff(1);
  };

  // A goal: light up the scoreboard, raise a banner, fire up the crowd, and hand
  // the ball back for a kickoff. Returns which side scored, as an event flag.
  // The scorer is whoever took the last shot for that side (falling back to the
  // scoring side's player nearest the goal, for a deflection or an own goal), so
  // the renderer can give that shirt its own celebration. The match then pauses
  // for the celebration segment (GOAL_SEGMENT_SECONDS): the clock does not run
  // while the scorer celebrates, then play resumes. No referee is drawn.
  const goalFor = (team) => {
    const ball = state.ball;
    ball.owner = null;
    ball.vx = 0;
    ball.vy = 0;
    state.crowdExcite = 1;
    state.goalFlash = 1;
    state.bannerTime = GOAL_SEGMENT_SECONDS;
    state.banner = 'GOAL!';
    state.phase = 'goal';
    state.lastScorer = team;
    const shooter = state.lastShooter;
    if (shooter !== null && shooter.team === team) {
      state.scorer = shooter;
    } else {
      const goalX = team === 0 ? PITCH_WIDTH : 0;
      let best = null;
      let bestDist = Infinity;
      for (const player of state.players) {
        if (player.team !== team) continue;
        const d = Math.hypot(player.x - goalX, player.y - CENTER_Y);
        if (d < bestDist) {
          bestDist = d;
          best = player;
        }
      }
      state.scorer = best;
    }
    if (team === 0) state.scoreRed += 1;
    else state.scoreBlue += 1;
    return team === 0 ? EVENT_GOAL_RED : EVENT_GOAL_BLUE;
  };

  // Steer a player toward a point at the given speed. The player accelerates toward
  // the speed it wants and eases off as it turns, so the motion stays smooth.
  const steer = (player, targetX, targetY, speed, dt) => {
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return;
    const ease = Math.min(1, (ACCEL / speed) * dt);
    const wantX = (dx / dist) * speed;
    const wantY = (dy / dist) * speed;
    player.vx += (wantX - player.vx) * ease;
    player.vy += (wantY - player.vy) * ease;
    player.faceX = dx / dist;
    player.faceY = dy / dist;
  };

  // Move a player by its velocity, keep it on the pitch, and let its speed decay.
  // The cooldowns tick down here too, so a tackle or a pass is ready again soon.
  const advance = (player, dt) => {
    player.x = clamp(player.x + player.vx * dt, PLAYER_RADIUS, PITCH_WIDTH - PLAYER_RADIUS);
    player.y = clamp(player.y + player.vy * dt, PLAYER_RADIUS, PITCH_HEIGHT - PLAYER_RADIUS);
    const drag = Math.pow(0.12, dt);
    player.vx *= drag;
    player.vy *= drag;
    if (player.tackleCd > 0) player.tackleCd -= dt;
    if (player.passCd > 0) player.passCd -= dt;
    if (player.kickT > 0) player.kickT -= dt;
  };

  // Push apart any two players standing on top of each other, half the overlap each.
  const unclump = () => {
    const squad = state.players;
    const min = PLAYER_RADIUS * 2 - 2;
    for (let i = 0; i < squad.length; i += 1) {
      for (let j = i + 1; j < squad.length; j += 1) {
        const a = squad[i];
        const b = squad[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 0.01 || dist >= min) continue;
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  };

  // The players on one side, and the nearest player of that side to a point.
  const sideOf = (player) => state.players.filter((mate) => mate.team === player.team);
  const closestOn = (list, point) => {
    let best = null;
    let bestDist = Infinity;
    for (const candidate of list) {
      const d = gap(candidate, point);
      if (d < bestDist) {
        bestDist = d;
        best = candidate;
      }
    }
    return best;
  };
  const nearestFoe = (player) => {
    const foes = state.players.filter((other) => other.team !== player.team);
    return closestOn(foes, player);
  };

  // Pick a pass: the mate with the best mix of moving forward, having space, and
  // being close. Keepers are never a pass option; the formula stays as written so
  // the same seed always picks the same mate.
  const bestPassTarget = (carrier) => {
    const mates = sideOf(carrier);
    const attackDir = carrier.team === 0 ? 1 : -1;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      if (mate === carrier || mate.role === 'GK') continue;
      const forward = (mate.x - carrier.x) * attackDir;
      const foe = nearestFoe(mate);
      const open = foe === null ? 260 : gap(foe, mate);
      const reach = gap(carrier, mate);
      const score = forward * 0.9 + open * 1.4 - reach * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  };

  // Send the ball from a player toward a point: flat along the ground, or rising
  // when it is a shot. The ball leaves its owner and becomes loose.
  const kickBall = (from, targetX, targetY, speed, lift) => {
    const ball = state.ball;
    const len = Math.hypot(targetX - from.x, targetY - from.y) || 1;
    const ux = (targetX - from.x) / len;
    const uy = (targetY - from.y) / len;
    ball.owner = null;
    ball.x = from.x + ux * (PLAYER_RADIUS + BALL_RADIUS + 2);
    ball.y = from.y + uy * (PLAYER_RADIUS + BALL_RADIUS + 2);
    ball.vx = ux * speed;
    ball.vy = uy * speed;
    ball.z = 0;
    ball.vz = lift;
  };

  // Pass to the best mate, aiming a little ahead of where they are running.
  // Returns EVENT_KICK when the pass goes off, EVENT_NONE when nobody is open.
  const passBall = (carrier) => {
    const target = bestPassTarget(carrier);
    if (target === null) return EVENT_NONE;
    const lead = 0.35;
    const targetX = target.x + target.vx * lead;
    const targetY = target.y + target.vy * lead;
    kickBall(carrier, targetX, targetY, PASS_SPEED, 0);
    state.passes += 1;
    carrier.kickT = KICK_ANIM_SECONDS;
    carrier.passCd = random.range(PASS_INTERVAL_MIN, PASS_INTERVAL_MAX);
    return EVENT_KICK;
  };

  // Shoot at the opposing goal with a little inaccuracy that shrinks as the shot
  // charges up. A fully charged shot is fast and flat; a tap is slower and wider.
  // The shooter is remembered as the last shooter, so a goal that follows credits
  // the right shirt with its own celebration.
  const shootBall = (shooter, power) => {
    const goalX = shooter.team === 0 ? PITCH_WIDTH : 0;
    const spread = random.range(-80, 80);
    const aimY = CENTER_Y + spread * (1 - power * 0.3);
    const speed = SHOT_SPEED * (0.55 + power * 0.45);
    kickBall(shooter, goalX, aimY, speed, 200 * power + 40);
    if (shooter.team === 0) state.shotsRed += 1;
    else state.shotsBlue += 1;
    shooter.kickT = KICK_ANIM_SECONDS;
    shooter.passCd = random.range(PASS_INTERVAL_MIN, PASS_INTERVAL_MAX);
    state.lastShooter = shooter;
    return EVENT_KICK;
  };

  // Try to nick the ball off its carrier: close enough, cool enough, and the ball
  // on the ground. A lucky steal knocks it loose toward the tackler.
  const attemptSteal = (defender) => {
    const ball = state.ball;
    const carrier = ball.owner;
    if (carrier === null) return EVENT_NONE;
    if (carrier.team === defender.team) return EVENT_NONE;
    if (ball.z > 6) return EVENT_NONE;
    if (defender.tackleCd > 0) return EVENT_NONE;
    if (gap(defender, carrier) > TACKLE_RANGE) return EVENT_NONE;
    defender.tackleCd = TACKLE_COOLDOWN;
    const roll = random.next();
    if (roll >= STEAL_CHANCE) return EVENT_NONE;
    kickBall(carrier, defender.x, defender.y, 240, 0);
    return EVENT_TACKLE;
  };

  // The keeper's brain: with the ball, wait a beat and then pass out; without it,
  // hold the line and shuffle with the ball, dive across when a loose ball is
  // coming in fast, or step out to collect one that is close and slow.
  const keeperBrain = (keeper, dt) => {
    const ball = state.ball;
    const lineX = keeper.team === 0 ? 52 : PITCH_WIDTH - 52;
    if (ball.owner === keeper) {
      keeper.passCd -= dt;
      if (keeper.passCd <= 0) {
        keeper.passCd = random.range(2, 3);
        passBall(keeper);
      }
      return;
    }
    const targetY = clamp(ball.y, CENTER_Y - 95, CENTER_Y + 95);
    const closeToLine = Math.abs(ball.x - lineX) < 190 && ball.z < 8;
    const comingIn = ball.owner === null && Math.abs(ball.vx) > 300
      && ((keeper.team === 0 && ball.vx < 0) || (keeper.team === 1 && ball.vx > 0))
      && Math.abs(ball.x - lineX) < 340;
    if (comingIn) {
      const timeToLine = Math.abs((lineX - ball.x) / (ball.vx || 1));
      const crossY = clamp(ball.y + ball.vy * timeToLine, CENTER_Y - 90, CENTER_Y + 90);
      steer(keeper, lineX, crossY, SPRINT_SPEED, dt);
    } else if (ball.owner === null && closeToLine) {
      steer(keeper, ball.x, ball.y, WALK_SPEED * 1.05, dt);
    } else {
      steer(keeper, lineX, targetY, WALK_SPEED * 0.9, dt);
    }
  };

  // A keeper's save: a loose, low ball that reaches the keeper is usually held
  // when slow, or parried back out when fast — but a shot placed wide, or a very
  // fast one, can beat him. That is what keeps matches at football scores.
  const keeperCatch = () => {
    const ball = state.ball;
    if (ball.owner !== null || ball.z > 30) return;
    for (const keeper of state.players) {
      if (keeper.role !== 'GK') continue;
      const offset = Math.abs(ball.y - CENTER_Y);
      const reach = 72 - offset * 0.4;
      if (gap(keeper, ball) > reach) continue;
      const goalDir = keeper.team === 0 ? -1 : 1;
      const towardGoal = ball.vx * goalDir > 0;
      const drifting = Math.hypot(ball.vx, ball.vy) < 200;
      if (!towardGoal && drifting) continue;
      const speed = Math.hypot(ball.vx, ball.vy);
      let saveChance = speed < 520 ? 0.9 : 0.65;
      if (offset > 60) saveChance -= 0.25;
      if (random.next() > saveChance) return;
      if (speed < 520) {
        ball.owner = keeper;
        ball.vx = 0;
        ball.vy = 0;
        ball.z = 0;
        ball.vz = 0;
        keeper.passCd = 0.6;
      } else {
        ball.vx = -ball.vx * 0.4 + (keeper.team === 0 ? 140 : -140);
        ball.vy = (random.next() - 0.5) * 560;
        ball.x = keeper.x + (keeper.team === 0 ? 64 : -64);
        ball.y = clamp(ball.y + (random.next() - 0.5) * 80, 30, PITCH_HEIGHT - 30);
      }
      return;
    }
  };

  // An outfield player's brain, decided once per step: with the ball, dribble for
  // goal, pass when pressed, or shoot when close and central; off the ball, chase
  // it, support the carrier, or mark an opponent. The nearest outfield player to
  // the ball or its carrier does the chasing; the rest hold their shape.
  //
  // v2 shooting (shared by both teams, so it is symmetric): once the carrier is
  // inside the attacking third it decides every 1.3–2.3 s instead of every 2–4 s,
  // shoots from a wider zone (340 out, ±190 central) with 70% intent, tries a
  // long shot from 460 when nobody is tight on it, and passes at random only
  // 25% of the time there instead of 45%. Teammates also push deeper to support
  // a carrier in the third. The old behaviour outside the third is unchanged.
  const fieldBrain = (player, dt) => {
    const ball = state.ball;
    const attackDir = player.team === 0 ? 1 : -1;
    const foeGoalX = player.team === 0 ? PITCH_WIDTH : 0;

    if (ball.owner === player) {
      const distGoal = Math.abs(foeGoalX - player.x);
      const foe = nearestFoe(player);
      const press = foe === null ? 999 : gap(foe, player);
      const inThird = distGoal < AI_ATTACK_THIRD;
      if (player.passCd <= 0) {
        player.passCd = inThird
          ? random.range(AI_DECISION_MIN, AI_DECISION_MAX)
          : random.range(2.0, 4.0);
        const nearGoal = distGoal < AI_ATTACK_THIRD && Math.abs(player.y - CENTER_Y) < AI_SHOT_CENTRAL;
        if (nearGoal && random.next() < AI_SHOT_CHANCE) {
          return shootBall(player, 0.55 + random.next() * 0.4);
        }
        const longShot = !nearGoal && distGoal < AI_LONG_SHOT_DIST
          && Math.abs(player.y - CENTER_Y) < AI_LONG_SHOT_CENTRAL && press > 70;
        if (longShot && random.next() < AI_LONG_SHOT_CHANCE) {
          return shootBall(player, 0.45 + random.next() * 0.35);
        }
        const passChance = inThird ? AI_ATTACK_PASS_CHANCE : 0.45;
        if (press < 70 || random.next() < passChance) return passBall(player);
      }
      // Pressed hard: get rid of it soon instead of waiting for the next decision.
      if (press < 48) player.passCd = Math.min(player.passCd, 0.25);
      const aimY = CENTER_Y + (player.y - CENTER_Y) * 0.4;
      steer(player, foeGoalX, aimY, DRIBBLE_SPEED, dt);
      return EVENT_NONE;
    }

    if (ball.owner !== null && ball.owner.team === player.team) {
      const carrier = ball.owner;
      const carrierGoal = Math.abs(foeGoalX - carrier.x);
      const carrierInThird = carrierGoal < AI_ATTACK_THIRD;
      // Deeper supporting runs when the carrier is in the attacking third: the
      // push forward is bigger and the mates drift further up the pitch.
      const forwardPush = carrierInThird ? 110 : 60;
      const drift = carrierInThird ? 0.55 : 0.35;
      const spreadX = player.homeX + (carrier.x - player.homeX) * drift + attackDir * forwardPush;
      const spreadY = player.homeY + (carrier.y - player.homeY) * 0.3;
      const spotX = clamp(spreadX, 60, PITCH_WIDTH - 60);
      const spotY = clamp(spreadY, 60, PITCH_HEIGHT - 60);
      steer(player, spotX, spotY, WALK_SPEED * 0.85, dt);
      return EVENT_NONE;
    }

    if (ball.owner === null && ball.z < 8) {
      let chaser = player;
      let chaserDist = gap(player, ball);
      for (const mate of state.players) {
        if (mate.team !== player.team || mate.role === 'GK') continue;
        const d = gap(mate, ball);
        if (d < chaserDist) {
          chaserDist = d;
          chaser = mate;
        }
      }
      if (chaser === player) {
        steer(player, ball.x, ball.y, WALK_SPEED * 1.05, dt);
      } else {
        steer(player, player.homeX, player.homeY, WALK_SPEED * 0.7, dt);
      }
      return EVENT_NONE;
    }

    const carrier = ball.owner;
    if (carrier === null) return EVENT_NONE;
    let nearest = player;
    let nearestDist = gap(player, carrier);
    for (const mate of state.players) {
      if (mate.team !== player.team || mate.role === 'GK') continue;
      const d = gap(mate, carrier);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = mate;
      }
    }
    if (nearest === player) {
      steer(player, carrier.x, carrier.y, WALK_SPEED * 1.08, dt);
      return attemptSteal(player);
    }
    const ownGoalX = attackDir === 1 ? 0 : PITCH_WIDTH;
    const markX = carrier.x + (ownGoalX - carrier.x) * 0.25;
    const markY = clamp(carrier.y, 60, PITCH_HEIGHT - 60);
    steer(player, clamp(markX, 60, PITCH_WIDTH - 60), markY, WALK_SPEED * 0.85, dt);
    return EVENT_NONE;
  };

  // One tick of the match. The order matters: the goal banner counts down first,
  // then the clock, then every player acts in shirt order, then the ball flies,
  // bounces and gets picked up, and finally everyone moves. A goal ends the tick
  // early — the kickoff that follows is a fresh tick.
  const step = (dt, control, isTitle) => {
    let events = EVENT_NONE;
    if (state.phase === 'goal') {
      state.bannerTime -= dt;
      state.goalFlash = Math.max(0, state.goalFlash - dt * 0.5);
      state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.4);
      if (state.bannerTime <= 0) {
        state.phase = 'play';
        kickoff(1 - state.lastScorer);
      }
      return EVENT_NONE;
    }
    if (state.phase === 'over') return EVENT_NONE;

    if (!isTitle) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'over';
        state.banner = 'FULL TIME';
        return EVENT_OVER;
      }
    }

    const ball = state.ball;
    const squad = state.players;
    for (let i = 0; i < squad.length; i += 1) {
      const player = squad[i];
      if (player.role === 'GK') {
        keeperBrain(player, dt);
      } else if (control !== null && control !== undefined && player === squad[state.controlled]) {
        const moving = control.x !== 0 || control.y !== 0;
        const wantsSprint = control.sprint && player.stamina > 1;
        const speed = wantsSprint ? SPRINT_SPEED : (ball.owner === player ? DRIBBLE_SPEED : WALK_SPEED);
        if (control.sprint && moving && player.stamina > 0) {
          player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN * dt);
        } else {
          player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);
        }
        if (moving) {
          steer(player, player.x + control.x * 60, player.y + control.y * 60, speed, dt);
          player.faceX = control.x;
          player.faceY = control.y;
        }
        events |= attemptSteal(player);
      } else {
        events |= fieldBrain(player, dt);
      }
    }

    if (ball.owner !== null) {
      const owner = ball.owner;
      const lead = PLAYER_RADIUS + BALL_RADIUS + 1;
      ball.x = owner.x + owner.faceX * lead;
      ball.y = owner.y + owner.faceY * lead;
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 0;
      ball.vz = 0;
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.z > 0 || ball.vz > 0) {
        ball.z += ball.vz * dt;
        ball.vz -= GRAVITY * dt;
        if (ball.z <= 0) {
          ball.z = 0;
          ball.vz = 0;
        }
      }
      const drag = Math.exp(-BALL_FRICTION * dt);
      ball.vx *= drag;
      ball.vy *= drag;
      // The keeper gets first refusal: a save here beats the goal-line check below.
      keeperCatch();
      if (ball.owner !== null) {
        ball.vx = 0;
        ball.vy = 0;
        ball.z = 0;
        ball.vz = 0;
      }
      const goalHalf = GOAL_HALF_WIDTH;
      if (ball.owner === null && ball.x - BALL_RADIUS <= 0) {
        if (Math.abs(ball.y - CENTER_Y) < goalHalf && ball.z < 26) return goalFor(1);
        ball.x = BALL_RADIUS;
        ball.vx = Math.abs(ball.vx) * 0.55;
      }
      if (ball.x + BALL_RADIUS >= PITCH_WIDTH) {
        if (Math.abs(ball.y - CENTER_Y) < goalHalf && ball.z < 26) return goalFor(0);
        ball.x = PITCH_WIDTH - BALL_RADIUS;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      }
      if (ball.y - BALL_RADIUS <= 0) {
        ball.y = BALL_RADIUS;
        ball.vy = Math.abs(ball.vy) * 0.55;
      }
      if (ball.y + BALL_RADIUS >= PITCH_HEIGHT) {
        ball.y = PITCH_HEIGHT - BALL_RADIUS;
        ball.vy = -Math.abs(ball.vy) * 0.55;
      }
      if (ball.z <= 0 && Math.hypot(ball.vx, ball.vy) < 900) {
        keeperCatch();
        const pickupRange = PLAYER_RADIUS + BALL_RADIUS + 4;
        for (let i = 0; i < squad.length; i += 1) {
          const player = squad[i];
          if (gap(player, ball) >= pickupRange) continue;
          ball.owner = player;
          if (player.team === 0) {
            let best = player;
            let bestDist = gap(player, ball);
            for (const mate of squad) {
              if (mate.team !== 0 || mate.role === 'GK') continue;
              const d = gap(mate, ball);
              if (d < bestDist) {
                bestDist = d;
                best = mate;
              }
            }
            state.controlled = squad.indexOf(best);
            ball.owner = best;
          }
          ball.vx = 0;
          ball.vy = 0;
          break;
        }
      }
    }

    for (let i = 0; i < squad.length; i += 1) advance(squad[i], dt);
    unclump();
    state.goalFlash = Math.max(0, state.goalFlash - dt * 0.4);
    state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.25);
    return events;
  };

  kickoff(1);
  state.phase = 'title';

  return {
    state,
    reset,
    step,
    passBall,
    shootBall,
    kickoff,
    controlledPlayer() {
      return state.players[state.controlled];
    },
    // Hand the human the red player nearest the ball — or the ball carrier, when
    // Ember already have it. C cycles through the red shirts this way.
    switchControl() {
      const ball = state.ball;
      if (ball.owner !== null && ball.owner.team === 0) {
        state.controlled = state.players.indexOf(ball.owner);
        return;
      }
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < state.players.length; i += 1) {
        const p = state.players[i];
        if (p.team !== 0 || p.role === 'GK') continue;
        const d = gap(p, ball);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      if (best !== null) state.controlled = best;
    },
  };
}
