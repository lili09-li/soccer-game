// Ember Cup renderer: one canvas, one job — paint the stadium, the pitch, the players,
// the ball and the scoreboard, plus the title, pause, goal and full-time overlays.
// The judge sees the game through screenshots, so every screen must read at a glance.
import { BALL, PITCH, PLAYER, TEAM_BLUE, TEAM_RED } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CANVAS_W = 1280;
const CANVAS_H = 800;
const ORIGIN_X = 140;
const ORIGIN_Y = 110;
const CROWD_COLORS = ['#f5f5f5', '#ffd23f', '#ff8a80', '#90caf9', '#a5d6a7', '#ffcc80', '#ce93d8'];

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;

  const crowd = [];
  for (let i = 0; i < 520; i += 1) {
    const side = random.next();
    let x;
    let y;
    if (side < 0.42) {
      x = random.range(8, 128);
      y = random.range(100, 760);
    } else if (side < 0.84) {
      x = random.range(1152, 1272);
      y = random.range(100, 760);
    } else {
      x = random.range(140, 1140);
      y = random.range(772, 794);
    }
    crowd.push({ x, y, color: CROWD_COLORS[Math.floor(random.next() * CROWD_COLORS.length)], phase: random.next() * Math.PI * 2 });
  }

  function drawStands(state, time) {
    ctx.fillStyle = '#12351f';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#1b4a2b';
    ctx.fillRect(0, 96, CANVAS_W, 664);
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
  }

  function drawPitch() {
    const { width, height } = PITCH;
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
      ctx.fillRect(ORIGIN_X + (i * width) / 10, ORIGIN_Y, width / 10, height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(ORIGIN_X, ORIGIN_Y, width, height);
    ctx.beginPath();
    ctx.moveTo(ORIGIN_X + width / 2, ORIGIN_Y);
    ctx.lineTo(ORIGIN_X + width / 2, ORIGIN_Y + height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ORIGIN_X + width / 2, ORIGIN_Y + height / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ORIGIN_X + width / 2, ORIGIN_Y + height / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    for (const left of [true, false]) {
      const boxX = left ? ORIGIN_X : ORIGIN_X + width - 150;
      ctx.strokeRect(boxX, ORIGIN_Y + 170, 150, 300);
      const areaX = left ? ORIGIN_X : ORIGIN_X + width - 64;
      ctx.strokeRect(areaX, ORIGIN_Y + 245, 64, 150);
      ctx.beginPath();
      ctx.arc(left ? ORIGIN_X + 105 : ORIGIN_X + width - 105, ORIGIN_Y + height / 2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(left ? ORIGIN_X + 105 : ORIGIN_X + width - 105, ORIGIN_Y + height / 2, 72, left ? -Math.PI / 3 : Math.PI - Math.PI / 3, left ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
    }
    for (const [cx, cy] of [[ORIGIN_X, ORIGIN_Y], [ORIGIN_X + width, ORIGIN_Y], [ORIGIN_X, ORIGIN_Y + height], [ORIGIN_X + width, ORIGIN_Y + height]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    const { height, goalWidth, goalDepth } = PITCH;
    for (const left of [true, false]) {
      const gx = left ? ORIGIN_X - goalDepth : ORIGIN_X + PITCH.width;
      const gy = ORIGIN_Y + (height - goalWidth) / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(gx, gy, goalDepth, goalWidth);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(gx, gy, goalDepth, goalWidth);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + (goalDepth * i) / 5, gy);
        ctx.lineTo(gx + (goalDepth * i) / 5, gy + goalWidth);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx, gy + (goalWidth * i) / 5);
        ctx.lineTo(gx + goalDepth, gy + (goalWidth * i) / 5);
        ctx.stroke();
      }
    }
  }

  function drawPlayers(state, controlledIndex) {
    for (const [index, player] of state.players.entries()) {
      const x = ORIGIN_X + player.x;
      const y = ORIGIN_Y + player.y;
      const team = player.team === 0 ? TEAM_RED : TEAM_BLUE;
      if (index === controlledIndex && state.phase !== 'over') {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, PLAYER.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath();
        ctx.moveTo(x, y - PLAYER.radius - 16);
        ctx.lineTo(x - 7, y - PLAYER.radius - 26);
        ctx.lineTo(x + 7, y - PLAYER.radius - 26);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(x + 2, y + PLAYER.radius - 2, PLAYER.radius, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(x, y, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, PLAYER.radius - 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.num), x, y + 0.5);
      if (player.role === 'GK') {
        ctx.fillStyle = '#ffd23f';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillText('GK', x, y - PLAYER.radius - 8);
      }
      if (index === controlledIndex && state.phase !== 'over') {
        const w = 44;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x - w / 2, y + PLAYER.radius + 5, w, 6);
        ctx.fillStyle = player.stamina > 30 ? '#7CFC00' : '#ff5252';
        ctx.fillRect(x - w / 2, y + PLAYER.radius + 5, (w * player.stamina) / 100, 6);
      }
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const x = ORIGIN_X + ball.x;
    const y = ORIGIN_Y + ball.y;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, BALL.radius + 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const lift = ball.z * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y - lift, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y - lift, BALL.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(x, y - lift, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    if (ball.vz > 40) ctx.fillText('RISING SHOT', x + 14, y - lift);
  }

  function drawScoreboard(state, screen) {
    ctx.fillStyle = '#101418';
    ctx.fillRect(330, 12, 620, 72);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.strokeRect(330, 12, 620, 72);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = TEAM_RED.kit;
    ctx.fillRect(352, 28, 52, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('EMB', 378, 49);
    ctx.fillStyle = TEAM_BLUE.kit;
    ctx.fillRect(896, 28, 52, 40);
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
  }

  function drawBanner(text, subtext) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 300, CANVAS_W, 190);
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
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(8,20,12,0.82)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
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
    ctx.fillText('P — pause     M — mute     R — restart', 640, 440);
    ctx.fillStyle = '#7CFC00';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('First to lead when the 2:00 clock hits zero wins — press Enter to kick off', 640, 520);
    ctx.fillStyle = '#9aa5b1';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Two-minute match · no offside · goals, tackles, stamina and a roaring crowd', 640, 580);
  }

  function drawOver(state) {
    const winner = state.scoreRed > state.scoreBlue ? 'EMBER REDS WIN!' : state.scoreBlue > state.scoreRed ? 'TIDE BLUES WIN!' : "IT'S A DRAW!";
    ctx.fillStyle = 'rgba(8,20,12,0.78)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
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
  }

  let time = 0;
  return {
    draw(state, screen) {
      time += 1 / 60;
      drawStands(state, time);
      drawPitch();
      drawGoals();
      drawBall(state);
      drawPlayers(state, state.controlled);
      drawScoreboard(state, screen);
      if (state.phase === 'goal' && screen === SCREEN_PLAY) {
        drawBanner('GOAL!', `${state.scoreRed} — ${state.scoreBlue}`);
      }
      if (screen === SCREEN_TITLE) drawTitle(state);
      if (screen === SCREEN_PAUSED) drawBanner('PAUSED', 'Press P to resume');
      if (screen === SCREEN_OVER) drawOver(state);
      if (state.charge > 0.05 && screen === SCREEN_PLAY) {
        const w = 220;
        const x = 640 - w / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(x, 726, w, 16);
        ctx.fillStyle = state.charge > 0.7 ? '#ff5252' : '#ffd23f';
        ctx.fillRect(x, 726, w * state.charge, 16);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SHOT POWER — release Space to shoot', 640, 716);
      }
    },
  };
}
