// The one track every builder screen edits (spec 34-04), and changing its table's size.
import assert from "node:assert/strict";
import { test } from "node:test";
import { changeSize, emptyTrack, place, resize, sameEdit } from "../../src/game/builder.js";
import { tableSize } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { createEdit } from "../../src/ui/edit.js";

const start = () => place(emptyTrack(), 2, 2, "startFinish");

test("a new track has nothing unsaved, whatever its size", () => {
  const edit = createEdit();
  edit.open(null, "large");
  assert.equal(tableSize(edit.current().track), "large");
  assert.equal(edit.current().unsaved, false);
  edit.apply(resize(edit.current().track, "small"));
  assert.equal(edit.current().unsaved, false);
});

test("a step can be taken back and made again, and each is told", () => {
  const edit = createEdit();
  let told = 0;
  edit.onChange(() => told++);
  edit.open(null, "medium");
  edit.apply(start());
  assert.equal(edit.current().unsaved, true);
  assert.equal(edit.current().canUndo, true);
  edit.undo();
  assert.equal(edit.current().track.tiles.length, 0);
  edit.redo();
  assert.equal(edit.current().track.tiles.length, 1);
  assert.equal(told, 4);
});

test("a saved track changed in size only is unsaved, and saving settles it", () => {
  const edit = createEdit();
  edit.open({ id: "a", name: "A", mode: "laps", track: start() });
  assert.equal(edit.current().unsaved, false);
  edit.apply(changeSize(edit.current().track, "large"));
  assert.equal(edit.current().unsaved, true);
  edit.wasSaved("a", "A");
  assert.equal(edit.current().unsaved, false);
});

test("a built-in track's smaller grid opens on Medium, with nothing unsaved for a saved one", () => {
  const edit = createEdit();
  edit.open({ id: "a", name: "A", mode: "laps", track: SHORT_LOOP });
  assert.equal(tableSize(edit.current().track), "medium");
  assert.equal(edit.current().unsaved, false);
});

test("Generate's tiles and obstacles are known as long as they are not changed", () => {
  const edit = createEdit();
  edit.open(null, "medium");
  assert.equal(edit.untouched.tiles(), true);
  edit.apply(start(), "laps", { generated: true });
  assert.equal(edit.untouched.tiles(), true);
  edit.apply(place(edit.current().track, 4, 4, "straight"));
  assert.equal(edit.untouched.tiles(), false);
});

test("going back to the saved size puts the pieces where they were saved", () => {
  const saved = place(emptyTrack(), 0, 0, "startFinish");
  const small = changeSize(saved, "small", saved);
  const back = changeSize(small, "medium", saved);
  assert.equal(sameEdit(back, saved), true);
});

test("a size the pieces do not fit is refused", () => {
  const wide = place(place(emptyTrack(), 0, 0, "straight"), 9, 0, "straight");
  assert.equal(changeSize(wide, "small"), null);
});
