// Ember Cup tuning, kept flat: one named constant per number, so a balance change is
// a single edit and the value's meaning is visible everywhere it is used. All speeds
// are pitch units per second on a 1000 by 640 pitch; the canvas stretches that pitch
// to fit the window. A few values are derived from others on purpose (sprint from
// walk, the goal mouth half from its width) so the relationships stay true together.

// One fixed step, and how long a match runs.
export const TICK = 1 / 60;
export const MATCH_LEN = 120;

// The pitch itself, and where its middle and goal mouths sit.
export const PITCH_WIDTH = 1000;
export const PITCH_HEIGHT = 640;
export const PITCH_MARGIN = 60;
export const GOAL_WIDTH = 150;
export const GOAL_DEPTH = 34;
export const CENTER_X = PITCH_WIDTH / 2;
export const CENTER_Y = PITCH_HEIGHT / 2;
export const GOAL_HALF_WIDTH = GOAL_WIDTH / 2;
// How hard gravity pulls a rising ball back to the ground.
export const GRAVITY = 900;

// Ember Reds attack to the right; Tide Blues attack to the left.
export const RED_NAME = 'Ember';
export const RED_SHORT = 'EMB';
export const RED_KIT = '#e23b2e';
export const RED_TRIM = '#ffd23f';
export const RED_ATTACK = 1;
export const BLUE_NAME = 'Tide';
export const BLUE_SHORT = 'TID';
export const BLUE_KIT = '#2563eb';
export const BLUE_TRIM = '#ffffff';
export const BLUE_ATTACK = -1;

// The players: how big they are, how fast they move, and how stamina works.
export const PLAYER_RADIUS = 15;
export const WALK_SPEED = 235;
export const SPRINT_SPEED = WALK_SPEED + 80;
export const DRIBBLE_SPEED = WALK_SPEED - 30;
export const ACCEL = 2600;
export const STAMINA_MAX = 100;
export const SPRINT_DRAIN = 26;
export const STAMINA_REGEN = 15;
// A tackle only works up close, then needs a breather, and wins the ball less
// than half the time — so defending is about position, not spamming tackles.
export const TACKLE_RANGE = 34;
export const TACKLE_COOLDOWN = 1.2;
export const STEAL_CHANCE = 0.42;

// The ball: size, how quickly it slows, and how hard passes and shots go.
export const BALL_RADIUS = 9;
export const BALL_FRICTION = 1.6;
export const PASS_SPEED = 520;
export const SHOT_SPEED = 780;
export const MAX_CHARGE = 1.0;
export const CHARGE_RATE = 1.4;

// The AI: how close an opponent must be before a carrier is pressed, how close
// to goal before a shot is worth it, and how often a carrier looks to pass.
export const PASS_INTERVAL_MIN = 2.2;
export const PASS_INTERVAL_MAX = 4.5;
export const AI_REACTION = 0.12;

// Where the staged screenshot scenes sit in the match (seconds from kickoff).
export const SHOT_START_SECONDS = 4;
export const SHOT_PLAY_SECONDS = 24;
export const SHOT_END_SECONDS = 130;
