// The Themes screen (specs 13-03 and 37-04): the track theme, the car theme and the car's colours,
// with the car and a track drawn as chosen. A tap applies at once (no Save); the screen only chooses,
// and the rules never read any of it.
import {
  CLASSIC,
  PATTERNS,
  PRIMARIES,
  SECONDARIES,
  SHADES,
  STYLES,
  isThemed,
  makeCar,
} from "../game/cars.js";
import { SHORT_LOOP } from "../game/tracks.js";
import { THEMES, themedWorld } from "../game/worlds.js";
import { onTap } from "../input/tap.js";
import { isArtLoaded, loadLookArt, tryLoadArt } from "../render/art.js";
import { trackSvg } from "../render/tiles.js";
import { carSvg } from "./car-svg.js";

/** What a colour or pattern is called, for a screen reader and for the tests. @param {string} word */
const named = (word) => word[0].toUpperCase() + word.slice(1);

/**
 * @typedef {import("../game/cars.js").Look} Look
 * @param {{ look: Look, theme: string | undefined, onChange: (look: Look) => void,
 *   onTheme: (theme: string) => void, onBack: () => void }} options
 * @returns {{ show: (look: Look, theme: string | undefined) => void }}
 */
export function createCarScreen({ look, theme, onChange, onTheme, onBack }) {
  const byId = (/** @type {string} */ id) =>
    /** @type {HTMLElement} */ (document.getElementById(id));
  const preview = byId("car-preview");
  const mini = byId("car-mini");
  const secondaryRow = byId("car-secondary");
  const trackPreview = byId("track-preview");
  const status = byId("theme-status");
  let current = look;
  let track = theme ?? CLASSIC;
  /** Which of the two previews could not load its theme. */
  const failed = { car: false, track: false };
  /** The newest load of each preview: an older one that finishes is ignored. */
  const asked = { car: 0, track: 0 };

  /**
   * One button per word in a row; a tap that changes the look reports it.
   * @param {string} id the row
   * @param {readonly string[]} words
   * @param {"primary" | "secondary" | "pattern"} part
   * @param {(button: HTMLButtonElement, word: string) => void} dress
   */
  const row = (id, words, part, dress) => {
    for (const word of words) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.part = part;
      button.dataset.word = word;
      button.setAttribute("aria-label", named(word));
      dress(button, word);
      onTap(button, () => {
        if (current[part] !== word) choose({ [part]: word });
      });
      byId(id).append(button);
    }
  };
  /** @param {HTMLButtonElement} button @param {string} word */
  const swatch = (button, word) => {
    const dot = document.createElement("span");
    dot.className = "swatch";
    dot.style.setProperty(
      "--shade",
      `#${SHADES[/** @type {keyof typeof SHADES} */ (word)].toString(16).padStart(6, "0")}`,
    );
    button.append(dot);
  };
  row("car-primary", PRIMARIES, "primary", swatch);
  row("car-secondary-buttons", SECONDARIES, "secondary", swatch);
  row("car-pattern", PATTERNS, "pattern", () => {});

  const say = () =>
    (status.textContent = failed.car || failed.track ? "Not available right now" : "");

  /** The large car and the small one on the Account screen, as far as their theme is there. */
  const drawCar = () => {
    const car = carSvg(makeCar(current));
    preview.innerHTML = car
      .replace("<svg ", '<svg role="img" aria-label="Your car" ')
      .replace(' aria-hidden="true"', "");
    mini.innerHTML = car;
  };
  const drawTrack = () => {
    const wanted = themedWorld(track);
    const world = isArtLoaded(`worlds/${wanted.art}`) ? wanted : themedWorld(CLASSIC);
    trackPreview.innerHTML = trackSvg(SHORT_LOOP, world, "laps");
  };
  /**
   * Draw a preview at once when its files are there; else keep the old picture until they are.
   * @param {"car" | "track"} which @param {string} folder
   * @param {() => Promise<boolean>} load @param {() => void} draw
   */
  const drawWhenLoaded = (which, folder, load, draw) => {
    const token = ++asked[which];
    failed[which] = false;
    say();
    if (isArtLoaded(folder)) return draw();
    void load().then((ok) => {
      if (token !== asked[which]) return;
      failed[which] = !ok;
      say();
      draw();
    });
  };
  const showCar = () =>
    drawWhenLoaded("car", `cars/${makeCar(current).art}`, () => loadLookArt(current), drawCar);
  const showWorld = () => {
    const folder = `worlds/${themedWorld(track).art}`;
    drawWhenLoaded("track", folder, () => tryLoadArt([folder]), drawTrack);
  };

  /** Keep a change to the look and show it. @param {Partial<Look>} change */
  const choose = (change) => {
    current = { ...current, ...change };
    mark();
    showCar();
    onChange(current);
  };
  onTap(byId("design-on"), () => {
    if (current.pattern === "none") choose({ pattern: "single" });
  });
  onTap(byId("design-off"), () => {
    if (current.pattern !== "none") choose({ pattern: "none" });
  });

  /**
   * The next or previous of a list, wrapping round.
   * @param {readonly { id: string }[]} list @param {string} id @param {number} step
   */
  const turn = (list, id, step) =>
    list[(list.findIndex((t) => t.id === id) + step + list.length) % list.length].id;
  for (const [id, step] of /** @type {const} */ ([
    ["previous", -1],
    ["next", 1],
  ])) {
    onTap(byId(`style-${id}`), () =>
      choose({ style: turn(STYLES, current.style ?? CLASSIC, step) }),
    );
    onTap(byId(`track-${id}`), () => {
      track = turn(THEMES, track, step);
      mark();
      showWorld();
      onTheme(track);
    });
  }

  /** Show the choices: the marked buttons, the themes' names, each pattern drawn in the look. */
  const mark = () => {
    const style = current.style ?? CLASSIC;
    const themed = isThemed(style);
    byId("track-name").textContent = THEMES.find((t) => t.id === track)?.name ?? "";
    byId("style-name").textContent = STYLES.find((t) => t.id === style)?.name ?? "";
    byId("car-patterns").hidden = themed;
    byId("car-designs").hidden = !themed;
    byId("design-on").setAttribute("aria-pressed", String(current.pattern !== "none"));
    byId("design-off").setAttribute("aria-pressed", String(current.pattern === "none"));
    byId("car-unused").textContent = themed
      ? "Not used with the design off"
      : "Not used with no pattern";
    for (const button of byId("car").querySelectorAll("button[data-part]")) {
      const el = /** @type {HTMLElement} */ (button);
      const part = /** @type {keyof Look} */ (el.dataset.part);
      el.setAttribute("aria-pressed", String(current[part] === el.dataset.word));
      // The patterns are today's car's.
      if (part === "pattern" && !themed)
        el.innerHTML = carSvg(
          makeCar({ ...current, pattern: /** @type {Look["pattern"]} */ (el.dataset.word) }),
        );
    }
    // With no pattern the secondary colour is kept but changes nothing.
    secondaryRow.dataset.unused = String(current.pattern === "none");
  };

  onTap(byId("car-back"), onBack);
  const show = () => {
    mark();
    showCar();
    showWorld();
  };
  show();
  return {
    /** @param {Look} now @param {string | undefined} nowTheme */
    show(now, nowTheme) {
      current = now;
      track = nowTheme ?? CLASSIC;
      show();
    },
  };
}
