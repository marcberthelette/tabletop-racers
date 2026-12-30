// The checkpoint gates of a race (spec 36-06): a chequered bar on two posts over each gate, and a
// bigger one over the finish line. Built once with the scene; a race only re-tints the bars.
import { Container, Graphics, Matrix, Sprite } from "pixi.js";
import { FINISH_SHAPE, FOOT, GATE_SHAPE, LEAN, POST, gateShape } from "../game/gate-shape.js";
import { finishLine, roadGateLine, roadGates } from "../game/gates.js";
import { checkTrack } from "../game/track.js";
import { BREAKFAST } from "../game/worlds.js";
import { artTexture } from "./art.js";

/** The line between a gate's feet and the shadow of its bar, on the table. */
const GROUND = { width: 0.03, colour: 0x1d2129, alpha: 0.45, shadow: 0.2 };
/** Opaque enough to read, thin enough to see the car under them. */
const ALPHA = 0.92;

/**
 * @typedef {{ place: number, finish: boolean, bar: Sprite, root: Container,
 *   low: number }} Gate
 * @typedef {{ gates: number[], finish: boolean }} Waiting what the race waits for
 */

/**
 * One gate: what stands over the cars, and its line drawn into what lies on the table.
 * @param {import("../game/gates.js").GateLine} line @param {typeof FINISH_SHAPE} shape
 * @param {string} folder the world's art
 * @param {Graphics} ground
 */
function build(line, shape, folder, ground) {
  const { feet, bar } = gateShape(line, shape);
  const [a, b] = feet;
  ground
    .moveTo(a.x, a.y)
    .lineTo(b.x, b.y)
    .stroke({ width: GROUND.width, color: GROUND.colour, alpha: GROUND.alpha })
    .moveTo(a.x - LEAN.x * GROUND.shadow, a.y - LEAN.y * GROUND.shadow)
    .lineTo(b.x - LEAN.x * GROUND.shadow, b.y - LEAN.y * GROUND.shadow)
    .stroke({ width: GROUND.width * 3, color: GROUND.colour, alpha: GROUND.alpha / 2 });
  const root = new Container();
  for (const foot of feet) {
    const base = new Sprite(artTexture(folder, "gate-foot"));
    base.anchor.set(0.5);
    base.position.set(foot.x, foot.y);
    [base.width, base.height] = [FOOT, FOOT];
    const pole = new Sprite(artTexture(folder, "gate-post"));
    pole.anchor.set(0.5, 1);
    pole.position.set(foot.x, foot.y);
    [pole.width, pole.height] = [POST, Math.hypot(LEAN.x, LEAN.y) * shape.post];
    pole.rotation = Math.atan2(LEAN.x, -LEAN.y);
    root.addChild(base, pole);
  }
  // The bar's square file laid over its parallelogram.
  const banner = new Sprite(artTexture(folder, "gate-bar"));
  const { width, height } = banner.texture;
  banner.setFromMatrix(
    new Matrix(
      bar.across.x / width,
      bar.across.y / width,
      bar.down.x / height,
      bar.down.y / height,
      bar.x,
      bar.y,
    ),
  );
  root.addChild(banner);
  root.alpha = ALPHA;
  return { root, bar: banner, low: Math.max(a.y, b.y) };
}

/**
 * The gates of a track: none for one that cannot be raced.
 * @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode
 * @param {import("../game/worlds.js").World} world
 */
export function createGateLayers(track, mode, world) {
  const under = new Graphics();
  under.label = "gate-ground";
  const over = new Container();
  over.label = "gates";
  const colours = /** @type {{ next: number, other: number, finish: number }} */ (
    world.gate ?? BREAKFAST.gate
  );
  const folder = `worlds/${world.art}`;
  const check = checkTrack(track, mode);
  /** @type {Gate[]} */
  const list = [];
  if (check.ok) {
    const add = (
      /** @type {import("../game/gates.js").GateLine} */ line,
      /** @type {number} */ place,
      /** @type {boolean} */ finish,
    ) => {
      const made = build(line, finish ? FINISH_SHAPE : GATE_SHAPE, folder, under);
      list.push({ place, finish, ...made });
    };
    for (const place of roadGates(check, mode)) {
      const line = roadGateLine(check, mode, place);
      if (line) add(line, place, false);
    }
    add(finishLine(check, mode), mode === "laps" ? 0 : check.path.length - 1, true);
  }
  // Where two overlap, the one lower on the screen is on top.
  list.sort((p, q) => p.low - q.low);
  over.addChild(...list.map((g) => g.root));

  /** @param {Gate} gate @param {Waiting | null} waiting @returns {"next" | "other" | "finish"} */
  const kind = (gate, waiting) => {
    if (gate.finish) return waiting?.finish ? "next" : "finish";
    return waiting?.gates.includes(gate.place) ? "next" : "other";
  };
  /** @type {string | null} */
  let shown = null;
  /** @type {Waiting | null} */
  let last = null;
  /**
   * Colour the bars for what the race waits for; null for no race, or one only watched.
   * @param {Waiting | null} waiting
   */
  const tint = (waiting) => {
    last = waiting;
    const key = waiting ? `${waiting.gates.join()}:${waiting.finish}` : "";
    if (key === shown) return false;
    shown = key;
    for (const gate of list) gate.bar.tint = colours[kind(gate, waiting)];
    return true;
  };
  tint(null);
  return {
    under,
    over,
    tint,
    /** For the browser tests. */
    info: () =>
      list
        .filter((g) => g.root.visible && over.visible)
        .map((g) => ({
          place: g.place,
          colour: kind(g, last),
          ...(g.finish ? { finish: true } : {}),
        }))
        .sort((p, q) => Number(!!p.finish) - Number(!!q.finish) || p.place - q.place),
  };
}
