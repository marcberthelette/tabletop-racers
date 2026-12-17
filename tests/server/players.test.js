import assert from "node:assert/strict";
import test from "node:test";
import { readName, racerKey } from "../../src/game/names.js";
import { PIN, newId, start } from "./helpers.js";

test("claim: a new player gets their name and a token", async (t) => {
  const server = await start(t);
  const id = newId();
  const { status, body } = await server.call("PUT", `/players/${id}`, {
    body: { name: "Crunchy Toaster", pin: PIN },
  });
  assert.equal(status, 201);
  assert.equal(body.name, "Crunchy Toaster");
  assert.match(body.token, /^[A-Za-z0-9_-]{43}$/);
});

test("names from the lists: anything else is refused", async (t) => {
  const server = await start(t);
  for (const name of ["Rude Toaster", "Crunchy", "crunchy toaster", "Crunchy Toaster Teapot", 7]) {
    const { status } = await server.call("PUT", `/players/${newId()}`, {
      body: { name, pin: PIN },
    });
    assert.equal(status, 400, String(name));
  }
});

test("malformed calls are refused: a bad ID, body or JSON", async (t) => {
  const server = await start(t);
  const name = { name: "Crunchy Toaster", pin: PIN };
  assert.equal((await server.call("PUT", "/players/not-an-id", { body: name })).status, 400);
  const upper = newId().toUpperCase();
  assert.equal((await server.call("PUT", `/players/${upper}`, { body: name })).status, 400);
  assert.equal((await server.call("PUT", `/players/${newId()}`, { raw: "{" })).status, 400);
  assert.equal((await server.call("PUT", `/players/${newId()}`, { body: [1] })).status, 400);
  const extra = { name: "Crunchy Toaster", pin: PIN, email: "x" };
  assert.equal((await server.call("PUT", `/players/${newId()}`, { body: extra })).status, 400);
  assert.equal((await server.call("GET", "/nothing")).status, 404);
  assert.equal((await server.call("PATCH", `/players/${newId()}`, { body: name })).status, 405);
});

test("unique names: a name held in either order answers a free one", async (t) => {
  const server = await start(t);
  await server.claim("Crunchy Toaster");
  for (const name of ["Crunchy Toaster", "Toaster Crunchy"]) {
    const { status, body } = await server.call("PUT", `/players/${newId()}`, {
      body: { name, pin: PIN },
    });
    assert.equal(status, 409);
    assert.equal(body.error, "taken");
    assert.ok(readName(body.suggestion), body.suggestion);
    assert.notEqual(racerKey(body.suggestion), racerKey("Crunchy Toaster"));
    const free = await server.call("PUT", `/players/${newId()}`, {
      body: { name: body.suggestion, pin: PIN },
    });
    assert.equal(free.status, 201, "the suggestion is free");
  }
});

test("an existing ID needs its token: a claim without it is refused", async (t) => {
  const server = await start(t);
  const { id } = await server.claim("Crunchy Toaster");
  const again = await server.call("PUT", `/players/${id}`, { body: { name: "Fizzy Teapot" } });
  assert.equal(again.status, 401);
  const other = await server.claim("Bouncy Kettle");
  const wrong = await server.call("PUT", `/players/${id}`, {
    body: { name: "Fizzy Teapot" },
    token: other.token,
  });
  assert.equal(wrong.status, 401, "another player's token");
});

test("rename and swap with the token; the old name is free at once", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  const swap = await server.call("PUT", `/players/${me.id}`, {
    body: { name: "Toaster Crunchy" },
    token: me.token,
  });
  assert.deepEqual([swap.status, swap.body], [200, { name: "Toaster Crunchy" }]);
  const rename = await server.call("PUT", `/players/${me.id}`, {
    body: { name: "Fizzy Teapot" },
    token: me.token,
  });
  assert.deepEqual([rename.status, rename.body], [200, { name: "Fizzy Teapot" }]);
  await server.claim("Crunchy Toaster");
  const taken = await server.call("PUT", `/players/${me.id}`, {
    body: { name: "Toaster Crunchy" },
    token: me.token,
  });
  assert.equal(taken.status, 409);
  assert.ok(readName(taken.body.suggestion));
});

test("the database keeps only a hash of the token", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  const rows = server.db.prepare("SELECT * FROM tokens").all();
  assert.equal(rows.length, 1);
  assert.ok(!JSON.stringify(rows).includes(me.token));
});

test("Opt out deletes the player: the name is free, the token ends", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  const before = await server.call("DELETE", `/players/${me.id}`);
  assert.equal(before.status, 401, "not without the token");
  const out = await server.call("DELETE", `/players/${me.id}`, { token: me.token });
  assert.equal(out.status, 204);
  await server.claim("Crunchy Toaster");
  const again = await server.call("DELETE", `/players/${me.id}`, { token: me.token });
  assert.equal(again.status, 404, "a retry finds nothing: done");
  for (const table of ["tokens", "results"]) {
    const left = server.db
      .prepare(`SELECT count(*) AS n FROM ${table} WHERE player = ?`)
      .get(me.id);
    assert.equal(left?.n, 0, table);
  }
});
