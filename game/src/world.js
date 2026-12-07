// The game's rules and state, with no drawing and no browser in it: a ship flying a
// seeded star sector, planets to scan, drifting asteroids, fuel cells, a central star
// that burns, and a log of everything found. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import {
  ASTEROID, BULLET, FUEL_CELL, PLANET_COUNT, PLANET_TYPES,
  SCAN_RANGE, SCAN_TIME, SHIP, STAR_DAMAGE, STAR_DAMAGE_RADIUS, WORLD,
} from './config.js';
import { angleDifference, pickAngle, pickIn, wrapValue } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_HIT = 2;
export const EVENT_SHOOT = 4;
export const EVENT_FUEL = 8;
export const EVENT_WIN = 16;
export const EVENT_OVER = 32;
export const EVENT_STAR = 64;

const STAR = { x: WORLD.width / 2, y: WORLD.height / 2, radius: 70 };

function distanceSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const ship = {
    x: WORLD.width / 2, y: WORLD.height / 2 + 420,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    hull: SHIP.hull, fuel: SHIP.fuel,
    invulnerable: 0, cooldown: 0, thrusting: false,
  };
  const planets = [];
  const asteroids = [];
  const cells = [];
  const bullets = [];
  const log = [];
  for (let i = 0; i < 40; i += 1) bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });

  const state = {
    ship, planets, asteroids, cells, bullets, log,
    star: STAR, score: 0, scanned: 0, elapsed: 0,
    scanTarget: null, scanProgress: 0, stranded: 0,
    over: false, won: false, reason: '',
  };

  function addLog(text) {
    log.push(text);
    if (log.length > 6) log.shift();
  }

  function placePlanets() {
    planets.length = 0;
    const placed = [];
    for (let i = 0; i < PLANET_COUNT; i += 1) {
      const type = PLANET_TYPES[i % PLANET_TYPES.length];
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 40 && !ok; tries += 1) {
        x = pickIn(random, 260, WORLD.width - 260);
        y = pickIn(random, 260, WORLD.height - 260);
        ok = distanceSq(x, y, STAR.x, STAR.y) > (STAR_DAMAGE_RADIUS + 420) ** 2;
        for (const other of placed) {
          if (distanceSq(x, y, other.x, other.y) < 620 * 620) ok = false;
        }
      }
      const planet = {
        x, y, radius: type.radius, type: type.kind, name: type.name,
        color: type.color, dark: type.dark, data: type.data, note: type.note,
        scanned: false, seed: random(),
      };
      placed.push(planet);
      planets.push(planet);
    }
  }

  function placeAsteroids() {
    asteroids.length = 0;
    for (let i = 0; i < ASTEROID.count; i += 1) {
      const angle = pickAngle(random);
      const speed = pickIn(random, ASTEROID.minSpeed, ASTEROID.maxSpeed);
      const verts = [];
      const count = 7 + Math.floor(random() * 3);
      for (let v = 0; v < count; v += 1) verts.push(0.72 + random() * 0.45);
      asteroids.push({
        x: pickIn(random, 120, WORLD.width - 120),
        y: pickIn(random, 120, WORLD.height - 120),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        radius: pickIn(random, ASTEROID.minRadius, ASTEROID.maxRadius),
        rot: pickAngle(random), spin: pickIn(random, -0.6, 0.6), verts,
      });
    }
  }

  function placeCells() {
    cells.length = 0;
    for (let i = 0; i < FUEL_CELL.count; i += 1) {
      cells.push({
        x: pickIn(random, 140, WORLD.width - 140),
        y: pickIn(random, 140, WORLD.height - 140),
        active: true, timer: 0, bob: random() * Math.PI * 2,
      });
    }
  }

  function reset() {
    ship.x = WORLD.width / 2;
    ship.y = WORLD.height / 2 + 420;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.hull = SHIP.hull;
    ship.fuel = SHIP.fuel;
    ship.invulnerable = 0;
    ship.cooldown = 0;
    ship.thrusting = false;
    for (const bullet of bullets) bullet.active = false;
    state.score = 0;
    state.scanned = 0;
    state.elapsed = 0;
    state.scanTarget = null;
    state.scanProgress = 0;
    state.stranded = 0;
    state.over = false;
    state.won = false;
    state.reason = '';
    log.length = 0;
    addLog('Survey launched. Chart all 8 worlds in the sector.');
    placePlanets();
    placeAsteroids();
    placeCells();
  }

  function nearestUnscanned() {
    let best = null;
    let bestD = Infinity;
    for (const planet of planets) {
      if (planet.scanned) continue;
      const d = distanceSq(ship.x, ship.y, planet.x, planet.y);
      if (d < bestD) {
        bestD = d;
        best = planet;
      }
    }
    return best;
  }

  function fireBullet() {
    for (const bullet of bullets) {
      if (bullet.active) continue;
      bullet.active = true;
      bullet.x = ship.x + Math.cos(ship.angle) * (SHIP.radius + 6);
      bullet.y = ship.y + Math.sin(ship.angle) * (SHIP.radius + 6);
      bullet.vx = Math.cos(ship.angle) * BULLET.speed + ship.vx;
      bullet.vy = Math.sin(ship.angle) * BULLET.speed + ship.vy;
      bullet.life = BULLET.life;
      return true;
    }
    return false;
  }

  /**
   * One fixed step. `controls` is { turn, thrust, brake, scan, fire }.
   * With `harmless` set (the title screen's backdrop) rocks drift and the ship
   * flies, but nothing can hurt it and nothing scores.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;

    // --- steering ---
    ship.angle += controls.turn * SHIP.turnSpeed * dt;
    ship.thrusting = false;
    if (controls.thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      ship.thrusting = true;
    }
    if (controls.brake) {
      const damp = Math.max(0, 1 - SHIP.brake * dt);
      ship.vx *= damp;
      ship.vy *= damp;
    }
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(SHIP.radius, Math.min(WORLD.width - SHIP.radius, ship.x));
    ship.y = Math.max(SHIP.radius, Math.min(WORLD.height - SHIP.radius, ship.y));
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    if (ship.cooldown > 0) ship.cooldown = Math.max(0, ship.cooldown - dt);

    // --- firing ---
    if (controls.fire && ship.cooldown === 0 && !harmless) {
      if (fireBullet()) {
        ship.cooldown = BULLET.cooldown;
        events |= EVENT_SHOOT;
      }
    }

    // --- bullets ---
    for (const bullet of bullets) {
      if (!bullet.active) continue;
      bullet.life -= dt;
      if (bullet.life <= 0) {
        bullet.active = false;
        continue;
      }
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.x < 0 || bullet.x > WORLD.width || bullet.y < 0 || bullet.y > WORLD.height) {
        bullet.active = false;
        continue;
      }
      for (const rock of asteroids) {
        const rr = rock.radius + BULLET.radius;
        if (distanceSq(bullet.x, bullet.y, rock.x, rock.y) < rr * rr) {
          bullet.active = false;
          rock.x = pickIn(random, 120, WORLD.width - 120);
          rock.y = pickIn(random, 120, WORLD.height - 120);
          if (!harmless) {
            state.score += ASTEROID.salvage;
            addLog(`Asteroid cleared. +${ASTEROID.salvage} salvage.`);
          }
          break;
        }
      }
    }

    // --- asteroids drift and hit the ship ---
    for (const rock of asteroids) {
      rock.x = wrapValue(rock.x + rock.vx * dt, 0, WORLD.width);
      rock.y = wrapValue(rock.y + rock.vy * dt, 0, WORLD.height);
      rock.rot += rock.spin * dt;
      if (harmless || ship.invulnerable > 0) continue;
      const rr = rock.radius + SHIP.radius;
      if (distanceSq(ship.x, ship.y, rock.x, rock.y) < rr * rr) {
        ship.hull -= ASTEROID.hitDamage;
        ship.invulnerable = SHIP.invulnerable;
        const away = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(away) * 260;
        ship.vy += Math.sin(away) * 260;
        rock.x = pickIn(random, 120, WORLD.width - 120);
        rock.y = pickIn(random, 120, WORLD.height - 120);
        events |= EVENT_HIT;
        addLog(`Hull breach! Asteroid impact. Hull ${Math.max(0, Math.round(ship.hull))}%.`);
        if (ship.hull <= 0) {
          state.over = true;
          state.reason = 'hull';
          events |= EVENT_OVER;
          return events;
        }
      }
    }

    // --- the central star burns ships that fly too close ---
    const starD = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
    if (!harmless && starD < STAR_DAMAGE_RADIUS + SHIP.radius && ship.invulnerable === 0) {
      ship.hull -= STAR_DAMAGE * dt;
      events |= EVENT_STAR;
      if (ship.hull <= 0) {
        ship.hull = 0;
        state.over = true;
        state.reason = 'star';
        addLog('Lost to the star. Hull 0%.');
        events |= EVENT_OVER;
        return events;
      }
    }

    // --- fuel cells ---
    for (const cell of cells) {
      cell.bob += dt * 2;
      if (!cell.active) {
        cell.timer -= dt;
        if (cell.timer <= 0) {
          cell.active = true;
          cell.x = pickIn(random, 140, WORLD.width - 140);
          cell.y = pickIn(random, 140, WORLD.height - 140);
        }
        continue;
      }
      const rr = FUEL_CELL.radius + SHIP.radius + 6;
      if (distanceSq(ship.x, ship.y, cell.x, cell.y) < rr * rr) {
        cell.active = false;
        cell.timer = FUEL_CELL.respawn;
        if (!harmless) {
          ship.fuel = Math.min(SHIP.fuel, ship.fuel + FUEL_CELL.amount);
          state.stranded = 0;
          events |= EVENT_FUEL;
          addLog(`Fuel cell collected. Fuel ${Math.round(ship.fuel)}%.`);
        }
      }
    }

    // --- scanning planets ---
    state.scanTarget = null;
    if (controls.scan && !harmless) {
      for (const planet of planets) {
        if (planet.scanned) continue;
        const rr = planet.radius + SCAN_RANGE;
        if (distanceSq(ship.x, ship.y, planet.x, planet.y) < rr * rr) {
          state.scanTarget = planet;
          state.scanProgress += dt / SCAN_TIME;
          if (state.scanProgress >= 1) {
            planet.scanned = true;
            state.scanned += 1;
            state.score += planet.data;
            state.scanProgress = 0;
            state.scanTarget = null;
            events |= EVENT_SCAN;
            addLog(`Scanned ${planet.name} — ${planet.note} +${planet.data} DATA.`);
            if (state.scanned >= PLANET_COUNT) {
              state.over = true;
              state.won = true;
              state.reason = 'charted';
              events |= EVENT_WIN;
              return events;
            }
          }
          break;
        }
      }
    }
    if (state.scanTarget === null) state.scanProgress = Math.max(0, state.scanProgress - dt * 0.8);

    // --- stranded: out of fuel and barely moving ---
    if (!harmless && ship.fuel <= 0) {
      if (Math.hypot(ship.vx, ship.vy) < 12) {
        state.stranded += dt;
        if (state.stranded > 3) {
          state.over = true;
          state.reason = 'stranded';
          addLog('Out of fuel, adrift. The survey ends here.');
          events |= EVENT_OVER;
          return events;
        }
      } else {
        state.stranded = 0;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, nearestUnscanned, angleDifference };
}
