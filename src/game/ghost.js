// The ghost of a best run: its recording, how an entry is written and read, and where the ghost is
// at a step of the race. Pure: storage and drawing live elsewhere. The recording holds positions,
// not buttons, so a later change to the handling never changes how an old ghost drives (A-021).

/** The longest run recorded, in steps: 10 minutes. */
export const MAX_STEPS = 36000;
/** The car is sampled every second step: 30 times a second. */
export const EVERY = 2;
/** x, y, heading, scale: four whole numbers a sample. */
export const FIELDS = 4;
const MAX_SAMPLES = MAX_STEPS / EVERY + 1;
/** The format version of an entry. */
const VERSION = 1;
const OWNER = "me";
export const TURN = 1000;

/** @typedef {{ time: number, samples: Int16Array }} Ghost */
/** @typedef {{ x: number, y: number, heading: number, scale: number }} GhostPose */

/**
 * Records a run as it is raced. One array sized for the longest run is made once, so nothing is
 * created per step. Call `record` after every step of the race.
 */
export function createRecorder() {
  const data = new Int16Array(MAX_SAMPLES * FIELDS);
  let count = 0;
  let over = false;
  return {
    /** @param {{ phase: string, time: number, car: { x: number, y: number, heading: number, scale?: number } }} state */
    record(state) {
      if (state.phase === "countdown" || over) return;
      if (state.time > MAX_STEPS) {
        over = true;
        return;
      }
      if (state.time !== count * EVERY) return;
      const { car } = state;
      const at = count * FIELDS;
      data[at] = Math.round(car.x * 100);
      data[at + 1] = Math.round(car.y * 100);
      const turns = ((car.heading / (2 * Math.PI)) % 1) + 1;
      data[at + 2] = Math.round((turns % 1) * TURN) % TURN;
      data[at + 3] = Math.round((car.scale ?? 1) * 100);
      count += 1;
    },
    /**
     * The recording of a finished run, or null if it is too long or has gaps.
     * @param {number} time the run's time in steps
     * @returns {Int16Array | null}
     */
    samples(time) {
      if (over || time > MAX_STEPS || count !== Math.floor(time / EVERY) + 1) return null;
      return data.slice(0, count * FIELDS);
    },
  };
}

/**
 * Whether a finished run should replace the ghost: when there is none or it is strictly faster.
 * @param {{ time: number } | null} ghost @param {number} time
 */
export const isFaster = (ghost, time) => ghost === null || time < ghost.time;

/** The samples packed as text, as an entry holds them and a run is sent. @param {Int16Array} samples */
export function writeSamples(samples) {
  let text = "";
  const bytes = new Uint8Array(samples.length * 2);
  samples.forEach((n, i) => {
    bytes[i * 2] = n & 0xff;
    bytes[i * 2 + 1] = (n >> 8) & 0xff;
  });
  for (let i = 0; i < bytes.length; i += 8192) {
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(text);
}

const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

/** @param {string} text @returns {Int16Array | null} */
function unpack(text) {
  if (!BASE64.test(text)) return null;
  const raw = atob(text);
  if (raw.length % (FIELDS * 2) !== 0) return null;
  const samples = new Int16Array(raw.length / 2);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = ((raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8)) << 16) >> 16;
  }
  return samples;
}

/**
 * The text of a ghost's entry.
 * @param {Ghost} ghost
 * @param {number} raced the count of the race it was last raced in
 * @param {{ x: number, y: number }} [at] where the track's layout sat (its box's top-left cell)
 *   when it was raced, so it can be shown on the same layout sitting elsewhere (spec 10-03)
 */
export const writeGhost = (ghost, raced, at) =>
  JSON.stringify({
    v: VERSION,
    owner: OWNER,
    time: ghost.time,
    raced,
    ...(at ? { at: [at.x, at.y] } : {}),
    samples: writeSamples(ghost.samples),
  });

/**
 * A recording moved by whole cells.
 * @param {Int16Array} samples @param {number} dx @param {number} dy
 */
export function shiftSamples(samples, dx, dy) {
  const moved = samples.slice();
  for (let i = 0; i < moved.length; i += FIELDS) {
    moved[i] += dx * 100;
    moved[i + 1] += dy * 100;
  }
  return moved;
}

/**
 * Read an entry. One that is edited, corrupted or from a newer version is not a ghost; a newer one
 * is told apart so it is never written over.
 * @param {string} text
 * @returns {{ kind: "ghost", time: number, raced: number, at: [number, number] | null, samples: Int16Array } | { kind: "newer" | "broken" }}
 */
export function readGhost(text) {
  const broken = { kind: /** @type {const} */ ("broken") };
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return broken;
  }
  if (typeof data !== "object" || data === null || !Number.isInteger(data.v)) return broken;
  if (data.v > VERSION) return { kind: "newer" };
  if (data.v !== VERSION || data.owner !== OWNER) return broken;
  const { time, raced } = data;
  if (!Number.isInteger(time) || time < 1 || time > MAX_STEPS) return broken;
  if (!Number.isInteger(raced) || raced < 0) return broken;
  const at = data.at;
  const placed = Array.isArray(at) && at.length === 2 && at.every((n) => Number.isInteger(n));
  if (at !== undefined && !placed) return broken;
  const samples = readSamples(data.samples, time);
  if (samples === null) return broken;
  return { kind: "ghost", time, raced, at: placed ? [at[0], at[1]] : null, samples };
}

/**
 * The recording of a run of this time from its packed text, as an entry holds it and as a run is
 * sent to the server, or null when it is not text or does not fit the time.
 * @param {unknown} text @param {number} time a whole number of steps
 * @returns {Int16Array | null}
 */
export function readSamples(text, time) {
  if (typeof text !== "string" || time > MAX_STEPS) return null;
  const samples = unpack(text);
  if (samples === null || samples.length !== (Math.floor(time / EVERY) + 1) * FIELDS) return null;
  return samples;
}

/**
 * Where the ghost is at a step of the race, or null once it has finished. Between two samples it
 * is halfway, its heading turning the shorter way.
 * @param {Ghost} ghost @param {number} step steps since "Go"
 * @returns {GhostPose | null}
 */
export function poseAt(ghost, step) {
  if (step < 0 || step > ghost.time) return null;
  const { samples } = ghost;
  const i = Math.floor(step / EVERY);
  const a = i * FIELDS;
  const odd = step % EVERY === 1;
  const b = odd && a + FIELDS < samples.length ? a + FIELDS : a;
  let turn = samples[b + 2] - samples[a + 2];
  if (turn > TURN / 2) turn -= TURN;
  if (turn < -TURN / 2) turn += TURN;
  const t = b === a ? 0 : 0.5;
  return {
    x: (samples[a] + (samples[b] - samples[a]) * t) / 100,
    y: (samples[a + 1] + (samples[b + 1] - samples[a + 1]) * t) / 100,
    heading: ((samples[a + 2] + turn * t) / TURN) * 2 * Math.PI,
    scale: (samples[a + 3] + (samples[b + 3] - samples[a + 3]) * t) / 100,
  };
}

/**
 * What the pause menu's Ghost button can say: a leaderboard ghost picked for this race, the
 * player's own best run, or no ghost (issue #150).
 * @typedef {"board" | "own" | "off"} GhostChoice
 */

/**
 * The choice after a tap: leaderboard, personal best, off and round again when a leaderboard ghost
 * is picked; personal best and off when not. A choice the race cannot honour starts the cycle.
 * @param {GhostChoice} choice @param {boolean} picked a leaderboard ghost is picked for the race
 * @returns {GhostChoice}
 */
export function nextGhost(choice, picked) {
  /** @type {GhostChoice[]} */
  const order = picked ? ["board", "own", "off"] : ["own", "off"];
  const at = order.indexOf(choice);
  return order[(at + 1) % order.length];
}

/**
 * Which ghost a race draws: one at most, the one chosen, if the race has it.
 * @param {{ choice: GhostChoice, board: boolean, own: boolean }} has `board` and `own`: that ghost is loaded
 * @returns {"board" | "own" | null}
 */
export const ghostShown = ({ choice, board, own }) =>
  choice === "board" && board ? "board" : choice === "own" && own ? "own" : null;

/**
 * The pause menu's Ghost button: Off, Personal best, or the picked racer's name.
 * @param {{ choice: GhostChoice, boardName: string | null }} state
 */
export const ghostLabel = ({ choice, boardName }) =>
  `Ghost: ${choice === "off" ? "Off" : choice === "board" ? (boardName ?? "Personal best") : "Personal best"}`;
