// Issue 538: there are no crumbs to see, drive through, place or generate, and a track keeps them.
import assert from "node:assert/strict";
import test from "node:test";
import { surfaceUnder } from "../../src/game/drive.js";
import { readTrackId, trackId } from "../../src/game/layers.js";
import { generateSpots } from "../../src/game/obstacles.js";
import { RULES_VERSION } from "../../src/game/rules.js";
import { liveSpots } from "../../src/game/spots.js";
import { TRACKS } from "../../src/game/tracks.js";
import { BREAKFAST } from "../../src/game/worlds.js";

const LOOP = TRACKS[1].track;
const crumbs = /** @type {const} */ ({ type: "crumbs-l", x: 0.5, y: 0.5 });
const track = { ...LOOP, spots: [crumbs] };

test("gone: crumbs are neither shown nor driven on, and are no table decoration", () => {
  assert.deepEqual(liveSpots(track), []);
  assert.deepEqual(surfaceUnder(track, crumbs.x, crumbs.y), []);
  assert.ok(!BREAKFAST.props.kinds.some((p) => String(p.kind) === "crumbs"));
});

test("same track: crumbs stay in the track and its ID", () => {
  const id = /** @type {string} */ (trackId(track, "laps"));
  const read = readTrackId(id);
  assert.ok(read.ok);
  assert.deepEqual(
    read.track.spots?.map((s) => s.type),
    ["crumbs-l"],
  );
  assert.equal(trackId(read.track, "laps"), id);
});

test("generator: obstacles hold no crumbs", () => {
  for (let seed = 0; seed < 50; seed++) {
    const spots = generateSpots(seed, LOOP, "many").spots ?? [];
    assert.ok(!spots.some((s) => s.type.startsWith("crumbs")), `seed ${seed}`);
  }
});

test("old rules: the driving changed, so the rules version did", () => {
  assert.equal(RULES_VERSION, 4);
});
