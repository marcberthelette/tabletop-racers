// Start the server: `make server` on the owner's machine runs it in Docker (spec 09-03), reached
// only through the Cloudflare Tunnel. By itself it listens on 127.0.0.1 alone; in the container it
// listens on all interfaces, and only the port published on 127.0.0.1 is reachable from outside.
// How to run it: docs/current/server.md.
//
//   TABLETOP_RACERS_DATA  the data folder (default ~/tabletop-racers-data); ":memory:" for tests
//   PORT                  the local port (default 8787)
//   HOST                  the address to listen on (default 127.0.0.1; the Docker image sets 0.0.0.0)
//   TABLETOP_RACERS_LIMITS  JSON of limits to change, read only with ":memory:" (the browser
//                         tests play every race from one address); the real server ignores it
//   TABLETOP_RACERS_TRACKS  a module of built-in tracks to use instead, read only with ":memory:"
//                         (the browser tests keep the layouts they drive)
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { createApp } from "./app.js";
import { builtInsOf } from "./boards.js";
import { cleanup } from "./cleanup.js";
import { createJudge } from "./check.js";
import { NO_FLAGS, createFlagLog } from "./flags.js";
import { hasPins, openDatabase } from "./db.js";
import { createLog } from "./log.js";
import { loadPepper } from "./pin.js";
import { TRACKS } from "../src/game/tracks.js";

const data = process.env.TABLETOP_RACERS_DATA || join(homedir(), "tabletop-racers-data");
const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || "127.0.0.1";

let file = data;
/** The flag log (spec 09-02): a plain file in the data folder, beside `db/`. */
let flagLog = NO_FLAGS;
if (data !== ":memory:") {
  // The data folder belongs to the server's user alone; the database and the logs each live in
  // their own subfolder, so a backup can take the database alone.
  mkdirSync(join(data, "db"), { recursive: true, mode: 0o700 });
  file = join(data, "db", "players.sqlite");
  flagLog = createFlagLog(join(data, "flags.log"), Date.now);
}
// Calls are logged to standard output, except in the browser tests, which run in memory.
const log = data === ":memory:" ? undefined : createLog();
const db = openDatabase(file);
let pepper;
try {
  // The pepper sits beside the database folder, so a backup of the database leaves it out.
  pepper = data === ":memory:" ? randomBytes(32) : loadPepper(data, hasPins(db));
} catch (error) {
  console.error(/** @type {Error} */ (error).message);
  process.exit(1);
}
const { live: liveLimits, ...limits } =
  data === ":memory:" ? JSON.parse(process.env.TABLETOP_RACERS_LIMITS || "{}") : {};
const other = data === ":memory:" && process.env.TABLETOP_RACERS_TRACKS;
const tracks = other ? (await import(pathToFileURL(resolve(other)).href)).TRACKS : TRACKS;
const judge = createJudge(db, builtInsOf(tracks));
const live = { limits: liveLimits };
const app = createApp({ db, pepper, log, limits, judge, flagLog, tracks, live });

// Forget what is due at start and then every hour: players gone for 12 months, claimed names with
// no run after 7 days, old locks and send IDs.
function housekeeping() {
  try {
    cleanup(db, Date.now());
    flagLog.prune();
  } catch (error) {
    console.error(/** @type {Error} */ (error).message);
  }
}
housekeeping();
setInterval(housekeeping, 60 * 60 * 1000).unref();

app.on("error", (/** @type {NodeJS.ErrnoException} */ error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${port} is in use: is the server already running? Only one copy may run.`
      : error.message,
  );
  process.exit(1);
});
app.listen(port, host, () => {
  console.log(`Tabletop Racers server on http://${host}:${port}, data in ${data}`);
});

const stop = () => app.close(() => (db.close(), process.exit(0)));
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
