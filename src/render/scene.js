// Draws the track and the car with PixiJS: the track once per race, then each frame only the car and the
// camera move, so drawing allocates nothing per frame. Plain shapes; the final look is spec 02-05.
import { Application, Container, Graphics } from "pixi.js";
import { view } from "../game/camera.js";
import { edges } from "../game/track.js";

const TABLE = 0x101820;
const GROUND = 0x2d4a3a;
const ROAD = 0x8a8f98;
const LINE = 0xffffff;
const CAR = 0xe63946;
const LANE = 0.5;
const MID = [
  [0.5, 0],
  [1, 0.5],
  [0.5, 1],
  [0, 0.5],
];

/**
 * @param {Graphics} g
 * @param {import("../game/track.js").Tile} tile
 */
function drawTile(g, tile) {
  const open = edges(tile);
  const { x, y } = tile;
  if (tile.type === "curve") {
    const cx = x + (open.includes(1) ? 1 : 0);
    const cy = y + (open.includes(2) ? 1 : 0);
    const [a, b] = open.map((d) => Math.atan2(y + MID[d][1] - cy, x + MID[d][0] - cx));
    const sweep = (((b - a) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    // Start a fresh line at the arc, or it joins on from wherever the last tile ended.
    g.moveTo(cx + 0.5 * Math.cos(a), cy + 0.5 * Math.sin(a))
      .arc(cx, cy, 0.5, a, b, sweep > Math.PI)
      .stroke({ width: LANE, color: ROAD });
    return;
  }
  for (const d of open) {
    g.moveTo(x + 0.5, y + 0.5)
      .lineTo(x + MID[d][0], y + MID[d][1])
      .stroke({ width: LANE, color: ROAD, cap: "butt" });
  }
  g.circle(x + 0.5, y + 0.5, LANE / 2).fill(ROAD);
  if (tile.type !== "straight") {
    // A white line across the lane where the race starts or ends.
    const across = (open[0] + 1) % 2 === 0 ? [0, 1] : [1, 0];
    g.moveTo(x + 0.5 - (across[0] * LANE) / 2, y + 0.5 - (across[1] * LANE) / 2)
      .lineTo(x + 0.5 + (across[0] * LANE) / 2, y + 0.5 + (across[1] * LANE) / 2)
      .stroke({ width: 0.06, color: LINE });
  }
}

/**
 * @param {HTMLElement} host
 * @param {import("../game/cars.js").Car} car
 */
export async function createScene(host, car) {
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: TABLE,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio, 2),
  });
  host.appendChild(app.canvas);

  const world = new Container();
  app.stage.addChild(world);
  const ground = new Graphics();
  world.addChild(ground);

  const body = new Graphics()
    .roundRect(-car.width / 2, -car.length / 2, car.width, car.length, car.width / 4)
    .fill(CAR)
    .rect(-car.width / 2 + 0.02, -car.length / 2 + 0.04, car.width - 0.04, car.length / 5)
    .fill(0x1d3557);
  world.addChild(body);

  return {
    /** Draw a track, once, in place of the one before. @param {import("../game/track.js").Track} track */
    setTrack(track) {
      ground.clear().rect(0, 0, track.cols, track.rows).fill(GROUND);
      for (const tile of track.tiles) drawTile(ground, tile);
    },
    /** @param {{ x: number, y: number, heading: number }} state where the car is */
    render(state) {
      const camera = view(app.screen.width, app.screen.height, state.x, state.y);
      world.scale.set(camera.scale);
      world.position.set(camera.x, camera.y);
      body.position.set(state.x, state.y);
      body.rotation = state.heading;
    },
  };
}
