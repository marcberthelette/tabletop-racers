// Where a world's props go: on empty cells only, never on the road and never off the table (its
// edge is the grid's), and the same for the same tiles every time. Pure: the chance comes from a seed.
import { footprint, jumpParts } from "./pieces.js";
import { mulberry32 } from "./rng.js";
import { liveSpots } from "./spots.js";

/** @typedef {import("./track.js").Track} Track */
/** @typedef {{ kind: string, x: number, y: number, rotation: number }} Prop x, y: its middle */

/**
 * A number from the tiles alone (FNV-1a), whatever their order: the seed for the props.
 * @param {Track} track
 */
export function trackSeed(track) {
  const text = [
    `${track.cols}x${track.rows}`,
    ...track.tiles
      .map((t) => `${t.x},${t.y},${t.type},${t.rotation}${t.flip ? ",flip" : ""}`)
      .sort(),
  ].join(";");
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

/**
 * @param {Track} track
 * @param {import("./worlds.js").World} world
 * @returns {Prop[]}
 */
export function placeProps(track, world) {
  // Flat decoration would be taken for an item beside spots, or on an open table (spec 30-04).
  if (track.open === true || liveSpots(track).length > 0) return [];
  const random = mulberry32(trackSeed(track));
  const { onGrid, kinds } = world.props;
  /** @type {Prop[]} */
  const props = [];

  // Each prop is kept inside an empty cell.
  // A jump's gap stays clear: a car must see what it flies over (spec 32-04).
  const gaps = track.tiles.filter((t) => t.type === "jump").map((t) => jumpParts(t).gap);
  const filled = new Set(
    [...track.tiles.flatMap(footprint), ...gaps].map((c) => c.y * track.cols + c.x),
  );
  const empty = [];
  for (let i = 0; i < track.cols * track.rows; i++) if (!filled.has(i)) empty.push(i);
  for (let i = empty.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [empty[i], empty[j]] = [empty[j], empty[i]];
  }
  for (const cell of empty.slice(0, onGrid)) {
    const kind = kinds[Math.floor(random() * kinds.length)];
    const room = 0.5 - kind.radius;
    props.push({
      kind: kind.kind,
      x: (cell % track.cols) + 0.5 + (random() * 2 - 1) * room,
      y: Math.floor(cell / track.cols) + 0.5 + (random() * 2 - 1) * room,
      rotation: random() * 2 * Math.PI,
    });
  }

  return props;
}
