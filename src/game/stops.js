// The stops of the menu's Track name slider (spec 07-07): the loop tracks only, built-in first,
// then the player's saved loops, then unfinished ones last. A to B tracks are switched off for now
// (owner answer #66) and Random is gone (owner answer #72): neither is a stop, and nothing is
// deleted by being left out.

/**
 * @template {{ mode: import("./track.js?v=c996fa5").Mode, valid: boolean }} T
 * @param {readonly T[]} choices every track the menu knows, in list order
 * @returns {T[]}
 */
export function menuStops(choices) {
  const loops = choices.filter((c) => c.mode === "laps");
  return [...loops.filter((c) => c.valid), ...loops.filter((c) => !c.valid)];
}
