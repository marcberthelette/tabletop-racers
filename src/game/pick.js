// Which track Random races. Pure: the random number comes in as an argument.

/**
 * One of the tracks, never the one picked last time (unless it is the only one).
 * @template {{ id: string }} T
 * @param {T[]} list
 * @param {string | null} last the id picked last, if any
 * @param {number} n a number in [0, 1); one out of range is clamped
 * @returns {T}
 */
export function pickTrack(list, last, n) {
  const others = list.filter((t) => t.id !== last);
  const from = others.length > 0 ? others : list;
  const at = n >= 0 ? Math.min(Math.floor(n * from.length), from.length - 1) : 0;
  return from[at];
}
