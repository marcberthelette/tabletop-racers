// The built-in tracks. A rectangle that runs clockwise, starting westwards along the bottom.

/** @typedef {import("./track.js").Track} Track */
/** @typedef {import("./track.js").Tile} Tile */

/** @returns {Track} */
function shortLoop() {
  const cols = 8;
  const rows = 5;
  /** @type {Tile[]} */
  const tiles = [
    { x: 0, y: 0, type: "curve", rotation: 0 },
    { x: cols - 1, y: 0, type: "curve", rotation: 90 },
    { x: cols - 1, y: rows - 1, type: "curve", rotation: 180 },
    { x: 0, y: rows - 1, type: "curve", rotation: 270 },
  ];
  for (let x = 1; x < cols - 1; x++) {
    tiles.push({ x, y: 0, type: "straight", rotation: 90 });
    tiles.push(
      x === 3
        ? { x, y: rows - 1, type: "startFinish", rotation: 270 }
        : { x, y: rows - 1, type: "straight", rotation: 90 },
    );
  }
  for (let y = 1; y < rows - 1; y++) {
    tiles.push({ x: 0, y, type: "straight", rotation: 0 });
    tiles.push({ x: cols - 1, y, type: "straight", rotation: 0 });
  }
  return { cols, rows, tiles };
}

export const SHORT_LOOP = shortLoop();
