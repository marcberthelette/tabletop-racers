import assert from "node:assert/strict";
import test from "node:test";
import { driveControl, readControls } from "../../src/input/controls.js";

/** Controls with no on-screen buttons: only keys. */
const keysOnly = () => readControls({ querySelectorAll: () => [] });

test("keys are matched by position: WASD, the arrows, Z and X", () => {
  const map = {
    KeyW: "gas",
    ArrowUp: "gas",
    KeyZ: "gas",
    KeyS: "brake",
    ArrowDown: "brake",
    KeyX: "brake",
    KeyA: "left",
    ArrowLeft: "left",
    KeyD: "right",
    ArrowRight: "right",
  };
  for (const [code, control] of Object.entries(map))
    assert.equal(driveControl(code), control, code);
  for (const code of ["KeyQ", "Space", "Enter", "Escape", "KeyP", "Tab"]) {
    assert.equal(driveControl(code), undefined, code);
  }
});

test("any layout: the key in the W position drives whatever letter it shows", () => {
  // A French keyboard prints "z" on the key in the W position; the code stays KeyW.
  const { controls, keyDown } = keysOnly();
  assert.equal(keyDown({ code: "KeyW", key: "z" }), true);
  assert.equal(controls.gas, true);
});

test("a control is held while any key holds it, and let go with the last", () => {
  const { controls, keyDown, keyUp } = keysOnly();
  keyDown({ code: "KeyW" });
  keyDown({ code: "ArrowUp" });
  keyUp({ code: "KeyW" });
  assert.equal(controls.gas, true);
  keyUp({ code: "ArrowUp" });
  assert.equal(controls.gas, false);
});

test("a key that drives nothing is not taken", () => {
  const { controls, keyDown, keyUp } = keysOnly();
  assert.equal(keyDown({ code: "KeyQ" }), false);
  assert.equal(keyUp({ code: "KeyQ" }), false);
  assert.deepEqual(controls, { left: false, right: false, gas: false, brake: false });
});

test("releasing every key leaves no control held", () => {
  const { controls, keyDown, releaseKeys } = keysOnly();
  for (const code of ["KeyW", "KeyA", "KeyS", "KeyD"]) keyDown({ code });
  releaseKeys();
  assert.deepEqual(controls, { left: false, right: false, gas: false, brake: false });
});
