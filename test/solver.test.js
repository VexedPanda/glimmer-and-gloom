import assert from "node:assert/strict";
import { test } from "node:test";
import { detectBoard } from "../detect.js";
import { flips, solve, tap } from "../solve.js";

function random(seed) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

/** A hexagonal board: radius 3 is Hard (37 tiles), 4 is Very Hard (61). */
function hexBoard(radius, next) {
  const tiles = [];
  for (let r = -radius; r <= radius; r++)
    for (let q = -radius; q <= radius; q++)
      if (Math.abs(q + r) <= radius) tiles.push({ q, r, light: false });
  return scramble(tiles, next);
}

function scramble(tiles, next) {
  for (let i = 0; i < tiles.length; i++) if (next() < 0.5) tiles = tap(tiles, i);
  return tiles;
}

test("tapping the hinted tiles wins, for either side", () => {
  const next = random(1);
  for (const radius of [1, 2, 3, 4])
    for (let game = 0; game < 5; game++) {
      const start = hexBoard(radius, next);
      for (const side of [true, false]) {
        const hints = solve(start, side);
        const end = [...hints].reduce(tap, start);
        assert.ok(end.every((t) => t.light === side));
      }
    }
});

test("finds the fewest taps", () => {
  const next = random(2);
  const shape = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [0, 2], [3, 0], [2, 1]];
  for (let game = 0; game < 10; game++) {
    const start = scramble(shape.map(([q, r]) => ({ q, r, light: false })), next);
    let fewest = Infinity;
    for (let taps = 0; taps < 1 << start.length; taps++) {
      const chosen = start.map((_, i) => i).filter((i) => taps & (1 << i));
      if (chosen.reduce(tap, start).every((t) => t.light)) fewest = Math.min(fewest, chosen.length);
    }
    assert.equal(solve(start, true)?.size ?? Infinity, fewest);
  }
});

test("hints count down by one with each tap, and recover from a wrong one", () => {
  let tiles = hexBoard(3, random(3));
  let hints = solve(tiles, true);
  const wrong = tiles.findIndex((_, i) => !hints.has(i));
  tiles = tap(tiles, wrong);
  hints = solve(tiles, true, new Set([...hints, wrong]));
  while (hints.size) {
    const [index] = hints;
    const rest = new Set(hints);
    rest.delete(index);
    tiles = tap(tiles, index);
    hints = solve(tiles, true, rest);
    assert.deepEqual([...hints], [...rest]);
  }
  assert.ok(tiles.every((t) => t.light));
});

test("a tap flips a tile and its neighbours", () => {
  const tiles = hexBoard(1, () => 1);
  const middle = tiles.findIndex((t) => t.q === 0 && t.r === 0);
  assert.equal(flips(tiles)[middle].length, 7);
  assert.equal(flips(tiles)[0].length, 4);
});

/** A rough drawing of the game's tiles on a plain background. */
function draw(tiles, size, width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  const light = [[255, 250, 240], [245, 224, 189], [243, 216, 138], [244, 203, 121], [245, 199, 126]];
  const dark = [[56, 25, 84], [48, 27, 67], [46, 32, 58], [79, 60, 97], [96, 74, 115]];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let colour = [120, 110, 160];
      for (const t of tiles) {
        const dx = (x - width / 2) / size - (t.q + t.r / 2);
        const dy = (y - height / 2) / size - (t.r * Math.sqrt(3)) / 2;
        const edge = Math.max(
          ...[0, 1, 2].map((k) => Math.abs(dx * Math.cos((k * Math.PI) / 3) + dy * Math.sin((k * Math.PI) / 3))),
        );
        if (edge > 0.5) continue;
        const ring = Math.min(4, Math.hypot(dx, dy) / 0.112);
        const [a, b] = [Math.floor(ring), Math.ceil(ring)].map((i) => (t.light ? light : dark)[i]);
        colour = edge > 0.46 ? [10, 5, 15] : a.map((v, i) => v + (b[i] - v) * (ring % 1));
      }
      data.set([...colour, 255], (y * width + x) * 4);
    }
  return { data, width, height };
}

const layout = (tiles) => {
  const q = Math.min(...tiles.map((t) => t.q + t.r / 2));
  const r = Math.min(...tiles.map((t) => t.r));
  return tiles
    .map((t) => `${t.r - r}:${t.q + t.r / 2 - q}:${t.light}`)
    .sort()
    .join(" ");
};

test("reads drawn boards of different sizes and shapes", () => {
  const next = random(4);
  const odd = scramble(
    [[0, 0], [1, 0], [2, 0], [3, 0], [-1, 1], [2, 1], [-1, 2], [0, 2], [1, 2]].map(([q, r]) => ({ q, r, light: false })),
    next,
  );
  for (const [tiles, size] of [[hexBoard(3, next), 40], [hexBoard(4, next), 30], [odd, 50]]) {
    const found = detectBoard(draw(tiles, size, 420, 420));
    assert.equal(layout(found?.tiles ?? []), layout(tiles));
  }
});

test("finds nothing in a picture without a board", () => {
  assert.equal(detectBoard(draw([], 40, 300, 300)), null);
});
