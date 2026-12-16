// The server's own log (spec 09-01): one file a day in the data folder, a line a call with the
// time, the player's ID if the route has one, the route and the status; never a token, a PIN, a
// body or an address. Capped in size per day so a flood cannot fill the disk, and deleted after
// 30 days. Nothing is printed per request, and a log that cannot be written never stops a call.
import { appendFileSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const DAY = 24 * 60 * 60 * 1000;
/** Logs are kept this long. */
const KEEP = 30 * DAY;
/** The most one day's file takes, so 30 days cannot fill the disk. */
export const DAY_BYTES = 10 * 1024 * 1024;
const FILE = /^(\d{4}-\d{2}-\d{2})\.log$/;

/**
 * @param {string} dir the logs folder, which must exist @param {() => number} now
 * @param {number} [most] the most bytes in a day's file
 */
export function createLog(dir, now, most = DAY_BYTES) {
  let day = "";
  let bytes = 0;
  let full = false;

  /** @param {{ id: string | null, route: string, status: number }} call */
  function log({ id, route, status }) {
    try {
      const at = new Date(now());
      const today = at.toISOString().slice(0, 10);
      const file = join(dir, `${today}.log`);
      if (today !== day) {
        day = today;
        full = false;
        try {
          bytes = statSync(file).size;
        } catch {
          bytes = 0;
        }
      }
      if (full) return;
      const line = `${at.toISOString()} ${id ?? "-"} ${route} ${status}\n`;
      if (bytes + line.length > most) {
        full = true;
        appendFileSync(file, `${at.toISOString()} - log full -\n`);
        return;
      }
      appendFileSync(file, line);
      bytes += line.length;
    } catch {
      // The log is never worth a failed call.
    }
  }

  /** Delete the day files older than 30 days; other files are left alone. */
  log.prune = () => {
    try {
      for (const name of readdirSync(dir)) {
        const match = FILE.exec(name);
        if (match && Date.parse(`${match[1]}T00:00:00Z`) < now() - KEEP)
          unlinkSync(join(dir, name));
      }
    } catch {
      // A folder that cannot be read has nothing to prune.
    }
  };
  return log;
}
