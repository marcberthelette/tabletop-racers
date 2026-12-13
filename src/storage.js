// Best times, kept only in this browser and never sent anywhere. The one place the game reads
// or writes storage. Every key starts with the game's name: on github.io all of the owner's
// sites share one storage (spec 02-03).

const PREFIX = "tabletop-racers:";

/**
 * @param {string} track the built-in track's id
 * @param {import("./game/track.js").Mode} mode
 * @param {number} laps
 */
export const bestKey = (track, mode, laps) => `${PREFIX}best:${track}:${mode}:${laps}`;

/** @typedef {Pick<Storage, "getItem" | "setItem">} Store */

/** @param {string | null} text a saved best: a whole number of steps, or anything else as none */
const parse = (text) => (text !== null && /^[1-9]\d*$/.test(text) ? Number(text) : null);

/**
 * @param {() => Store} open gives the storage; it may throw, as browsers do when storage is off
 */
export function createBests(open) {
  return {
    /** @param {string} key @returns {number | null} */
    get(key) {
      try {
        return parse(open().getItem(key));
      } catch {
        return null;
      }
    },
    /**
     * Record a finish. With storage that cannot be used there is no best, and nothing is new.
     * @param {string} key
     * @param {number} time
     * @returns {{ best: number | null, isNew: boolean }}
     */
    finish(key, time) {
      try {
        const store = open();
        const best = parse(store.getItem(key));
        if (best !== null && best <= time) return { best, isNew: false };
        store.setItem(key, String(time));
        return { best: time, isNew: true };
      } catch {
        return { best: null, isNew: false };
      }
    },
  };
}
