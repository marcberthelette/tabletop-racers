// Locks on a racer name's new logins (spec 09-01): 5 wrong PINs lock it, for 15 minutes, then
// 1 hour, then 24 hours each time after; a success, or a week with no failure, starts again at
// 15 minutes. Pure: the server keeps each name's state in its database.

const MINUTE = 60_000;
/** Wrong PINs that lock a name. */
export const TRIES = 5;
/** How long each lock in a row lasts; past the last, the last again. */
export const LENGTHS = Object.freeze([15 * MINUTE, 60 * MINUTE, 24 * 60 * MINUTE]);
/** A week with no failure forgets the name's past locks. */
export const FORGET = 7 * 24 * 60 * MINUTE;

/** @typedef {{ failures: number, round: number, until: number, last: number }} Lock */

/** @param {Lock | undefined} lock @param {number} now */
export const isLocked = (lock, now) => lock !== undefined && now < lock.until;

/**
 * The state after one more wrong PIN.
 * @param {Lock | undefined} lock @param {number} now
 * @returns {Lock}
 */
export function failed(lock, now) {
  const past =
    lock && now - lock.last < FORGET ? lock : { failures: 0, round: 0, until: 0, last: now };
  const failures = past.failures + 1;
  if (failures < TRIES) return { ...past, failures, last: now };
  const length = LENGTHS[Math.min(past.round, LENGTHS.length - 1)];
  return { failures: 0, round: past.round + 1, until: now + length, last: now };
}
