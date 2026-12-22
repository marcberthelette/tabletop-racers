// With Sync on the phone is a cache of the server's ghosts (spec 18-02): a track that stays chosen
// for a second has its ghost brought up to date. The race never waits for it.

/** How long a choice must stay before it is checked. */
const SETTLE = 1000;
/** How long a check may take before the message shows. */
const SLOW = 500;

/**
 * @param {{
 *   wanted: () => boolean,
 *   held: (key: string) => number | null,
 *   fetch: (code: string, laps: number, have: number | null) =>
 *     Promise<{ time: number, samples: Int16Array, at: [number, number] | null } | null>,
 *   keep: (key: string, ghost: { time: number, samples: Int16Array, at: [number, number] | null }) => void,
 *   busy: (on: boolean) => void,
 * }} deps `wanted`: Sync and the ghost are on. `held`: the time of the phone's ghost. `busy` shows
 *   and hides the message.
 */
export function createGhostCheck({ wanted, held, fetch, keep, busy }) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let settle;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let slow;
  /** The check the message follows: the one for the track chosen last. */
  let latest = 0;
  const quiet = () => {
    clearTimeout(slow);
    busy(false);
  };
  return {
    /** A track and laps are chosen. @param {string} key the ghost's key @param {string} code @param {number} laps */
    choose(key, code, laps) {
      clearTimeout(settle);
      latest++;
      quiet();
      settle = setTimeout(async () => {
        if (!wanted()) return;
        const mine = latest;
        slow = setTimeout(() => busy(true), SLOW);
        const ghost = await fetch(code, laps, held(key));
        if (ghost) keep(key, ghost);
        if (mine === latest) quiet();
      }, SETTLE);
    },
  };
}
