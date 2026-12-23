// The tile track: which pieces connect, whether a track can be raced, and the order of its tiles.
// Pure rules: no browser, clock or chance.

export const MAX_COLS = 12;
export const MAX_ROWS = 8;
export const VERSION = 1;

/**
 * @typedef {"straight" | "curve" | "startFinish" | "start" | "finish"} TileType
 * @typedef {0 | 90 | 180 | 270} Rotation
 * @typedef {{ x: number, y: number, type: TileType, rotation: Rotation, skip?: boolean }} Tile
 *   `skip`: not a waypoint (spec 21-01)
 * @typedef {{ cols: number, rows: number, tiles: Tile[] }} Track
 * @typedef {"laps" | "aToB"} Mode
 * @typedef {{ cell: { x: number, y: number } | null, message: string }} Problem
 * @typedef {{ ok: true, path: Tile[] } | { ok: false, problems: Problem[] }} Check
 */

// Directions clockwise from north; x grows east, y grows south.
const STEP = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const N = 0;
const E = 1;
const S = 2;

/** Open edges at rotation 0. @type {Record<TileType, number[]>} */
const EDGES = {
  straight: [N, S],
  curve: [S, E],
  startFinish: [N, S],
  start: [N],
  finish: [S],
};
const ROTATIONS = [0, 90, 180, 270];

/**
 * @param {Tile} tile
 * @returns {number[]}
 */
export function edges(tile) {
  return EDGES[tile.type].map((d) => (d + tile.rotation / 90) % 4);
}

/** @param {Tile} tile */
const cellOf = (tile) => ({ x: tile.x, y: tile.y });

/**
 * Check a track for a mode: the tiles in race order from the start tile, or every problem found.
 * @param {Track} track
 * @param {Mode} mode
 * @returns {Check}
 */
export function checkTrack(track, mode) {
  /** @type {Map<number, Tile>} */
  const at = new Map(track.tiles.map((t) => [t.y * track.cols + t.x, t]));
  /** @param {number} x @param {number} y */
  const tileAt = (x, y) =>
    x >= 0 && y >= 0 && x < track.cols && y < track.rows ? at.get(y * track.cols + x) : undefined;
  /** @param {Tile} tile @param {number} d */
  const neighbour = (tile, d) => {
    const next = tileAt(tile.x + STEP[d][0], tile.y + STEP[d][1]);
    return next && edges(next).includes((d + 2) % 4) ? next : undefined;
  };

  /** @type {Problem[]} */
  const problems = [];
  for (const tile of track.tiles) {
    if (edges(tile).some((d) => !neighbour(tile, d))) {
      problems.push({ cell: cellOf(tile), message: "This piece has an end that leads nowhere" });
    }
  }

  const laps = mode === "laps";
  const first = laps ? "startFinish" : "start";
  /** @param {TileType} type @param {string} name */
  const exactlyOne = (type, name) => {
    const found = track.tiles.filter((t) => t.type === type);
    if (found.length === 0) problems.push({ cell: null, message: `This track needs a ${name}` });
    if (found.length > 1) {
      for (const t of found) {
        problems.push({ cell: cellOf(t), message: `This track needs exactly one ${name}` });
      }
    }
  };
  /** @param {TileType[]} types @param {string} message */
  const none = (types, message) => {
    for (const t of track.tiles)
      if (types.includes(t.type)) problems.push({ cell: cellOf(t), message });
  };
  if (laps) {
    exactlyOne("startFinish", "start/finish line");
    none(["start", "finish"], "Lap tracks use the start/finish line, not start or finish pieces");
  } else {
    exactlyOne("start", "start piece");
    exactlyOne("finish", "finish piece");
    none(["startFinish"], "A to B tracks use start and finish pieces, not the start/finish line");
  }
  if (problems.length > 0) return { ok: false, problems };

  // Every tile is connected on all its open edges, so following them from the start tile walks
  // the whole track: back to the start/finish for laps, on to the finish for A to B.
  const start = /** @type {Tile} */ (track.tiles.find((t) => t.type === first));
  const path = [start];
  let tile = start;
  let heading = edges(start)[0];
  for (;;) {
    tile = /** @type {Tile} */ (neighbour(tile, heading));
    if (tile === start) break;
    path.push(tile);
    if (tile.type === "finish") break;
    const back = (heading + 2) % 4;
    heading = /** @type {number} */ (edges(tile).find((d) => d !== back));
  }

  const onPath = new Set(path);
  for (const t of track.tiles) {
    if (!onPath.has(t))
      problems.push({ cell: cellOf(t), message: "This piece is not on the track" });
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, path };
}

/**
 * @param {Track} track
 * @returns {string}
 */
export function writeTrack(track) {
  return JSON.stringify({
    version: VERSION,
    cols: track.cols,
    rows: track.rows,
    tiles: track.tiles.map(({ x, y, type, rotation, skip }) =>
      skip === true ? { x, y, type, rotation, skip } : { x, y, type, rotation },
    ),
  });
}

/**
 * Read a track from JSON. Never throws: anything wrong comes back as problems.
 * @param {string} text
 * @returns {{ ok: true, track: Track } | { ok: false, problems: Problem[] }}
 */
export function readTrack(text) {
  /** @param {string} message @param {{ x: number, y: number } | null} [cell] */
  const fail = (message, cell = null) => ({
    ok: /** @type {const} */ (false),
    problems: [{ cell, message }],
  });
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return fail("This track could not be read");
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return fail("This track could not be read");
  }
  if (data.version !== VERSION) return fail("This track was saved by another version of the game");
  const size = (/** @type {unknown} */ n, /** @type {number} */ max) =>
    Number.isInteger(n) && /** @type {number} */ (n) >= 1 && /** @type {number} */ (n) <= max;
  if (!size(data.cols, MAX_COLS) || !size(data.rows, MAX_ROWS)) {
    return fail(`A track is 1 to ${MAX_COLS} columns by 1 to ${MAX_ROWS} rows`);
  }
  if (!Array.isArray(data.tiles)) return fail("This track could not be read");

  /** @type {Problem[]} */
  const problems = [];
  /** @type {Tile[]} */
  const tiles = [];
  const taken = new Set();
  for (const t of data.tiles) {
    const placed =
      typeof t === "object" &&
      t !== null &&
      Number.isInteger(t.x) &&
      Number.isInteger(t.y) &&
      t.x >= 0 &&
      t.y >= 0 &&
      t.x < data.cols &&
      t.y < data.rows;
    if (!placed) {
      problems.push({ cell: null, message: "A piece is outside the grid" });
      continue;
    }
    const cell = { x: t.x, y: t.y };
    if (!Object.hasOwn(EDGES, t.type)) problems.push({ cell, message: "Unknown piece" });
    else if (!ROTATIONS.includes(t.rotation))
      problems.push({ cell, message: "A piece is turned the wrong way" });
    else if (taken.has(t.y * data.cols + t.x))
      problems.push({ cell, message: "Two pieces share this cell" });
    else {
      /** @type {Tile} */
      const tile = { x: t.x, y: t.y, type: t.type, rotation: t.rotation };
      if (t.skip === true) tile.skip = true;
      tiles.push(tile);
    }
    taken.add(t.y * data.cols + t.x);
  }
  return problems.length > 0
    ? { ok: false, problems }
    : { ok: true, track: { cols: data.cols, rows: data.rows, tiles } };
}
