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
