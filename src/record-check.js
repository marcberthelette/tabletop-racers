// The track record on the Race screen (spec 19-02): with Sync on, a track and laps that stay chosen
// for a second are asked for, and the answer is kept for the visit.
// A guest has no Sync switch (#483), so the reason says to log in instead.
import { noRecord, recordText } from "./game/race-screen.js";

/** How long a choice must stay before it is asked. */
const SETTLE = 1000;

/**
 * @typedef {import("./game/race-screen.js").RecordLine} RecordLine
 * @param {{
 *   syncing: () => boolean,
 *   guest: () => boolean,
 *   ask: (code: string, laps: number) =>
 *     Promise<Parameters<typeof recordText>[0]>,
 *   show: (line: RecordLine) => void,
 * }} deps
 */
export function createRecordCheck({ syncing, guest, ask, show }) {
  /** @type {Map<string, RecordLine>} */
  const kept = new Map();
  /** After a race on a track: its upload, which is waited for, and whose answer is not kept. */
  const after = new Map();
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  /** The choice being waited for or asked, or "". */
  let pending = "";
  /** A new choice makes a new number, so an earlier answer is dropped. */
  let latest = 0;
  const cancel = () => {
    clearTimeout(timer);
    pending = "";
    latest++;
  };
  return {
    cancel,
    /** @param {string} code @param {number} laps */
    choose(code, laps) {
      if (!syncing()) {
        cancel();
        return show(noRecord(guest() ? "Log in to see it" : "Turn Sync on"));
      }
      const key = `${code}|${laps}`;
      const have = kept.get(key);
      if (have) {
        cancel();
        return show(have);
      }
      if (pending === key) return;
      cancel();
      pending = key;
      const mine = latest;
      show(noRecord(""));
      timer = setTimeout(async () => {
        const upload = after.get(code);
        if (upload) await upload;
        if (mine !== latest || !syncing()) return;
        const answer = await ask(code, laps);
        const line = recordText(answer);
        const failed = !answer.ok && answer.reason !== "none";
        if (!failed && !upload) kept.set(key, line);
        if (mine !== latest) return;
        // Once only: the next visit asks again.
        after.delete(code);
        show(line);
      }, SETTLE);
    },
    /** Forget what is kept for a track, at every lap count. @param {string} code */
    drop(code) {
      for (const key of kept.keys()) if (key.startsWith(`${code}|`)) kept.delete(key);
      cancel();
    },
    /** The player has raced a track; `upload` settles once that is sent. @param {string} code @param {Promise<unknown>} upload */
    raced(code, upload) {
      this.drop(code);
      after.set(code, upload);
    },
  };
}
