import { detectBoard } from "./detect.js";
import { solve, tap } from "./solve.js";

const MAX_IMAGE = 1100; // Longest side to read, in pixels: enough detail, still quick.
const SAVED = "gg-hints";
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];

const $ = (selector) => document.querySelector(selector);
const file = $("#file");
const board = $("#board");

let tiles = null;
let winner = null; // "light" or "dark"
let hints = { light: null, dark: null };
let fixing = false;

// --- Saved between visits, as Android may close the page mid-game ---

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED)) ?? {};
    winner = saved.winner ?? null;
    tiles = saved.tiles?.length ? saved.tiles : null;
  } catch {
    // Nothing usable saved.
  }
}

function save() {
  try {
    localStorage.setItem(SAVED, JSON.stringify({ winner, tiles }));
  } catch {
    // Storage is off or full; everything else still works.
  }
}

// --- Solving ---

function updateHints(tapped) {
  for (const side of ["light", "dark"]) {
    const previous = new Set(hints[side] ?? []);
    if (tapped !== undefined && !previous.delete(tapped)) previous.add(tapped);
    hints[side] = tiles.length ? solve(tiles, side === "light", previous) : null;
  }
}

function newBoard(newTiles) {
  tiles = newTiles;
  hints = { light: null, dark: null };
  fixing = false;
  updateHints();
  if (!winner) winner = hints.light?.size < hints.dark?.size ? "light" : "dark";
  save();
  render();
}

// --- Reading screenshots ---

async function readScreenshot(blob) {
  showStart("Reading the board…");
  // Let the message appear before the page gets busy.
  await new Promise((done) => setTimeout(done, 50));
  let found = null;
  try {
    const image = await createImageBitmap(blob);
    const scale = Math.min(1, MAX_IMAGE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    found = detectBoard(context.getImageData(0, 0, canvas.width, canvas.height));
  } catch (error) {
    console.error(error);
    showStart("That file couldn't be opened as an image.");
    return;
  }
  if (found) newBoard(found.tiles);
  else showStart("Couldn't find a board. Make sure the whole board is showing, then try another screenshot.");
}

/** Picks up a screenshot shared from another app; sw.js leaves it in the cache. */
async function takeSharedScreenshot() {
  if (!new URLSearchParams(location.search).has("shared")) return false;
  history.replaceState(null, "", "./");
  const cache = await caches.open("gg-hints-shared");
  const response = await cache.match("screenshot");
  await cache.delete("screenshot");
  if (!response) return false;
  await readScreenshot(await response.blob());
  return true;
}

// --- Drawing ---

function showStart(message = "") {
  $("#start").hidden = false;
  $("#game").hidden = true;
  $("#start-message").textContent = message;
  $("#back").hidden = !tiles;
}

function svg(name, attributes) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

const centre = ({ q, r }) => ({ x: q + r / 2, y: (r * Math.sqrt(3)) / 2 });

function drawTile(tile, className) {
  const { x, y } = centre(tile);
  const points = [30, 90, 150, 210, 270, 330].map((degrees) => {
    const a = (degrees * Math.PI) / 180;
    return `${x + Math.cos(a) / Math.sqrt(3)},${y + Math.sin(a) / Math.sqrt(3)}`;
  });
  const group = svg("g", { class: `tile ${className}` });
  group.append(svg("polygon", { points: points.join(" ") }));
  if (className.includes("hint")) group.append(svg("circle", { cx: x, cy: y, r: 0.22 }));
  return group;
}

function gaps() {
  const taken = new Set(tiles.map((t) => `${t.q},${t.r}`));
  const found = [];
  for (const t of tiles)
    for (const [dq, dr] of NEIGHBOURS) {
      const gap = { q: t.q + dq, r: t.r + dr };
      const key = `${gap.q},${gap.r}`;
      if (!taken.has(key)) found.push(gap);
      taken.add(key);
    }
  return found;
}

function statusText() {
  if (fixing) return "Tap a tile to change it: light, shadow, removed. Tap a gap to add one.";
  const todo = hints[winner];
  if (!todo) return "This board can't be solved, so a tile was probably misread. Tap Fix board.";
  if (!todo.size) return "Done!";
  return `${todo.size} to go: tap these in the game, then here.`;
}

function render() {
  $("#start").hidden = true;
  $("#game").hidden = false;
  $("#status").textContent = statusText();
  $("#fix").setAttribute("aria-pressed", fixing);
  $("#fix").textContent = fixing ? "Done" : "Fix board";
  for (const button of document.querySelectorAll("[data-winner]")) {
    const side = button.dataset.winner;
    button.setAttribute("aria-pressed", side === winner);
    button.querySelector("span").textContent = hints[side]?.size ?? "–";
  }

  board.replaceChildren();
  board.classList.toggle("playing", !fixing);
  const shown = [...tiles];
  tiles.forEach((tile, i) => {
    const hint = !fixing && hints[winner]?.has(i);
    const element = drawTile(tile, `${tile.light ? "light" : "dark"}${hint ? " hint" : ""}`);
    element.dataset.index = i;
    element.addEventListener("click", () => (fixing ? changeTile(i) : tapTile(i)));
    board.append(element);
  });
  if (fixing)
    for (const gap of gaps()) {
      shown.push(gap);
      const element = drawTile(gap, "gap");
      element.addEventListener("click", () => fixTiles([...tiles, { ...gap, light: true }]));
      board.append(element);
    }

  const xs = shown.map((t) => centre(t).x);
  const ys = shown.map((t) => centre(t).y);
  const left = Math.min(...xs) - 0.55;
  const top = Math.min(...ys) - 0.63;
  board.setAttribute(
    "viewBox",
    `${left} ${top} ${Math.max(...xs) + 0.55 - left} ${Math.max(...ys) + 0.63 - top}`,
  );
}

// --- Actions ---

function tapTile(index) {
  tiles = tap(tiles, index);
  updateHints(index);
  save();
  render();
}

function fixTiles(newTiles) {
  if (!newTiles.length) return;
  tiles = newTiles;
  hints = { light: null, dark: null };
  updateHints();
  save();
  render();
}

function changeTile(index) {
  const tile = tiles[index];
  if (tile.light) fixTiles(tiles.map((t, i) => (i === index ? { ...t, light: false } : t)));
  else fixTiles(tiles.filter((_, i) => i !== index));
}

for (const button of document.querySelectorAll("[data-pick]"))
  button.addEventListener("click", () => file.click());

file.addEventListener("change", () => {
  const [picked] = file.files;
  file.value = "";
  if (picked) readScreenshot(picked);
});

for (const button of document.querySelectorAll("[data-winner]"))
  button.addEventListener("click", () => {
    winner = button.dataset.winner;
    save();
    render();
  });

$("#help").addEventListener("click", () => {
  fixing = false;
  showStart();
  scrollTo(0, 0);
});

$("#back").addEventListener("click", render);

$("#fix").addEventListener("click", () => {
  fixing = !fixing;
  render();
});

navigator.serviceWorker?.register("./sw.js").catch(console.error);

load();
if (!(await takeSharedScreenshot()) && tiles) {
  updateHints();
  winner ??= "dark";
  render();
}
