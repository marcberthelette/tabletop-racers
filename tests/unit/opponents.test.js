// Spec 16-01: the computer's cars.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack } from "../../src/game/builder.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { onRoad, startPose } from "../../src/game/drive.js";
import { generateLap } from "../../src/game/generate.js";
import { createRecorder } from "../../src/game/ghost.js";
import {
  MAX_OPPONENTS,
  OPPONENT_LEVELS,
  createOpponents,
  finishPlace,
} from "../../src/game/opponents.js";
import { COUNTDOWN, createRace } from "../../src/game/race.js";
import { checkTrack } from "../../src/game/track.js";
import { A_TO_B, SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { autopilot } from "../autopilot.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
/** @typedef {import("../../src/game/track.js").Mode} Mode */
/** @typedef {(typeof OPPONENT_LEVELS)[number]} Level */

const NONE = { left: false, right: false, gas: false, brake: false };
/** The built-in tracks and 25 generated ones, plus the two smallest shapes a track can take. */
const EVERY = [
  ...TRACKS.map((t) => ({ name: t.name, track: t.track, mode: t.mode })),
  ...Array.from({ length: 25 }, (_, i) => ({
    name: `seed ${i + 1}`,
    track: generateLap(i + 1, emptyTrack(), { road: "skinny" }),
    mode: /** @type {Mode} */ ("laps"),
  })),
  ...[90, 120, 146].map((seed) => ({
    name: `seed ${seed}`,
    track: generateLap(seed, emptyTrack(), { road: "skinny" }),
    mode: /** @type {Mode} */ ("laps"),
  })),
  { name: "tight loop", track: tight("laps"), mode: /** @type {Mode} */ ("laps") },
  { name: "tight A to B", track: tight("aToB"), mode: /** @type {Mode} */ ("aToB") },
];

/** A 2 by 3 loop of four curves, or an S of bends from a start to a finish. @param {Mode} mode */
function tight(mode) {
  /** @type {(x: number, y: number, type: any, rotation: any) => any} */
  const t = (x, y, type, rotation) => ({ x, y, type, rotation });
  const tiles =
    mode === "laps"
      ? [
          t(0, 0, "curve", 0),
          t(1, 0, "curve", 90),
          t(1, 1, "startFinish", 0),
          t(1, 2, "curve", 180),
          t(0, 2, "curve", 270),
          t(0, 1, "straight", 0),
        ]
      : [
          t(0, 0, "start", 180),
          t(0, 1, "curve", 270),
          t(1, 1, "curve", 180),
          t(1, 0, "curve", 0),
          t(2, 0, "curve", 90),
          t(2, 1, "finish", 180),
        ];
  return { cols: 3, rows: 3, tiles };
}

/** @param {Partial<Parameters<typeof createOpponents>[0]>} [change] */
const make = (change = {}) =>
  createOpponents({
    track: SHORT_LOOP,
    mode: "laps",
    laps: 3,
    car: TOY_CAR,
    count: 1,
    level: "medium",
    ...change,
  });

/** @param {ReturnType<typeof createOpponents>} o @param {number} steps */
const run = (o, steps) => {
  for (let i = 0; i < steps; i++) o.step();
};
/** Step until every opponent finishes, watching each. @param {ReturnType<typeof createOpponents>} o @param {Track} track */
function toTheEnd(o, track) {
  const falls = o.states.map(() => 0);
  const stopped = o.states.map(() => 0);
  const off = o.states.map(() => 0);
  const worst = { stopped: 0, off: 0 };
  const falling = o.states.map(() => false);
  for (let i = 0; i < 60 * 300 && o.states.some((s) => s.phase !== "finished"); i++) {
    o.step();
    o.states.forEach((s, n) => {
      if (s.phase !== "racing") return;
      const { car } = s;
      if (car.falling && !falling[n]) falls[n] += 1;
      falling[n] = car.falling;
      stopped[n] = !car.falling && Math.abs(car.speed) < 0.1 && s.time > 60 ? stopped[n] + 1 : 0;
      off[n] = !car.falling && !onRoad(track, car.x, car.y) ? off[n] + 1 : 0;
      worst.stopped = Math.max(worst.stopped, stopped[n]);
      worst.off = Math.max(worst.off, off[n]);
    });
  }
  return { falls, ...worst };
}

test("the levels, and at most three", () => {
  assert.deepEqual(OPPONENT_LEVELS, ["easy", "medium", "hard"]);
  assert.equal(MAX_OPPONENTS, 3);
});

test("bad arguments throw, and so does a track that cannot be raced, at any count", () => {
  for (const count of [-1, 4, 1.5]) assert.throws(() => make({ count }));
  assert.throws(() => make({ level: /** @type {any} */ ("expert") }));
  assert.throws(() => make({ track: emptyTrack(), count: 0 }));
  assert.throws(() => make({ mode: "aToB" }));
});

test("same physics: a player's race given the opponent's controls goes exactly where it does", () => {
  const o = make({ level: "hard" });
  const player = createRace({ track: SHORT_LOOP, mode: "laps", laps: 3, car: TOY_CAR });
  const { x, y } = o.states[0].car;
  Object.assign(player.state.car, { x, y });
  for (let i = 0; i < 1500; i++) {
    o.step();
    player.step(o.controls[0]);
    assert.deepEqual(player.state.car, o.states[0].car, `step ${i}`);
  }
});

test("the player is untouched: the same run with 0, 1 and 3 opponents beside it", () => {
  const recorded = (/** @type {number} */ count) => {
    const player = createRace({ track: SHORT_LOOP, mode: "laps", laps: 1, car: TOY_CAR });
    const o = make({ laps: 1, count });
    const recorder = createRecorder();
    while (player.state.phase !== "finished") {
      o.step();
      player.step(player.state.phase === "countdown" ? NONE : autopilot(player));
      recorder.record(player.state);
    }
    const { time, lap, next, lapTimes } = player.state;
    return { time, lap, next, lapTimes, samples: recorder.samples(time) };
  };
  assert.deepEqual(recorded(1), recorded(0));
  assert.deepEqual(recorded(3), recorded(0));
});

test("every level finishes 3 laps of every track, with at most one fall and no long stop", () => {
  for (const { name, track, mode } of EVERY) {
    for (const level of OPPONENT_LEVELS) {
      const o = make({ track, mode, level, count: 3 });
      const seen = toTheEnd(o, track);
      const where = `${name}, ${level}`;
      assert.ok(
        o.states.every((s) => s.phase === "finished"),
        `${where}: finished`,
      );
      assert.ok(Math.max(...seen.falls) <= 1, `${where}: falls ${seen.falls}`);
      assert.ok(seen.stopped <= 180, `${where}: stood ${seen.stopped} steps`);
      assert.ok(seen.off < 180, `${where}: off the road ${seen.off} steps`);
    }
  }
});

test("levels are ordered: each lap time at least 8% under the level below", () => {
  for (const { name, track, mode } of EVERY) {
    const [easy, medium, hard] = OPPONENT_LEVELS.map((level) => {
      const o = make({ track, mode, laps: 1, level });
      toTheEnd(o, track);
      return o.states[0].time;
    });
    assert.ok(easy >= medium * 1.08, `${name}: easy ${easy}, medium ${medium}`);
    assert.ok(medium >= hard * 1.08, `${name}: medium ${medium}, hard ${hard}`);
  }
});

test("repeatable: the same race gives the same opponents, step for step", () => {
  const [a, b] = [make({ count: 3 }), make({ count: 3 })];
  for (let i = 0; i < 1200; i++) {
    a.step();
    b.step();
    assert.deepEqual(a.states, b.states);
  }
});

test("they vary: 10 seconds in, no two of one level are in the same place", () => {
  for (const level of OPPONENT_LEVELS) {
    const o = make({ count: 3, level });
    run(o, COUNTDOWN + 600);
    const places = o.states.map((s) => `${s.car.x.toFixed(2)},${s.car.y.toFixed(2)}`);
    assert.equal(new Set(places).size, 3, level);
  }
});

test("start: on the road, none ahead of the player, none moved when the countdown ends", () => {
  for (const [track, mode] of /** @type {const} */ ([
    [SHORT_LOOP, "laps"],
    [A_TO_B, "aToB"],
  ])) {
    const o = make({ track, mode, count: 3 });
    const pose = startPose(track, mode);
    const before = o.states.map((s) => [s.car.x, s.car.y]);
    for (const [x, y] of before) {
      assert.ok(onRoad(track, x, y), `${mode}: on the road`);
      const ahead = (x - pose.x) * Math.sin(pose.heading) - (y - pose.y) * Math.cos(pose.heading);
      assert.ok(ahead <= 0, `${mode}: ${ahead} ahead`);
    }
    run(o, COUNTDOWN);
    assert.deepEqual(
      o.states.map((s) => [s.car.x, s.car.y]),
      before,
    );
    assert.deepEqual(o.controls, [NONE, NONE, NONE]);
    assert.ok(checkTrack(track, mode).ok);
  }
});

test("a finished opponent stays put with nothing pressed", () => {
  const o = make({ laps: 1 });
  toTheEnd(o, SHORT_LOOP);
  const { x, y } = o.states[0].car;
  run(o, 60);
  assert.deepEqual([o.states[0].car.x, o.states[0].car.y], [x, y]);
  assert.deepEqual(o.controls[0], NONE);
});

test("falls and laps are the player's: it spins, comes back and keeps its count", () => {
  const o = make();
  run(o, COUNTDOWN + 400);
  const [state] = o.states;
  const { next, lap, last } = state;
  assert.ok(last > 0, "a gate passed");
  state.car.x = -0.5;
  run(o, 1);
  assert.equal(state.car.falling, true);
  run(o, 30);
  assert.ok(state.car.scale < 1);
  run(o, 60);
  assert.deepEqual([state.car.falling, state.car.scale], [false, 1]);
  assert.deepEqual([state.next, state.lap], [next, lap]);
  // Back just past the last gate counted.
  const tile = /** @type {any} */ (checkTrack(SHORT_LOOP, "laps")).path[last];
  assert.deepEqual([Math.floor(state.car.x), Math.floor(state.car.y)], [tile.x, tile.y]);
});

test("place: 1 plus those that finished strictly before; a tie goes to the player", () => {
  const states = [
    { phase: "finished", time: 900 },
    { phase: "finished", time: 1000 },
    { phase: "racing", time: 500 },
  ];
  assert.equal(finishPlace(1000, states), 2);
});

test("nothing at count 0", () => {
  const o = make({ count: 0 });
  o.step();
  assert.deepEqual([o.states, o.controls, finishPlace(1, o.states)], [[], [], 1]);
});
