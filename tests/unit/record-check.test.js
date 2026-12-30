// When the track record is asked (spec 19-02).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRecordCheck } from "../../src/record-check.js";

const board = (time) => ({ ok: true, top: [{ name: "Fizzy Waffle", time }] });
const settle = () => new Promise((resolve) => setImmediate(resolve));

function make(t, answers) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const asked = [];
  const shown = [];
  let syncing = true;
  let guest = false;
  const check = createRecordCheck({
    syncing: () => syncing,
    guest: () => guest,
    ask: async (code, laps) => {
      asked.push(`${code} ${laps}`);
      return answers.shift() ?? { ok: false, reason: "unavailable" };
    },
    show: (line) => shown.push(line),
  });
  const wait = async (ms = 1000) => {
    await settle();
    t.mock.timers.tick(ms);
    await settle();
  };
  return {
    check,
    asked,
    shown,
    wait,
    off: () => (syncing = false),
    asGuest: () => ((syncing = false), (guest = true)),
  };
}

test("asked once the choice has stayed a second, then kept for the visit", async (t) => {
  const { check, asked, shown, wait } = make(t, [board(3600), board(3000)]);
  check.choose("A", 3);
  await wait(900);
  check.choose("A", 3);
  assert.deepEqual(asked, []);
  await wait(100);
  assert.deepEqual(asked, ["A 3"]);
  assert.equal(shown.at(-1).time, "1:00.00");
  check.choose("A", 4);
  await wait();
  check.choose("A", 3);
  assert.equal(shown.at(-1).time, "1:00.00");
  await wait();
  assert.deepEqual(asked, ["A 3", "A 4"]);
});

test("without Sync nothing is asked", async (t) => {
  const { check, asked, shown, wait, off } = make(t, []);
  off();
  check.choose("A", 3);
  await wait();
  assert.deepEqual(asked, []);
  assert.deepEqual(shown.at(-1), { time: "–", holder: "Turn Sync on" });
});

test("a guest has no Sync switch, so is told to log in", async (t) => {
  const { check, asked, shown, wait, asGuest } = make(t, []);
  asGuest();
  check.choose("A", 3);
  await wait();
  assert.deepEqual(asked, []);
  assert.deepEqual(shown.at(-1), { time: "–", holder: "Log in to see it" });
});

test("leaving cancels the wait; a late answer for an earlier choice is dropped", async (t) => {
  const { check, asked, shown, wait } = make(t, [board(3600), board(1200)]);
  check.choose("A", 3);
  await wait(500);
  check.cancel();
  await wait();
  assert.deepEqual(asked, []);
  check.choose("A", 3);
  t.mock.timers.tick(1000);
  check.choose("B", 3);
  await settle();
  assert.equal(shown.at(-1).time, "–");
  await wait();
  assert.equal(shown.at(-1).time, "0:20.00");
});

test("a failed request is not kept", async (t) => {
  const { check, asked, wait } = make(t, [{ ok: false, reason: "unavailable" }, board(60)]);
  check.choose("A", 3);
  await wait();
  check.cancel();
  check.choose("A", 3);
  await wait();
  assert.equal(asked.length, 2);
});

test("after the player's own race it waits for the upload and keeps nothing", async (t) => {
  const { check, asked, shown, wait } = make(t, [board(3600), board(3000), board(3000)]);
  check.choose("A", 3);
  await wait();
  check.cancel();
  let sent = () => {};
  check.raced("A", new Promise((resolve) => (sent = () => resolve(undefined))));
  check.choose("A", 3);
  await wait();
  assert.equal(asked.length, 1);
  sent();
  await settle();
  assert.equal(shown.at(-1).time, "0:50.00");
  check.cancel();
  check.choose("A", 3);
  await wait();
  assert.equal(asked.length, 3);
});

test("drop forgets every lap count of a track", async (t) => {
  const { check, asked, wait } = make(t, [{ ok: false, reason: "none" }, board(60)]);
  check.choose("A", 3);
  await wait();
  check.cancel();
  check.drop("A");
  check.choose("A", 3);
  await wait();
  assert.equal(asked.length, 2);
});
