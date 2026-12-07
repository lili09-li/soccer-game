// Ember Cup world: 5-a-side, one goalkeeper and four outfield players a side, on a
// 1000 x 640 pitch. The ball is owned (dribbled), passed, shot with elevation, or loose;
// defenders press and tackle, keepers hold their line, and the clock ends the match.
import { AI, BALL, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAM_BLUE, TEAM_RED } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_KICK = 1;
export const EVENT_GOAL_RED = 2;
export const EVENT_GOAL_BLUE = 4;
export const EVENT_OVER = 8;
export const EVENT_TACKLE = 16;

const FORMATION = [
  { role: 'GK', x: 0.07, y: 0.5, num: 1 },
  { role: 'DF', x: 0.28, y: 0.28, num: 2 },
  { role: 'DF', x: 0.28, y: 0.72, num: 3 },
  { role: 'MF', x: 0.48, y: 0.5, num: 8 },
  { role: 'FW', x: 0.65, y: 0.5, num: 9 },
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: 500, y: 320, vx: 0, vy: 0, z: 0, vz: 0, owner: null },
    scoreRed: 0,
    scoreBlue: 0,
    clock: MATCH_SECONDS,
    phase: 'title',
    banner: '',
    bannerTime: 0,
    goalFlash: 0,
    controlled: 4,
    charge: 0,
    shotsRed: 0,
    shotsBlue: 0,
    passes: 0,
    crowdExcite: 0,
    lastScorer: 1,
    seed: 0,
  };

  function makePlayers() {
    const players = [];
    for (const [team, attackX] of [[0, 1], [1, -1]]) {
      for (const slot of FORMATION) {
        const homeX = attackX === 1 ? slot.x * PITCH.width : (1 - slot.x) * PITCH.width;
        players.push({
          team,
          role: slot.role,
          num: slot.num,
          x: homeX,
          y: slot.y * PITCH.height,
          vx: 0,
          vy: 0,
          homeX,
          homeY: slot.y * PITCH.height,
          stamina: PLAYER.staminaMax,
          tackleCd: 0,
          passCd: random.range(AI.passInterval[0], AI.passInterval[1]),
          faceX: attackX,
          faceY: 0,
        });
      }
    }
    return players;
  }

  function kickoff(concededBy) {
    state.players = makePlayers();
    const kicker = concededBy === 0 ? state.players[4] : state.players[9];
    state.ball.x = 500;
    state.ball.y = 320;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.z = 0;
    state.ball.vz = 0;
    state.ball.owner = kicker;
    state.controlled = concededBy === 0 ? 4 : 4;
    state.charge = 0;
  }

  function reset() {
    state.scoreRed = 0;
    state.scoreBlue = 0;
    state.clock = MATCH_SECONDS;
    state.phase = 'play';
    state.banner = '';
    state.bannerTime = 0;
    state.goalFlash = 0;
    state.shotsRed = 0;
    state.shotsBlue = 0;
    state.passes = 0;
    state.crowdExcite = 0;
    kickoff(1);
  }

  function goalFor(team) {
    if (team === 0) state.scoreRed += 1;
    else state.scoreBlue += 1;
    state.phase = 'goal';
    state.banner = 'GOAL!';
    state.bannerTime = 2.4;
    state.goalFlash = 1;
    state.crowdExcite = 1;
    state.lastScorer = team;
    state.ball.owner = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
    return team === 0 ? EVENT_GOAL_RED : EVENT_GOAL_BLUE;
  }

  function movePlayer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return;
    const wantX = (dx / dist) * speed;
    const wantY = (dy / dist) * speed;
    player.vx += (wantX - player.vx) * Math.min(1, (PLAYER.accel / speed) * dt);
    player.vy += (wantY - player.vy) * Math.min(1, (PLAYER.accel / speed) * dt);
    player.faceX = dx / dist;
    player.faceY = dy / dist;
  }

  function integrate(player, dt) {
    player.x = clamp(player.x + player.vx * dt, PLAYER.radius, PITCH.width - PLAYER.radius);
    player.y = clamp(player.y + player.vy * dt, PLAYER.radius, PITCH.height - PLAYER.radius);
    player.vx *= Math.pow(0.12, dt);
    player.vy *= Math.pow(0.12, dt);
    if (player.tackleCd > 0) player.tackleCd -= dt;
    if (player.passCd > 0) player.passCd -= dt;
  }

  function separate() {
    const list = state.players;
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i];
        const b = list[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (dist > 0.01 && dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function teamOf(player) {
    return player.team;
  }

  function opponents(player) {
    return state.players.filter((p) => p.team !== player.team);
  }

  function teammates(player) {
    return state.players.filter((p) => p.team === player.team && p !== player);
  }

  function nearestOpponent(player) {
    let best = null;
    let bestDist = Infinity;
    for (const opp of opponents(player)) {
      const d = distance(player, opp);
      if (d < bestDist) {
        bestDist = d;
        best = opp;
      }
    }
    return { player: best, dist: bestDist };
  }

  function bestPassTarget(carrier) {
    const attackX = carrier.team === 0 ? 1 : -1;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of teammates(carrier)) {
      if (mate.role === 'GK') continue;
      const forward = (mate.x - carrier.x) * attackX;
      const open = nearestOpponent(mate).dist;
      const score = forward * 0.9 + open * 1.4 - distance(carrier, mate) * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function kickBall(from, tx, ty, speed, rise) {
    const dx = tx - from.x;
    const dy = ty - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    state.ball.owner = null;
    state.ball.x = from.x + (dx / dist) * (PLAYER.radius + BALL.radius + 2);
    state.ball.y = from.y + (dy / dist) * (PLAYER.radius + BALL.radius + 2);
    state.ball.vx = (dx / dist) * speed;
    state.ball.vy = (dy / dist) * speed;
    state.ball.z = 0;
    state.ball.vz = rise;
  }

  function passBall(carrier) {
    const target = bestPassTarget(carrier);
    if (!target) return EVENT_NONE;
    const leadX = target.x + target.vx * 0.35;
    const leadY = target.y + target.vy * 0.35;
    kickBall(carrier, leadX, leadY, BALL.passSpeed, 0);
    state.passes += 1;
    carrier.passCd = random.range(AI.passInterval[0], AI.passInterval[1]);
    return EVENT_KICK;
  }

  function shootBall(shooter, power) {
    const attackX = shooter.team === 0 ? 1 : -1;
    const goalX = attackX === 1 ? PITCH.width : 0;
    const aimY = 320 + random.range(-80, 80) * (1 - power * 0.3);
    const speed = BALL.shotSpeed * (0.55 + power * 0.45);
    kickBall(shooter, goalX, aimY, speed, 200 * power + 40);
    if (shooter.team === 0) state.shotsRed += 1;
    else state.shotsBlue += 1;
    shooter.passCd = random.range(AI.passInterval[0], AI.passInterval[1]);
    return EVENT_KICK;
  }

  function tryTackle(defender) {
    const ball = state.ball;
    if (!ball.owner || ball.owner.team === defender.team || ball.z > 6) return EVENT_NONE;
    if (defender.tackleCd > 0) return EVENT_NONE;
    if (distance(defender, ball.owner) > PLAYER.tackleRange) return EVENT_NONE;
    defender.tackleCd = PLAYER.tackleCooldown;
    if (random.next() < PLAYER.stealChance) {
      const carrier = ball.owner;
      kickBall(carrier, defender.x, defender.y, 240, 0);
      return EVENT_TACKLE;
    }
    return EVENT_NONE;
  }

  function goalkeeperAi(keeper, dt) {
    const ball = state.ball;
    const attackX = keeper.team === 0 ? 1 : -1;
    const lineX = attackX === 1 ? 52 : PITCH.width - 52;
    if (ball.owner === keeper) {
      keeper.passCd -= dt;
      if (keeper.passCd <= 0) {
        keeper.passCd = random.range(2, 3);
        passBall(keeper);
      }
      return;
    }
    const targetY = clamp(ball.y, 320 - 95, 320 + 95);
    const ballClose = Math.abs(ball.x - lineX) < 190 && ball.z < 8;
    const incoming = ball.owner === null && Math.abs(ball.vx) > 300
      && ((keeper.team === 0 && ball.vx < 0) || (keeper.team === 1 && ball.vx > 0))
      && Math.abs(ball.x - lineX) < 340;
    if (incoming) {
      // Dive: cut across to where the ball will cross the line.
      const timeToLine = Math.abs((lineX - ball.x) / (ball.vx || 1));
      const crossY = clamp(ball.y + ball.vy * timeToLine, 320 - 90, 320 + 90);
      movePlayer(keeper, lineX, crossY, PLAYER.sprintSpeed, dt);
    } else if (ball.owner === null && ballClose) {
      movePlayer(keeper, ball.x, ball.y, PLAYER.walkSpeed * 1.05, dt);
    } else {
      movePlayer(keeper, lineX, targetY, PLAYER.walkSpeed * 0.9, dt);
    }
  }

  // A goalkeeper save: a loose ball on its way to goal that reaches the keeper is
  // usually caught when slow, or parried wide when fast — but a well-placed shot
  // to the corner, or a very fast one, beats him. That is what keeps matches at
  // football scores instead of basketball scores, or 0-0 draws.
  function goalkeeperSave() {
    const ball = state.ball;
    if (ball.owner !== null || ball.z > 30) return;
    for (const keeper of state.players.filter((p) => p.role === 'GK')) {
      const offset = Math.abs(ball.y - 320);
      const reach = 72 - offset * 0.4;
      if (distance(keeper, ball) > reach) continue;
      const towardGoal = keeper.team === 0 ? ball.vx < 0 : ball.vx > 0;
      if (!towardGoal && Math.hypot(ball.vx, ball.vy) < 200) continue;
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
        ball.y = clamp(ball.y + (random.next() - 0.5) * 80, 30, PITCH.height - 30);
      }
      return;
    }
  }

  function outfieldAi(player, dt) {
    const ball = state.ball;
    const attackX = player.team === 0 ? 1 : -1;
    const hasBall = ball.owner === player;
    const myTeamHasBall = ball.owner !== null && ball.owner.team === player.team;

    if (hasBall) {
      const goalX = attackX === 1 ? PITCH.width : 0;
      const distGoal = Math.abs(goalX - player.x);
      const press = nearestOpponent(player).dist;
      if (player.passCd <= 0) {
        player.passCd = random.range(2.0, 4.0);
        if (distGoal < 280 && Math.abs(player.y - 320) < 150 && random.next() < 0.7) {
          return shootBall(player, 0.55 + random.next() * 0.4);
        }
        if (press < 70 || random.next() < 0.45) return passBall(player);
      }
      // Pressed hard: get rid of it now instead of waiting for the next decision.
      if (press < 48) player.passCd = Math.min(player.passCd, 0.25);
      movePlayer(player, goalX, 320 + (player.y - 320) * 0.4, PLAYER.dribbleSpeed, dt);
      return EVENT_NONE;
    }

    if (myTeamHasBall) {
      const carrier = ball.owner;
      const spreadX = player.homeX + (carrier.x - player.homeX) * 0.35 + attackX * 60;
      const spreadY = player.homeY + (carrier.y - player.homeY) * 0.3;
      movePlayer(player, clamp(spreadX, 60, PITCH.width - 60), clamp(spreadY, 60, PITCH.height - 60), PLAYER.walkSpeed * 0.85, dt);
      return EVENT_NONE;
    }

    if (ball.owner === null && ball.z < 8) {
      const mine = state.players
        .filter((p) => p.team === player.team && p.role !== 'GK')
        .reduce((best, p) => (distance(p, ball) < distance(best, ball) ? p : best), player);
      if (mine === player) {
        movePlayer(player, ball.x, ball.y, PLAYER.walkSpeed * 1.05, dt);
      } else {
        movePlayer(player, player.homeX, player.homeY, PLAYER.walkSpeed * 0.7, dt);
      }
      return EVENT_NONE;
    }

    const carrier = ball.owner;
    if (!carrier) return EVENT_NONE;
    const nearest = state.players
      .filter((p) => p.team === player.team && p.role !== 'GK')
      .reduce((best, p) => (distance(p, carrier) < distance(best, carrier) ? p : best), player);
    if (nearest === player) {
      movePlayer(player, carrier.x, carrier.y, PLAYER.walkSpeed * 1.08, dt);
      return tryTackle(player);
    }
    const goalX = attackX === 1 ? 0 : PITCH.width;
    const markX = carrier.x + (goalX - carrier.x) * 0.25;
    movePlayer(player, clamp(markX, 60, PITCH.width - 60), clamp(carrier.y, 60, PITCH.height - 60), PLAYER.walkSpeed * 0.85, dt);
    return EVENT_NONE;
  }

  function step(dt, control, isTitle) {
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
    for (const player of state.players) {
      if (player.role === 'GK') {
        goalkeeperAi(player, dt);
      } else if (control && player === state.players[state.controlled]) {
        const speed = control.sprint && player.stamina > 1
          ? PLAYER.sprintSpeed
          : (ball.owner === player ? PLAYER.dribbleSpeed : PLAYER.walkSpeed);
        if (control.sprint && (control.x !== 0 || control.y !== 0) && player.stamina > 0) {
          player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
        } else {
          player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
        }
        if (control.x !== 0 || control.y !== 0) {
          const tx = player.x + control.x * 60;
          const ty = player.y + control.y * 60;
          movePlayer(player, tx, ty, speed, dt);
          player.faceX = control.x;
          player.faceY = control.y;
        }
        events |= tryTackle(player);
      } else {
        events |= outfieldAi(player, dt);
      }
    }

    if (ball.owner) {
      const owner = ball.owner;
      ball.x = owner.x + owner.faceX * (PLAYER.radius + BALL.radius + 1);
      ball.y = owner.y + owner.faceY * (PLAYER.radius + BALL.radius + 1);
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 0;
      ball.vz = 0;
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.z > 0 || ball.vz > 0) {
        ball.z += ball.vz * dt;
        ball.vz -= 900 * dt;
        if (ball.z <= 0) {
          ball.z = 0;
          ball.vz = 0;
        }
      }
      const drag = Math.exp(-BALL.friction * dt);
      ball.vx *= drag;
      ball.vy *= drag;
      // The keeper gets first refusal: a save here beats the goal-line check below.
      goalkeeperSave();
      if (ball.owner) {
        ball.vx = 0;
        ball.vy = 0;
        ball.z = 0;
        ball.vz = 0;
      }
      const goalHalf = PITCH.goalWidth / 2;
      if (!ball.owner && ball.x - BALL.radius <= 0) {
        if (Math.abs(ball.y - 320) < goalHalf && ball.z < 26) return goalFor(1);
        ball.x = BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.55;
      }
      if (ball.x + BALL.radius >= PITCH.width) {
        if (Math.abs(ball.y - 320) < goalHalf && ball.z < 26) return goalFor(0);
        ball.x = PITCH.width - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      }
      if (ball.y - BALL.radius <= 0) {
        ball.y = BALL.radius;
        ball.vy = Math.abs(ball.vy) * 0.55;
      }
      if (ball.y + BALL.radius >= PITCH.height) {
        ball.y = PITCH.height - BALL.radius;
        ball.vy = -Math.abs(ball.vy) * 0.55;
      }
      if (ball.z <= 0 && Math.hypot(ball.vx, ball.vy) < 900) {
        goalkeeperSave();
        for (const player of state.players) {
          if (distance(player, ball) < PLAYER.radius + BALL.radius + 4) {
            ball.owner = player;
            if (player.team === 0) {
              let best = player;
              let bestDist = distance(player, ball);
              for (const mate of state.players.filter((p) => p.team === 0 && p.role !== 'GK')) {
                if (distance(mate, ball) < bestDist) {
                  bestDist = distance(mate, ball);
                  best = mate;
                }
              }
              state.controlled = state.players.indexOf(best);
              ball.owner = best;
            }
            ball.vx = 0;
            ball.vy = 0;
            break;
          }
        }
      }
    }

    for (const player of state.players) integrate(player, dt);
    separate();
    state.goalFlash = Math.max(0, state.goalFlash - dt * 0.4);
    state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.25);
    return events;
  }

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
    switchControl() {
      const ball = state.ball;
      if (ball.owner && ball.owner.team === 0) {
        state.controlled = state.players.indexOf(ball.owner);
        return;
      }
      let best = null;
      let bestDist = Infinity;
      state.players.forEach((p, i) => {
        if (p.team !== 0 || p.role === 'GK') return;
        const d = distance(p, ball);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      if (best !== null) state.controlled = best;
    },
  };
}
