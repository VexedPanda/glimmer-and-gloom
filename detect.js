// Finds the Glimmer & Gloom board in a screenshot.
//
// Every tile has the same look: a glowing centre fading to orange, or a dark
// centre fading to purple, inside a black hexagonal outline. We look for those
// colour rings and outlines at a range of sizes, then fit a hexagonal grid through the matches.

// Average colour of each ring, from the centre outwards.
const RINGS = [0, 0.056, 0.112, 0.168, 0.224, 0.28, 0.336, 0.392]; // x tile width
const LIGHT = [
  [255, 250, 240], [250, 237, 218], [245, 224, 189], [246, 225, 171],
  [243, 216, 138], [245, 210, 123], [244, 203, 121], [245, 199, 126],
];
const DARK = [
  [56, 25, 84], [55, 26, 80], [48, 27, 67], [41, 26, 54],
  [46, 32, 58], [72, 53, 89], [79, 60, 97], [96, 74, 115],
];
const ANGLES = 12;
const ROW = Math.sqrt(3) / 2; // Row spacing, as a fraction of tile width.
const MATCH = 15; // Largest average colour difference that counts as a tile.
const LOOKALIKE = 7; // How much worse than others of its colour a real tile can match.
const CENTRE_MATCH = 35;
const MIN_SIZE = 18; // Smallest tile width worth looking for, in pixels.
const MIN_OUTLINE = 5; // Sides, out of 6, that must have a dark outline.
const MIN_TILES = 7;

/** Offsets into the pixel data for each ring of a tile `size` wide. */
function sampler(size, width) {
  const reach = Math.ceil(size * RINGS[RINGS.length - 1]);
  const offsets = RINGS.map((ring) =>
    Int32Array.from({ length: ring === 0 ? 1 : ANGLES }, (_, i) => {
      const a = (i * 2 * Math.PI) / ANGLES;
      const dx = Math.round(Math.cos(a) * ring * size);
      const dy = Math.round(Math.sin(a) * ring * size);
      return (dy * width + dx) * 4;
    }),
  );
  return { size, reach, offsets };
}

function difference(r, g, b, [tr, tg, tb]) {
  return (Math.abs(r - tr) + Math.abs(g - tg) + Math.abs(b - tb)) / 3;
}

/** How many of the tile's sides have a dark line where the outline should be. */
function outlineSides({ data, width, height }, x, y, size) {
  const brightness = (distance, cos, sin) => {
    const px = Math.round(x + cos * distance);
    const py = Math.round(y + sin * distance);
    if (px < 0 || py < 0 || px >= width || py >= height) return 0;
    const i = (py * width + px) * 4;
    return (data[i] + data[i + 1] + data[i + 2]) / 3;
  };
  let sides = 0;
  for (let k = 0; k < 6; k++) {
    const cos = Math.cos((k * Math.PI) / 3);
    const sin = Math.sin((k * Math.PI) / 3);
    const inside = brightness(size * 0.4, cos, sin);
    let line = 255;
    for (let d = size * 0.45; d <= size * 0.56; d += 0.5) line = Math.min(line, brightness(d, cos, sin));
    if (line < inside * 0.65) sides++;
  }
  return sides;
}

/** How well a tile centred at x, y matches; lower is better. */
function matchTile(image, x, y, { size, reach, offsets }, limit = MATCH) {
  const { data, width, height } = image;
  x = Math.round(x);
  y = Math.round(y);
  if (x < reach || y < reach || x >= width - reach || y >= height - reach) return null;
  const c = (y * width + x) * 4;
  const light = data[c] > 150;
  const target = light ? LIGHT : DARK;
  if (difference(data[c], data[c + 1], data[c + 2], target[0]) > CENTRE_MATCH) return null;

  const allowed = limit * offsets.length;
  let total = 0;
  // Outermost ring first: it rules out plain background soonest.
  for (let k = offsets.length - 1; k >= 0; k--) {
    const ring = offsets[k];
    let r = 0;
    let g = 0;
    let b = 0;
    for (let n = 0; n < ring.length; n++) {
      const i = c + ring[n];
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
    }
    total += difference(r / ring.length, g / ring.length, b / ring.length, target[k]);
    if (total > allowed) return null;
  }
  if (outlineSides(image, x, y, size) < MIN_OUTLINE) return null;
  return { x, y, light, score: total / offsets.length };
}

/** Best match in each neighbourhood, for tiles about `size` wide. */
function findTiles(image, size) {
  const rings = sampler(size, image.width);
  const step = Math.max(1, Math.floor(size / 12));
  const hits = [];
  for (let y = 0; y < image.height; y += step)
    for (let x = 0; x < image.width; x += step) {
      const hit = matchTile(image, x, y, rings);
      if (hit) hits.push(hit);
    }
  hits.sort((a, b) => a.score - b.score);
  const kept = [];
  for (const hit of hits)
    if (kept.every((k) => Math.hypot(k.x - hit.x, k.y - hit.y) > size * 0.6)) kept.push(hit);
  return kept;
}

function nearestCell(tile, grid) {
  const r = Math.round((tile.y - grid.y) / (grid.size * ROW));
  const q = Math.round((tile.x - grid.x) / grid.size - r / 2);
  return { q, r };
}

function cellCentre({ q, r }, grid) {
  return { x: grid.x + grid.size * (q + r / 2), y: grid.y + grid.size * ROW * r };
}

function fitsGrid(tile, grid) {
  const c = cellCentre(nearestCell(tile, grid), grid);
  return Math.hypot(c.x - tile.x, c.y - tile.y) < grid.size * 0.15;
}

/** Least-squares grid through the matches that agree with a first guess. */
function refine(grid, tiles) {
  for (let pass = 0; pass < 4; pass++) {
    const points = tiles
      .filter((t) => fitsGrid(t, grid))
      .map((t) => {
        const { q, r } = nearestCell(t, grid);
        return { x: t.x, y: t.y, u: q + r / 2, v: r * ROW };
      });
    if (points.length < 3) return grid;
    const mean = (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length;
    const [mx, my, mu, mv] = ["x", "y", "u", "v"].map(mean);
    let top = 0;
    let bottom = 0;
    for (const p of points) {
      top += (p.x - mx) * (p.u - mu) + (p.y - my) * (p.v - mv);
      bottom += (p.u - mu) ** 2 + (p.v - mv) ** 2;
    }
    if (!bottom) return grid;
    const size = top / bottom;
    grid = { size, x: mx - size * mu, y: my - size * mv };
  }
  return grid;
}

/** The grid that the most matches agree with. */
function fitGrid(tiles, size) {
  let best = null;
  for (const a of tiles)
    for (const b of tiles) {
      // Neighbours in the same row give a first guess at size and position.
      const gap = b.x - a.x;
      if (gap < size * 0.85 || gap > size * 1.15 || Math.abs(b.y - a.y) > size * 0.1) continue;
      const grid = refine({ size: gap, x: a.x, y: a.y }, tiles);
      const count = tiles.filter((t) => fitsGrid(t, grid)).length;
      if (!best || count > best.count) best = { grid, count };
      if (count === tiles.length) return best;
    }
  return best;
}

/**
 * Reads the board from image data ({data, width, height}, RGBA).
 * Returns tiles as {q, r, light}, or null if there's no board to be found.
 */
export function detectBoard(image) {
  let best = null;
  const largest = Math.min(image.width, image.height) / 3;
  for (let size = MIN_SIZE; size < largest; size *= 1.06) {
    const tiles = findTiles(image, size);
    if (tiles.length < MIN_TILES) continue;
    const fit = fitGrid(tiles, size);
    if (!fit || fit.count < MIN_TILES) continue;
    // Favour covering more of the picture, so specks of background don't win.
    const quality =
      size ** 2 *
      tiles.reduce((sum, t) => sum + (fitsGrid(t, fit.grid) ? MATCH - t.score : 0), 0);
    if (!best || quality > best.quality) best = { quality, fit };
  }
  if (!best) return null;

  // Check every grid position, allowing a small wobble around its centre.
  const { grid } = best.fit;
  const rings = sampler(grid.size, image.width);
  const wobble = Math.max(1, Math.round(grid.size * 0.03));
  let found = [];
  const rows = Math.ceil(image.height / (grid.size * ROW));
  const firstRow = -Math.ceil(grid.y / (grid.size * ROW));
  for (let r = firstRow; r <= firstRow + rows; r++) {
    const start = Math.floor(-grid.x / grid.size - r / 2);
    for (let q = start; q <= start + Math.ceil(image.width / grid.size) + 1; q++) {
      const c = cellCentre({ q, r }, grid);
      let match = null;
      for (let dy = -wobble; dy <= wobble; dy += wobble)
        for (let dx = -wobble; dx <= wobble; dx += wobble) {
          const m = matchTile(image, c.x + dx, c.y + dy, rings, MATCH * 1.2);
          if (m && (!match || m.score < match.score)) match = m;
        }
      if (match) found.push({ q, r, light: match.light, score: match.score });
    }
  }
  if (found.length < MIN_TILES) return null;
  // Real tiles of one colour all match about equally well. Any much worse than the
  // rest are lookalikes, such as this page's own board in a split-screen screenshot.
  const typical = (light) => {
    const scores = found.filter((t) => t.light === light).map((t) => t.score);
    return scores.sort((a, b) => a - b)[scores.length >> 1];
  };
  const limits = { true: typical(true) + LOOKALIKE, false: typical(false) + LOOKALIKE };
  found = found.filter((t) => t.score <= limits[t.light]);
  return {
    tiles: found.map(({ q, r, light }) => ({ q, r, light })),
    size: grid.size,
    worst: Math.max(...found.map((t) => t.score)),
  };
}
