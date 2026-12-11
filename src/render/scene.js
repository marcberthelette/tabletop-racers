// Draws a game state with PixiJS: flat shapes in a container scaled to fit the screen.
import { Application, Container, Graphics } from "pixi.js";
import { fit } from "../game/layout.js";
import { PLAYER_RADIUS, TARGET_RADIUS, WORLD } from "../game/world.js";

/**
 * @param {HTMLElement} host
 * @returns {Promise<{ resize: (width: number, height: number) => void, render: (state: import("../game/game.js").GameState) => void }>}
 */
export async function createScene(host) {
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: 0x101820,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio, 2),
  });
  host.appendChild(app.canvas);

  const world = new Container();
  app.stage.addChild(world);
  world.addChild(new Graphics().rect(0, 0, WORLD.width, WORLD.height).fill(0x1b2a38));

  const player = new Graphics().circle(0, 0, PLAYER_RADIUS).fill(0x4cc9f0);
  world.addChild(player);
  /** @type {Graphics[]} */
  const targets = [];

  return {
    resize(width, height) {
      const view = fit(width, height);
      world.scale.set(view.scale);
      world.position.set(view.x, view.y);
    },
    render(state) {
      player.position.set(state.player.x, state.player.y);
      while (targets.length < state.targets.length) {
        const target = new Graphics().circle(0, 0, TARGET_RADIUS).fill(0xffd166);
        targets.push(target);
        world.addChild(target);
      }
      state.targets.forEach((point, i) => targets[i].position.set(point.x, point.y));
      // PixiJS draws on its own ticker; nothing more to do here.
    },
  };
}
