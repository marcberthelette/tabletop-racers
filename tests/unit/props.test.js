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

test("no props on the road: on the grid each sits inside an empty cell; off it, clear of the grid", () => {
  for (const { name, track } of TRACKS) {
    const props = placeProps(track, BREAKFAST);
    assert.equal(props.length, BREAKFAST.props.onGrid + BREAKFAST.props.offGrid, name);
    for (const p of props) {
      const r = radius(p.kind);
      if (onGrid(track, p)) {
        const cx = Math.floor(p.x);
        const cy = Math.floor(p.y);
        assert.ok(!track.tiles.some((t) => t.x === cx && t.y === cy), `${name}: on a tile`);
        assert.ok(
          p.x - r >= cx && p.x + r <= cx + 1 && p.y - r >= cy && p.y + r <= cy + 1,
          `${name}: spills over`,
        );
      } else {
        const clear =
          p.x + r <= 0 || p.y + r <= 0 || p.x - r >= track.cols || p.y - r >= track.rows;
        assert.ok(clear, `${name}: ${p.kind} touches the grid`);
        assert.ok(
          p.x > -BREAKFAST.props.margin &&
            p.y > -BREAKFAST.props.margin &&
            p.x < track.cols + BREAKFAST.props.margin &&
            p.y < track.rows + BREAKFAST.props.margin,
          `${name}: too far out`,
        );
      }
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

test("how many comes from the world; a full grid gets none on the grid", () => {
  const [{ track }] = TRACKS;
  assert.equal(placeProps(track, TEST_WORLD).length, 3);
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
  assert.equal(props.length, BREAKFAST.props.offGrid);
});
