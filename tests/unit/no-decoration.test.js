// Spec 39-05: the flat spoons and juice glasses are gone.
import assert from "node:assert/strict";
import test from "node:test";
import { ART_FILES } from "../../src/render/art.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { artNames } from "../art.js";

test("gone: no world has flat decoration and no theme holds or loads its art", () => {
  assert.equal("props" in BREAKFAST, false);
  for (const [folder, names] of Object.entries(ART_FILES)) {
    if (!folder.startsWith("worlds/")) continue;
    const flat = [...names, ...artNames(folder)].filter((n) => n.startsWith("prop-"));
    assert.deepEqual(flat, [], folder);
  }
});
