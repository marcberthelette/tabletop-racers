import { fit, toWorld } from "../game/layout.js";

/**
 * Remember where the player last touched, in world units.
 * @param {HTMLElement} host
 */
export function trackPointer(host) {
  /** @type {{ x: number, y: number } | null} */
  let pointer = null;
  /** @param {PointerEvent} event */
  const update = (event) => {
    const box = host.getBoundingClientRect();
    pointer = toWorld(
      fit(box.width, box.height),
      event.clientX - box.left,
      event.clientY - box.top,
    );
  };
  host.addEventListener("pointerdown", update);
  host.addEventListener("pointermove", (event) => event.buttons && update(event));
  return { current: () => pointer };
}
