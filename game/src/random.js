// A small seeded random number generator (mulberry32): the same seed gives the
// same sector, which is what makes the screenshot scenes repeatable.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A point inside a range, and an angle in radians, from the same generator. */
export function pickIn(random, min, max) {
  return min + random() * (max - min);
}

export function pickAngle(random) {
  return random() * Math.PI * 2;
}

/** Wrap `value` into [min, max): used to keep drifting rocks inside the sector. */
export function wrapValue(value, min, max) {
  const span = max - min;
  let out = value;
  while (out < min) out += span;
  while (out >= max) out -= span;
  return out;
}

/** Shortest signed turn from `from` to `to`, in radians, in (-PI, PI]. */
export function angleDifference(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff <= -Math.PI) diff += Math.PI * 2;
  return diff;
}

