// Ember Cup: every number that tunes the game lives here, so a balance change is one edit.
// The pitch is 1000 x 640 logical units; the canvas scales it to the window.
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;

export const PITCH = {
  width: 1000,
  height: 640,
  margin: 60,
  goalWidth: 150,
  goalDepth: 34,
};

export const TEAM_RED = {
  name: 'Ember',
  short: 'EMB',
  kit: '#e23b2e',
  trim: '#ffd23f',
  attackX: 1,
};

export const TEAM_BLUE = {
  name: 'Tide',
  short: 'TID',
  kit: '#2563eb',
  trim: '#ffffff',
  attackX: -1,
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 315,
  dribbleSpeed: 205,
  accel: 2600,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 15,
  tackleRange: 34,
  tackleCooldown: 1.2,
  stealChance: 0.42,
};

export const BALL = {
  radius: 9,
  friction: 1.6,
  passSpeed: 520,
  shotSpeed: 780,
  maxCharge: 1.0,
  chargeRate: 1.4,
};

export const AI = {
  pressDistance: 260,
  shootDistance: 300,
  passInterval: [2.2, 4.5],
  reaction: 0.12,
};

export const SHOT_SECONDS = { start: 4, play: 24, end: 130 };
