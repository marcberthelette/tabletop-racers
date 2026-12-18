// The pure parts of the abuse limits: which IP counts as one, and counting inside a time span.
import assert from "node:assert/strict";
import test from "node:test";
import { createWindow, ipKeys } from "../../server/abuse.js";

test("an IPv4 address counts as itself for calls and for new players", () => {
  assert.deepEqual(ipKeys("203.0.113.9"), { calls: "203.0.113.9", players: "203.0.113.9" });
});

test("an IPv6 address counts by its /64 for calls and by its /48 for new players", () => {
  const a = ipKeys("2001:db8:abcd:12:aaaa:bbbb:cccc:dddd");
  assert.equal(a.calls, "2001:db8:abcd:12::/64");
  assert.equal(a.players, "2001:db8:abcd::/48");
  // Another address in the same /64 is the same, written short or long, any case.
  assert.equal(ipKeys("2001:DB8:abcd:0012:1::1").calls, a.calls);
  // Another /64 in the same /48: separate for calls, one for new players.
  const b = ipKeys("2001:db8:abcd:13::7");
  assert.notEqual(b.calls, a.calls);
  assert.equal(b.players, a.players);
  assert.equal(ipKeys("2001:db8:abce::1").players !== a.players, true);
  assert.equal(ipKeys("::1").calls, "0:0:0:0::/64");
});

test("an IPv4-mapped IPv6 address is the IPv4 address", () => {
  assert.deepEqual(ipKeys("::ffff:203.0.113.9"), ipKeys("203.0.113.9"));
});

test("anything that is not an address is one shared key, never an error", () => {
  for (const text of ["", "not an ip", "1.2.3", "999.1.1.1", "2001:db8::g", undefined]) {
    assert.deepEqual(ipKeys(text), { calls: "unknown", players: "unknown" }, String(text));
  }
});

test("a window allows so many in its span, and a hit past it is refused and not counted", () => {
  const window = createWindow(3, 1000);
  for (let i = 0; i < 3; i++) assert.equal(window.hit("a", i), true);
  assert.equal(window.hit("a", 500), false);
  assert.equal(window.hit("b", 500), true, "another key is not held back");
  assert.equal(window.hit("a", 1000), true, "the first one has left the window");
  assert.equal(window.hit("a", 1000), false);
});

test("peek asks without counting, and sweep forgets keys with nothing in the window", () => {
  const window = createWindow(1, 1000);
  assert.equal(window.peek("a", 0), true);
  assert.equal(window.peek("a", 0), true);
  assert.equal(window.hit("a", 0), true);
  assert.equal(window.peek("a", 10), false);
  assert.equal(window.size(), 1);
  window.sweep(999);
  assert.equal(window.size(), 1);
  window.sweep(1000);
  assert.equal(window.size(), 0);
});
