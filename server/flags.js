// The flag log (spec 09-02, part b): a plain file beside the database, one line a flagged run with
// its time, the player's ID, the track, the reason and the run's size, never what was sent. It
// follows the other logs' rules: kept 30 days and capped in size. A player's lines go when they
// opt out. The flags themselves are rows in the database (`flags`), kept 30 days too.
import { appendFileSync, readFileSync, statSync, writeFileSync } from "node:fs";

const DAY = 24 * 60 * 60 * 1000;
/** Lines are kept this long. */
export const KEEP = 30 * DAY;
/** The most the file takes, so a flood of fakes cannot fill the disk. */
export const FILE_BYTES = 5 * 1024 * 1024;

/**
 * @typedef {{ add: (line: string) => void, forget: (id: string) => void, prune: () => void }} FlagLog
 * @type {FlagLog}
 */
export const NO_FLAGS = { add() {}, forget() {}, prune() {} };

/**
 * @param {string} file @param {() => number} now
 * @param {number} [most] the most bytes in the file
 * @returns {FlagLog}
 */
export function createFlagLog(file, now, most = FILE_BYTES) {
  let full = false;
  /** @returns {string[]} */
  const lines = () => {
    try {
      return readFileSync(file, "utf8").split("\n").filter(Boolean);
    } catch {
      return [];
    }
  };
  /** @param {string[]} kept */
  const rewrite = (kept) => {
    try {
      writeFileSync(file, kept.map((l) => `${l}\n`).join(""), { mode: 0o600 });
      full = false;
    } catch {
      // A log that cannot be written never stops a call.
    }
  };
  return {
    add(line) {
      try {
        if (full) return;
        let bytes = 0;
        try {
          bytes = statSync(file).size;
        } catch {
          bytes = 0;
        }
        const text = `${new Date(now()).toISOString()} ${line}\n`;
        if (bytes + text.length > most) {
          full = true;
          appendFileSync(file, `${new Date(now()).toISOString()} - flag log full -\n`);
          return;
        }
        appendFileSync(file, text, { mode: 0o600 });
      } catch {
        // The log is never worth a failed call.
      }
    },
    /** Drop every line about this player: Opt out. @param {string} id */
    forget(id) {
      const all = lines();
      const kept = all.filter((l) => !l.includes(` ${id} `));
      if (kept.length !== all.length) rewrite(kept);
    },
    /** Drop lines older than 30 days. */
    prune() {
      const all = lines();
      const oldest = now() - KEEP;
      const kept = all.filter((l) => {
        const at = Date.parse(l.slice(0, l.indexOf(" ")));
        return Number.isNaN(at) || at > oldest;
      });
      if (kept.length !== all.length) rewrite(kept);
    },
  };
}
