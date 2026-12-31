// Spec 38-02: gate posts and jump ramps are solid.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { createDrive } from "../../src/game/drive.js";
import { roadGateLine, roadGates, finishLine } from "../../src/game/gates.js";
import { gateShape } from "../../src/game/gate-shape.js";
import { RAMP_HALF } from "../../src/game/pieces.js";
import { OPPONENT_LEVELS, createOpponents } from "../../src/game/opponents.js";
import { createRace } from "../../src/game/race.js";
import { solidsOf } from "../../src/game/solids.js";
import { checkTrack } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";
import { BARE_GAP_LAP, GAP_ROAD_LAP, STRAIGHT_JUMP } from "../jumps.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

const car = TOY_CAR;
const COAST = { left: false, right: false, gas: false, brake: false };
const GAS = { ...COAST, gas: true };
const BRAKE = { ...COAST, brake: true };
const [EAST, SOUTH] = [Math.PI / 2, Math.PI];

/** A race past its countdown. @param {Track} track */
const raced = (track, mode = /** @type {"aToB" | "laps"} */ ("aToB")) => {
  const race = createRace({ track, mode, laps: 1, car });
  while (race.state.phase === "countdown") race.step(COAST);
  return race;
};
/** @param {ReturnType<typeof raced>} race */
const put = (race, /** @type {number} */ x, /** @type {number} */ y, heading = EAST, speed = 0) => {
  const [vx, vy] = [Math.sin(heading) * speed, -Math.cos(heading) * speed];
  Object.assign(race.state.car, { x, y, heading, speed, vx, vy });
};
/** Drive for so many steps, giving every place the car was. */
const drive = (/** @type {ReturnType<typeof raced>} */ race, controls = GAS, steps = 60) =>
  Array.from({ length: steps }, () => {
    race.step(controls);
    return { ...race.state.car };
  });
const xs = (/** @type {{ x: number }[]} */ path) => path.map((p) => p.x);
const ys = (/** @type {{ y: number }[]} */ path) => path.map((p) => p.y);

const checked = (/** @type {Track} */ track, /** @type {"aToB" | "laps"} */ mode) => {
  const check = checkTrack(track, mode);
  assert.ok(check.ok);
  return check;
};
const CHECK = checked(STRAIGHT_JUMP, "aToB");
/** The finish line of the straight jump track, across the road, and its first gate. */
const FINISH = finishLine(CHECK, "aToB");
const GATE = /** @type {NonNullable<ReturnType<typeof roadGateLine>>} */ (
  roadGateLine(CHECK, "aToB", roadGates(CHECK, "aToB")[0])
);
/** The ramps of STRAIGHT_JUMP lie in row 3: the west one in column 2, the gap in 3, then 4. */
const [WEST, GAP, FAR] = [2, 3, 4];

/** A car driving east into the lower post of the line across the road. */
const intoPost = (/** @type {typeof FINISH} */ line, /** @type {Track} */ track) => {
  const [, foot] = gateShape(line).feet.toSorted((a, b) => a.y - b.y);
  const race = raced(track);
  put(race, foot.x - 0.4, foot.y - 0.02, EAST, 1);
  return { foot, path: drive(race) };
};

test("post: a car bounces off a gate post and does not pass through", () => {
  const { foot, path } = intoPost(GATE, STRAIGHT_JUMP);
  // It never gets past the post on the post's own line.
  for (const p of path) assert.ok(Math.hypot(p.x - foot.x, p.y - foot.y) > 0.1, `${p.x},${p.y}`);
  assert.ok(path.some((p) => p.vx < 0 || Math.abs(p.y - (foot.y - 0.02)) > 0.03));
});

test("finish post: the finish line's posts are solid too", () => {
  const { foot, path } = intoPost(FINISH, STRAIGHT_JUMP);
  for (const p of path) assert.ok(Math.hypot(p.x - foot.x, p.y - foot.y) > 0.1, `${p.x},${p.y}`);
});

test("between posts: along the middle nothing happens and the race finishes", () => {
  const race = raced(STRAIGHT_JUMP);
  const path = drive(race, GAS, 600);
  assert.ok(ys(path).every((y) => y === path[0].y));
  assert.equal(race.state.phase, "finished");
});

test("no room: a cup in the middle of a gate takes its posts away, not the cup", () => {
  const cup = { type: /** @type {const} */ ("cup"), x: GATE.x, y: GATE.y };
  const track = { ...STRAIGHT_JUMP, spots: [cup] };
  const { solids } = solidsOf(track, "aToB", CHECK, car.width);
  const at = (/** @type {typeof GATE} */ line) =>
    solids.filter((s) => "post" in s && Math.abs(s.post.x - line.x) < 1e-6).length;
  assert.equal(at(GATE), 0);
  assert.equal(at(FINISH), 2);
  // Beside the cup, over the post's place, the gate counts.
  const race = raced(track);
  put(race, GATE.x - 0.5, GATE.y + 0.32, EAST, 1);
  race.state.road.next = GATE.x > FAR ? 4 : race.state.road.next;
  const before = race.state.passed.seg;
  drive(race, GAS, 60);
  assert.ok(race.state.car.x > GATE.x);
  assert.equal(race.state.passed.seg, before + 1);
});

test("ramp side: a car beside a ramp bounces off it, and one on it cannot slide off", () => {
  const race = raced(STRAIGHT_JUMP);
  put(race, WEST + 0.5, 2.9, SOUTH, 1);
  assert.ok(Math.max(...ys(drive(race, GAS))) < 3.5 - RAMP_HALF);
  put(race, WEST + 0.5, 3.5, SOUTH, 1);
  drive(race, COAST, 1);
  assert.ok(Math.max(...ys(drive(race, GAS))) < 3.5 + RAMP_HALF);
});

test("raised end: a car in the gap bounces off it", () => {
  const race = raced(STRAIGHT_JUMP);
  put(race, GAP + 0.5, 3.5, EAST, 1);
  assert.ok(Math.max(...xs(drive(race))) < FAR);
});

test("jump: at racing speed it flies and lands on the far ramp, and is not thrown back", () => {
  const race = raced(STRAIGHT_JUMP);
  put(race, WEST + 0.6, 3.5, EAST, car.topSpeed);
  const path = drive(race, GAS, 40);
  assert.ok(path.some((p) => p.air > 0));
  assert.ok(path.every((p, i) => i === 0 || p.x > path[i - 1].x));
});

test("slow: below take-off speed it drops into the gap, past the lip at any speed", () => {
  for (const share of [0.45, 0.2, 0.05]) {
    const race = raced(STRAIGHT_JUMP);
    put(race, WEST + 0.95, 3.5, EAST, car.topSpeed * share);
    const path = drive(race, COAST, 120);
    assert.equal(Math.max(...path.map((p) => p.air)), 0);
    assert.ok(
      path.every((p, i) => i === 0 || p.x >= path[i - 1].x),
      `${share}`,
    );
  }
});

test("road under: a road crossing through the gap touches nothing", () => {
  const race = raced(GAP_ROAD_LAP, "laps");
  const jump = /** @type {Track["tiles"][number]} */ (
    GAP_ROAD_LAP.tiles.find((t) => t.type === "jump")
  );
  const { solids } = solidsOf(GAP_ROAD_LAP, "laps", checked(GAP_ROAD_LAP, "laps"), car.width);
  assert.ok(solids.some((s) => !("post" in s)));
  const level = jump.rotation % 180 !== 0;
  const gap = level ? { x: jump.x + 1, y: jump.y } : { x: jump.x, y: jump.y + 1 };
  const start = level ? [gap.x + 0.5, gap.y - 0.4, SOUTH] : [gap.x - 0.4, gap.y + 0.5, EAST];
  put(race, start[0], start[1], start[2], 1);
  const path = drive(race, GAS, 40);
  const across = level ? xs(path) : ys(path);
  assert.ok(across.every((v) => Math.abs(v - across[0]) < 1e-9));
});

test("ramp in a gap: a slow car dropped beside it can drive out", () => {
  // A second jump, north to south, whose first ramp lies in the first one's gap.
  const crossing = { type: /** @type {const} */ ("jump"), x: GAP, y: 3, rotation: 0 };
  const track = { ...STRAIGHT_JUMP, tiles: [...STRAIGHT_JUMP.tiles, crossing] };
  const { solids } = solidsOf(track, "aToB", CHECK, car.width);
  const d = createDrive({ track, car, start: { x: WEST + 0.95, y: 3.5, heading: EAST }, solids });
  Object.assign(d.state, { speed: 0.6, vx: 0.6 });
  for (let i = 0; i < 30; i++) d.step(COAST);
  for (let i = 0; i < 120; i++) d.step(BRAKE);
  assert.ok(d.state.x < GAP - 0.2, `${d.state.x}`);
});

test("cup on a ramp: its sides give way when there is no room, its end and the cup stay", () => {
  const cup = (/** @type {number} */ y) => ({ type: /** @type {const} */ ("cup"), x: 2.5, y });
  const walls = (/** @type {number} */ y) =>
    solidsOf({ ...STRAIGHT_JUMP, spots: [cup(y)] }, "aToB", CHECK, car.width).solids.filter(
      (s) => !("post" in s) && s.a.x < GAP + 0.1,
    ).length;
  assert.equal(walls(3.5), 1);
  assert.equal(walls(3.75), 3);
  const race = raced({ ...STRAIGHT_JUMP, spots: [cup(3.5)] });
  put(race, WEST + 0.5, 3.05, SOUTH, 1);
  assert.ok(Math.max(...ys(drive(race, COAST, 8))) > 3.5 - RAMP_HALF);
  put(race, WEST + 0.7, 3.8, EAST, car.topSpeed);
  assert.ok(drive(race, GAS, 10).some((p) => p.air > 0));
});

test("only a car between the walls takes off", () => {
  const race = raced(STRAIGHT_JUMP);
  // Beside the ramp, over the line of its lip.
  put(race, WEST + 0.9, 3.05, EAST, car.topSpeed);
  assert.ok(drive(race, GAS, 10).every((p) => p.air === 0));
});

test("computer: every level finishes the jump tracks and the built-in loops", () => {
  const tracks = [
    { track: STRAIGHT_JUMP, mode: /** @type {const} */ ("aToB") },
    { track: GAP_ROAD_LAP, mode: /** @type {const} */ ("laps") },
    { track: BARE_GAP_LAP, mode: /** @type {const} */ ("laps") },
    ...TRACKS,
  ];
  for (const { track, mode } of tracks) {
    for (const level of OPPONENT_LEVELS) {
      const o = createOpponents({ track, mode, laps: 1, car, count: 3, level });
      o.finishAll(60 * 180);
      assert.ok(
        o.states.every((s) => s.phase === "finished"),
        `${level} ${mode} ${track.tiles.length}`,
      );
    }
  }
});

test("computer: a car held up for 3 seconds is put back as after a fall", () => {
  const race = createRace({ track: STRAIGHT_JUMP, mode: "aToB", laps: 1, car, assist: true });
  while (race.state.phase === "countdown") race.step(COAST);
  for (let i = 0; i < 179; i++) race.step(COAST);
  assert.equal(race.state.car.falling, false);
  race.step(COAST);
  assert.equal(race.state.car.falling, true);
  const player = raced(STRAIGHT_JUMP);
  drive(player, COAST, 400);
  assert.equal(player.state.car.falling, false);
});
