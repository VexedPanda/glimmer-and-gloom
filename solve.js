// Solves a Glimmer & Gloom board: tapping a tile flips it and every tile
// touching it, and the aim is to turn the whole board one colour.
//
// Tiles are {q, r, light} in axial hex coordinates. Works for any board shape.

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
const MAX_FREE = 14; // Beyond 2^14 combinations, settle for a good solution.

const key = (q, r) => `${q},${r}`;

/** Indices each tile flips when tapped, itself included. */
export function flips(tiles) {
  const at = new Map(tiles.map((t, i) => [key(t.q, t.r), i]));
  return tiles.map((t, i) => [
    i,
    ...NEIGHBOURS.map(([q, r]) => at.get(key(t.q + q, t.r + r))).filter((j) => j !== undefined),
  ]);
}

function bitCount(n) {
  let count = 0;
  for (; n; n &= n - 1n) count++;
  return count;
}

/**
 * The fewest taps that turn every tile light (or dark), as a Set of indices,
 * or null if it can't be done. Where several solutions are equally short,
 * prefers the one closest to `previous`, so hints don't jump around mid-game.
 */
export function solve(tiles, wantLight, previous = new Set()) {
  const n = tiles.length;
  const constant = 1n << BigInt(n);

  // One equation per tile: the taps touching it must add up to "needs a flip".
  const rows = flips(tiles).map((touching, i) => {
    let row = tiles[i].light === wantLight ? 0n : constant;
    for (const j of touching) row |= 1n << BigInt(j);
    return row;
  });

  const pivots = [];
  const free = [];
  for (let col = 0; col < n; col++) {
    const bit = 1n << BigInt(col);
    const rank = pivots.length;
    const found = rows.findIndex((row, i) => i >= rank && row & bit);
    if (found < 0) {
      free.push(col);
      continue;
    }
    [rows[rank], rows[found]] = [rows[found], rows[rank]];
    for (let i = 0; i < n; i++) if (i !== rank && rows[i] & bit) rows[i] ^= rows[rank];
    pivots.push(col);
  }
  if (rows.slice(pivots.length).some((row) => row)) return null;

  let base = 0n;
  pivots.forEach((col, i) => {
    if (rows[i] & constant) base |= 1n << BigInt(col);
  });
  // Tap patterns that change nothing; adding any of them gives another solution.
  const noOps = free.slice(0, MAX_FREE).map((col) => {
    let v = 1n << BigInt(col);
    pivots.forEach((p, i) => {
      if (rows[i] & (1n << BigInt(col))) v |= 1n << BigInt(p);
    });
    return v;
  });

  let prev = 0n;
  for (const i of previous) prev |= 1n << BigInt(i);
  let best = null;
  let current = base;
  for (let k = 0; k < 1 << noOps.length; k++) {
    // Gray code: each step differs from the last by one pattern.
    if (k) current ^= noOps[31 - Math.clz32(k & -k)];
    const taps = bitCount(current);
    if (best && taps > best.taps) continue;
    const change = bitCount(current ^ prev);
    if (!best || taps < best.taps || change < best.change) best = { v: current, taps, change };
  }

  const result = new Set();
  for (let i = 0; i < n; i++) if (best.v & (1n << BigInt(i))) result.add(i);
  return result;
}

/** The board after tapping tile `index`. */
export function tap(tiles, index) {
  const flipped = new Set(flips(tiles)[index]);
  return tiles.map((t, i) => (flipped.has(i) ? { ...t, light: !t.light } : t));
}
