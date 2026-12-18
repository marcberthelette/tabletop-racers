// The PIN a player logs in with on another device (spec 09-01): 6 digits, never an easy one.
// Shared by the game, which asks for it, and the server, which keeps only its hash.

/** @param {unknown} pin @returns {pin is string} */
export const isPin = (pin) => typeof pin === "string" && /^[0-9]{6}$/.test(pin);

/**
 * A PIN that is not one digit repeated (000000) or a straight run up or down (123456, 987654).
 * @param {unknown} pin
 */
export function isStrongPin(pin) {
  if (!isPin(pin)) return false;
  const steps = new Set();
  for (let i = 1; i < pin.length; i++) steps.add(Number(pin[i]) - Number(pin[i - 1]));
  return !(steps.size === 1 && [0, 1, -1].includes([...steps][0]));
}

/** What New account says when the PIN is a repeat or a run. */
const TOO_EASY = "That PIN is too easy: no digit repeated 6 times or straight run";
/** What New account says when the second PIN is not the first. */
const MISMATCH = "The two PINs do not match";

/**
 * New account asks for the PIN twice. Create is on only when both are the same strong PIN; the
 * message is for what the player can fix now: a mismatch shows once the second field has 6 digits.
 * @param {string} pin @param {string} again
 * @returns {{ ok: boolean, message: string }}
 */
export function newPin(pin, again) {
  if (isPin(pin) && !isStrongPin(pin)) return { ok: false, message: TOO_EASY };
  if (isPin(again) && again !== pin) return { ok: false, message: MISMATCH };
  return { ok: isStrongPin(pin) && again === pin, message: "" };
}
