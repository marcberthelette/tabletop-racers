// What the browser tests expect a car in a look to be drawn from (spec 35-02).
import { carLayers } from "../src/game/cars.js";
import { artText, elements } from "./art.js";

/** The files of a look as the race's scene reports them. @param {import("../src/game/cars.js").Look} look */
export const drawnOf = (look) =>
  carLayers(look).map(({ file, colour }) => ({ file, tint: colour ?? 0xffffff }));

/** The fill of every shape of a look as a picture holds them. @param {import("../src/game/cars.js").Look} look */
export const fillsOf = (look) =>
  carLayers(look).flatMap(({ file, colour }) =>
    elements(artText("cars/toy", `${file}.svg`))
      .slice(1)
      .map((e) =>
        colour === undefined ? e.attributes.fill : `#${colour.toString(16).padStart(6, "0")}`,
      ),
  );
