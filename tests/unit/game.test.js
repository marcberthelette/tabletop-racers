import assert from "node:assert/strict";
import test from "node:test";
import { createGame } from "../../src/game/game.js";
import { PLAYER_SPEED, TARGET_COUNT, WORLD } from "../../src/game/world.js";

const DT = 1 / 60;

test("a new game has a centred player, no score and its targets inside the field", () => {
  const { state } = createGame(1);
  assert.deepEqual(state.player, { x: WORLD.width / 2, y: WORLD.height / 2 });
  assert.equal(state.score, 0);
  assert.equal(state.targets.length, TARGET_COUNT);
  for (const { x, y } of state.targets) {
    assert.ok(x > 0 && x < WORLD.width && y > 0 && y < WORLD.height);
  }
});

test("with no pointer the player stays put", () => {
  const game = createGame(1);
  game.step({ pointer: null }, DT);
  assert.deepEqual(game.state.player, { x: WORLD.width / 2, y: WORLD.height / 2 });
  assert.equal(game.state.tick, 1);
});

test("the player walks towards the pointer at its speed, and stops on it", () => {
  const game = createGame(1);
  const pointer = { x: WORLD.width / 2 + 1, y: WORLD.height / 2 };
  game.step({ pointer }, DT);
  assert.ok(Math.abs(game.state.player.x - (WORLD.width / 2 + PLAYER_SPEED * DT)) < 1e-9);
  for (let i = 0; i < 60; i++) game.step({ pointer }, DT);
  assert.deepEqual(game.state.player, pointer);
});

test("reaching a target scores and puts the target somewhere new", () => {
  const game = createGame(1);
  const target = { ...game.state.targets[0] };
  for (let i = 0; i < 600 && game.state.score === 0; i++) game.step({ pointer: target }, DT);
  assert.equal(game.state.score, 1);
  assert.notDeepEqual(game.state.targets[0], target);
  assert.equal(game.state.targets.length, TARGET_COUNT);
});

test("the same seed and inputs always give the same game", () => {
  const play = (seed) => {
    const game = createGame(seed);
    for (let i = 0; i < 300; i++) {
      game.step({ pointer: { x: (i * 7) % WORLD.width, y: (i * 3) % WORLD.height } }, DT);
    }
    return JSON.stringify(game.state);
  };
  assert.equal(play(7), play(7));
  assert.notEqual(play(7), play(8));
});
