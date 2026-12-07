// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_SCAN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 8;
const PLAY_SECONDS = 90;
const END_LIMIT_SECONDS = 600;

/** Steer toward the current target: the nearest unscanned world, or the nearest
 *  rock when the end scene wants a wreck. */
function autopilotControls(world, mode) {
  const state = world.state;
  const ship = state.ship;
  const controls = { turn: 0, thrust: false, brake: false, scan: false, fire: false };
  let target = null;
  if (mode === 'end') {
    // Reckless: fly straight at the nearest rock and never shoot.
    let bestD = Infinity;
    for (const rock of state.asteroids) {
      const dx = rock.x - ship.x;
      const dy = rock.y - ship.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        target = rock;
      }
    }
  } else {
    // Low on fuel: detour to the nearest fuel cell before the next world.
    if (state.ship.fuel < 45) {
      let bestD = Infinity;
      for (const cell of state.cells) {
        if (!cell.active) continue;
        const dx = cell.x - ship.x;
        const dy = cell.y - ship.y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          target = cell;
        }
      }
    }
    if (target === null) target = world.nearestUnscanned();
  }
  if (target === null) return controls;
  const want = Math.atan2(target.y - ship.y, target.x - ship.x);
  const diff = world.angleDifference(ship.angle, want);
  controls.turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (mode === 'end') {
    controls.thrust = true;
    return controls;
  }
  // Approach gently: stop thrusting early and brake from far out, so the ship
  // arrives slow enough to hold a scan instead of flying past the planet.
  controls.thrust = Math.abs(diff) < 0.5 && dist > 300;
  controls.brake = dist < 420 && speed > 120;
  if (dist < 240) controls.scan = true;
  // Fire at a rock that sits in the way ahead.
  for (const rock of state.asteroids) {
    const dx = rock.x - ship.x;
    const dy = rock.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 380) {
      const rockAngle = Math.atan2(dy, dx);
      if (Math.abs(world.angleDifference(ship.angle, rockAngle)) < 0.35) {
        controls.fire = true;
        break;
      }
    }
  }
  return controls;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilotControls(world, 'start'), true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    let scannedAt = -1;
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilotControls(world, 'play'), false);
      if (events & EVENT_SCAN && scannedAt < 0) scannedAt = index;
      if (scannedAt >= 0 && index - scannedAt > 2 / STEP) break;
      if (events & EVENT_OVER) break;
    }
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    if (world.step(STEP, autopilotControls(world, 'end'), false) & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
