// `make reset-boards CONFIRM=yes` (spec 40-03), run on the server's machine by the owner: deletes
// every time, ghost and try and the old built-in tracks from the database in the data folder; what
// stays is in `server/reset.js`. Never run by CI or an agent. The running server keeps a board for
// up to 10 seconds, so the boards are empty within that time.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "./db.js";
import { resetBoards } from "./reset.js";

const confirmed = process.argv[2] === "--confirm";
const data = process.env.TABLETOP_RACERS_DATA || join(homedir(), "tabletop-racers-data");
const file = join(data, "db", "players.sqlite");
if (!existsSync(file)) {
  console.error(`No database at ${file}`);
  process.exit(1);
}
const db = openDatabase(file);
const { times, tracks } = resetBoards(db, confirmed);
db.close();
const what = `${times} ${times === 1 ? "time" : "times"} and ${tracks} old ${tracks === 1 ? "track" : "tracks"}`;
if (!confirmed) {
  console.error(`Nothing changed: this would delete ${what}. Run it with CONFIRM=yes.`);
  process.exit(1);
}
console.log(`Deleted ${what}`);
