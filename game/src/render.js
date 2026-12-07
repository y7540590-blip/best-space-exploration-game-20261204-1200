// Drawing only: the world's state and the current screen in, pixels out. The camera
// follows the ship across the sector, showing a 1280x720 window; the margin is filled
// with the backdrop colour. Flat shapes, canvas gradients for the star and nebulas,
// canvas text for the HUD and the panels. Text that holds a number is rebuilt only
// when the number changes, so a frame allocates nothing.
import { ASTEROID, FUEL_CELL, PALETTE, SCAN_RANGE, SHIP, VIEW, WORLD } from './config.js';
import { FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 118, line: 34, bottom: 76 };
const LOG_LINES = 4;
const MINIMAP = { width: 196, height: 132, margin: 16 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: 0, y: 0 };
  const fuelLabel = cachedLabel('FUEL ');
  const hullLabel = cachedLabel('HULL ');
  const dataLabel = cachedLabel('DATA ');
  const scoreLabel = cachedLabel('SCORE ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');

  // The backdrop stars and nebula blobs are fixed at boot, so every frame draws the
  // same sky and the screenshot scenes are repeatable.
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      size: 0.6 + random() * 1.7,
      twinkle: random() * Math.PI * 2,
    });
  }
  const nebulas = [];
  const nebulaColors = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];
  for (let i = 0; i < 9; i += 1) {
    nebulas.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      radius: 260 + random() * 420,
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, fill, edge) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x, y, width, height);
    context.fillStyle = fill;
    context.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * width, height);
    context.strokeStyle = edge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width, height);
  }

  function drawStarfield(time) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const nebula of nebulas) {
      const nx = nebula.x - camera.x;
      const ny = nebula.y - camera.y;
      if (nx < -nebula.radius || nx > VIEW.width + nebula.radius || ny < -nebula.radius || ny > VIEW.height + nebula.radius) continue;
      const glow = context.createRadialGradient(nx, ny, 0, nx, ny, nebula.radius);
      glow.addColorStop(0, nebula.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      context.globalAlpha = 0.55;
      context.fillStyle = glow;
      context.fillRect(nx - nebula.radius, ny - nebula.radius, nebula.radius * 2, nebula.radius * 2);
      context.globalAlpha = 1;
    }
    context.fillStyle = '#dfe8ff';
    for (const star of stars) {
      const sx = star.x - camera.x;
      const sy = star.y - camera.y;
      if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
      context.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(time * 0.0012 + star.twinkle));
      context.fillRect(sx, sy, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(planet, time) {
    const px = planet.x - camera.x;
    const py = planet.y - camera.y;
    if (px < -planet.radius - 40 || px > VIEW.width + planet.radius + 40 || py < -planet.radius - 40 || py > VIEW.height + planet.radius + 40) return;
    const shade = context.createRadialGradient(
      px - planet.radius * 0.35, py - planet.radius * 0.35, planet.radius * 0.1,
      px, py, planet.radius,
    );
    shade.addColorStop(0, planet.color);
    shade.addColorStop(1, planet.dark);
    context.fillStyle = shade;
    context.beginPath();
    context.arc(px, py, planet.radius, 0, Math.PI * 2);
    context.fill();
    if (planet.type === 'gas') {
      context.strokeStyle = 'rgba(255,235,200,0.5)';
      context.lineWidth = 5;
      context.beginPath();
      context.ellipse(px, py, planet.radius * 1.35, planet.radius * 0.28, -0.25, 0, Math.PI * 2);
      context.stroke();
    }
    if (planet.type === 'ocean' || planet.type === 'terran') {
      context.fillStyle = 'rgba(255,255,255,0.35)';
      context.beginPath();
      context.ellipse(px - planet.radius * 0.25, py - planet.radius * 0.3, planet.radius * 0.3, planet.radius * 0.16, -0.5, 0, Math.PI * 2);
      context.fill();
    }
    if (planet.scanned) {
      context.strokeStyle = PALETTE.good;
      context.lineWidth = 2;
      context.setLineDash([8, 6]);
      context.beginPath();
      context.arc(px, py, planet.radius + 12, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      text('✓', px + planet.radius - 6, py - planet.radius + 4, 22, PALETTE.good, 'left');
    }
    text(planet.name.toUpperCase(), px, py + planet.radius + 22, 15, PALETTE.text, 'center');
  }

  function drawAsteroid(rock) {
    const rx = rock.x - camera.x;
    const ry = rock.y - camera.y;
    if (rx < -rock.radius - 20 || rx > VIEW.width + rock.radius + 20 || ry < -rock.radius - 20 || ry > VIEW.height + rock.radius + 20) return;
    context.fillStyle = '#7c8494';
    context.strokeStyle = '#565e6e';
    context.lineWidth = 2;
    context.beginPath();
    for (let i = 0; i < rock.verts.length; i += 1) {
      const a = rock.rot + (i / rock.verts.length) * Math.PI * 2;
      const r = rock.radius * rock.verts[i];
      const vx = rx + Math.cos(a) * r;
      const vy = ry + Math.sin(a) * r;
      if (i === 0) context.moveTo(vx, vy);
      else context.lineTo(vx, vy);
    }
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = '#5a6272';
    context.beginPath();
    context.arc(rx - rock.radius * 0.25, ry - rock.radius * 0.2, rock.radius * 0.18, 0, Math.PI * 2);
    context.fill();
  }

  function drawShip(state, time) {
    const ship = state.ship;
    const sx = ship.x - camera.x;
    const sy = ship.y - camera.y;
    context.save();
    context.translate(sx, sy);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.sin(time * 0.05) * 5;
      context.fillStyle = PALETTE.shipFlame;
      context.beginPath();
      context.moveTo(-SHIP.radius, 7);
      context.lineTo(-SHIP.radius - flick, 0);
      context.lineTo(-SHIP.radius, -7);
      context.closePath();
      context.fill();
    }
    if (ship.invulnerable > 0 && Math.floor(time / 120) % 2 === 0) context.globalAlpha = 0.45;
    context.fillStyle = PALETTE.ship;
    context.strokeStyle = '#e0f2fe';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(SHIP.radius + 4, 0);
    context.lineTo(-SHIP.radius, 10);
    context.lineTo(-SHIP.radius * 0.45, 0);
    context.lineTo(-SHIP.radius, -10);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = '#0ea5e9';
    context.beginPath();
    context.arc(2, 0, 4.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.globalAlpha = 1;
  }

  function drawStar(state) {
    const sx = state.star.x - camera.x;
    const sy = state.star.y - camera.y;
    const r = state.star.radius;
    if (sx < -r * 3 || sx > VIEW.width + r * 3 || sy < -r * 3 || sy > VIEW.height + r * 3) return;
    const glow = context.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 2.6);
    glow.addColorStop(0, 'rgba(255,214,120,0.85)');
    glow.addColorStop(0.4, 'rgba(255,150,60,0.28)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    context.fillStyle = glow;
    context.fillRect(sx - r * 2.6, sy - r * 2.6, r * 5.2, r * 5.2);
    context.fillStyle = '#ffd678';
    context.beginPath();
    context.arc(sx, sy, r, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,120,60,0.5)';
    context.lineWidth = 2;
    context.setLineDash([6, 8]);
    context.beginPath();
    context.arc(sx, sy, 190, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    text('SOL PRIME', sx, sy + r + 24, 14, PALETTE.warn, 'center');
  }

  function drawHud(state) {
    const ship = state.ship;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, VIEW.width, 52);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, 52.5);
    context.lineTo(VIEW.width, 52.5);
    context.stroke();
    text('DEEPFIELD', 18, 34, 22, PALETTE.text, 'left');
    bar(170, 16, 150, 14, ship.fuel / 100, ship.fuel < 25 ? PALETTE.bad : PALETTE.fuelCell, PALETTE.panelEdge);
    text(fuelLabel(Math.round(ship.fuel)) + '%', 176, 44, 13, PALETTE.muted, 'left');
    bar(360, 16, 150, 14, ship.hull / 100, ship.hull < 30 ? PALETTE.bad : PALETTE.ship, PALETTE.panelEdge);
    text(hullLabel(Math.round(ship.hull)) + '%', 366, 44, 13, PALETTE.muted, 'left');
    text(dataLabel(state.scanned) + '/8', 560, 34, 20, PALETTE.text, 'left');
    text(scoreLabel(state.score), 660, 34, 20, PALETTE.text, 'left');
    text(`T+${Math.floor(state.elapsed)}s`, 1180, 34, 18, PALETTE.muted, 'right');

    // Minimap: the whole sector, planets as dots, the ship as a triangle.
    const mx = VIEW.width - MINIMAP.width - MINIMAP.margin;
    const my = 52 + MINIMAP.margin;
    context.fillStyle = PALETTE.panel;
    context.fillRect(mx, my, MINIMAP.width, MINIMAP.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(mx + 0.5, my + 0.5, MINIMAP.width, MINIMAP.height);
    const sx = MINIMAP.width / WORLD.width;
    const sy = MINIMAP.height / WORLD.height;
    context.fillStyle = '#ffd678';
    context.beginPath();
    context.arc(mx + state.star.x * sx, my + state.star.y * sy, 3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.fuelCell;
    for (const cell of state.cells) {
      if (!cell.active) continue;
      context.fillRect(mx + cell.x * sx - 1.5, my + cell.y * sy - 1.5, 3, 3);
    }
    for (const planet of state.planets) {
      context.fillStyle = planet.scanned ? PALETTE.good : planet.color;
      context.beginPath();
      context.arc(mx + planet.x * sx, my + planet.y * sy, planet.scanned ? 4 : 3, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(mx + ship.x * sx + 6, my + ship.y * sy);
    context.lineTo(mx + ship.x * sx - 5, my + ship.y * sy + 4);
    context.lineTo(mx + ship.x * sx - 5, my + ship.y * sy - 4);
    context.closePath();
    context.fill();

    // Discovery log, bottom-left.
    const lx = 16;
    let ly = VIEW.height - 16 - (LOG_LINES - 1) * 20;
    context.fillStyle = 'rgba(5,8,16,0.6)';
    context.fillRect(lx - 8, ly - 20, 560, LOG_LINES * 20 + 14);
    for (let i = Math.max(0, state.log.length - LOG_LINES); i < state.log.length; i += 1) {
      text(state.log[i], lx, ly, 15, i === state.log.length - 1 ? PALETTE.text : PALETTE.muted, 'left');
      ly += 20;
    }

    // Scan prompt and progress ring.
    if (state.scanTarget !== null) {
      const planet = state.scanTarget;
      const px = planet.x - camera.x;
      const py = planet.y - camera.y;
      context.strokeStyle = PALETTE.good;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(px, py, planet.radius + SCAN_RANGE * 0.35, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2);
      context.stroke();
      text(`SCANNING ${planet.name.toUpperCase()}… ${Math.round(state.scanProgress * 100)}%`, px, py - planet.radius - 18, 16, PALETTE.good, 'center');
    } else if (state.scanTarget === null) {
      for (const planet of state.planets) {
        if (planet.scanned) continue;
        const d = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y);
        if (d < planet.radius + SCAN_RANGE) {
          text(`HOLD E TO SCAN ${planet.name.toUpperCase()}`, VIEW.width / 2, VIEW.height - 132, 18, PALETTE.good, 'center');
          break;
        }
      }
    }
    if (state.ship.fuel <= 0) text('OUT OF FUEL — FIND A GREEN CELL', VIEW.width / 2, 92, 18, PALETTE.bad, 'center');
  }

  function drawPanel(lines, prompt, accent) {
    const height = PANEL.top + PANEL.line * lines.length + PANEL.bottom;
    const x = (VIEW.width - PANEL.width) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, PANEL.top, PANEL.width, height - PANEL.top);
    context.strokeStyle = accent;
    context.lineWidth = 2;
    context.strokeRect(x + 1, PANEL.top + 1, PANEL.width - 2, height - PANEL.top - 2);
    let y = PANEL.top + 58;
    for (const line of lines) {
      text(line.text, VIEW.width / 2, y, line.size, line.color, 'center');
      y += PANEL.line;
    }
    text(prompt, VIEW.width / 2, height - 30, 18, PALETTE.muted, 'center');
  }

  function drawScreen(state, screen, best, time) {
    if (screen === SCREEN_TITLE) {
      drawPanel([
        { text: 'DEEPFIELD', size: 54, color: PALETTE.text },
        { text: 'A survey of the Sol Prime sector', size: 20, color: PALETTE.muted },
        { text: 'Chart all 8 worlds. Mind your fuel and the rocks.', size: 18, color: PALETTE.text },
        { text: '← → steer   ↑ thrust   S brake   SPACE fire   E scan   P pause', size: 16, color: PALETTE.muted },
      ], 'Press SPACE or click to launch', PALETTE.ship);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel([
        { text: 'PAUSED', size: 44, color: PALETTE.text },
        { text: 'The sector waits.', size: 18, color: PALETTE.muted },
      ], 'Press P or SPACE to resume', PALETTE.ship);
    } else if (screen === SCREEN_OVER) {
      const won = state.won;
      const title = won ? 'SECTOR CHARTED' : 'SURVEY LOST';
      const reason = won
        ? 'Every world in the Sol Prime sector is on the map.'
        : state.reason === 'star'
          ? 'The ship flew too close to Sol Prime and burned.'
          : state.reason === 'stranded'
            ? 'Out of fuel, adrift in the dark.'
            : 'The hull gave out under the asteroid storm.';
      drawPanel([
        { text: title, size: 44, color: won ? PALETTE.good : PALETTE.bad },
        { text: reason, size: 18, color: PALETTE.text },
        { text: finalLabel(state.score), size: 22, color: PALETTE.text },
        { text: bestLabel(best), size: 22, color: PALETTE.muted },
        { text: `Worlds charted: ${state.scanned} / 8`, size: 18, color: PALETTE.text },
      ], 'Press SPACE or click to fly again', won ? PALETTE.good : PALETTE.bad);
    }
  }

  /** Paint one frame. `time` is the page's clock, in milliseconds. */
  function draw(state, screen, best, time) {
    resize();
    const ship = state.ship;
    camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
    camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStarfield(time);
    drawStar(state);
    for (const planet of state.planets) drawPlanet(planet, time);
    for (const cell of state.cells) {
      if (!cell.active) continue;
      const cx = cell.x - camera.x;
      const cy = cell.y - camera.y + Math.sin(cell.bob) * 3;
      if (cx < -20 || cx > VIEW.width + 20 || cy < -20 || cy > VIEW.height + 20) continue;
      context.fillStyle = PALETTE.fuelCell;
      context.beginPath();
      context.arc(cx, cy, FUEL_CELL.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#052e16';
      text('F', cx, cy + 5, 14, '#052e16', 'center');
    }
    for (const rock of state.asteroids) drawAsteroid(rock);
    for (const bullet of state.bullets) {
      if (!bullet.active) continue;
      context.fillStyle = PALETTE.bullet;
      context.beginPath();
      context.arc(bullet.x - camera.x, bullet.y - camera.y, 3, 0, Math.PI * 2);
      context.fill();
    }
    drawShip(state, time);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state);
    drawScreen(state, screen, best, time);
    context.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { draw, resize };
}
