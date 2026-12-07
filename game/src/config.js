// DEEPFIELD — tuning numbers and colours in one place.
// The camera shows a 1280x720 window onto a much larger star sector; nothing
// below depends on the size of the browser window.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3600, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  turnSpeed: 3.4,
  thrust: 300,
  brake: 2.2,
  drag: 0.12,
  maxSpeed: 520,
  hull: 100,
  fuel: 100,
  fuelBurn: 3.0,
  invulnerable: 1.2,
};

export const BULLET = {
  speed: 760,
  life: 0.85,
  cooldown: 0.22,
  radius: 3,
};

export const ASTEROID = {
  count: 26,
  minRadius: 16,
  maxRadius: 42,
  minSpeed: 12,
  maxSpeed: 46,
  hitDamage: 25,
  salvage: 10,
};

export const PLANET_COUNT = 8;
export const SCAN_TIME = 1.6;
export const SCAN_RANGE = 150;
export const STAR_DAMAGE_RADIUS = 190;
export const STAR_DAMAGE = 22;

export const FUEL_CELL = {
  count: 12,
  radius: 10,
  amount: 40,
  respawn: 14,
};

export const WIN_DATA_TARGET = 8;

export const PALETTE = {
  backdrop: '#05070f',
  nebulaA: '#1b2a52',
  nebulaB: '#3d1f4d',
  nebulaC: '#123a33',
  star: '#fff3c4',
  ship: '#7dd3fc',
  shipFlame: '#fb923c',
  bullet: '#fde68a',
  asteroid: '#9aa3b2',
  fuelCell: '#4ade80',
  panel: 'rgba(10, 16, 32, 0.78)',
  panelEdge: '#2c3a5e',
  text: '#e8eef7',
  muted: '#8b93a3',
  good: '#4ade80',
  bad: '#f87171',
  warn: '#fbbf24',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** The eight world kinds a survey can find, with their look and their data value. */
export const PLANET_TYPES = [
  { kind: 'ocean', name: 'Thalassa Deep', color: '#3fa7d6', dark: '#1d5f86', radius: 64, data: 220, note: 'Liquid water confirmed across 92% of the surface.' },
  { kind: 'terran', name: 'Verdant Reach', color: '#58b368', dark: '#2c6b3a', radius: 58, data: 260, note: 'Breathable air, green continents, no settlements found.' },
  { kind: 'desert', name: 'Ember Dune', color: '#d9a441', dark: '#8a5f1d', radius: 52, data: 140, note: 'Silicate dunes; ancient riverbeds run dry.' },
  { kind: 'ice', name: 'Frosthold', color: '#a8d8ea', dark: '#5d8fa8', radius: 56, data: 180, note: 'Frozen oceans hide a warm subsurface sea.' },
  { kind: 'gas', name: 'Zephyrus Major', color: '#c98f4e', dark: '#7a5226', radius: 92, data: 200, note: 'Banded storms wider than a moon; rich helium-3.' },
  { kind: 'volcanic', name: 'Pyre', color: '#e5534b', dark: '#7d241f', radius: 48, data: 160, note: 'Active lava flows; sulfur in the thin air.' },
  { kind: 'barren', name: 'Cinder Rock', color: '#8b93a3', dark: '#4a5160', radius: 44, data: 100, note: 'Cratered and airless; rich in rare metals.' },
  { kind: 'jungle', name: 'Verdania', color: '#2f9e44', dark: '#175c28', radius: 60, data: 280, note: 'Dense canopy; bio-signatures everywhere.' },
];

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'deepfield.best';
