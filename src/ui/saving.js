// Saving the track in edit: the Save card with its name boxes, publishing's use of that card, and
// the waypoint removals of a published track (specs 19-04, 20-04, 20-06 and 21-08).
import { nameKey, resurfaced, sameEdit, saveCase } from "../game/builder.js";
import { isWaypoint, trackId, waypointsOf, writeLayers } from "../game/layers.js";
import { BREAKFAST_NAMES, joinName, readTrackName } from "../game/track-names.js";
import { tableSize } from "../game/track.js";
import { onTap as onButton } from "../input/tap.js";
import { ask, tell } from "./dialog.js";
import { onTable } from "./edit.js";

/** What the player reads when a save is refused. */
const REFUSED = {
  name: "Pick the words from the boxes",
  taken: "That name is taken",
  full: "The list is full: delete a track to save another",
  newer: "Saved by a newer version: reload",
  failed: "Could not save on this phone",
};

export const NOT_AUTHOR = "Only its author can change these waypoints";
export const NOT_ADDED = "A removed waypoint cannot be added back";
export const NOT_SAVED = "Not saved: try again later";
export const SYNC_OFF = "Turn Sync on to change waypoints";
const CLEARS = "Your best times for this track will be cleared";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @param {{
 *   edit: ReturnType<typeof import("./edit.js").createEdit>,
 *   tracks: ReturnType<typeof import("../storage.js").createTracks>,
 *   publishing: ReturnType<typeof import("./publishing.js").createPublishing>,
 *   removeWaypoints: (code: string, layers: string) => Promise<{ accepted: boolean, problem: string | null }>,
 *   syncing: () => boolean,
 *   bestText: (code: string, mode: import("../game/track.js").Mode) => string | null,
 *   hasTimes: (code: string, mode: import("../game/track.js").Mode) => boolean,
 *   isPublished: (code: string) => boolean,
 *   onSaved: (id: string) => void,
 *   onCleared: () => void,
 *   random: () => number,
 *   note: (text: string) => void,
 *   shut: (on: boolean) => void,
 * }} options `note` says a line on the screen that is up; `shut` takes the builder's screens out
 *   of reach while a card is over them
 */
export function createSaving({
  edit,
  tracks,
  publishing,
  removeWaypoints,
  syncing,
  bestText,
  hasTimes,
  isPublished,
  onSaved,
  onCleared,
  random,
  note,
  shut,
}) {
  const picker = /** @type {HTMLSelectElement[]} */ (
    ["name-prefix1", "name-prefix2", "name-noun", "name-postfix"].map(byId)
  );
  const [prefix1, prefix2, noun, postfix] = picker;
  const saveTitle = byId("save-title");
  const saveLead = byId("save-lead");
  const nameLine = byId("name-line");
  const confirmButton = byId("save-confirm");
  const newButton = byId("save-new");
  const saveMessage = byId("save-message");
  const namePicker = byId("name-picker");
  const randomButton = byId("name-random");

  /** The saved track in edit as stored, or undefined. */
  const stored = () => {
    const id = edit.current().savedId;
    return id === undefined ? undefined : tracks.list().tracks.find((t) => t.id === id);
  };

  /** The saved track is its published layout, and so is the one in edit: only removals go. */
  const publishedSame = () => {
    const mine = stored();
    const { track, mode } = edit.current();
    return mine?.pub && mine.code === mine.pub && trackId(track, mode) === mine.pub ? mine : null;
  };

  /**
   * Whose the published track in edit is, asked now when the phone does not know. Undefined once
   * another track is in edit.
   */
  const author = async () => {
    const at = /** @type {string} */ (edit.current().savedId);
    const known = publishing.yours(at);
    if (known !== null) return known;
    if (!syncing()) return null;
    await publishing.askOwner(at);
    return edit.current().savedId === at ? publishing.yours(at) : undefined;
  };

  /** A removal is on its way, so a second Save does nothing. */
  let removing = false;
  /** Save a change of waypoints to the published layout: removals only, for everyone. */
  async function savePublished() {
    const mine = publishedSame();
    if (!mine || removing) return;
    removing = true;
    try {
      const { mode } = edit.current();
      let { track } = edit.current();
      // A tile placed again does not bring its waypoint back.
      const gone = new Set(
        mine.track.tiles.filter((t) => !isWaypoint(t)).map((t) => `${t.x},${t.y}`),
      );
      if (track.tiles.some((t) => isWaypoint(t) && gone.has(`${t.x},${t.y}`))) {
        const tiles = track.tiles.map((t) =>
          gone.has(`${t.x},${t.y}`) ? { ...t, skip: true } : t,
        );
        track = { ...track, tiles };
        // The builder's own correction is no step, and nothing before it can come back.
        edit.reset(track);
        note(NOT_ADDED);
      }
      if (sameEdit(mine.track, track)) return;
      const at = mine.id;
      const yours = await author();
      if (yours === undefined) return;
      if (yours === false) {
        edit.reset(onTable(mine.track));
        return note(NOT_AUTHOR);
      }
      if (!syncing()) return note(SYNC_OFF);
      if (yours === null) return note(NOT_SAVED);
      const question = "Remove these waypoints for everyone? This cannot be undone";
      if (!(await ask(question, "Remove", "Cancel"))) return;
      const sent = edit.edits();
      const layers = waypointsOf(writeLayers(edit.current().track, mode) ?? "");
      const { accepted, problem } = await removeWaypoints(/** @type {string} */ (mine.pub), layers);
      // A late answer for another track leaves this one alone.
      if (edit.current().savedId !== at) return;
      const now = stored();
      const changedSince = edit.edits() !== sent;
      if (now) edit.setSaved(now);
      // Removed for everyone is for good: no step before it may bring a waypoint back.
      if (accepted) edit.clearHistory();
      // The track takes what the phone now holds, unless it was edited meanwhile.
      if (now && !changedSince && (problem === null || !sameEdit(now.track, mine.track))) {
        edit.reset(onTable(now.track));
      }
      note(problem ?? "Waypoints removed");
    } finally {
      removing = false;
    }
  }

  /**
   * Ask before a save that removes the best times of the layout in edit. Null to save nothing,
   * else whether the player was warned.
   */
  const warned = async () => {
    const { track, mode } = edit.current();
    const code = trackId(track, mode);
    const timed = code === null ? null : tracks.timesLayers(code);
    if (timed === null || timed === waypointsOf(writeLayers(track, mode) ?? "")) return false;
    return (await ask(CLEARS, "Save", "Cancel")) ? true : null;
  };

  // The four boxes of a name: one or two words before the noun, the noun, and an optional last
  // word. Optional boxes start on a dash, for none.
  /** @param {HTMLSelectElement} box @param {readonly string[]} words @param {string} none what an optional box reads while empty */
  const fill = (box, words, none) => {
    if (none) box.append(new Option(none, ""));
    for (const word of words) box.append(new Option(word, word));
  };
  fill(prefix1, BREAKFAST_NAMES.prefixes, "");
  fill(prefix2, BREAKFAST_NAMES.prefixes, "+ Word");
  fill(noun, BREAKFAST_NAMES.nouns, "");
  fill(postfix, BREAKFAST_NAMES.postfixes, "+ Ending");
  /** The name the boxes show. */
  const picked = () =>
    joinName({
      prefixes: [prefix1.value, prefix2.value].filter((w) => w !== ""),
      noun: noun.value,
      postfix: postfix.value === "" ? null : postfix.value,
    });
  const showPicked = () => (nameLine.textContent = picked());
  /** Set the boxes to a name; one that does not read gets a random free name. @param {string} text */
  const setPicker = (text) => {
    const parts = readTrackName(text) ?? readTrackName(tracks.freeName(random));
    if (!parts) return;
    prefix1.value = parts.prefixes[0];
    prefix2.value = parts.prefixes[1] ?? "";
    noun.value = parts.noun;
    postfix.value = parts.postfix ?? "";
    showPicked();
  };
  for (const box of picker) box.addEventListener("change", showPicked);
  onButton(randomButton, () => {
    if (document.body.dataset.dialog === "save") setPicker(tracks.freeName(random));
  });

  // Saving. A track that already exists is said at once, before any name is asked.
  /** @param {string} name @param {string} code */
  const exists = (name, code) => {
    const { track, mode } = edit.current();
    return tell(
      `This track already exists: ${name} · ${bestText(code, mode) ?? "no best time yet"}` +
        (waypointsOf(writeLayers(track, mode) ?? "") ? " · your waypoints are not kept" : ""),
    );
  };
  /** What the card does when open for a publish or rename, instead of saving. @type {{ done: (name: string) => Promise<import("./publishing.js").Named>, resolve: (text: string | null) => void, sending: boolean } | null} */
  let naming = null;
  /** The save drops the link to the published layout: another author's changed track. */
  let dropPub = false;
  /** Whether the card asks for a name; a published one is never typed over. @param {boolean} on */
  const boxes = (on) => {
    for (const el of [namePicker, nameLine, randomButton]) el.hidden = !on;
  };
  const show = () => {
    shut(true);
    document.body.dataset.dialog = "save";
  };
  /** Save was tapped. */
  function open() {
    const { savedId: id, track, mode } = edit.current();
    const same = tracks.existing(id, mode, track);
    if (same) {
      void exists(same.name, same.code);
      return;
    }
    const mine = stored();
    // A published name may have changed since the track was opened.
    if (mine && mine.name !== edit.current().name) edit.rename(mine.name);
    const { name } = edit.current();
    // One with old items is replaced by what is in edit, unpublished (spec 30-08).
    if (mine?.retired) {
      dropPub = false;
      boxes(true);
      setPicker(name);
      saveTitle.textContent = "Save changes";
      confirmButton.textContent = "Save";
      newButton.hidden = true;
      confirmButton.hidden = false;
      saveLead.hidden = true;
      saveMessage.textContent = "";
      show();
      return;
    }
    const cut = mine ? writeLayers(mine.track, mine.mode) : null;
    const recut = mine !== undefined && writeLayers(track, mode) !== cut;
    // The published layout's waypoints go to everyone, not just onto this phone.
    if (recut && publishedSame()) return void savePublished();
    const saved = edit.saved();
    const kind = saveCase(
      { id, mode: saved?.mode ?? mode, track: saved?.track ?? track },
      { mode, track },
    );
    // A published track of yours, or one whose author the phone does not know yet, keeps its name;
    // another author's keeps it only while its tiles are the published ones (spec 20-04).
    const pub = mine?.pub;
    const yours = pub !== undefined && publishing.yours(/** @type {string} */ (id)) !== false;
    const theirs = pub !== undefined && !yours;
    const off = theirs && trackId(track, mode) !== pub;
    // A published layout keeps its surfaces and its table: a change makes a new track only (specs
    // 27-06 and 34-04).
    const changed =
      pub !== undefined &&
      (resurfaced(mine ?? { mode, track }, { mode, track }) ||
        (mine !== undefined && tableSize(onTable(mine.track)) !== tableSize(track)));
    const fixed = !changed && (yours || (theirs && !off));
    dropPub = off;
    if (fixed && kind === "rename") {
      if (yours) void save(name, true);
      else void tell("It keeps its published name");
      return;
    }
    boxes(!fixed);
    // A new track offers its own name if it has a good one (a built-in track's copy), else a random
    // one; another author's changed track always a random one.
    const drawn = off || changed || (kind === "new" && readTrackName(name) === null);
    setPicker(drawn ? tracks.freeName(random) : name);
    saveTitle.textContent =
      kind === "new"
        ? "Name your track"
        : kind === "rename" && !recut
          ? "Rename track"
          : "Save changes";
    confirmButton.textContent = kind === "changed" ? `Replace ${name}` : "Save";
    newButton.hidden = kind !== "changed";
    confirmButton.hidden = changed;
    // What stays behind with the old layout when it is replaced.
    const old = kind === "changed" ? mine?.code : null;
    const lead = [
      old && hasTimes(old, mode) ? "Its best times stay with the old layout" : "",
      old && isPublished(old) ? "Its board stays with the old layout" : "",
    ].filter(Boolean);
    saveLead.textContent = lead.join(". ");
    saveLead.hidden = lead.length === 0;
    saveMessage.textContent = "";
    show();
  }
  const close = () => {
    delete document.body.dataset.dialog;
    // Shut a moment longer, so a double tap on Save track cannot land under the dim.
    setTimeout(() => shut(false), 300);
  };
  /**
   * The name card for a publish or rename: it stays open while the name is taken.
   * @type {import("./publishing.js").NameCard}
   */
  const nameCard = ({ title, button, name: offered, note: line = "", done }) =>
    new Promise((resolve) => {
      naming = { done, resolve, sending: false };
      boxes(true);
      setPicker(offered);
      saveTitle.textContent = title;
      confirmButton.textContent = button;
      confirmButton.hidden = false;
      newButton.hidden = true;
      saveLead.hidden = true;
      saveMessage.textContent = line;
      show();
    });
  const sendName = async () => {
    const card = naming;
    if (!card || card.sending) return;
    card.sending = true;
    saveMessage.textContent = "";
    const answer = await card.done(picked());
    card.sending = false;
    const up = naming === card && document.body.dataset.dialog === "save";
    if (up && "taken" in answer) {
      setPicker(answer.taken);
      saveMessage.textContent = "That name is taken";
      return;
    }
    if (up) close();
    if (naming === card) naming = null;
    card.resolve("message" in answer ? answer.message : null);
  };
  /**
   * Save under a name: over this track (`over`) or as a new one.
   * @param {string} newName @param {boolean} over @param {boolean} [told] the player already knows
   *   the best times go
   */
  const write = (newName, over, told = false) => {
    const { savedId, track, mode } = edit.current();
    const result = tracks.save({
      id: over ? savedId : undefined,
      name: newName,
      mode,
      track,
      dropPub: over && dropPub,
    });
    if (!result.ok) {
      if (result.reason === "exists") {
        close();
        const same = tracks.existing(savedId, mode, track);
        if (same) void exists(same.name, same.code);
      } else saveMessage.textContent = REFUSED[result.reason];
      return;
    }
    onSaved(result.id);
    if (result.cleared && !told) onCleared();
    const name = newName.trim();
    if (document.body.dataset.dialog === "save") close();
    edit.wasSaved(result.id, name);
    if (result.code) {
      const best = bestText(result.code, mode);
      note(
        !over || result.gone
          ? `New track: ${name} · ${best ?? "no best time yet"}`
          : best
            ? `Saved: ${best}`
            : result.same
              ? "Saved: no best time yet"
              : "New track: no best time yet",
      );
    }
  };
  /** Write, after asking when it clears best times. @param {string} newName @param {boolean} over */
  const save = async (newName, over) => {
    const card = document.body.dataset.dialog === "save";
    const told = await warned();
    if (told === null) {
      if (card) close();
      return;
    }
    write(newName, over, told);
  };
  // Save and Replace go over this track (a new one has no id yet); a second tap finds the card shut.
  onButton(confirmButton, () => {
    if (document.body.dataset.dialog !== "save") return;
    if (naming) void sendName();
    else void save(namePicker.hidden ? edit.current().name : picked(), true);
  });
  // Save as new track leaves the original as it was. The original's own name draws a free one.
  onButton(newButton, () => {
    if (document.body.dataset.dialog !== "save" || naming) return;
    const { name } = edit.current();
    const wanted = namePicker.hidden ? name : picked();
    void save(nameKey(wanted) === nameKey(name) ? tracks.freeName(random) : wanted, false);
  });
  onButton(byId("save-cancel"), () => {
    // A send on its way is still recorded; its answer is not shown here.
    if (naming && !naming.sending) naming.resolve(null);
    naming = null;
    close();
  });

  return { open, nameCard, stored, publishedSame, author };
}
