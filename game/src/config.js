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
// Keepers wear their own kit — bright yellow with black trim — so they read as
// keepers at a glance instead of just another outfield shirt with a GK label.
export const GK_KIT = '#f9a825';
export const GK_TRIM = '#212121';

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

// The camera: two views, switched with V. 'global' shows the whole pitch, as
// before; 'personal' zooms in on one player — the one you control in human mode,
// the ball carrier in AI-vs-AI mode — so the models read up close. The zoom is
// the only camera number: at 1.9x the window shows about 670 by 420 pitch units,
// a player about 84 px tall. The camera follows its target smoothly (see
// CAMERA_FOLLOW) and is clamped so it never drifts far off the pitch.
export const CAMERA_ZOOM = 1.9;
export const CAMERA_FOLLOW = 0.12;

// The AI: how close an opponent must be before a carrier is pressed, how close
// to goal before a shot is worth it, and how often a carrier looks to pass.
// v2: the carrier decides much faster once it reaches the attacking third, shoots
// from a wider zone and more often, tries a long shot when unmarked, and passes
// less at random there — so both sides actually shoot instead of circulating the
// ball in midfield. All five values are shared by both teams, so the change is
// symmetric: neither side gets a one-sided advantage.
export const PASS_INTERVAL_MIN = 2.2;
export const PASS_INTERVAL_MAX = 4.5;
export const AI_REACTION = 0.12;
// Inside this distance of the opposing goal, the carrier is in the attacking third.
export const AI_ATTACK_THIRD = 340;
// A shot is on inside the attacking third, within this distance of the centre line.
export const AI_SHOT_CENTRAL = 190;
export const AI_SHOT_CHANCE = 0.7;
// A long shot: further out, narrower, only when nobody is tight on the carrier.
export const AI_LONG_SHOT_DIST = 460;
export const AI_LONG_SHOT_CENTRAL = 170;
export const AI_LONG_SHOT_CHANCE = 0.18;
// Decision interval inside the attacking third (outside it, PASS_INTERVAL_* applies).
export const AI_DECISION_MIN = 1.3;
export const AI_DECISION_MAX = 2.3;
// Random-pass chance inside the attacking third (outside it, 0.45).
export const AI_ATTACK_PASS_CHANCE = 0.25;

// How long the goal celebration lasts after a goal: play pauses, the scorer does
// their own celebration (each shirt number has a different one) while teammates
// throw their arms up, then the match resumes. The clock does not run during it.
// 3.5 seconds sits inside the 3–5 second celebration window the game promises.
// The referee is deliberately not drawn: the celebration is the players' moment.
export const GOAL_SEGMENT_SECONDS = 3.5;

// How long a player's kick swing lasts after shooting or passing (seconds).
export const KICK_ANIM_SECONDS = 0.4;

// Where the staged screenshot scenes sit in the match (seconds from kickoff).
export const SHOT_START_SECONDS = 4;
export const SHOT_PLAY_SECONDS = 24;
export const SHOT_END_SECONDS = 130;
