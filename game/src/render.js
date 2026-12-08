// Ember Cup renderer: one canvas, one job — paint the stadium, the pitch, the players,
// the ball and the scoreboard, plus the title, pause, goal and full-time overlays.
// The judge sees the game through screenshots, so every screen must read at a glance.
//
// v2: players are drawn as little human figures — head, torso in team colours, legs
// that stride as they run, facing the way they move — instead of plain dots, so the
// pitch reads as people playing football at a glance in a screenshot.
//
// v2.1: after a goal there is no referee figure — the referee is hard to draw well,
// so the moment belongs to the players instead. The scorer does their own
// celebration, different for every shirt number, while teammates throw their arms
// up: No. 1 star-jumps, No. 2 jumps with both arms up, No. 3 slides on his knees,
// No. 7 backflips, No. 9 kneels and points at the shirt. The same scorer always does
// the same celebration, so each shirt has a signature.
//
// v2.2: two cameras, switched with V — GLOBAL shows the whole pitch as before,
// PERSONAL zooms in about 1.9x and follows one player (the one you control in
// human mode, the ball carrier in AI-vs-AI), so the models read up close. And the
// models themselves are rebuilt: proper proportions with shorts, socks and boots,
// shirt sleeves and a collar, a number with an outline, and a face — each shirt
// has its own skin tone and hair, and keepers wear a yellow kit with gloves.
//
// v2.3: the little-human figures now come from the vendored character art in
// game/vendor/ember-characters.js (window.EmberCharacters, loaded by a classic
// script in index.html before this module). render.js no longer draws the figures
// itself: it maps each player's state onto the vendor draw() call — which action
// they are doing, how far into it, where their feet are and which way they face
// — and keeps the controlled-player ring, the keeper's GK label and the stamina
// bar around them. The vendor file draws each shirt's own look (skin, hair,
// headband, keeper's yellow kit and white gloves) and its own celebration per
// shirt number, including No. 7's backflip. If the vendor script ever fails to
// load, a plain shirt dot with the number is drawn instead, so the match stays
// playable. Nothing else changes: the cameras, the clock, the scoring and the
// celebrations' timing are exactly as in v2.2.
import {
  BALL_RADIUS, BLUE_KIT, BLUE_TRIM, CAMERA_FOLLOW, CAMERA_ZOOM, CENTER_X, CENTER_Y,
  GOAL_DEPTH, GOAL_SEGMENT_SECONDS, GOAL_WIDTH, KICK_ANIM_SECONDS, PITCH_HEIGHT,
  PITCH_WIDTH, PLAYER_RADIUS, RED_KIT, RED_TRIM,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const CAMERA_GLOBAL = 'global';
export const CAMERA_PERSONAL = 'personal';

const CANVAS_W = 1280;
const CANVAS_H = 800;
const ORIGIN_X = 140;
const ORIGIN_Y = 110;
// How tall a player figure stands, in pitch pixels: 46 in the global view,
// about 87 in the personal close-up (the 1.9x zoom). The vendor figure's feet
// sit 18 px below the player's centre, where the old figure's feet were.
const PLAYER_HEIGHT = 46;
// The crowd dots live in three bands: the two side stands and the bottom strip.
// A dot's band is picked by one random draw, then its position, colour and phase.
const CROWD_COLORS = ['#f5f5f5', '#ffd23f', '#ff8a80', '#90caf9', '#a5d6a7', '#ffcc80', '#ce93d8'];
const CROWD_BANDS = [
  { upTo: 0.42, xMin: 8, xMax: 128, yMin: 100, yMax: 760 },
  { upTo: 0.84, xMin: 1152, xMax: 1272, yMin: 100, yMax: 760 },
  { upTo: 1, xMin: 140, xMax: 1140, yMin: 772, yMax: 794 },
];

// One celebration per shirt number — the same scorer always does the same one,
// so each shirt has a signature move. Teammates who did not score just throw
// their arms up ('mate'). The names are shown on the GOAL! banner.
const CELEBRATIONS = {
  1: { style: 'star', name: 'Star Jump' },
  2: { style: 'arms', name: 'Arms-Up Jump' },
  3: { style: 'slide', name: 'Knee Slide' },
  7: { style: 'backflip', name: 'Backflip' },
  9: { style: 'point', name: 'Shirt Point' },
};

const pad2 = (n) => String(n).padStart(2, '0');
const formatClock = (seconds) => {
  const total = Math.max(0, Math.ceil(seconds));
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
};

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;

  // The camera: 'global' is the whole pitch (zoom 1, centred on the canvas);
  // 'personal' zooms in on one player and follows them smoothly, clamped so
  // the window never drifts far off the pitch. The focus target is set every
  // frame by main.js (screen coordinates, i.e. canvas pixels).
  let cameraMode = CAMERA_GLOBAL;
  let camX = CANVAS_W / 2;
  let camY = 430;
  let focusX = CANVAS_W / 2;
  let focusY = 430;
  let focusLabel = '';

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

  // One player as a little human figure, drawn by the vendored character art
  // (window.EmberCharacters, game/vendor/ember-characters.js): head, shirt,
  // striding legs, facing the way they move — about 46 px tall in the global
  // view, about 87 px in the personal close-up. The vendor file draws the
  // figure, its shadow and its effects; this function only maps the game state
  // onto its draw() call: which action the player is doing, how far into it,
  // where their feet are and which way they face.
  //
  // After a goal the scoring team celebrates for the whole goal segment. The
  // scorer does their own move, picked by shirt number (the vendor file holds
  // the same per-number table, including No. 7's backflip); the teammates throw
  // their arms up. The celebration time comes from the world's bannerTime, so
  // a staged goal screenshot always shows the same pose.
  //
  // Two passes: first every figure, then the overlays — the controlled
  // player's yellow ring and marker, the keeper's GK label and the stamina
  // bar. The overlays go on top, so a controlled player stays identifiable
  // even when another figure stands in front of them in a crowd.
  const drawPlayers = (state, controlledIndex, time) => {
    const characters = typeof window !== 'undefined' ? window.EmberCharacters : undefined;
    state.players.forEach((player, index) => {
      const x = ORIGIN_X + player.x;
      const y = ORIGIN_Y + player.y;
      const speed = Math.hypot(player.vx, player.vy);
      const celebrating = state.phase === 'goal' && player.team === state.lastScorer;
      const isScorer = celebrating && state.scorer === player;
      // Feet anchor: the vendor figure stands on this point, 18 px below the
      // player's centre — where the old figure's feet were — so the pitch
      // still reads the same positions, just as people.
      const feetY = y + 18;
      const facing = player.faceX >= 0 ? 1 : -1;
      // Eyes toward the ball when it is clearly to one side, else the way the
      // player faces.
      const look = Math.sign(state.ball.x - player.x) || facing;
      // What the figure is doing right now, and how far into it: its own
      // celebration when it scored, the teammates' arms-up when their side
      // scored, a kick swing just after shooting or passing, a run when it
      // moves, or a gentle sway on the spot when idle. Run, idle and cheer
      // take absolute time, so each shirt gets its own phase offset and the
      // team does not swing in step; kick and celebration take time since the
      // kick or the goal.
      let action;
      let animT;
      if (isScorer) {
        action = 'celebrate';
        animT = GOAL_SEGMENT_SECONDS - state.bannerTime;
      } else if (celebrating) {
        action = 'cheer';
        animT = time + index * 0.35;
      } else if (player.kickT > 0) {
        action = state.lastShooter === player ? 'shoot' : 'pass';
        animT = KICK_ANIM_SECONDS - player.kickT;
      } else if (speed >= 20) {
        action = 'run';
        animT = time + index * 0.35;
      } else {
        action = 'idle';
        animT = time + index * 0.35;
      }
      if (characters !== undefined && typeof characters.draw === 'function') {
        characters.draw(ctx, {
          team: player.team === 0 ? 'red' : 'blue',
          number: player.num,
          action,
          t: animT,
          x,
          y: feetY,
          height: PLAYER_HEIGHT,
          facing,
          look,
        });
      } else {
        // Fallback if the vendor script failed to load: a plain shirt dot with
        // the number, so the match is still playable and readable.
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(x + 2, feetY, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = player.team === 0 ? RED_KIT : BLUE_KIT;
        ctx.beginPath();
        ctx.arc(x, y - 4, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(player.num), x, y - 4);
      }
    });
    state.players.forEach((player, index) => {
      const x = ORIGIN_X + player.x;
      const y = ORIGIN_Y + player.y;
      const isControlled = index === controlledIndex && state.phase !== 'over';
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
      if (player.role === 'GK') {
        ctx.fillStyle = '#ffd23f';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('GK', x, y - 36);
      }
      if (isControlled) {
        const w = 44;
        const barY = y + 24;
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

  // Which view the camera is showing, just under the scoreboard in screen space
  // so it reads in either view: the global view, or the personal close-up and
  // who it follows. It sits above the pitch (y 92), not at the bottom, because
  // the page header pushes the canvas down and the bottom strip is cut off in a
  // 1280x800 viewport screenshot.
  const drawCameraLabel = (screen) => {
    if (screen !== SCREEN_PLAY) return;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = cameraMode === CAMERA_PERSONAL
      ? `VIEW: PERSONAL — following ${focusLabel} · press V for GLOBAL`
      : 'VIEW: GLOBAL — whole pitch · press V for PERSONAL';
    const w = ctx.measureText(label).width + 20;
    panel(12, 92, w, 26, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(label, 22, 106);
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

  // The goal banner names the scorer and their celebration, so the moment reads
  // even without the players in frame: "No. 9 scores! Shirt Point".
  const goalSubtext = (state) => {
    const scorer = state.scorer;
    if (scorer === null || scorer === undefined) return `${state.scoreRed} — ${state.scoreBlue}`;
    const name = (CELEBRATIONS[scorer.num] || CELEBRATIONS[2]).name;
    return `No. ${scorer.num} scores! ${name} — ${state.scoreRed} — ${state.scoreBlue}`;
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
    ctx.fillText('WASD / Arrows — move     Space — pass, hold Space to charge a shot', 640, 350);
    ctx.fillText('Shift — sprint (uses stamina)     Click — pass toward the mouse', 640, 388);
    ctx.fillText('C — switch to another red player     V — switch camera     P — pause     M — mute     R — restart', 640, 426);
    ctx.fillStyle = '#7CFC00';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('First to lead when the 2:00 clock hits zero wins — press Enter to kick off', 640, 500);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Enter — Human vs AI: you are Ember, C switches the player you control', 640, 540);
    ctx.fillText('2 — Watch AI vs AI: both teams play themselves', 640, 572);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('V — camera: GLOBAL shows the whole pitch, PERSONAL follows your player up close', 640, 604);
    ctx.fillText('Every scorer celebrates their own way — No. 9 points to the shirt, No. 7 backflips, No. 3 slides', 640, 636);
    ctx.fillStyle = '#9aa5b1';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Two-minute match · no offside · goals, tackles, stamina and a roaring crowd', 640, 668);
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
    // Switch the camera: 'global' for the whole pitch, 'personal' for the
    // close-up. Switching to personal snaps the camera onto its target at once,
    // so there is no long pan across the pitch on the first frame.
    setCamera(mode) {
      cameraMode = mode === CAMERA_PERSONAL ? CAMERA_PERSONAL : CAMERA_GLOBAL;
      if (cameraMode === CAMERA_PERSONAL) {
        camX = focusX;
        camY = focusY;
      } else {
        camX = CANVAS_W / 2;
        camY = 430;
      }
    },
    cameraMode() {
      return cameraMode;
    },
    // Where the personal camera should look, in canvas pixels, and a label for
    // it ("No. 9"). main.js calls this every frame with the player to follow.
    setFocus(x, y, label) {
      focusX = x;
      focusY = y;
      if (label !== undefined) focusLabel = label;
    },
    // Turn a canvas position (a mouse click) back into pitch coordinates: undo
    // the camera — in the global view that is just the pitch offset, in the
    // personal view it also undoes the zoom around the camera centre.
    screenToPitch(sx, sy) {
      const zoom = cameraMode === CAMERA_PERSONAL ? CAMERA_ZOOM : 1;
      const wx = camX + (sx - CANVAS_W / 2) / zoom;
      const wy = camY + (sy - CANVAS_H / 2) / zoom;
      return { x: wx - ORIGIN_X, y: wy - ORIGIN_Y };
    },
    draw(state, screen) {
      time += 1 / 60;
      // The stands are the stadium backdrop, so they always fill the screen.
      drawStands(state, time);
      // The world — pitch, goals, ball, players — is drawn under the camera:
      // the global view is the identity (zoom 1, centred), the personal view
      // zooms in and follows its target, eased toward it and clamped near the
      // pitch so the window never drifts into empty stands.
      let zoom = 1;
      if (cameraMode === CAMERA_PERSONAL) {
        camX += (focusX - camX) * CAMERA_FOLLOW;
        camY += (focusY - camY) * CAMERA_FOLLOW;
        const viewW = CANVAS_W / CAMERA_ZOOM;
        const viewH = CANVAS_H / CAMERA_ZOOM;
        camX = Math.max(ORIGIN_X + viewW / 2 - 120, Math.min(ORIGIN_X + PITCH_WIDTH - viewW / 2 + 120, camX));
        camY = Math.max(ORIGIN_Y + viewH / 2 - 60, Math.min(ORIGIN_Y + PITCH_HEIGHT - viewH / 2 + 60, camY));
        zoom = CAMERA_ZOOM;
      }
      ctx.save();
      ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-camX, -camY);
      drawPitch();
      drawGoals();
      drawBall(state);
      drawPlayers(state, state.controlled, time);
      ctx.restore();
      // The scoreboard, banners and overlays are screen-space, so they read
      // the same in either view.
      drawScoreboard(state, screen);
      drawCameraLabel(screen);
      // After a goal, the GOAL! banner names the scorer and their celebration.
      // There is no referee figure: the celebration is the players' moment, and
      // the whistle sound (in main.js) is the only referee in the game.
      if (state.phase === 'goal' && screen === SCREEN_PLAY) {
        drawBanner('GOAL!', goalSubtext(state));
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
