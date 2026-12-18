---
type: spec
status: Complete
epic: "08"
updated: 2026-12-18
---
# Spec 08-02: update notice and fresh files

**Status:** Complete — 2026-12-13
**Epic:** [[epic-08]]
**Deliverable:** the "New version available · Update" line on the menu and the finish screen: `src/ui/update-notice.js`.
**Pass:** later

Fixes bug #103: after `make publish` a phone keeps running the old game, even after a reload.

## Outcome
When a newer version of the game is live, the menu and the finish screen of a race started from the menu show a small "New version available · Update" line. Tapping Update loads the new version: all of it, never a mix of old and new files. Nobody has to open Settings to find out.

## Out of scope
- Reloading by itself, at any time: the player always taps Update.
- A notice in the builder, during a race, in Settings or on the pause menu.
- A "later" or dismiss button.
- A service worker, offline play or an installable app.
- Changing the What's new panel of [[spec-08-01-version]], which stays as it is.
- Sending anything about the player.

## Contract
**Provides:** a notice that never reloads by itself and keeps its last answer in memory for 60 seconds.

**Needs:** `VERSION` and `version.json` of [[spec-08-01-version]]. Written after the build, from the code as shipped.

## Business rules
- **Where it shows** (owner answer #2): at the top of the menu card, and at the top of the finish card after a race started from the menu. Never during a race, never in the builder, never on the finish card after the builder's test drive (Update reloads the page, which would lose unsaved tiles). Nothing else on those screens moves to make room beyond the one line.
- **What it says:** "New version available · Update", with Update as a button at least 44 CSS pixels tall and wide. It is text set with `textContent`, never HTML.
- **When it shows:** a screen shows it only when the live version, asked for as that screen opened, differs from the running one. It is not remembered: leaving the screen and coming back asks again ("asked" can be answered from a check under a minute old, see below).
- **The check** is the one of [[spec-08-01-version]]: a GET of `version.json` on the game's own address, bypassing every cache, 3 seconds at most, nothing sent about the player. A failed, slow or unreadable check shows nothing, and never delays or blocks the screen.
- **Update loads fresh files:** it reloads the page at the same address with a `v` query set to the live version, and every other query (such as `?test`) kept. A new query is a new address, so a cached copy of the page cannot answer it.
- **A new publish always loads fresh files** (the bug): at build time every module, and the page's script and import map, is addressed with the version in its URL, such as `./x.js?v=<ref>`. A new build changes every address, so a cache that holds the old files is never asked for them. All files of one build carry the same version, so a page never mixes old and new modules.
- **The sources stay plain:** only the built copy in `dist/` is rewritten; `src/` is unchanged, so unit tests, `make check` and every editor see ordinary paths.
- **No player data** (owner rule of the epic): the only request is the version check.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic | Epic 08, which version is running |
| 2 | What the player sees, and where | One line with an Update button at the top of the menu card and the finish card; never in a race, the builder or a builder test drive; Update reloads at once, no "later" |

## Decided by the agent
- **When it checks:** each time the menu opens and each time the finish card opens for a menu race, using the last answer if it is under 60 seconds old. The number is mine; it keeps a quick Race, finish, Menu, Race, finish loop from asking each time.
- **The answer kept:** the answer is kept in memory only, never saved.
- **Any different version counts as newer,** as in the What's new panel; a running build with "+ local changes" or "unknown" shows nothing, and so does a local server, as there ([[hosting]]). Under `?test` the check runs, so browser tests can route it.
- **The look:** a single line in the panel's muted text with Update as a small outlined button in the panel's border colour, the same family as Edit and Copy, so Race stays the only coloured button. It sits under the title of the menu card and under "Finished". On a 568 by 320 phone the menu card keeps fitting: the line replaces nothing but takes one row, so the track list shortens by a row (it already scrolls).
- **Update's address:** the current address with `v=<live ref>` added or replaced, the hash and other queries kept, loaded with `location.replace`, so the back button never returns to the stale page.
- **The versioned address:** `?v=<short hash>` of the build; a build with local changes or outside git uses the whole of its stamp with unsafe characters replaced by `-`, so the address is always valid.
- **How the build rewrites:** `scripts/build.mjs` rewrites every relative `import` and `export ... from` specifier and every `import(...)` in `dist/src/**/*.js`, the `src` in `index.html`'s script tag and the import map entry for PixiJS. The rewriting is a small function in `scripts/` with its own unit test, and the build fails if a relative import is left without the version.
- **Cached page, new modules:** a stale `index.html` points at the old versioned modules, which stay consistent with it, so such a phone runs a whole old version, never a mix, until Update (or the cache's end) brings the new page.
- **Second publish:** the build is the same for the same commit, so `make publish` still says "nothing new to publish" ([[hosting]]).
- **Docs and records:** [[hosting]] and [[settings]] in `docs/current/` are updated, epic 08's "Out of scope" is reworded to "reloading by itself", and A-033 in `docs/decisions/agent.md` records the versioned addresses.
- **Update resets the menu:** the chosen track and laps are kept in memory only, so Update returns the menu to Short loop and 3 laps. [[settings]] and [[hosting]] say so. This is the cost of reloading at once.
- **No reload loop:** Update never repeats by itself. If the new page still finds a different live version (a stale copy on the host), the notice shows again and the player may tap Update again.
- **The `v` comes from the live answer only:** Update uses the ref from the live `version.json` (7 to 40 hex characters, as in 08-01), never the page's own `v`, and sets it with `URLSearchParams` on the same address, so it can only go to this site.
- **Taps:** Update is disabled after the first tap; loading the same address twice is harmless.
- **Newest answer only:** as in 08-01, a check's answer that arrives after its screen closed, or after a newer check, is ignored.
- **Unconfirmed:** GitHub Pages' cache time (about 10 minutes) stays marked "unconfirmed" in the docs.
- **Guarded:** the pull request is `guarded`, since it changes `scripts/build.mjs` (check configuration in `.github/guard.py`); the owner merges it.

## Acceptance scenarios
- **Menu notice.** Given the live `version.json` holds another ref, when the menu opens, then "New version available · Update" shows at the top of the menu card (browser test, both phones).
- **Finish notice.** Given the same, when a race started from the menu finishes, then the line shows on the finish card (browser test).
- **Same version.** Given the live ref is the running one, when the menu or finish card opens, then no notice shows (browser test).
- **Check fails.** Given `version.json` fails, takes over 3 seconds or is not a ref, when the menu opens, then no notice shows and the menu works at once (browser test).
- **Not in a race.** Given a race, when an answer saying "newer" arrives during it, then nothing shows on the race screen; it shows only if the menu or finish card then opens and asks again (browser test).
- **Not after a test drive.** Given a builder test drive, when it finishes, then the finish card shows no notice and no check is sent (browser test).
- **Not in the builder.** Given the builder, when a newer version is live, then nothing shows there (browser test).
- **Update.** Given the notice, when Update is tapped, then the page loads at the same address with `v=<live ref>` and its other queries kept, and the previous page is not left in history (browser test).
- **Once a minute.** Given a check made 10 seconds ago, when the menu opens again, then no new request is sent; after 60 seconds, one is (browser test with a controlled clock).
- **Nothing else sent.** Given the notice checks, when requests are listed, then the only extra one is a GET of `version.json` with no body, bypassing the cache (browser test).
- **Versioned files.** Given a build, when `dist/` is read, then every relative import in `dist/src`, the script tag and the PixiJS import map entry carry `?v=<ref>`, none is left plain, and a build of the same commit twice gives identical files (unit test).
- **One version loads.** Given the built page, when it loads, then every module request carries the same `v` (browser test).
- **Unsafe stamps.** Given a stamp such as `ab12cd3 + local changes`, when the address is made, then it holds only letters, digits and `-` (unit test).

## Definition of done
- [x] Each scenario passes as a test, written first: the rewriting in `tests/`, the notice and loading in `e2e/` on both phones.
- [x] [[hosting]] and [[settings]] in `docs/current/` describe the notice, Update and the versioned files.
- [x] `make check` passes.
