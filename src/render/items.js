// Where the items of a track lie (specs 27-04, 28-03 and 30-04); what they look like is in the
// world's art files (spec 35-06), which the race and the pictures both draw.
import { roadPoint } from "../game/objects.js";
import { SPOT_TYPES, isObjectKind, liveSpots } from "../game/spots.js";
import { checkTrack, placesOf } from "../game/track.js";

/** The points of a type, by name. */
const TYPES = new Map(SPOT_TYPES.map((t) => [t.type, t]));

/** The art file of a pitcher, an object or a loop. @param {import("../game/objects.js").Thing} thing */
export const thingFile = (thing) =>
  isObjectKind(thing.kind) ? `object-${thing.type}` : thing.kind === "cup" ? "cup" : "loop";

/** How far along its piece each arrow of a speed boost sits, and, with no direction, from it. */
const ARROWS = [0.38, 0.62];
/** A road at least this wide, in tiles, takes the wide arrow: nearer the wide road's than the narrow. */
const WIDE_FROM = 1;

/**
 * Where the two arrows of a speed boost lie on a piece entered from `from`: each with its point and
 * the way it points (radians from north), along the road there, and whether the road is wide. With
 * no race direction both are upright in the middle of the piece, and narrow.
 * @param {import("../game/track.js").Tile} tile @param {import("../game/pieces.js").Port | null} from
 */
export function boostArrows(tile, from) {
  const middle = roadPoint(tile, from, 0.5, 0);
  return ARROWS.map((far) => {
    if (from === null) return { x: middle.x, y: middle.y + (far - 0.5), heading: 0, wide: false };
    const at = roadPoint(tile, from, far, 0);
    const ahead = roadPoint(tile, from, far + 0.01, 0);
    const [left, right] = [-0.5, 0.5].map((side) => roadPoint(tile, from, far, side));
    return {
      ...at,
      heading: Math.atan2(ahead.x - at.x, at.y - ahead.y),
      wide: Math.hypot(right.x - left.x, right.y - left.y) >= WIDE_FROM,
    };
  });
}

/**
 * The speed boost pads of a track raced in `mode`, piece by piece in the order of its tiles.
 * @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode
 */
export function padsOf(track, mode) {
  const check = track.tiles.some((t) => t.item === "boost") ? checkTrack(track, mode) : null;
  // A pad on a side way has that way's ends.
  const links = new Map(check?.ok ? placesOf(check) : []);
  return track.tiles.flatMap((tile) =>
    tile.item === "boost"
      ? [
          {
            item: /** @type {string} */ (tile.item),
            arrows: boostArrows(tile, links.get(tile)?.in ?? null).map((arrow) => ({
              ...arrow,
              file: arrow.wide ? "boost-arrow-wide" : "boost-arrow",
            })),
          },
        ]
      : [],
  );
}

/**
 * The puddles of a track, in the order they are saved, each with its art file and its point.
 * @param {import("../game/track.js").Track} track
 */
export const spillsOf = (track) =>
  liveSpots(track).flatMap(({ type, x, y }) => {
    const kind = TYPES.get(type)?.kind;
    return kind && kind !== "cup" && kind !== "cereal" && !isObjectKind(kind)
      ? [{ item: String(kind), file: `spill-${type}`, x, y }]
      : [];
  });
