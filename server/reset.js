// The owner's reset of a player (spec 09-07): all of their times, ghosts and tries, on every
// track, deleted through the writer Delete my times uses. The player, their name and PIN stay and
// they may race and send again; nothing blocks them. Cheating is handled by people, and this is
// the one command that handles it.
import { createResults } from "./results.js";

/**
 * Delete everything a player has raced, found by their racer name exactly as a board shows it.
 * Null when no player has the name; nothing is changed then.
 * @param {import("node:sqlite").DatabaseSync} db @param {string} name
 * @returns {{ id: string, name: string, deleted: number } | null} how many times it deleted
 */
export function resetPlayer(db, name) {
  const row = db.prepare("SELECT id, name FROM players WHERE name = ?").get(name);
  if (!row) return null;
  const id = String(row.id);
  return { id, name: String(row.name), deleted: createResults(db).reset(id) };
}
