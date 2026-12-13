// Which build this is (spec 08-01): the git ref, the commit's time and the changelog, stamped into
// the site at build time. Nothing here is committed.
import { execFileSync } from "node:child_process";
import { buildChangelog, readEpics } from "./changelog.mjs";

/** The ref as the panel shows it. @param {string | undefined} hash @param {boolean} dirty */
export function refLabel(hash, dirty) {
  if (!hash) return "unknown";
  return dirty ? `${hash} + local changes` : hash;
}

/** @param {string[]} args @returns {string | undefined} */
function git(args) {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined;
  }
}

/** The stamp for the build in the working folder. */
export function stamp() {
  const hash = git(["rev-parse", "--short", "HEAD"]);
  // Tracked changes only: build output and test results are ignored, and a new file is not stamped.
  const dirty = Boolean(hash && git(["status", "--porcelain", "--untracked-files=no"]));
  // The commit's own time, so building twice gives the same files (a second publish has nothing new).
  const committed = git(["log", "-1", "--format=%cI"]);
  const built = (committed ? new Date(committed) : new Date()).toISOString().slice(0, 16) + "Z";
  return { ref: refLabel(hash, dirty), built, changelog: buildChangelog(readEpics()) };
}
