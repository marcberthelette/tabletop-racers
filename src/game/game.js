// The rules of the game. No DOM, no engine, no clock, no Math.random: everything comes in as an
// argument, so the same seed and the same inputs always give the same game.
import { mulberry32 } from "./rng.js";
import { PLAYER_RADIUS, PLAYER_SPEED, TARGET_COUNT, TARGET_RADIUS, WORLD } from "./world.js";

/**
 * @typedef {{ x: number, y: number }} Point
 * @typedef {{ tick: number, score: number, player: Point, targets: Point[] }} GameState
 * @typedef {{ pointer: Point | null }} Input
 */

/**
 * @param {number} seed
 * @returns {{ state: GameState, step: (input: Input, dt: number) => void }}
 */
export function createGame(seed) {
  const random = mulberry32(seed);
  const spot = () => ({
    x: TARGET_RADIUS + random() * (WORLD.width - 2 * TARGET_RADIUS),
    y: TARGET_RADIUS + random() * (WORLD.height - 2 * TARGET_RADIUS),
  });
  /** @type {GameState} */
  const state = {
    tick: 0,
    score: 0,
    player: { x: WORLD.width / 2, y: WORLD.height / 2 },
    targets: Array.from({ length: TARGET_COUNT }, spot),
  };

  return {
    state,
    /** Advance by `dt` seconds. The player walks towards the pointer and collects targets. */
    step(input, dt) {
      state.tick += 1;
      const { pointer } = input;
      if (pointer) {
        const dx = pointer.x - state.player.x;
        const dy = pointer.y - state.player.y;
        const distance = Math.hypot(dx, dy);
        const reach = Math.min(distance, PLAYER_SPEED * dt);
        if (distance > 0) {
          state.player.x += (dx / distance) * reach;
          state.player.y += (dy / distance) * reach;
        }
      }
      state.targets = state.targets.map((target) => {
        const close = Math.hypot(target.x - state.player.x, target.y - state.player.y);
        if (close > PLAYER_RADIUS + TARGET_RADIUS) return target;
        state.score += 1;
        return spot();
      });
    },
  };
}
