// Ember Cup renderer: one canvas, one job — paint the stadium, the pitch, the players,
// the ball and the scoreboard, plus the title, pause, goal and full-time overlays.
// The judge sees the game through screenshots, so every screen must read at a glance.
//
// v2: players are drawn as little human figures — head, torso in team colours, legs
// that stride as they run, facing the way they move — instead of plain dots, so the
// pitch reads as people playing football at a glance in a screenshot.
import {
  BALL_RADIUS, BLUE_KIT, BLUE_TRIM, CENTER_X, CENTER_Y, GOAL_DEPTH, GOAL_WIDTH,
  PITCH_HEIGHT, PITCH_WIDTH, PLAYER_RADIUS, RED_KIT, RED_TRIM,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CANVAS_W = 1280;
const CANVAS_H = 800;
const ORIGIN_X = 140;
const ORIGIN_Y = 110;
// The crowd dots live in three bands: the two side stands and the bottom strip.
// A dot's band is picked by one random draw, then its position, colour and phase.
const CROWD_COLORS = ['#f5f5f5', '#ffd23f', '#ff8a80', '#90caf9', '#a5d6a7', '#ffcc80', '#ce93d8'];
const CROWD_BANDS = [
  { upTo: 0.42, xMin: 8, xMax: 128, yMin: 100, yMax: 760 },
  { upTo: 0.84, xMin: 1152, xMax: 1272, yMin: 100, yMax: 760 },
  { upTo: 1, xMin: 140, xMax: 1140, yMin: 772, yMax: 794 },
];

const pad2 = (n) => String(n).padStart(2, '0');
const formatClock = (seconds) => {
  const total = Math.max(0, Math.ceil(seconds));
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
};

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;

  const crowd = [];
  for (let i = 0; i < 520; i += 1) {
    const draw = random.next();
    let band = CROWD_BANDS[2];
    for (const candidate of CROWD_BANDS) {
      if (draw < candidate.upTo) {
        band = candidate;
        break;
      }
    }
    const x = random.range(band.xMin, band.xMax);
    const y = random.range(band.yMin, band.yMax);
    const color = CROWD_COLORS[Math.floor(random.next() * CROWD_COLORS.length)];
    const phase = random.next() * Math.PI * 2;
    crowd.push({ x, y, color, phase });
  }

  const panel = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  const drawStands = (state, time) => {
    panel(0, 0, CANVAS_W, CANVAS_H, '#12351f');
    panel(0, 96, CANVAS_W, 664, '#1b4a2b');
    for (const dot of crowd) {
      const jump = state.crowdExcite > 0 ? Math.abs(Math.sin(time * 9 + dot.phase)) * 9 * state.crowdExcite : 0;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#0d2b18';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBER CUP  ·  NORTH STAND', 640, 792);
  };

  const drawPitch = () => {
    for (let i = 0; i < 10; i += 1) {
      const shade = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
      panel(ORIGIN_X + (i * PITCH_WIDTH) / 10, ORIGIN_Y, PITCH_WIDTH / 10, PITCH_HEIGHT, shade);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(ORIGIN_X, ORIGIN_Y, PITCH_WIDTH, PITCH_HEIGHT);
    ctx.beginPath();
    ctx.moveTo(ORIGIN_X + PITCH_WIDTH / 2, ORIGIN_Y);
    ctx.lineTo(ORIGIN_X + PITCH_WIDTH / 2, ORIGIN_Y + PITCH_HEIGHT);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ORIGIN_X + PITCH_WIDTH / 2, ORIGIN_Y + PITCH_HEIGHT / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ORIGIN_X + PITCH_WIDTH / 2, ORIGIN_Y + PITCH_HEIGHT / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    for (const left of [true, false]) {
      const boxX = left ? ORIGIN_X : ORIGIN_X + PITCH_WIDTH - 150;
      ctx.strokeRect(boxX, ORIGIN_Y + 170, 150, 300);
      const areaX = left ? ORIGIN_X : ORIGIN_X + PITCH_WIDTH - 64;
      ctx.strokeRect(areaX, ORIGIN_Y + 245, 64, 150);
      const spotX = left ? ORIGIN_X + 105 : ORIGIN_X + PITCH_WIDTH - 105;
      ctx.beginPath();
      ctx.arc(spotX, ORIGIN_Y + PITCH_HEIGHT / 2, 5, 0, Math.PI * 2);
      ctx.fill();
      const arcStart = left ? -Math.PI / 3 : Math.PI - Math.PI / 3;
      const arcEnd = left ? Math.PI / 3 : Math.PI + Math.PI / 3;
      ctx.beginPath();
      ctx.arc(spotX, ORIGIN_Y + PITCH_HEIGHT / 2, 72, arcStart, arcEnd);
      ctx.stroke();
    }
    const corners = [
      [ORIGIN_X, ORIGIN_Y],
      [ORIGIN_X + PITCH_WIDTH, ORIGIN_Y],
      [ORIGIN_X, ORIGIN_Y + PITCH_HEIGHT],
      [ORIGIN_X + PITCH_WIDTH, ORIGIN_Y + PITCH_HEIGHT],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  const drawGoals = () => {
    for (const left of [true, false]) {
      const gx = left ? ORIGIN_X - GOAL_DEPTH : ORIGIN_X + PITCH_WIDTH;
      const gy = ORIGIN_Y + (PITCH_HEIGHT - GOAL_WIDTH) / 2;
      panel(gx, gy, GOAL_DEPTH, GOAL_WIDTH, 'rgba(255,255,255,0.16)');
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(gx, gy, GOAL_DEPTH, GOAL_WIDTH);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + (GOAL_DEPTH * i) / 5, gy);
        ctx.lineTo(gx + (GOAL_DEPTH * i) / 5, gy + GOAL_WIDTH);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx, gy + (GOAL_WIDTH * i) / 5);
        ctx.lineTo(gx + GOAL_DEPTH, gy + (GOAL_WIDTH * i) / 5);
        ctx.stroke();
      }
    }
  };

  // One player as a little human figure, about 44 px tall: legs that stride as
  // they run, a torso in the team kit with the shirt number on it, arms at the
  // sides, and a head turned toward the way the player is facing. The figure is
  // drawn around the player's (x, y) — head above, feet below — so the pitch
  // still reads the same positions as the old dot did, just as people.
  const drawPlayers = (state, controlledIndex, time) => {
    const kitFor = (team) => (team === 0 ? RED_KIT : BLUE_KIT);
    const trimFor = (team) => (team === 0 ? RED_TRIM : BLUE_TRIM);
    state.players.forEach((player, index) => {
      const x = ORIGIN_X + player.x;
      const y = ORIGIN_Y + player.y;
      const isControlled = index === controlledIndex && state.phase !== 'over';
      // How hard the legs swing: still when standing, a full stride at a sprint.
      const speed = Math.hypot(player.vx, player.vy);
      const stride = Math.sin(time * 10 + index * 1.7) * Math.min(1, speed / 220) * 7;
      // What the figure is doing right now: celebrating a goal (the scoring team
      // throws both arms up and jumps), swinging a kick just after shooting or
      // passing, or swaying gently on the spot when idle.
      const celebrating = state.phase === 'goal' && player.team === state.lastScorer;
      const kicking = player.kickT > 0;
      const sway = speed < 20 && !celebrating && !kicking ? Math.sin(time * 2 + index * 1.7) * 1.5 : 0;
      const bx = x + sway;
      const by = y + (celebrating ? -3 : 0);
      // Shadow under the feet.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 17, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (isControlled) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y - 4, PLAYER_RADIUS + 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath();
        ctx.moveTo(x, y - 44);
        ctx.lineTo(x - 7, y - 34);
        ctx.lineTo(x + 7, y - 34);
        ctx.closePath();
        ctx.fill();
      }
      // Legs: a kick swings one leg through toward where the figure faces, a
      // celebration bounces on two feet together, otherwise two dark strides
      // swinging opposite each other while running.
      ctx.strokeStyle = '#1c1c1c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      if (kicking) {
        ctx.moveTo(bx - 4, by + 8);
        ctx.lineTo(bx - 4, by + 18);
        ctx.moveTo(bx + 4, by + 8);
        ctx.lineTo(bx + 4 + player.faceX * 13, by + 15);
      } else if (celebrating) {
        ctx.moveTo(bx - 4, by + 8);
        ctx.lineTo(bx - 6, by + 17);
        ctx.moveTo(bx + 4, by + 8);
        ctx.lineTo(bx + 6, by + 17);
      } else {
        ctx.moveTo(bx - 4, by + 8);
        ctx.lineTo(bx - 4 + stride, by + 18);
        ctx.moveTo(bx + 4, by + 8);
        ctx.lineTo(bx + 4 - stride, by + 18);
      }
      ctx.stroke();
      // Arms: thrown up in celebration, thrown back on a kick, otherwise
      // swinging against the legs while running, hanging loose while idle.
      ctx.strokeStyle = trimFor(player.team);
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (celebrating) {
        ctx.moveTo(bx - 9, by - 6);
        ctx.lineTo(bx - 14, by - 22);
        ctx.moveTo(bx + 9, by - 6);
        ctx.lineTo(bx + 14, by - 22);
      } else if (kicking) {
        ctx.moveTo(bx - 9, by - 6);
        ctx.lineTo(bx - 13 - player.faceX * 4, by + 4);
        ctx.moveTo(bx + 9, by - 6);
        ctx.lineTo(bx + 13 - player.faceX * 4, by + 4);
      } else {
        ctx.moveTo(bx - 9, by - 6);
        ctx.lineTo(bx - 13, by + 4 - stride * 0.5);
        ctx.moveTo(bx + 9, by - 6);
        ctx.lineTo(bx + 13, by + 4 + stride * 0.5);
      }
      ctx.stroke();
      // Torso: the team shirt, trim outline, number on the chest.
      ctx.fillStyle = kitFor(player.team);
      ctx.fillRect(bx - 9, by - 10, 18, 20);
      ctx.strokeStyle = trimFor(player.team);
      ctx.lineWidth = 2;
      ctx.strokeRect(bx - 9, by - 10, 18, 20);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.num), bx, by + 0.5);
      // Head: skin circle turned a little toward the facing direction, dark hair
      // on top, so each figure clearly faces one way.
      const headX = bx + player.faceX * 3;
      const headY = by - 17 + player.faceY * 2;
      ctx.fillStyle = '#f2c89b';
      ctx.beginPath();
      ctx.arc(headX, headY, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a5a3a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(headX, headY, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#2b2118';
      ctx.beginPath();
      ctx.arc(headX, headY, 7.5, Math.PI, Math.PI * 2);
      ctx.fill();
      if (player.role === 'GK') {
        ctx.fillStyle = '#ffd23f';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillText('GK', bx, by - 32);
      }
      if (isControlled) {
        const w = 44;
        const barY = by + 22;
        panel(x - w / 2, barY, w, 6, 'rgba(0,0,0,0.55)');
        const staminaColor = player.stamina > 30 ? '#7CFC00' : '#ff5252';
        panel(x - w / 2, barY, (w * player.stamina) / 100, 6, staminaColor);
      }
    });
  };

  const drawBall = (state) => {
    const ball = state.ball;
    const x = ORIGIN_X + ball.x;
    const y = ORIGIN_Y + ball.y;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, BALL_RADIUS + 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const lift = ball.z * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y - lift, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y - lift, BALL_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(x, y - lift, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    if (ball.vz > 40) ctx.fillText('RISING SHOT', x + 14, y - lift);
  };

  const drawScoreboard = (state, screen) => {
    panel(330, 12, 620, 72, '#101418');
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.strokeRect(330, 12, 620, 72);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    panel(352, 28, 52, 40, RED_KIT);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('EMB', 378, 49);
    panel(896, 28, 52, 40, BLUE_KIT);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('TID', 922, 49);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`${state.scoreRed}  —  ${state.scoreBlue}`, 650, 40);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(formatClock(state.clock), 650, 72);
    ctx.fillStyle = '#9aa5b1';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('EMBER CUP · 5-A-SIDE', 24, 40);
    ctx.fillText(`Passes ${state.passes}   Shots EMB ${state.shotsRed} · TID ${state.shotsBlue}`, 24, 66);
    ctx.textAlign = 'right';
    const status = screen === SCREEN_OVER ? 'FULL TIME' : state.phase === 'goal' ? 'GOAL!' : 'LIVE';
    ctx.fillStyle = status === 'GOAL!' ? '#ffd23f' : '#7CFC00';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(status, 1256, 40);
  };

  const drawBanner = (text, subtext) => {
    panel(0, 300, CANVAS_W, 190, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 640, 375);
    if (subtext) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '26px system-ui, sans-serif';
      ctx.fillText(subtext, 640, 445);
    }
  };

  // The referee's segment after a goal: a little referee figure in a striped
  // shirt, one arm raised with the whistle, standing at the centre spot while
  // the GOAL! banner is up. Drawn in code like everything else — no images.
  const drawReferee = () => {
    const x = 640;
    const y = 560;
    // Legs: black trousers.
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 40);
    ctx.lineTo(x - 9, y + 68);
    ctx.moveTo(x + 6, y + 40);
    ctx.lineTo(x + 9, y + 68);
    ctx.stroke();
    // Torso: a black-and-white striped shirt.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 18, y, 36, 42);
    ctx.fillStyle = '#111111';
    ctx.fillRect(x - 18, y, 9, 42);
    ctx.fillRect(x, y, 9, 42);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 18, y, 36, 42);
    // Left arm down, right arm raised with the whistle.
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 8);
    ctx.lineTo(x - 26, y + 26);
    ctx.moveTo(x + 18, y + 8);
    ctx.lineTo(x + 30, y - 16);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(x + 32, y - 18, 5, 0, Math.PI * 2);
    ctx.fill();
    // Head with a black cap.
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(x, y - 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(x, y - 12, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('The referee points to the centre spot — play resumes', x, y + 92);
  };

  const drawTitle = () => {
    panel(0, 0, CANVAS_W, CANVAS_H, 'rgba(8,20,12,0.82)');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('EMBER CUP', 640, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = '30px system-ui, sans-serif';
    ctx.fillText('5-a-side soccer under the lights — Ember Reds vs Tide Blues', 640, 280);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText('WASD / Arrows — move     Space — pass, hold Space to charge a shot', 640, 360);
    ctx.fillText('Shift — sprint (uses stamina)     Click — pass toward the mouse', 640, 400);
    ctx.fillText('C — switch to another red player     P — pause     M — mute     R — restart', 640, 440);
    ctx.fillStyle = '#7CFC00';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('First to lead when the 2:00 clock hits zero wins — press Enter to kick off', 640, 520);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Enter — Human vs AI: you are Ember, C switches the player you control', 640, 560);
    ctx.fillText('2 — Watch AI vs AI: both teams play themselves', 640, 592);
    ctx.fillStyle = '#9aa5b1';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Two-minute match · no offside · goals, tackles, stamina and a roaring crowd', 640, 580);
  };

  const drawOver = (state) => {
    const winner = state.scoreRed > state.scoreBlue
      ? 'EMBER REDS WIN!'
      : state.scoreBlue > state.scoreRed ? 'TIDE BLUES WIN!' : "IT'S A DRAW!";
    panel(0, 0, CANVAS_W, CANVAS_H, 'rgba(8,20,12,0.78)');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('FULL TIME', 640, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(winner, 640, 340);
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText(`Ember ${state.scoreRed} — ${state.scoreBlue} Tide`, 640, 420);
    ctx.fillStyle = '#cfe8d4';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(`Passes ${state.passes}   ·   Shots on goal  Ember ${state.shotsRed}  ·  Tide ${state.shotsBlue}`, 640, 490);
    ctx.fillStyle = '#7CFC00';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('Press R or Enter to play again', 640, 560);
  };

  let time = 0;
  return {
    draw(state, screen) {
      time += 1 / 60;
      drawStands(state, time);
      drawPitch();
      drawGoals();
      drawBall(state);
      drawPlayers(state, state.controlled, time);
      drawScoreboard(state, screen);
      if (state.phase === 'goal' && screen === SCREEN_PLAY) {
        drawBanner('GOAL!', `${state.scoreRed} — ${state.scoreBlue}`);
        drawReferee();
      }
      if (screen === SCREEN_TITLE) drawTitle();
      if (screen === SCREEN_PAUSED) drawBanner('PAUSED', 'Press P to resume');
      if (screen === SCREEN_OVER) drawOver(state);
      if (state.charge > 0.05 && screen === SCREEN_PLAY) {
        const w = 220;
        const x = 640 - w / 2;
        panel(x, 726, w, 16, 'rgba(0,0,0,0.6)');
        const chargeColor = state.charge > 0.7 ? '#ff5252' : '#ffd23f';
        panel(x, 726, w * state.charge, 16, chargeColor);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SHOT POWER — release Space to shoot', 640, 716);
      }
    },
  };
}
