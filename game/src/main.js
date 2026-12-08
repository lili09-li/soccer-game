// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between four screens:
// title, play, paused and game over. Holding Space charges a shot; releasing it shoots.
//
// ?seed=N fixes the crowd and the AI's choices. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { CHARGE_RATE, MAX_CHARGE, TICK } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_GOAL_BLUE, EVENT_GOAL_RED, EVENT_KICK, EVENT_OVER, EVENT_TACKLE } from './world.js';
import { ACTION_CONFIRM, ACTION_DEMO, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SWITCH, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const PITCH_LEFT = 140;
const PITCH_TOP = 110;
const GOAL_LINE = 820;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas, random);
const audio = createAudio();

const runShot = (name) => {
  const scene = stageShot(name, world);
  let painted = 0;
  const paint = () => {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
};

const runGame = () => {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  // How the match is played: 'human' — you steer one Ember player (C switches
  // which one, the other nine players are AI); 'demo' — both teams are AI and
  // you watch. The title screen offers both; Enter starts human mode, 2 starts
  // the demo. The world, the clock and the referee segment are the same either way.
  let mode = 'human';
  let charge = 0;
  let accumulator = 0;
  let last = performance.now();

  const announce = (message) => {
    status.textContent = message;
  };

  const startGame = (nextMode) => {
    audio.unlock();
    world.reset();
    mode = nextMode;
    if (mode === 'demo') {
      // No human player: nobody wears the yellow ring, every shirt is AI.
      world.state.controlled = -1;
    }
    screen = SCREEN_PLAY;
    charge = 0;
    audio.whistle(false);
    announce(mode === 'demo'
      ? 'Watching AI vs AI. Press R to play again.'
      : 'Playing. Ember Reds kick off. You are Ember — C switches your player, the rest are AI.');
  };

  const endGame = () => {
    screen = SCREEN_OVER;
    audio.whistle(true);
    const s = world.state;
    announce(`Full time. Ember ${s.scoreRed}, Tide ${s.scoreBlue}.`);
  };

  const handleEvents = (events) => {
    if (events & EVENT_KICK) audio.kick(0.5);
    if (events & EVENT_TACKLE) audio.kick(0.2);
    if (events & EVENT_GOAL_RED) {
      audio.cheer();
      audio.whistle(false);
      announce(`Goal for Ember! ${world.state.scoreRed} — ${world.state.scoreBlue}.`);
    }
    if (events & EVENT_GOAL_BLUE) {
      audio.cheer();
      announce(`Goal for Tide. ${world.state.scoreRed} — ${world.state.scoreBlue}.`);
    }
    if (events & EVENT_OVER) endGame();
  };

  const handleActions = () => {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startGame(mode);
      return;
    }
    if (actions & ACTION_SWITCH && screen === SCREEN_PLAY && mode === 'human') {
      world.switchControl();
      announce('Switched player.');
    }
    if (actions & ACTION_DEMO && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame('demo');
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame('human');
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  };

  const handleBallActions = () => {
    const player = world.controlledPlayer();
    const hasBall = world.state.ball.owner === player;
    const click = input.takeClick();
    if (click !== null && screen === SCREEN_PLAY) {
      audio.unlock();
      if (hasBall) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const pitchX = click.x * scaleX - PITCH_LEFT;
        const pitchY = click.y * scaleY - PITCH_TOP;
        if (pitchX > GOAL_LINE) handleEvents(world.shootBall(player, 0.75));
        else handleEvents(world.passBall(player));
      }
      return;
    }
    if (!hasBall) {
      charge = 0;
      world.state.charge = 0;
      input.takePass();
      input.takePassRelease();
      return;
    }
    if (input.takePass()) {
      charge = 0.01;
      world.state.charge = charge;
    }
    if (input.charging()) {
      charge = Math.min(MAX_CHARGE, charge + CHARGE_RATE * TICK);
      world.state.charge = charge;
    }
    if (input.takePassRelease()) {
      if (charge >= 0.3) handleEvents(world.shootBall(player, charge));
      else handleEvents(world.passBall(player));
      charge = 0;
      world.state.charge = 0;
    }
  };

  const stepWorld = () => {
    const dir = input.direction();
    // In demo mode nobody is human-controlled: every player is AI.
    const control = screen === SCREEN_PLAY && mode === 'human'
      ? { x: dir.x, y: dir.y, sprint: input.sprinting() }
      : null;
    const events = world.step(TICK, control, screen === SCREEN_TITLE);
    handleEvents(events);
  };

  const frame = (now) => {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      if (mode === 'human') handleBallActions();
      while (accumulator >= TICK) {
        stepWorld();
        accumulator -= TICK;
        if (screen !== SCREEN_PLAY) break;
      }
    } else if (screen === SCREEN_TITLE) {
      while (accumulator >= TICK) {
        stepWorld();
        accumulator -= TICK;
      }
    } else {
      accumulator = 0;
    }
    if (screen === SCREEN_TITLE) world.state.phase = 'title';
    renderer.draw(world.state, screen);
    const bed = screen === SCREEN_PLAY ? 0.02 + world.state.crowdExcite * 0.05 : 0.008;
    audio.crowdBed(bed);
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
};

if (shot) runShot(shot);
else runGame();
