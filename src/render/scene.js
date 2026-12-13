// Draws a race with PixiJS: a world's table, the track as toy pieces on it, flat props and the car.
// The fixed parts are built once when a race or the builder opens and destroyed when the next one
// opens; each frame only the car and the camera move, so drawing allocates nothing per frame.
// The scene is drawn only when the picture changes: a still screen costs no drawing at all.
import { Application, Container, Graphics } from "pixi.js";
import { view } from "../game/camera.js";
import { edges } from "../game/track.js";
import { LANE } from "./tiles.js";

/**
 * @typedef {import("../game/track.js").Track} Track
 * @typedef {import("../game/worlds.js").World} World
 * @typedef {import("../game/worlds.js").Part} Part
 * @typedef {import("../game/cars.js").Car} Car
 * @typedef {import("../game/props.js").Prop} Prop
 */

/** How far the table reaches beyond the grid, in tiles: further than the camera ever shows. */
const TABLE_BEYOND = 8;
/** The raised rim round the grid, in tiles. */
const RIM = 0.12;
/** Where the light comes from: shadows fall this far down and right, in tiles. */
const SHADOW = { x: 0.035, y: 0.05 };
const MID = [
  [0.5, 0],
  [1, 0.5],
  [0.5, 1],
  [0, 0.5],
];

/**
 * Small shapes are drawn this many times larger and scaled back down: PixiJS chooses how many
 * sides a circle gets from its size before scaling, and a prop is smaller than one tile.
 */
const FINE = 100;

/**
 * A Graphics of shapes, in tiles from its middle.
 * @param {Part[]} parts
 */
function drawParts(parts) {
  const g = new Graphics();
  for (const p of parts) {
    const [x, y] = [p.x * FINE, p.y * FINE];
    if (p.shape === "circle") g.circle(x, y, p.r * FINE);
    else if (p.shape === "ellipse") g.ellipse(x, y, (p.w * FINE) / 2, (p.h * FINE) / 2);
    else {
      const [w, h] = [p.w * FINE, p.h * FINE];
      if (p.shape === "rect") g.rect(x - w / 2, y - h / 2, w, h);
      else g.roundRect(x - w / 2, y - h / 2, w, h, (p.r ?? 0) * FINE);
    }
    g.fill({ color: p.colour, alpha: p.alpha ?? 1 });
  }
  g.scale.set(1 / FINE);
  return g;
}

/** The table top with its grain, and the raised rim round the grid. @param {Track} track @param {World} world */
function drawTable(track, world) {
  const { table, grain, rim, shadow } = world.colours;
  const g = new Graphics();
  const left = -TABLE_BEYOND;
  const width = track.cols + 2 * TABLE_BEYOND;
  g.rect(left, -TABLE_BEYOND, width, track.rows + 2 * TABLE_BEYOND).fill(table);
  // Long boards of grain: thin lines whose thickness follows a fixed pattern.
  for (let i = 0, y = -TABLE_BEYOND; y < track.rows + TABLE_BEYOND; i++, y += 0.23) {
    g.rect(left, y, width, 0.012 + ((i * 7) % 5) * 0.006).fill({ color: grain, alpha: 0.6 });
  }
  g.rect(0, 0, track.cols, track.rows).stroke({ width: RIM, color: rim, alignment: 0 });
  g.rect(0, 0, track.cols, track.rows).stroke({
    width: 0.05,
    color: shadow,
    alpha: 0.15,
    alignment: 1,
  });
  return g;
}

/**
 * One toy-track piece: a road with raised edges, a joint where it meets the next piece, and a
 * line where a race starts or ends.
 * @param {Graphics} g @param {import("../game/track.js").Tile} tile @param {World} world
 */
function drawTile(g, tile, world) {
  const { road, edge, line, shadow } = world.colours;
  const open = edges(tile);
  const { x, y } = tile;
  const outer = LANE + 2 * world.track.edge;
  // Filled shapes with square ends, so pieces meet with no seam: the edges first, then the road.
  for (const [width, color] of /** @type {const} */ ([
    [outer, edge],
    [LANE, road],
  ])) {
    const half = width / 2;
    if (tile.type === "curve") {
      // A quarter ring round the corner between the two open edges.
      const cx = x + (open.includes(1) ? 1 : 0);
      const cy = y + (open.includes(2) ? 1 : 0);
      const [a, b] = open.map((d) => Math.atan2(y + MID[d][1] - cy, x + MID[d][0] - cx));
      const back = (((b - a) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) > Math.PI;
      g.moveTo(cx + (0.5 + half) * Math.cos(a), cy + (0.5 + half) * Math.sin(a))
        .arc(cx, cy, 0.5 + half, a, b, back)
        .lineTo(cx + (0.5 - half) * Math.cos(b), cy + (0.5 - half) * Math.sin(b))
        .arc(cx, cy, 0.5 - half, b, a, !back)
        .closePath()
        .fill(color);
      continue;
    }
    // From the middle of the tile to each open edge; end pieces get a round end in the middle.
    for (const d of open) {
      const [ex, ey] = MID[d];
      const [w, h] = d % 2 === 0 ? [width, 0.5] : [0.5, width];
      g.rect(x + (ex + 0.5) / 2 - w / 2, y + (ey + 0.5) / 2 - h / 2, w, h).fill(color);
    }
    if (open.length === 1) g.circle(x + 0.5, y + 0.5, half).fill(color);
  }
  // Joints: a thin seam across the road at each open edge, as between toy pieces.
  for (const d of open) {
    const [ex, ey] = MID[d];
    const [ax, ay] = d % 2 === 0 ? [LANE / 2, 0] : [0, LANE / 2];
    g.moveTo(x + ex - ax, y + ey - ay)
      .lineTo(x + ex + ax, y + ey + ay)
      .stroke({ width: 0.015, color: shadow, alpha: 0.35 });
  }
  if (tile.type === "straight" || tile.type === "curve") return;
  // Across the lane at the middle: chequered for a finish, plain for a start.
  const across = open[0] % 2 === 0 ? [1, 0] : [0, 1];
  const squares = 8;
  const size = LANE / squares;
  for (let i = 0; i < squares; i++) {
    for (let row = 0; row < 2; row++) {
      const dark = tile.type !== "start" && (i + row) % 2 === 1;
      const u = -LANE / 2 + i * size;
      const v = row === 0 ? -size : 0;
      g.rect(
        x + 0.5 + across[0] * u + across[1] * v,
        y + 0.5 + across[1] * u + across[0] * v,
        size,
        size,
      ).fill(dark ? shadow : line);
    }
  }
}

/** @param {Container} node @returns {number} */
const count = (node) => node.children.reduce((sum, child) => sum + count(child), 1);

/** @param {HTMLElement} host */
export async function createScene(host) {
  const app = new Application();
  await app.init({
    resizeTo: host,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio, 2),
    // No ticker of its own: `render` draws when something changed, from the game's frame loop.
    autoStart: false,
    sharedTicker: false,
  });
  host.appendChild(app.canvas);

  const stage = new Container();
  app.stage.addChild(stage);
  let props = 0;
  let tableColour = 0;
  const car = { root: new Container(), shadow: new Graphics(), body: new Graphics() };
  // What the last drawing showed: the car's pose and the canvas size. Null means draw again.
  /** @type {number[] | null} */
  let drawn = null;

  return {
    /**
     * Build the fixed parts for a track, in place of the ones before.
     * @param {{ track: Track, world: World, car: Car, props: Prop[] }} scene
     */
    show({ track, world, car: model, props: placed }) {
      for (const child of stage.removeChildren()) child.destroy({ children: true });
      app.renderer.background.color = world.colours.table;
      tableColour = world.colours.table;

      const table = drawTable(track, world);
      table.label = "table";
      const pieces = new Graphics();
      pieces.label = "track";
      for (const tile of track.tiles) drawTile(pieces, tile, world);
      const layer = new Container();
      layer.label = "props";
      const kinds = new Map(world.props.kinds.map((k) => [k.kind, k]));
      for (const p of placed) {
        const g = drawParts(kinds.get(p.kind)?.parts ?? []);
        g.position.set(p.x, p.y);
        g.rotation = p.rotation;
        layer.addChild(g);
      }
      props = placed.length;

      // The car last, so it is above everything; its shadow falls the same way whatever it faces.
      car.root = new Container();
      car.root.label = "car";
      const { length, width } = model;
      // A soft shadow: a wider, fainter shape under a darker one.
      const shade = world.colours.shadow;
      car.shadow = drawParts([
        {
          shape: "roundRect",
          x: 0,
          y: 0,
          w: width + 0.04,
          h: length + 0.04,
          r: 0.07,
          colour: shade,
          alpha: 0.12,
        },
        { shape: "roundRect", x: 0, y: 0, w: width, h: length, r: 0.05, colour: shade, alpha: 0.2 },
      ]);
      car.shadow.position.set(SHADOW.x, SHADOW.y);
      car.body = drawParts(model.parts);
      car.root.addChild(car.shadow, car.body);
      stage.addChild(table, pieces, layer, car.root);
      drawn = null;
    },

    /** @param {{ x: number, y: number, heading: number }} pose where the car is */
    render(pose) {
      const { width, height } = app.screen;
      const now = [pose.x, pose.y, pose.heading, width, height];
      if (drawn && now.every((v, i) => v === drawn?.[i])) return;
      drawn = now;
      const camera = view(width, height, pose.x, pose.y);
      stage.scale.set(camera.scale);
      stage.position.set(camera.x, camera.y);
      car.root.position.set(pose.x, pose.y);
      car.shadow.rotation = pose.heading;
      car.body.rotation = pose.heading;
      app.render();
    },

    /** What the browser tests check: the layers in drawing order and how much is drawn. */
    info() {
      return {
        layers: stage.children.map((c) => c.label),
        props,
        objects: count(app.stage),
        tableColour,
      };
    },
  };
}
