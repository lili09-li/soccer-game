// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot that moves the controlled
// red player toward the ball and passes or shoots when it makes sense, so every frame
// is what a real match looks like and the same seed always gives the same frame.
import { CENTER_Y, GOAL_SEGMENT_SECONDS, PITCH_WIDTH, SHOT_END_SECONDS, SHOT_PLAY_SECONDS, TICK } from './config.js';
import { EVENT_GOAL_BLUE, EVENT_GOAL_RED, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const autopilot = (world) => {
  const state = world.state;
  const player = world.controlledPlayer();
  const ball = state.ball;
  if (ball.owner === player) {
    const distGoal = Math.abs(PITCH_WIDTH - player.x);
    if (distGoal < 260 && Math.abs(player.y - CENTER_Y) < 190) {
      return { action: 'shoot', power: 0.8 };
    }
    const mate = state.players.find((p) => p.team === 0 && p !== player && p.role === 'FW');
    if (mate !== undefined && Math.abs(player.x - mate.x) > 120) {
      return { action: 'pass' };
    }
    return { action: 'move', x: 0.9, y: (CENTER_Y - player.y) / 200 };
  }
  if (ball.owner !== null && ball.owner.team === 0) {
    return { action: 'move', x: 0.36, y: 0 };
  }
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const len = Math.hypot(dx, dy) || 1;
  return { action: 'move', x: (dx / len) * 0.9, y: (dy / len) * 0.9 };
};

export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end' && name !== 'goal') {
    // Kickoff formation under the title screen: no play runs behind the title,
    // so the cover stays 0-0 at 02:00.
    world.state.phase = 'title';
    return { screen: SCREEN_TITLE };
  }
  if (name === 'goal') {
    // Play forward until the first goal, then stop at once: the world is still
    // in its referee segment (banner up, referee on the pitch, clock paused),
    // which is exactly the frame this screenshot shows.
    const steps = Math.round(SHOT_END_SECONDS / TICK);
    let lastPassStep = -1000;
    let lastShotStep = -1000;
    for (let i = 0; i < steps; i += 1) {
      const plan = autopilot(world);
      const control = plan.action === 'move' ? { x: plan.x, y: plan.y, sprint: false } : null;
      const events = world.step(TICK, control, false);
      const carrier = world.controlledPlayer();
      if (plan.action === 'pass' && world.state.ball.owner === carrier && i - lastPassStep > 90) {
        world.passBall(carrier);
        lastPassStep = i;
      }
      if (plan.action === 'shoot' && world.state.ball.owner === carrier && i - lastShotStep > 120) {
        world.shootBall(carrier, plan.power);
        lastShotStep = i;
      }
      if (events & (EVENT_GOAL_RED | EVENT_GOAL_BLUE)) return { screen: SCREEN_PLAY, goals: 1 };
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, goals: 0 };
  }
  const seconds = name === 'end' ? SHOT_END_SECONDS : SHOT_PLAY_SECONDS;
  const steps = Math.round(seconds / TICK);
  let goals = 0;
  let lastPassStep = -1000;
  let lastShotStep = -1000;
  for (let i = 0; i < steps; i += 1) {
    const plan = autopilot(world);
    const control = plan.action === 'move' ? { x: plan.x, y: plan.y, sprint: false } : null;
    const events = world.step(TICK, control, false);
    if (events & EVENT_GOAL_RED) goals += 1;
    if (events & EVENT_GOAL_BLUE) goals += 1;
    const carrier = world.controlledPlayer();
    if (plan.action === 'pass' && world.state.ball.owner === carrier && i - lastPassStep > 90) {
      world.passBall(carrier);
      lastPassStep = i;
    }
    if (plan.action === 'shoot' && world.state.ball.owner === carrier && i - lastShotStep > 120) {
      world.shootBall(carrier, plan.power);
      lastShotStep = i;
    }
    if (events & EVENT_OVER) break;
    if (world.state.phase === 'goal') {
      const bannerSteps = Math.round(GOAL_SEGMENT_SECONDS / TICK);
      for (let j = 0; j < bannerSteps; j += 1) world.step(TICK, null, false);
    }
  }
  if (name === 'play') {
    // Keep playing until someone has just kicked (a fresh kick swing, kickT
    // above 0.2), so the mid-match shot catches a player mid-action — a leg
    // swinging through a pass or shot — instead of a still frame.
    const extraSteps = Math.round(2 / TICK);
    for (let i = 0; i < extraSteps; i += 1) {
      if (world.state.players.some((player) => player.kickT > 0.2)) break;
      const plan = autopilot(world);
      const control = plan.action === 'move' ? { x: plan.x, y: plan.y, sprint: false } : null;
      world.step(TICK, control, false);
      const carrier = world.controlledPlayer();
      if (plan.action === 'pass' && world.state.ball.owner === carrier) world.passBall(carrier);
      if (plan.action === 'shoot' && world.state.ball.owner === carrier) world.shootBall(carrier, plan.power);
      if (world.state.phase === 'goal' || world.state.phase === 'over') break;
    }
  }
  const over = world.state.phase === 'over';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, goals };
}
