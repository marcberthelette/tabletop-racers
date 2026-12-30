// Draws a race with PixiJS: the floor far below, a world's table, the track as toy pieces on it,
// flat props and the car.
// The fixed parts are built once when a race or the builder opens and destroyed when the next one
// opens; each frame only the car and the camera move, so drawing allocates nothing per frame.
// The scene is drawn only when the picture changes: a still screen costs no drawing at all.
import {
  Application,
  Container,
  Graphics,
  GraphicsContext,
  RenderLayer,
  Sprite,
  Text,
} from "pixi.js";
import { TILES_HIGH, fit, view } from "../game/camera.js";
import { OPPONENT_CARS, brakeParts, carLayers, makeCar, reverseParts } from "../game/cars.js";
import { OTHERS } from "../game/liverace.js";
import { POOL } from "../game/marks.js";
import { artBox, artTexture } from "./art.js";
import { strength } from "./flames.js";
import { borders, isWide, ports, sizeOf } from "../game/pieces.js";
import { edges, isLine } from "../game/track.js";
import {
  jumpShapes,
  loopShapes,
  pickupShapes,
  roadShapes,
  spillsOf,
  thingShapes,
} from "./items.js";
import { LANE } from "./tiles.js";

/**
 * @typedef {import("../game/track.js").Track} Track
 * @typedef {import("../game/worlds.js").World} World
 * @typedef {import("../game/worlds.js").Part} Part
 * @typedef {import("../game/cars.js").Car} Car
 * @typedef {import("../game/props.js").Prop} Prop
 */

/** How far the floor reaches beyond the table, in tiles: further than the camera ever shows. */
const FLOOR_BEYOND = 12;
/** The size of a floor tile, in tiles of track: small, because the floor is far below. */
const FLOOR_TILE = 0.5;
/** How far the table's shadow falls on the floor, in tiles. */
const DROP = 0.25;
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

/** The colour of the next-tile tint: the game's focus yellow; a dim is black. */
const TINT = 0xffd166;
const DIM = 0x000000;
/** A tyre mark: one short dash, in tiles, along the way the car pointed. */
const DASH = { w: 0.025, h: 0.07, colour: 0x1a1a1a };
/** A flame puff's length as a share of the car's: how far behind the tail its middle sits. */
const FLAME_LONG = 1 / 4;
/** How see-through the ghost car is: 40% opaque. */
const GHOST_ALPHA = 0.4;
/** A board ghost to race against (spec 09-02): the same car in one flat light blue, a bit stronger. */
const RIVAL = 0x4fc3f7;
const RIVAL_ALPHA = 0.55;
/** The other cars of a live race (spec 14-04): see-through at 60%, half of that when dimmed. */
const REMOTE_ALPHA = 0.6;
const REMOTE_DIM = 0.5;
/** How much bigger a car is drawn at the top of a jump's flight (spec 32-04). */
const LIFT = 0.35;
/** @param {number} [air] the share of the flight done */
const lifted = (air = 0) => 1 + LIFT * Math.sin(Math.PI * air);
/** A racer's name over its car: a size in tiles, drawn large and scaled down, and how high above. */
const TAG = { size: 0.24, lift: 0.5, longest: 24 };
/**
 * A headlight beam (spec 29-03): pale yellow cones from each front lamp, `length` tiles long and
 * `spread` wider on each side at the far end. Its bands overlap, so it is brightest at the lamp.
 */
const BEAM = { colour: 0xfff1a8, alpha: 0.018, bands: 18, length: 1, from: 0.025, spread: 0.14 };
/** The names setting's choices, as a part of `TAG.size`; 0 draws no name. */
const TAG_SIZES = { small: 0.6, big: 1, off: 0 };

/**
 * A Graphics of shapes, in tiles from its middle.
 * @param {Part[]} parts
 * @param {number} [fade] how much of each part's own opacity is kept
 * @param {number} [colour] one colour for every part, instead of their own
 */
function drawParts(parts, fade = 1, colour = undefined) {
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
    g.fill({ color: colour ?? p.colour, alpha: (p.alpha ?? 1) * fade });
  }
  g.scale.set(1 / FINE);
  return g;
}

/** The beams of a car, in tiles about its middle, nose up. @param {Car["lamps"]} lamps */
function beamShape({ front }) {
  const g = new GraphicsContext();
  for (const [x, y] of front) {
    for (let i = 1; i <= BEAM.bands; i++) {
      const share = i / BEAM.bands;
      const [far, half] = [y - BEAM.length * share, BEAM.from + BEAM.spread * share];
      g.poly(
        [x - BEAM.from, y, x + BEAM.from, y, x + half, far, x - half, far].map((v) => v * FINE),
      ).fill({ color: BEAM.colour, alpha: BEAM.alpha });
    }
  }
  return g;
}

/**
 * A car's lit rear lamps, red for braking and white for backing up, both out until then.
 * @param {Car["lamps"]} lamps
 */
function rearLights(lamps) {
  const root = new Container();
  const brake = drawParts(brakeParts(lamps));
  const reverse = drawParts(reverseParts(lamps));
  brake.visible = reverse.visible = false;
  root.addChild(brake, reverse);
  return {
    root,
    brake,
    reverse,
    /** White while it backs up, else red while it brakes. @param {boolean} braking @param {boolean} reversing */
    show(braking, reversing) {
      brake.visible = braking && !reversing;
      reverse.visible = reversing;
    },
  };
}

/**
 * One art file of a car as a sprite, where its view box says, its label the file's name.
 * @param {string} art the car's @param {string} file @param {number} [colour] its white takes it
 * @param {number} [alpha]
 */
function carSprite(art, file, colour = 0xffffff, alpha = 1) {
  const folder = `cars/${art}`;
  const sprite = new Sprite(artTexture(folder, file));
  const [x, y, width, height] = artBox(folder, file);
  sprite.position.set(x, y);
  [sprite.width, sprite.height] = [width, height];
  Object.assign(sprite, { label: file, tint: colour, alpha });
  return sprite;
}

/**
 * A car's body in its look, about its middle, nose up.
 * @param {Car} model @param {number} [fade] the opacity of each file, so a ghost shows its layers
 */
function carBody({ art, look }, fade = 1) {
  const root = new Container();
  root.addChild(...carLayers(look).map((l) => carSprite(art, l.file, l.colour, fade)));
  return root;
}

/** What a body was drawn from, for the browser tests. @param {Container} body */
const drawnFrom = (body) => body.children.map((s) => ({ file: s.label, tint: s.tint }));

/** The floor far below the table, with the table's shadow on it. @param {Track} track @param {World} world */
function drawFloor(track, world) {
  const { floor, joint, shadow } = world.colours;
  const root = new Container();
  const g = new Graphics();
  const [left, top] = [-FLOOR_BEYOND, -FLOOR_BEYOND];
  const [width, height] = [track.cols + 2 * FLOOR_BEYOND, track.rows + 2 * FLOOR_BEYOND];
  if (world.floorTiles) {
    // The world's floor art: red diamonds, a tile across, on the cream the screen is cleared to
    // (see `show`), in a checker laid on the diagonal. Drawn once with the scene, not every frame.
    const { red } = world.floorTiles;
    const h = 0.5;
    for (let j = 0; j * h <= height; j += 2) {
      for (let i = 0; i * h <= width; i += 2) {
        const [x, y] = [left + i * h, top + j * h];
        g.moveTo(x, y - h)
          .lineTo(x + h, y)
          .lineTo(x, y + h)
          .lineTo(x - h, y)
          .closePath()
          .fill(red);
      }
    }
    root.addChild(g);
  } else {
    g.rect(left, top, width, height).fill(floor);
    for (let x = left; x <= left + width; x += FLOOR_TILE) g.rect(x, top, 0.02, height).fill(joint);
    for (let y = top; y <= top + height; y += FLOOR_TILE) g.rect(left, y, width, 0.02).fill(joint);
    root.addChild(g);
  }
  // A soft shadow round the table: wider and fainter bands, so the drop reads as height.
  const shade = new Graphics();
  for (const [out, alpha] of [
    [DROP * 2, 0.1],
    [DROP, 0.15],
    [DROP / 2, 0.2],
  ]) {
    shade
      .rect(-out, -out, track.cols + 2 * out, track.rows + 2 * out)
      .fill({ color: shadow, alpha });
  }
  root.addChild(shade);
  return root;
}

/** The table top with its grain: it ends at the grid's edge, with no rim. @param {Track} track @param {World} world */
function drawTable(track, world) {
  const { table, grain, edge } = world.colours;
  const g = new Graphics();
  g.rect(0, 0, track.cols, track.rows).fill(table);
  // Long boards of grain: thin lines whose thickness follows a fixed pattern.
  for (let i = 0, y = 0.1; y < track.rows; i++, y += 0.23) {
    g.rect(0, y, track.cols, 0.012 + ((i * 7) % 5) * 0.006).fill({ color: grain, alpha: 0.6 });
  }
  // A thin light line where the top meets the edge, so the table's edge stands out.
  g.rect(0, 0, track.cols, track.rows).stroke({
    width: 0.03,
    color: edge,
    alpha: 0.35,
    alignment: 1,
  });
  // The world's rim: a light band inside the grid's border, with a lighter line along its top.
  if (world.tableRim) {
    const { colour, width: w } = world.tableRim;
    const [cols, rows] = [track.cols, track.rows];
    const strips = [
      [0, 0, cols, w],
      [0, rows - w, cols, w],
      [0, w, w, rows - 2 * w],
      [cols - w, w, w, rows - 2 * w],
    ];
    for (const [x, y, sw, sh] of strips) g.rect(x, y, sw, sh).fill(colour);
    const l = w / 4;
    for (const [x, y, sw, sh] of [
      [0, 0, cols, l],
      [0, rows - w, cols, l],
      [0, l, l, rows - 2 * l],
      [cols - w, l, l, rows - 2 * l],
    ]) {
      g.rect(x, y, sw, sh).fill({ color: 0xffffff, alpha: 0.3 });
    }
  }
  return g;
}

/**
 * One toy-track piece: a road with raised edges, a joint where it meets the next piece, and a
 * line where a race starts or ends.
 * @param {Graphics} g @param {import("../game/track.js").Tile} tile @param {World} world
 */
function drawTile(g, tile, world) {
  if (tile.type === "jump") return drawShapes(g, jumpShapes(tile, world), 0, 0, 1);
  if (isWide(tile.type)) {
    drawWide(g, tile, world);
    return drawStartLine(g, tile, world);
  }
  const { road, edge, shadow } = world.colours;
  const open = edges(tile);
  const { x, y } = tile;
  const outer = LANE + 2 * world.track.edge;
  // Filled shapes with square ends, so pieces meet with no seam: the edges first, then the road.
  for (const [width, color] of /** @type {const} */ ([
    [outer, edge],
    [LANE, road],
  ])) {
    const half = width / 2;
    /** A quarter ring round the corner between two open edges. @param {number[]} between */
    const ring = (between) => {
      const cx = x + (between.includes(1) ? 1 : 0);
      const cy = y + (between.includes(2) ? 1 : 0);
      const [a, b] = between.map((d) => Math.atan2(y + MID[d][1] - cy, x + MID[d][0] - cx));
      const back = (((b - a) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) > Math.PI;
      g.moveTo(cx + (0.5 + half) * Math.cos(a), cy + (0.5 + half) * Math.sin(a))
        .arc(cx, cy, 0.5 + half, a, b, back)
        .lineTo(cx + (0.5 - half) * Math.cos(b), cy + (0.5 - half) * Math.sin(b))
        .arc(cx, cy, 0.5 - half, b, a, !back)
        .closePath()
        .fill(color);
    };
    if (tile.type === "curve") {
      ring(open);
      continue;
    }
    let arms = open;
    if (tile.type === "junction") {
      // Its side road, from the stem to the side arm, then its straight road.
      const [stem, straight, side] = ports(tile).map((p) => p.dir);
      ring([stem, side]);
      arms = [stem, straight];
    }
    // From the middle of the tile to each open edge; end pieces get a round end in the middle.
    for (const d of arms) {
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
  drawStartLine(g, tile, world);
}

/**
 * The line across a start or finish piece, and nothing on any other. Drawn again above the spills.
 * @param {Graphics} g @param {import("../game/track.js").Tile} tile @param {World} world
 */
function drawStartLine(g, tile, world) {
  if (!isLine(tile.type)) return;
  if (tile.type === "wideStartFinish") {
    // 24 squares of the narrow start's size reach across the whole wide road.
    const { cols, rows } = sizeOf(tile);
    const across = tile.rotation % 180 === 0 ? [1, 0] : [0, 1];
    drawLine(g, tile.x + cols / 2, tile.y + rows / 2, across, 24, true, world);
    return;
  }
  // Across the lane at the middle: chequered for a finish, plain for a start.
  const across = edges(tile)[0] % 2 === 0 ? [1, 0] : [0, 1];
  drawLine(g, tile.x + 0.5, tile.y + 0.5, across, 8, tile.type !== "start", world);
}

/**
 * A line across the road, two squares deep and `squares` wide, centred on a point.
 * @param {Graphics} g @param {number} x @param {number} y @param {number[]} across [1, 0] or [0, 1]
 * @param {number} squares @param {boolean} chequered @param {World} world
 */
function drawLine(g, x, y, across, squares, chequered, world) {
  const { line, shadow } = world.colours;
  const size = LANE / 8;
  for (let i = 0; i < squares; i++) {
    for (let row = 0; row < 2; row++) {
      const dark = chequered && (i + row) % 2 === 1;
      const u = (i - squares / 2) * size;
      const v = row === 0 ? -size : 0;
      g.rect(x + across[0] * u + across[1] * v, y + across[1] * u + across[0] * v, size, size).fill(
        dark ? shadow : line,
      );
    }
  }
}

/**
 * A piece bigger than a cell: its road between its borders, the raised edges along them, and the
 * seam of a joint across each end, as wide as the road there.
 * @param {Graphics} g @param {import("../game/track.js").Tile} tile @param {World} world
 */
function drawWide(g, tile, world) {
  const { road, edge, shadow } = world.colours;
  const [left, right] = borders(tile);
  // Each edge is stroked first, and the road covers its inner half.
  for (const side of [left, right]) {
    g.moveTo(side[0].x, side[0].y);
    for (const p of side.slice(1)) g.lineTo(p.x, p.y);
    g.stroke({ width: 2 * world.track.edge, color: edge });
  }
  g.poly([...left, ...[...right].reverse()]).fill(road);
  for (const port of ports(tile)) {
    // The two border ends that lie on this port's side.
    const side = port.dir % 2 === 0 ? "y" : "x";
    const at =
      port.dir === 0 || port.dir === 3
        ? Math.min(...port.cells.map((c) => c[side]))
        : Math.max(...port.cells.map((c) => c[side])) + 1;
    const [a, b] = [left, right].map((list) =>
      Math.abs(list[0][side] - at) < Math.abs(list[list.length - 1][side] - at)
        ? list[0]
        : list[list.length - 1],
    );
    g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 0.015, color: shadow, alpha: 0.35 });
  }
}

/**
 * Draw shapes of items, `FINE` times their size, about (ox, oy) in tiles.
 * @param {Graphics} g @param {import("./items.js").Shape[]} shapes
 */
function drawShapes(g, shapes, ox = 0, oy = 0, unit = FINE) {
  const at = (/** @type {{ x: number, y: number }} */ p) =>
    /** @type {[number, number]} */ ([(p.x - ox) * unit, (p.y - oy) * unit]);
  for (const s of shapes) {
    if (s.kind === "area") {
      g.poly(s.points.flatMap(at)).fill({ color: s.colour, alpha: s.alpha });
    } else if (s.kind === "line") {
      const [first, ...rest] = s.points;
      g.moveTo(...at(first));
      for (const p of rest) g.lineTo(...at(p));
      g.stroke({ width: s.width * unit, color: s.colour, alpha: s.alpha, cap: "round" });
    } else if (s.kind === "dot") {
      g.circle(...at(s), s.r * unit).fill({ color: s.colour, alpha: s.alpha });
    } else {
      g.circle(...at(s), s.r * unit).stroke({
        width: s.width * unit,
        color: s.colour,
        alpha: s.alpha,
      });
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
  let floorColour = 0;
  const car = {
    root: new Container(),
    shadow: new Container(),
    body: new Container(),
    lights: rearLights({ front: [], rear: [], w: 0, h: 0, r: 0 }),
  };
  // The ghost: the same car, see-through and with no shadow, below the player's car.
  const ghost = { root: new Container() };
  // The computer's cars (spec 16-02), made only for a race that has some.
  /** @type {{ root: Container, shadow: Container, body: Container, lights: ReturnType<typeof rearLights> }[]} */
  let bots = [];
  // A board ghost, in its own colour, under the player's own ghost.
  const rival = { root: new Container() };
  // The other cars of a live race: seven see-through cars, each in its own look, and a name over each.
  /** @type {{ body: Container, tag: Text, lights: ReturnType<typeof rearLights> }[]} */
  let remotes = [];
  /** The names over the other cars, by slot; a change draws again. @type {string[]} */
  let names = [];
  /** The other cars join the stage when a live race first draws one, so a solo scene has none. */
  let remotesIn = false;
  /** The names' size, as a part of `TAG.size` (spec 15-01). */
  let nameScale = TAG_SIZES.big;
  /** The spectator's view as last drawn, for the browser tests; null for a racer. */
  /** @type {{ box: object, view: object, width: number, height: number } | null} */
  let watched = null;
  // The headlight beams (spec 29-03), all in one layer under every car and ghost.
  /** @type {{ car: Graphics, bots: Graphics[], remotes: Graphics[] }} */
  let beams = { car: new Graphics(), bots: [], remotes: [] };
  /** Put a beam where its car is. @param {Graphics} beam
   * @param {{ x: number, y: number, heading: number, scale?: number } | null | undefined} at */
  const aim = (beam, at, alpha = 1) => {
    const scale = at ? (at.scale ?? 1) : 0;
    beam.visible = scale > 0;
    if (!at) return;
    beam.position.set(at.x, at.y);
    beam.rotation = at.heading;
    beam.scale.set(scale / FINE);
    beam.alpha = alpha;
  };
  // The next-tile marks: one square each, moved to the tile, given its strength and its colour. A
  // jump is marked on its ramps alone, so a mark has two squares more, one for each way it lies.
  // Two marks: on a split road the next tile of each way is marked (spec 32-12).
  const newMark = () => {
    const square = new Graphics();
    return {
      square,
      /** @type {Graphics[]} */
      ramps: [],
      /** The one shown last: the square, or a jump's. */
      shown: square,
    };
  };
  let markers = [newMark(), newMark()];
  /** A mark as the browser tests see it. @param {ReturnType<typeof newMark>} marker */
  const tintOf = ({ shown }) =>
    shown.visible
      ? {
          x: shown.x,
          y: shown.y,
          alpha: shown.alpha,
          look: shown.tint === DIM ? "dim" : "tint",
        }
      : null;
  // Where a car in the air is drawn: above every car and road.
  /** @type {RenderLayer | null} */
  let above = null;
  /** @param {Container} node @param {number} [air] */
  const fly = (node, air = 0) => {
    if (!above) return;
    if (air > 0) above.attach(node);
    else if (node.parentRenderLayer) above.detach(node);
  };
  // The tyre marks: a fixed pool of dashes made when the scene is built, moved and faded as needed.
  /** @type {Graphics[]} */
  let dashes = [];
  let dashesShown = 0;
  // The flames: two puffs at the back of the car, made when the scene is built.
  let flames = new Container();
  /** Where the car is on the screen and how long, in pixels: the menu keeps it beside its card. */
  let carOnScreen = { x: 0, y: 0, size: 0 };
  let carLength = 0;
  /** The cars of a live race, by slot, as the lobby gave their looks. @type {Car[]} */
  let remoteCars = [];
  // The cups and cereal of the track (spec 27-04), and where each is drawn.
  /** @type {Graphics[]} */
  let things = [];
  /** The kinds of the puddles, then the speed boost pads, for the browser tests. @type {string[]} */
  let spills = [];
  /** Whether the road is drawn: not on an open table. For the browser tests. */
  let road = true;
  // The random boost (spec 30-04): made once a scene, then shown, moved and faded.
  let pickup = new Container();
  // What the last drawing showed: the car's pose and the canvas size. Null means draw again.
  /** @type {number[] | null} */
  let drawn = null;

  return {
    /**
     * Build the fixed parts for a track, in place of the ones before.
     * @param {{ track: Track, mode?: import("../game/track.js").Mode, world: World, car: Car,
     *   props: Prop[], opponents?: number,
     *   objects?: readonly import("../game/objects.js").Thing[] }} scene `objects` are the cups and
     *   loops where they start
     */
    show({ track, mode = "laps", world, car: model, props: placed, opponents = 0, objects = [] }) {
      for (const child of stage.removeChildren()) child.destroy({ children: true });
      for (const r of remotes) {
        if (!r.body.destroyed) r.body.destroy({ children: true });
        if (!r.tag.destroyed) r.tag.destroy();
      }
      remotesIn = false;
      // The floor art is red diamonds on a cream clear, which costs less than painting both.
      app.renderer.background.color = world.floorTiles?.cream ?? world.colours.floor;
      tableColour = world.colours.table;
      floorColour = world.colours.floor;

      const floor = drawFloor(track, world);
      floor.label = "floor";
      const table = drawTable(track, world);
      table.label = "table";
      const pieces = new Graphics();
      pieces.label = "track";
      // An open table has no road: only the start and finish lines, and its cereal.
      road = track.open !== true;
      for (const tile of track.tiles) {
        // A jump's ramps are drawn on an open table too.
        (road || tile.type === "jump" ? drawTile : drawStartLine)(pieces, tile, world);
      }
      // Puddles over road and table, then the lines again, then the speed boost pads: all under
      // the tyre marks and the next-tile mark.
      const puddles = spillsOf(track);
      const pads = roadShapes(track, mode);
      spills = [...puddles, ...pads].map((p) => p.item);
      if (puddles.length) {
        const g = new Graphics();
        g.label = "spills";
        for (const { shapes } of puddles) drawShapes(g, shapes);
        g.scale.set(1 / FINE);
        // Nothing is drawn past the table's edge.
        const clip = new Graphics().rect(0, 0, track.cols, track.rows).fill(0xffffff);
        g.mask = clip;
        const lines = new Graphics();
        for (const tile of track.tiles) drawStartLine(lines, tile, world);
        pieces.addChild(clip, g, lines);
      }
      if (pads.length) {
        const g = new Graphics();
        g.label = "pads";
        for (const { shapes } of pads) drawShapes(g, shapes);
        g.scale.set(1 / FINE);
        pieces.addChild(g);
      }
      // The tyre marks: above the track, below everything else, all made now and none later.
      const dash = new GraphicsContext()
        .rect(-DASH.w / 2, -DASH.h / 2, DASH.w, DASH.h)
        .fill({ color: DASH.colour });
      dashes = Array.from({ length: POOL }, () => {
        const g = new Graphics(dash);
        g.visible = false;
        pieces.addChild(g);
        return g;
      });
      dashesShown = 0;
      // The tints are children of the track, so they are drawn above the pieces and below the props.
      const third = 1 / 3;
      const jumps = track.tiles.some((t) => t.type === "jump");
      markers = [newMark(), newMark()];
      for (const marker of markers) {
        marker.square.rect(0, 0, 1, 1).fill({ color: 0xffffff });
        // Upright (1 by 3), then level (3 by 1), each in a box of 1 by 1 scaled to the piece.
        marker.ramps = jumps
          ? [
              new Graphics().rect(0, 0, 1, third).rect(0, 2 * third, 1, third),
              new Graphics().rect(0, 0, third, 1).rect(2 * third, 0, third, 1),
            ].map((g) => g.fill({ color: 0xffffff }))
          : [];
        for (const g of [marker.square, ...marker.ramps]) {
          g.visible = false;
          pieces.addChild(g);
        }
      }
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
      // Cups and cereal above the props, below the cars; each is drawn once and then only moved.
      const solids = new Container();
      solids.label = "objects";
      // Every loop of cereal is the same drawing, shared: an open table has hundreds.
      const loop = new GraphicsContext();
      const one = new Graphics(loop);
      drawShapes(one, loopShapes(0, 0));
      things = objects.map((thing) => {
        const g = thing.kind === "cereal" ? new Graphics(loop) : new Graphics();
        if (thing.kind === "cup") drawShapes(g, thingShapes(thing), thing.x, thing.y);
        g.scale.set(1 / FINE);
        g.position.set(thing.x, thing.y);
        solids.addChild(g);
        return g;
      });
      one.destroy();
      // The random boost, above the spills and below the cars.
      const arrows = new Graphics();
      drawShapes(arrows, pickupShapes());
      arrows.scale.set(1 / FINE);
      pickup = new Container();
      pickup.label = "pickup";
      pickup.addChild(arrows);
      pickup.visible = false;

      // The car last, so it is above everything; its shadow falls the same way whatever it faces.
      car.root = new Container();
      car.root.label = "car";
      const { length, width } = model;
      carLength = length;
      const soft = () => {
        const root = new Container();
        root.addChild(carSprite(model.art, "shadow"));
        root.position.set(SHADOW.x, SHADOW.y);
        return root;
      };
      car.shadow = soft();
      car.body = carBody(model);
      car.lights = rearLights(model.lamps);
      car.root.addChild(car.shadow, car.body, car.lights.root);
      ghost.root = new Container();
      ghost.root.label = "ghost";
      ghost.root.addChild(carBody(model, GHOST_ALPHA));
      ghost.root.visible = false;
      rival.root = new Container();
      rival.root.label = "rival";
      // No lamps: in one see-through colour they would only show as darker patches.
      rival.root.addChild(carSprite(model.art, "silhouette", RIVAL, RIVAL_ALPHA));
      rival.root.visible = false;
      // The other cars: all made now, shown only in a live race.
      remoteCars = [];
      remotes = Array.from({ length: OTHERS }, (_, slot) => {
        const body = new Container();
        body.label = `remote-${slot}`;
        body.addChild(carBody(model, REMOTE_ALPHA));
        const lights = rearLights(model.lamps);
        body.addChild(lights.root);
        body.visible = false;
        const tag = new Text({
          text: names[slot] ?? "",
          style: {
            fontSize: 100 * TAG.size,
            fill: 0xffffff,
            fontFamily: "sans-serif",
            fontWeight: "700",
            stroke: { color: 0x101820, width: 100 * TAG.size * 0.2 },
          },
          resolution: 2,
        });
        tag.label = `remote-name-${slot}`;
        tag.anchor.set(0.5, 1);
        tag.scale.set(1 / FINE);
        tag.visible = false;
        return { body, tag, lights };
      });
      // The flames: one puff each side of the rear, nose up, under the car, over the marks.
      flames.destroy({ children: true });
      flames = new Container();
      flames.label = "flames";
      for (const side of [-1, 1]) {
        const puff = new Container();
        puff.addChild(carSprite(model.art, "flame"));
        puff.position.set(side * width * 0.25, length / 2 + (length * FLAME_LONG) / 2);
        flames.addChild(puff);
      }
      flames.visible = false;
      bots = OPPONENT_CARS.slice(0, opponents).map((bot) => {
        const root = new Container();
        const shadow = soft();
        const body = carBody(bot);
        const lights = rearLights(bot.lamps);
        root.addChild(shadow, body, lights.root);
        return { root, shadow, body, lights };
      });
      // Every car's beam, drawn once: the lamps are where they are on any look.
      const shape = beamShape(model.lamps);
      const beam = () => {
        const g = new Graphics(shape);
        g.visible = false;
        return g;
      };
      beams = { car: beam(), bots: bots.map(beam), remotes: remotes.map(beam) };
      const lightLayer = new Container();
      lightLayer.label = "beams";
      lightLayer.addChild(beams.car, ...beams.bots, ...beams.remotes);
      stage.addChild(floor, table, pieces, layer);
      if (things.length) stage.addChild(solids);
      // Only a track with random boosts has a layer for them.
      if (track.boosts) stage.addChild(pickup);
      stage.addChild(lightLayer);
      stage.addChild(rival.root, ghost.root, flames, car.root);
      if (bots.length) {
        const under = new Container();
        under.label = "opponents";
        under.addChild(...bots.map((b) => b.root));
        stage.addChildAt(under, stage.children.indexOf(flames));
      }
      above = null;
      if (track.tiles.some((t) => t.type === "jump")) {
        above = new RenderLayer();
        above.label = "air";
        stage.addChild(above);
      }
      drawn = null;
    },

    /** @param {{ x: number, y: number, heading: number, scale?: number, air?: number }} pose where the car is,
     *   and how big: it shrinks as it falls off the table
     * @param {{ x: number, y: number, heading: number, scale: number } | null} [other] where the
     *   ghost is, if there is one
     * @param {{ x: number, y: number, cols: number, rows: number, alpha: number,
     *   look: "tint" | "dim", gap?: boolean }[]} [marks] the
     *   tiles to mark, at most two, how strongly, and whether tinted or darkened
     * @param {{ marks: ReturnType<typeof import("../game/marks.js").createMarks>, time: number } | null} [trail]
     *   the tyre marks and the race's step count, which fades them
     * @param {{ x: number, y: number, heading: number, scale: number } | null} [board] where the
     *   board ghost is, if one is raced against
     * @param {{ boost: number, time: number, still: boolean } | null} [boost] the car's boost
     *   steps left, the race's step count that flickers it, and whether motion is reduced
     * @param {{ slot: number, x: number, y: number, heading: number, scale: number, dim: boolean, braking?: boolean, reversing?: boolean, air?: boolean }[] | null} [others]
     *   the other cars of a live race, by slot
     * @param {{ x: number, y: number, heading: number, scale: number, air?: number }[] | null} [computer] the
     *   computer's cars, in start-slot order
     * @param {{ x: number, y: number, cols: number, rows: number } | null} [watch] a spectator's
     *   view: the whole of this box, and no car of one's own
     * @param {{ list: readonly import("../game/objects.js").Thing[], moved: number } | null} [solid]
     *   the race's cups and loops, and a count that changes when one has moved
     * @param {{ car: boolean, computer: boolean[], back: { car: boolean, computer: boolean[] } }
     *   | null} [brakes] who is braking and who is backing up, among the player's and the computer's
     *   cars
     * @param {{ x: number, y: number, heading: number, alpha: number } | null} [boostHere] the
     *   random boost there is now */
    render(
      pose,
      other = null,
      marks = [],
      trail = null,
      board = null,
      boost = null,
      others = null,
      computer = null,
      watch = null,
      solid = null,
      brakes = null,
      boostHere = null,
    ) {
      const lit = boost !== null && boost.boost > 0;
      const { width, height } = app.screen;
      const scale = pose.scale ?? 1;
      const now = [
        pose.x,
        pose.y,
        pose.heading,
        scale,
        width,
        height,
        other ? 1 : 0,
        other?.x ?? 0,
        other?.y ?? 0,
        other?.heading ?? 0,
        other?.scale ?? 0,
        // The board ghost moves, or is switched off, while the player's car stands still.
        board ? 1 : 0,
        board?.x ?? 0,
        board?.y ?? 0,
        board?.heading ?? 0,
        board?.scale ?? 0,
        marks.length,
        // Marks fading change the picture every step; once they are gone it stays still.
        trail?.marks.fading(trail.time) || dashesShown > 0 ? (trail?.time ?? -2) : -1,
        // The flames change every step while there is a boost, and are off otherwise.
        lit ? strength(boost.time, boost.still) : -1,
        others?.length ?? -1,
        watch ? 1 : 0,
        solid?.moved ?? -1,
        brakes?.car ? 1 : 0,
        brakes?.back.car ? 1 : 0,
        boostHere?.x ?? -1,
        boostHere?.y ?? -1,
        boostHere?.alpha ?? 0,
        pose.air ?? 0,
      ];
      for (const m of marks) now.push(m.x, m.y, m.alpha, m.cols, m.rows, m.gap ? 1 : 0);
      for (const o of others ?? []) {
        now.push(
          o.slot,
          o.x,
          o.y,
          o.heading,
          o.scale,
          o.dim ? 1 : 0,
          o.braking ? 1 : 0,
          o.reversing ? 1 : 0,
          o.air ? 1 : 0,
        );
      }
      for (let i = 0; i < bots.length; i++) {
        const c = computer?.[i];
        now.push(c?.x ?? 0, c?.y ?? 0, c?.heading ?? 0, c?.scale ?? 0, c?.air ?? 0);
        now.push(brakes?.computer[i] ? 1 : 0, brakes?.back.computer[i] ? 1 : 0);
      }
      if (drawn && now.length === drawn.length && now.every((v, i) => v === drawn?.[i])) return;
      drawn = now;
      const camera = watch ? fit(width, height, watch) : view(width, height, pose.x, pose.y);
      watched = watch && { box: watch, view: camera, width, height };
      // A spectator's names keep the size on screen a racer sees.
      const zoom = watch ? height / TILES_HIGH / camera.scale : 1;
      carOnScreen = { x: width / 2, y: height / 2, size: carLength * camera.scale };
      stage.scale.set(camera.scale);
      stage.position.set(camera.x, camera.y);
      car.root.position.set(pose.x, pose.y);
      car.root.scale.set(scale);
      car.root.visible = scale > 0 && !watch;
      car.lights.show(brakes?.car ?? false, brakes?.back.car ?? false);
      // In the air the car grows over a shadow that stays on the ground, and has no beams.
      const air = pose.air ?? 0;
      car.body.scale.set(lifted(air));
      car.lights.root.scale.set(lifted(air));
      fly(car.root, air);
      aim(beams.car, watch || air > 0 ? null : pose);
      pickup.visible = boostHere !== null;
      if (boostHere) {
        pickup.position.set(boostHere.x, boostHere.y);
        pickup.rotation = boostHere.heading;
        pickup.alpha = boostHere.alpha;
      }
      markers.forEach((marker, i) => {
        marker.shown.visible = false;
        const mark = marks[i];
        if (!mark) return;
        const ramp = mark.gap ? marker.ramps[mark.cols > mark.rows ? 1 : 0] : undefined;
        const shown = ramp ?? marker.square;
        marker.shown = shown;
        shown.visible = true;
        shown.position.set(mark.x, mark.y);
        shown.scale.set(mark.cols, mark.rows);
        shown.alpha = mark.alpha;
        shown.tint = mark.look === "dim" ? DIM : TINT;
      });
      if (trail) {
        dashesShown = 0;
        for (let i = 0; i < POOL; i++) {
          const a = trail.marks.alpha(i, trail.time);
          dashes[i].visible = a > 0;
          if (a <= 0) continue;
          dashes[i].position.set(trail.marks.x[i], trail.marks.y[i]);
          dashes[i].rotation = trail.marks.heading[i];
          dashes[i].alpha = a;
          dashesShown += 1;
        }
      }
      ghost.root.visible = other !== null && other.scale > 0;
      if (other) {
        ghost.root.position.set(other.x, other.y);
        ghost.root.rotation = other.heading;
        ghost.root.scale.set(other.scale);
      }
      rival.root.visible = board !== null && board.scale > 0;
      if (board) {
        rival.root.position.set(board.x, board.y);
        rival.root.rotation = board.heading;
        rival.root.scale.set(board.scale);
      }
      flames.visible = lit && scale > 0 && !watch && air === 0;
      if (lit) {
        flames.position.set(pose.x, pose.y);
        flames.rotation = pose.heading;
        flames.scale.set(scale);
        flames.alpha = strength(boost.time, boost.still);
      }
      if (others && !remotesIn) {
        // Under the flames and the car, over everything else.
        for (const r of remotes) {
          const at = stage.children.length - 2;
          stage.addChildAt(r.body, at);
          stage.addChildAt(r.tag, at + 1);
        }
        remotesIn = true;
      }
      for (const r of remotes) r.body.visible = r.tag.visible = false;
      for (const beam of beams.remotes) beam.visible = false;
      for (const o of others ?? []) {
        const r = remotes[o.slot];
        if (!r) continue;
        r.body.visible = r.tag.visible = o.scale > 0;
        r.body.position.set(o.x, o.y);
        r.body.rotation = o.heading;
        // Only that it is in the air is known of a friend's car: the flight's top.
        r.body.scale.set(o.scale * (o.air ? lifted(0.5) : 1));
        fly(r.body, o.air ? 1 : 0);
        r.body.alpha = o.dim ? REMOTE_DIM : 1;
        r.lights.show(o.braking ?? false, o.reversing ?? false);
        if (!o.air) aim(beams.remotes[o.slot], o, r.body.alpha);
        r.tag.position.set(o.x, o.y - TAG.lift * zoom);
        r.tag.alpha = o.dim ? REMOTE_DIM : 1;
        r.tag.scale.set((nameScale * zoom) / FINE);
        r.tag.visible = r.body.visible && nameScale > 0;
      }
      for (let i = 0; i < things.length; i++) {
        const thing = solid?.list[i];
        if (!thing) continue;
        const left = thing.scale ?? 1;
        things[i].position.set(thing.x, thing.y);
        // One that left the table shrinks, then is not drawn.
        things[i].scale.set(left / FINE);
        things[i].visible = left > 0;
      }
      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        const c = computer?.[i];
        b.root.visible = !!c && c.scale > 0;
        b.lights.show(brakes?.computer[i] ?? false, brakes?.back.computer[i] ?? false);
        const up = c?.air ?? 0;
        aim(beams.bots[i], up > 0 ? null : c);
        b.body.scale.set(lifted(up));
        b.lights.root.scale.set(lifted(up));
        fly(b.root, up);
        if (!c) continue;
        b.root.position.set(c.x, c.y);
        b.root.scale.set(c.scale);
        b.shadow.rotation = c.heading;
        b.body.rotation = c.heading;
        b.lights.root.rotation = c.heading;
      }
      car.shadow.rotation = pose.heading;
      car.body.rotation = pose.heading;
      car.lights.root.rotation = pose.heading;
      app.render();
    },

    /**
     * The names over the other cars, by slot (text, never markup), cut to the 24 characters a name
     * may have. Draws again.
     * @param {string[]} list
     */
    setNames(list) {
      names = list.map((n) => n.slice(0, TAG.longest));
      remotes.forEach((r, i) => (r.tag.text = names[i] ?? ""));
      drawn = null;
    },

    /**
     * The other cars' looks, by slot (spec 15-03): each is redrawn in its own. A slot with none
     * keeps the player's parts until the next scene.
     * @param {import("../game/cars.js").Look[]} list
     */
    setLooks(list) {
      remoteCars = list.map((look) => makeCar(look));
      remotes.forEach((r, i) => {
        const other = remoteCars[i];
        if (!other) return;
        for (const old of r.body.removeChildren()) old.destroy({ children: true });
        r.lights = rearLights(other.lamps);
        r.body.addChild(carBody(other, REMOTE_ALPHA), r.lights.root);
      });
      drawn = null;
    },

    /** How big the names are drawn (spec 15-01). Draws again. @param {keyof typeof TAG_SIZES} size */
    setNameSize(size) {
      nameScale = TAG_SIZES[size];
      drawn = null;
    },

    /** What the browser tests check: the layers in drawing order and how much is drawn. */
    info() {
      /** Which cars show this rear light. @param {"brake" | "reverse"} kind */
      const lit = (kind) => ({
        car: car.root.visible && car.lights[kind].visible,
        opponents: bots.map((b) => b.root.visible && b.lights[kind].visible),
        remotes: remotes
          .filter((r) => r.body.visible && r.lights[kind].visible)
          .map((r) => r.body.label),
      });
      return {
        layers: stage.children.map((c) => c.label),
        watch: watched,
        carVisible: car.root.visible,
        props,
        spills,
        road,
        pickup: pickup.visible ? { x: pickup.x, y: pickup.y, alpha: pickup.alpha } : null,
        // A size only for one that left the table.
        things: things.map((g) => {
          const size = g.scale.x * FINE;
          return { x: g.x, y: g.y, ...(size < 0.999 ? { size, visible: g.visible } : {}) };
        }),
        carArt: drawnFrom(car.body),
        remoteArt: remotes
          .slice(0, remoteCars.length)
          .filter((r) => r.body.visible)
          .map((r) => drawnFrom(/** @type {Container} */ (r.body.children[0]))),
        ghostAlpha: GHOST_ALPHA,
        brakeLights: lit("brake"),
        reverseLights: lit("reverse"),
        beams: [
          ["car", beams.car],
          ...beams.bots.map((g, i) => [`opponent-${i}`, g]),
          ...beams.remotes.map((g, i) => [`remote-${i}`, g]),
        ]
          .map(([of, g]) => ({ of, g: /** @type {Graphics} */ (g) }))
          .filter(({ g }) => g.visible)
          .map(({ of, g }) => ({
            of,
            x: g.x,
            y: g.y,
            heading: g.rotation,
            scale: g.scale.x * FINE,
            alpha: g.alpha,
          })),
        opponents: bots
          .filter((b) => b.root.visible)
          .map(({ root, body }) => ({
            x: root.x,
            y: root.y,
            heading: body.rotation,
            scale: root.scale.x,
          })),
        opponentArt: bots.map((b) => drawnFrom(b.body)),
        rivalColour: RIVAL,
        rivalArt: drawnFrom(rival.root),
        remotes: remotes.filter((r) => r.body.visible).map((r) => r.body.label),
        remoteNames: remotes.filter((r) => r.body.visible).map((r) => r.tag.text),
        remoteNameTags: remotes
          .filter((r) => r.tag.visible)
          .map((r) => ({ text: r.tag.text, scale: Math.round(r.tag.scale.x * FINE * 100) / 100 })),
        ghostVisible: ghost.root.visible,
        rivalVisible: rival.root.visible,
        marks: dashesShown,
        car: carOnScreen,
        flames: {
          shown: flames.visible,
          count: flames.children.length,
          strength: flames.alpha,
          x: flames.x,
          y: flames.y,
          heading: flames.rotation,
        },
        tint: tintOf(markers[0]),
        tints: markers.map(tintOf).filter((t) => t !== null),
        /** How much bigger the player's car is drawn: 1 on the ground. */
        lift: car.body.scale.x,
        objects: count(app.stage),
        tableColour,
        floorColour,
      };
    },
  };
}
