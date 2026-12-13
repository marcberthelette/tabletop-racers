import assert from "node:assert/strict";
import test from "node:test";
import { place } from "../../src/game/builder.js";
import { placeProps, trackSeed } from "../../src/game/props.js";
import { TRACKS } from "../../src/game/tracks.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { TEST_WORLD } from "../worlds.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

/** @param {string} kind */
const radius = (kind) =>
  /** @type {{ radius: number }} */ (BREAKFAST.props.kinds.find((k) => k.kind === kind)).radius;
/** @param {Track} track @param {ReturnType<typeof placeProps>[number]} p */
const onGrid = (track, p) => p.x >= 0 && p.y >= 0 && p.x < track.cols && p.y < track.rows;

test("no props on the road and none off the table: each sits inside an empty cell", () => {
  for (const { name, track } of TRACKS) {
    const props = placeProps(track, BREAKFAST);
    assert.equal(props.length, BREAKFAST.props.onGrid, name);
    for (const p of props) {
      const r = radius(p.kind);
      assert.ok(onGrid(track, p), `${name}: ${p.kind} is off the table`);
      const cx = Math.floor(p.x);
      const cy = Math.floor(p.y);
      assert.ok(!track.tiles.some((t) => t.x === cx && t.y === cy), `${name}: on a tile`);
      assert.ok(
        p.x - r >= cx && p.x + r <= cx + 1 && p.y - r >= cy && p.y + r <= cy + 1,
        `${name}: spills over`,
      );
    }
  }
});

test("same props: the same tiles give the same props; other tiles may move them", () => {
  const [{ track }] = TRACKS;
  assert.deepEqual(
    placeProps(track, BREAKFAST),
    placeProps({ ...track, tiles: [...track.tiles].reverse() }, BREAKFAST),
  );
  assert.equal(trackSeed(track), trackSeed({ ...track, tiles: [...track.tiles].reverse() }));
  const changed = place(track, 3, 2, "straight");
  assert.notEqual(trackSeed(changed), trackSeed(track));
  assert.notDeepEqual(placeProps(changed, BREAKFAST), placeProps(track, BREAKFAST));
});

test("how many comes from the world; a full grid gets none", () => {
  const [{ track }] = TRACKS;
  assert.equal(placeProps(track, TEST_WORLD).length, 2);
  /** @type {Track} */
  const full = { cols: 2, rows: 2, tiles: [] };
  for (const [x, y] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ])
    Object.assign(full, place(full, x, y, "straight"));
  const props = placeProps(full, BREAKFAST);
  assert.equal(props.filter((p) => onGrid(full, p)).length, 0);
  assert.equal(props.length, 0);
});
