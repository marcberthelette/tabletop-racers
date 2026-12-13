// Where a world's props go: on empty cells and on the table around the grid, never on the road,
// and the same for the same tiles every time. Pure: the chance comes from a seed.
import { mulberry32 } from "./rng.js";

/** @typedef {import("./track.js").Track} Track */
/** @typedef {{ kind: string, x: number, y: number, rotation: number }} Prop x, y: its middle */

/** Room left around a prop on the table, clear of the grid's rim, in tiles. */
const CLEAR = 0.15;

/**
 * A number from the tiles alone (FNV-1a), whatever their order: the seed for the props.
 * @param {Track} track
 */
export function trackSeed(track) {
  const text = [
    `${track.cols}x${track.rows}`,
    ...track.tiles.map((t) => `${t.x},${t.y},${t.type},${t.rotation}`).sort(),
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
  const random = mulberry32(trackSeed(track));
  const { onGrid, offGrid, margin, kinds } = world.props;
  /** @param {typeof kinds} from */
  const pick = (from) => from[Math.floor(random() * from.length)];
  /** @type {Prop[]} */
  const props = [];

  // On the grid: small props, each kept inside an empty cell.
  const filled = new Set(track.tiles.map((t) => t.y * track.cols + t.x));
  const empty = [];
  for (let i = 0; i < track.cols * track.rows; i++) if (!filled.has(i)) empty.push(i);
  for (let i = empty.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [empty[i], empty[j]] = [empty[j], empty[i]];
  }
  const small = kinds.filter((k) => k.radius <= 0.45);
  for (const cell of empty.slice(0, onGrid)) {
    const kind = pick(small);
    const room = 0.5 - kind.radius;
    props.push({
      kind: kind.kind,
      x: (cell % track.cols) + 0.5 + (random() * 2 - 1) * room,
      y: Math.floor(cell / track.cols) + 0.5 + (random() * 2 - 1) * room,
      rotation: random() * 2 * Math.PI,
    });
  }

  // Around the grid: any prop, on a band of table along one of its four sides.
  for (let i = 0; i < offGrid; i++) {
    const kind = pick(kinds);
    const r = kind.radius;
    const along = (/** @type {number} */ length) =>
      -margin + r + random() * (length + 2 * (margin - r));
    const out = () => r + CLEAR + random() * (margin - 2 * r - CLEAR);
    const side = Math.floor(random() * 4);
    const [x, y] =
      side === 0
        ? [along(track.cols), -out()]
        : side === 1
          ? [track.cols + out(), along(track.rows)]
          : side === 2
            ? [along(track.cols), track.rows + out()]
            : [-out(), along(track.rows)];
    props.push({ kind: kind.kind, x, y, rotation: random() * 2 * Math.PI });
  }
  return props;
}
