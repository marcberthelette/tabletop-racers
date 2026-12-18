// `make reset-player PLAYER=<racer name>` (spec 09-07), run on the server's machine by the owner:
// deletes all the times, ghosts and tries of one player, found by racer name, from the database in
// the data folder. Never run by CI or an agent. The running server keeps a board for up to 10
// seconds, so a reset player is gone from it within that time.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "./db.js";
import { resetPlayer } from "./reset.js";

const name = process.argv.slice(2).join(" ").trim();
if (!name) {
  console.error("Usage: make reset-player PLAYER=<racer name>");
  process.exit(1);
}
const data = process.env.TABLETOP_RACERS_DATA || join(homedir(), "tabletop-racers-data");
const file = join(data, "db", "players.sqlite");
if (!existsSync(file)) {
  console.error(`No database at ${file}`);
  process.exit(1);
}
const db = openDatabase(file);
const done = resetPlayer(db, name);
db.close();
if (!done) {
  console.error(`No player named ${name}`);
  process.exit(1);
}
console.log(`Deleted ${done.deleted} ${done.deleted === 1 ? "time" : "times"} of ${done.name}`);
