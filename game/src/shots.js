// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot that moves the controlled
// red player toward the ball and passes or shoots when it makes sense, so every frame
// is what a real match looks like and the same seed always gives the same frame.
import { SHOT_SECONDS, STEP } from './config.js';
import { EVENT_OVER, EVENT_GOAL_BLUE, EVENT_GOAL_RED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function autopilot(world) {
  const state = world.state;
  const player = world.controlledPlayer();
  const ball = state.ball;
  if (ball.owner === player) {
    const goalX = 1000;
    const distGoal = Math.abs(goalX - player.x);
    if (distGoal < 260 && Math.abs(player.y - 320) < 190) return { action: 'shoot', power: 0.8 };
    const mate = state.players.find((p) => p.team === 0 && p !== player && p.role === 'FW');
    if (mate && Math.abs(player.x - mate.x) > 120) return { action: 'pass' };
    return { action: 'move', x: 0.9, y: (320 - player.y) / 200 };
  }
  if (ball.owner && ball.owner.team === 0) {
    return { action: 'move', x: 0.36, y: 0 };
  }
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const len = Math.hypot(dx, dy) || 1;
  return { action: 'move', x: (dx / len) * 0.9, y: (dy / len) * 0.9 };
}

export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Kickoff formation under the title screen: no play runs behind the title,
    // so the cover stays 0-0 at 02:00.
    world.state.phase = 'title';
    return { screen: SCREEN_TITLE };
  }
  const seconds = name === 'end' ? SHOT_SECONDS.end : SHOT_SECONDS.play;
  let goals = 0;
  let lastPassStep = -1000;
  let lastShotStep = -1000;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const plan = autopilot(world);
    let control = null;
    if (plan.action === 'move') control = { x: plan.x, y: plan.y, sprint: false };
    const events = world.step(STEP, control, false);
    if (events & EVENT_GOAL_RED) goals += 1;
    if (events & EVENT_GOAL_BLUE) goals += 1;
    if (plan.action === 'pass' && world.state.ball.owner === world.controlledPlayer() && i - lastPassStep > 90) {
      world.passBall(world.controlledPlayer());
      lastPassStep = i;
    }
    if (plan.action === 'shoot' && world.state.ball.owner === world.controlledPlayer() && i - lastShotStep > 120) {
      world.shootBall(world.controlledPlayer(), plan.power);
      lastShotStep = i;
    }
    if (events & EVENT_OVER) break;
    if (world.state.phase === 'goal') {
      for (let j = 0; j < 2.5 / STEP; j += 1) world.step(STEP, null, false);
    }
  }
  const over = world.state.phase === 'over';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, goals };
}
