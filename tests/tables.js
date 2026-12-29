// Test tracks of any size, and a store in memory, for the table-size tests.
import { MAX_COLS } from "../src/game/track.js";

/** A rectangular lap `wide` by `tall` cells, its top-left at (0, 0), on a grid that holds it. */
export function loop(wide, tall) {
  const tiles = [];
  for (let x = 0; x < wide; x++) {
    for (let y = 0; y < tall; y++) {
      const top = y === 0;
      const bottom = y === tall - 1;
      const left = x === 0;
      const right = x === wide - 1;
      if (!(top || bottom || left || right)) continue;
      let type = "straight";
      let rotation = top || bottom ? 90 : 0;
      if ((top || bottom) && (left || right)) {
        type = "curve";
        rotation = top ? (left ? 0 : 90) : right ? 180 : 270;
      }
      if (top && x === 1) type = "startFinish";
      tiles.push({ x, y, type, rotation });
    }
  }
  const fits = wide <= 12 && tall <= 8;
  return { cols: fits ? 12 : MAX_COLS, rows: fits ? 8 : 10, tiles };
}

/** localStorage in memory. */
export function memoryStore() {
  const held = new Map();
  return {
    getItem: (k) => held.get(k) ?? null,
    setItem: (k, v) => void held.set(k, String(v)),
    removeItem: (k) => void held.delete(k),
    key: (i) => [...held.keys()][i] ?? null,
    get length() {
      return held.size;
    },
    keys: () => held.keys(),
  };
}
