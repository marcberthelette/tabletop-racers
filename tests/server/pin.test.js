// The PIN hash and the pepper: scrypt with a salt per PIN and a secret file outside the repository.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkPin, createLimit, hashPin, loadPepper } from "../../server/pin.js";
import { CHEAP } from "./helpers.js";

const PEPPER = Buffer.alloc(32, 1);

test("a PIN is kept as a scrypt hash with its salt and parameters, never as typed", async () => {
  const one = await hashPin("402913", PEPPER, CHEAP);
  const two = await hashPin("402913", PEPPER, CHEAP);
  assert.match(one, /^scrypt\$1024\$8\$1\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
  assert.ok(!one.includes("402913"));
  assert.notEqual(one, two, "a salt per PIN");
  assert.equal(await checkPin("402913", one, PEPPER), true);
  assert.equal(await checkPin("402914", one, PEPPER), false);
  assert.equal(await checkPin("402913", one, Buffer.alloc(32, 2)), false, "the pepper counts");
  assert.equal(await checkPin("402913", "not a hash", PEPPER), false);
});

test("the default cost is scrypt's recommended one for logins", async () => {
  assert.match(await hashPin("402913", PEPPER), /^scrypt\$16384\$8\$1\$/);
});

test("the pepper is made once, readable by the server's user only, and kept", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "racers-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const first = loadPepper(dir, false);
  assert.equal(first.length, 32);
  const file = join(dir, "pepper");
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.deepEqual(loadPepper(dir, true), first, "read again, never written over");
  assert.deepEqual(readFileSync(file), first);
});

test("a lost pepper with PINs in the database stops the server instead of making a new one", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "racers-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.throws(() => loadPepper(dir, true), /pepper/);
  assert.ok(!existsSync(join(dir, "pepper")));
  writeFileSync(join(dir, "pepper"), "short", { mode: 0o600 });
  assert.throws(() => loadPepper(dir, true), /pepper/, "a damaged one too");
});

test("at most so many hashes run at once; the rest wait their turn", async () => {
  const limit = createLimit(2);
  let running = 0;
  let most = 0;
  const job = () =>
    limit(async () => {
      running++;
      most = Math.max(most, running);
      await new Promise((done) => setTimeout(done, 5));
      running--;
      return running;
    });
  await Promise.all([job(), job(), job(), job(), job()]);
  assert.equal(most, 2);
});
