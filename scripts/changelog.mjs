// The changelog, made from the docs at build time (spec 08-01): one line per feature epic that has
// a spec Built or Complete, newest first. Nothing is written by hand.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** @typedef {{ file: string, text: string }} Doc */
/** @typedef {Doc & { specs: Doc[] }} Epic */

/** The text after `**Status:**`, or "". @param {string} text */
const status = (text) => /^\*\*Status:\*\*(.*)$/m.exec(text)?.[1].trim() ?? "";

/** @param {string} text @param {string} field */
const field = (text, field) =>
  new RegExp(`^\\*\\*${field}:\\*\\*\\s*(.+)$`, "m").exec(text)?.[1].trim();

/** "Epic 03: Drifting" and "Epic 03 — drifting" both read "Drifting". @param {Doc} epic */
function nameOf(epic) {
  const heading = /^# (.+)$/m.exec(epic.text)?.[1] ?? "";
  const name = heading.replace(/^Epic\s+\d+\s*(?:[:—–-])\s*/i, "").trim();
  if (!name) throw new Error(`${epic.file}: no heading`);
  return name[0].toUpperCase() + name.slice(1);
}

/**
 * @param {Epic[]} epics
 * @returns {string[]}
 */
export function buildChangelog(epics) {
  /** @type {{ line: string, date: string, number: number }[]} */
  const found = [];
  for (const epic of epics) {
    const kind = field(epic.text, "Kind");
    if (!kind) throw new Error(`${epic.file}: no **Kind:** line`);
    if (kind !== "Feature") continue;
    const dates = [];
    for (const spec of epic.specs) {
      const line = status(spec.text);
      if (!/^(Built|Complete)\b/.test(line)) continue;
      const date = line.match(/\d{4}-\d{2}-\d{2}/g)?.at(-1);
      if (!date) throw new Error(`${spec.file}: a built spec with no date on its Status line`);
      dates.push(date);
    }
    if (dates.length === 0) continue;
    const number = Number(/epic-(\d+)/.exec(epic.file)?.[1] ?? 0);
    found.push({ line: nameOf(epic), date: dates.sort().at(-1) ?? "", number });
  }
  found.sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number);
  return found.map((e) => `${e.line} · ${e.date}`);
}

/** Read every epic folder of the docs. @param {string} [docs] */
export function readEpics(docs = "docs") {
  /** @type {Epic[]} */
  const epics = [];
  for (const dir of readdirSync(docs).filter((d) => /^epic-\d+$/.test(d))) {
    const file = join(docs, dir, `${dir}.md`);
    if (!existsSync(file)) continue;
    const read = (/** @type {string} */ f) => ({ file: f, text: readFileSync(f, "utf8") });
    const specs = readdirSync(join(docs, dir))
      .filter((f) => /^spec-.*\.md$/.test(f))
      .map((f) => read(join(docs, dir, f)));
    epics.push({ ...read(file), specs });
  }
  return epics;
}
