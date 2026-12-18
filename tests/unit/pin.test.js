import assert from "node:assert/strict";
import test from "node:test";
import { isPin, isStrongPin, newPin } from "../../src/game/pin.js";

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

test("New account: Create waits for two matching, strong PINs, and says why not", () => {
  assert.deepEqual(newPin("402913", "402913"), { ok: true, message: "" });
  // Typing: nothing is said until there is something to say.
  assert.deepEqual(newPin("402913", ""), { ok: false, message: "" });
  assert.deepEqual(newPin("4029", "4029"), { ok: false, message: "" });
  assert.deepEqual(newPin("402913", "4029"), { ok: false, message: "" });
  // The mismatch shows once the second field has 6 digits.
  assert.deepEqual(newPin("402913", "402914"), {
    ok: false,
    message: "The two PINs do not match",
  });
  // A repeat or a run is refused, even when both fields match.
  for (const pin of ["000000", "123456", "987654"]) {
    const answer = newPin(pin, pin);
    assert.equal(answer.ok, false, pin);
    assert.match(answer.message, /too easy/);
  }
});
