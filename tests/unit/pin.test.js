import assert from "node:assert/strict";
import test from "node:test";
import { isPin, isStrongPin } from "../../src/game/pin.js";

test("a PIN is 6 digits, nothing else", () => {
  assert.ok(isPin("402913"));
  for (const pin of ["40291", "4029134", "40291a", " 402913", "４０２９１３", 402913, null]) {
    assert.ok(!isPin(pin), String(pin));
  }
});

test("weak PINs are refused: one digit repeated and straight runs", () => {
  for (const pin of [
    "000000",
    "111111",
    "999999",
    "123456",
    "012345",
    "456789",
    "987654",
    "543210",
  ]) {
    assert.ok(!isStrongPin(pin), pin);
  }
  for (const pin of ["402913", "123457", "112233", "135790", "000001"]) {
    assert.ok(isStrongPin(pin), pin);
  }
  assert.ok(!isStrongPin("12345"), "not a PIN at all");
});
