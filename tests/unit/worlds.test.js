import assert from "node:assert/strict";
import test from "node:test";
import { CARS, TOY_CAR, carLayers } from "../../src/game/cars.js";
import { BREAKFAST, WORLDS } from "../../src/game/worlds.js";
import { TEST_CAR, TEST_WORLD } from "../worlds.js";
import { artText, elements } from "../art.js";

const SHAPES = ["circle", "ellipse", "rect", "roundRect"];
const colour = (/** @type {unknown} */ c) => Number.isInteger(c) && c >= 0 && c <= 0xffffff;
const positive = (/** @type {unknown} */ n) => typeof n === "number" && n > 0 && Number.isFinite(n);

/** @param {import("../../src/game/worlds.js").Part[]} parts @param {string} where */
function checkParts(parts, where) {
  assert.ok(parts.length > 0, where);
  for (const p of parts) {
    assert.ok(SHAPES.includes(p.shape), `${where}: ${p.shape}`);
    assert.ok(colour(p.colour), `${where}: colour`);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `${where}: place`);
    if (p.shape === "circle") assert.ok(positive(p.r), `${where}: r`);
    else assert.ok(positive(p.w) && positive(p.h), `${where}: size`);
    assert.ok(p.alpha === undefined || (p.alpha > 0 && p.alpha <= 1), `${where}: alpha`);
  }
}

/** Relative luminance and contrast ratio, as WCAG defines them. @param {number} c */
const luminance = (c) => {
  const [r, g, b] = [c >> 16, (c >> 8) & 0xff, c & 0xff].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** @param {number} a @param {number} b */
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** Clearly distinct shapes on a phone outdoors: WCAG's 3 to 1 for graphics. */
const DISTINCT = 3;

/**
 * The shapes a car is drawn from, each with the colour it shows.
 * @param {import("../../src/game/cars.js").Car} car
 */
const carShapes = (car) =>
  carLayers(car.look).flatMap(({ file, colour }) =>
    elements(artText(`cars/${car.art}`, `${file}.svg`))
      .slice(1)
      .map((e) => ({
        ...e,
        colour: colour ?? Number.parseInt(e.attributes.fill.slice(1), 16),
      })),
  );

test("every world, the test one too, is valid data", () => {
  assert.deepEqual(WORLDS, [BREAKFAST]);
  for (const world of [...WORLDS, TEST_WORLD]) {
    assert.ok(world.id && world.name);
    for (const [name, c] of Object.entries(world.colours))
      assert.ok(colour(c), `${world.id}.${name}`);
    for (const surface of [world.surface.road, world.surface.offRoad]) {
      assert.ok(positive(surface.grip) && positive(surface.speed) && surface.speed <= 1);
    }
    assert.ok(positive(world.track.edge));
    const { props } = world;
    assert.ok(Number.isInteger(props.onGrid) && props.onGrid >= 0);
    assert.ok(props.kinds.length > 0);
    for (const kind of props.kinds) {
      // Props go only on empty cells: the table ends at the grid (spec 03-04).
      assert.ok(positive(kind.radius) && kind.radius <= 0.45, `${kind.kind} fits a cell`);
      checkParts(kind.parts, kind.kind);
    }
  }
});

test("the breakfast world keeps the driving of spec 02-02: off road at 40%, grip unchanged", () => {
  assert.deepEqual(BREAKFAST.surface, {
    road: { grip: 1, speed: 1 },
    offRoad: { grip: 1, speed: 0.4 },
  });
});

test("every car, the test one too, is valid data with a shape of its own", () => {
  assert.deepEqual(CARS, [TOY_CAR]);
  for (const car of [...CARS, TEST_CAR]) {
    for (const key of [
      "topSpeed",
      "acceleration",
      "braking",
      "coasting",
      "turnRate",
      "grip",
      "length",
      "width",
    ]) {
      assert.ok(positive(car[/** @type {keyof typeof car} */ (key)]), key);
    }
    for (const { attributes: at } of carShapes(car)) {
      // A shape's farthest point from the car's middle, taken along its longer side.
      const [w, h] = [Number(at.width), Number(at.height)];
      const centre = Math.hypot(Number(at.x) + w / 2, Number(at.y) + h / 2);
      assert.ok(centre + Math.max(w, h) / 2 <= car.length, "the shape stays the car's size");
    }
  }
});

test("readable: road and table contrast, and some part of the car stands out on each", () => {
  for (const world of WORLDS) {
    const { road, table } = world.colours;
    assert.ok(contrast(road, table) >= DISTINCT, `${world.id}: road on table`);
    for (const car of CARS) {
      for (const ground of [road, table]) {
        const best = Math.max(...carShapes(car).map((p) => contrast(p.colour, ground)));
        assert.ok(best >= DISTINCT, `${world.id}: car on ${ground.toString(16)}`);
      }
    }
  }
});

test("the table's edge reads clearly: the floor below is far darker than the table", () => {
  for (const world of WORLDS) {
    const { floor, table } = world.colours;
    assert.ok(colour(floor), `${world.id}: a floor colour`);
    assert.ok(contrast(floor, table) >= DISTINCT, `${world.id}: table on floor`);
  }
});

test("the breakfast table has a rim and a diner floor in its data (spec 07-10)", () => {
  const { tableRim, floorTiles } = BREAKFAST;
  assert.ok(tableRim && colour(tableRim.colour), "a rim colour");
  assert.ok(tableRim.width > 0 && tableRim.width <= 0.1, "a thin band, in tiles");
  assert.ok(floorTiles && colour(floorTiles.red) && colour(floorTiles.cream), "two tile colours");
  assert.ok(contrast(floorTiles.red, floorTiles.cream) >= 3, "the two tiles tell apart");
});

test("every world's menu panel is readable: text, muted text and white on the accent", () => {
  for (const world of [...WORLDS, TEST_WORLD]) {
    const { panel } = world;
    for (const name of ["background", "text", "muted", "border", "accent"])
      assert.ok(colour(panel[name]), `${world.id}.panel.${name}`);
    assert.ok(positive(panel.radius), "radius");
    const { dx, dy, blur, alpha } = panel.shadow;
    assert.ok([dx, dy, blur].every(Number.isFinite) && blur >= 0, "shadow offset and blur");
    assert.ok(alpha > 0 && alpha <= 1, "shadow alpha");
    assert.ok(contrast(panel.text, panel.background) >= 4.5, `${world.id}: text`);
    assert.ok(contrast(panel.muted, panel.background) >= 4.5, `${world.id}: muted text`);
    assert.ok(contrast(0xffffff, panel.accent) >= 4.5, `${world.id}: white on the accent`);
    // The gear sits on the dimmed table, outside the card.
    const dimmed = (/** @type {number} */ c) =>
      [16, 8, 0].reduce((sum, s) => sum + ((((c >> s) & 0xff) * 0.7) << s), 0);
    assert.ok(contrast(0xffffff, dimmed(world.colours.table)) >= 3, `${world.id}: gear`);
  }
});

/** A colour laid over another at an opacity, as the screen shows it. */
const over = (/** @type {{ colour: number, alpha: number }} */ top, /** @type {number} */ under) =>
  [16, 8, 0].reduce(
    (sum, s) =>
      sum +
      (Math.round(
        ((top.colour >> s) & 0xff) * top.alpha + ((under >> s) & 0xff) * (1 - top.alpha),
      ) <<
        s),
    0,
  );

test("every world's driving buttons are readable: each icon on its button, held included, and the rim on the road", () => {
  for (const world of [...WORLDS, TEST_WORLD]) {
    const b = world.buttons;
    const { table, road } = world.colours;
    for (const c of [
      b.icon,
      b.iconHeld,
      b.brake,
      b.gas,
      b.glass.colour,
      b.rim.colour,
      b.heldFill.colour,
    ])
      assert.ok(colour(c), `${world.id}.buttons colours`);
    for (const a of [b.glass.alpha, b.rim.alpha, b.heldFill.alpha])
      assert.ok(a > 0 && a <= 1, `${world.id}.buttons alpha`);
    const glass = over(b.glass, table);
    const held = over(b.heldFill, table);
    assert.ok(contrast(b.icon, glass) >= 3, `${world.id}: icon on glass`);
    assert.ok(contrast(b.iconHeld, held) >= 3, `${world.id}: held icon on the held key`);
    assert.ok(contrast(b.icon, b.brake) >= 3, `${world.id}: icon on brake`);
    assert.ok(contrast(b.icon, b.gas) >= 3, `${world.id}: icon on gas`);
    // The road passes under the buttons: the rim shows against it too.
    assert.ok(
      contrast(over(b.rim, over(b.glass, road)), over(b.glass, road)) >= 3,
      `${world.id}: rim`,
    );
  }
});

test("the builder's problem line is readable on the panel colour (specs 07-03 and 19-04)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../../src/style.css", import.meta.url), "utf8");
  /** The declarations of the first rule that starts with this selector. @param {string} selector */
  const rule = (selector) => {
    const m = new RegExp(`^${selector} \\{([^}]*)\\}`, "m").exec(css);
    assert.ok(m, `${selector} has a rule`);
    return m[1];
  };
  assert.match(rule("#builder"), /background: var\(--panel-bg\)/);
  assert.match(rule("#builder"), /\scolor: var\(--panel-text\)/);
  // The line takes the screen's colour, never one of its own.
  assert.doesNotMatch(rule("#problems"), /color/);
  for (const { id, panel } of [...WORLDS, TEST_WORLD]) {
    assert.ok(contrast(panel.text, panel.background) >= 4.5, `${id}: problem text`);
  }
});
