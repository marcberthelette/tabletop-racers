---
type: spec
status: Complete
epic: "08"
updated: 2026-12-18
---
# Spec 08-01: what's new and which version

**Status:** Complete — 2026-12-13
**Epic:** [[epic-08]]
**Deliverable:** the "What's new" panel: `dist/src/version.js` and `dist/version.json` written by `scripts/build.mjs`, and the panel opened from the "?" in Settings in `src/ui/whatsnew.js`.
**Pass:** first

## Outcome
A small "?" in Settings opens a "What's new" panel. At its top, the git ref and build time of the code that is running, and whether that matches the version live on the site; below, one line per feature epic built into that version, newest first. A phone showing an old ref with "A newer version is live" is serving a cached copy; Reload fixes it.

## Out of scope
Reloading by itself, a hand-written changelog, a line per pull request or per spec, notes for operations epics, a version check anywhere but this panel, sending anything about the player.

## Contract
**Provides:** `VERSION` (`{ ref, built, changelog }`, in `src/version.d.ts`) and `version.json` on the site, which [[spec-08-02-update-notice]] reads to learn whether a newer version is live.

**Needs:** the `**Status:**` lines of the specs, which become the changelog, and [[spec-03-02-settings]] for the screen the "?" sits in. Written after the build, from the code as shipped.

## Business rules
- **A "?" in Settings** (owner answer #1): it opens the "What's new" panel on phone and PC alike, by tap, click or keyboard. On a PC, hovering it also shows the ref and the live answer as a tooltip; nothing depends on hovering.
- **What runs, not what was asked for:** the ref, build time and changelog come from a module of the running code, written at build time, so a cached script shows its own old ref and its own older list.
- **The live check:** when the panel or the tooltip opens, the game asks its own site for the published version, bypassing every cache, and compares. It sends nothing but that request: no player data, no settings, no saved tracks.
- **Three answers:** "Latest" when the refs match; "A newer version is live (`<ref>`)" with a Reload button when they differ; nothing extra when the check fails (offline, or a local build with no live version to compare).
- **Local builds say so:** a build from uncommitted changes shows the ref followed by "+ local changes"; a build outside git shows "unknown".
- **The changelog is made from the docs** (owner answer #2): at build time, one line per epic of kind Feature that has at least one spec Built or Complete, newest first. Nothing is written by hand.
- **A line is the epic's name and a date** (owner answer #3): the name from the epic's heading without "Epic NN:", first letter capitalised, and the date the latest of its built specs reached Built or Complete. For example "Drifting · 2026-12-13".
- The panel never blocks or delays anything; the check runs in the background and fills in when it answers.

## Decided by the agent
- `scripts/build.mjs` writes the short commit hash, the build time (UTC) and the changelog into `dist/src/version.js`, and the hash and build time into `dist/version.json`; nothing generated is committed. `make publish` already builds from a clean `main`, so the published ref is the merged commit.
- A spec counts as built when its `**Status:**` line reads Built or Complete; its date is the one on that line. Operations epics (00, 01, 08) are left out: players never see them.
- The "?" sits at the top right of the Settings panel, at least 44 by 44 pixels, labelled "What's new" for screen readers, reachable with Tab.
- The panel follows Settings' current look (and 07-02's panel once built): the title "What's new", the version line ("Version a1b2c3d · built 2026-12-13 14:05 UTC · Latest") in muted text, the changelog as a list that scrolls inside the panel on a short phone, and Back as the main action. Back and Esc return to Settings.
- The check fetches `./version.json` with `cache: "no-store"` and a query of the current time, so neither the browser nor the CDN can answer from a cache; a 3-second timeout counts as failed. Opening the panel twice runs it twice; that is harmless.
- Reload calls `location.reload()`; a normal button, 44 pixels high, after the version line.
- The panel's code lives in `src/ui/`; `src/game/` is untouched. Turning the docs into lines is a small function in `scripts/` with its own unit test.
- Cloudflare is DNS only for the game's address ([[hosting]]), so it caches nothing; the caches that can be stale are the phone's browser and GitHub Pages' CDN (said to keep files about 10 minutes, unconfirmed for this site). An old ref with "newer is live" is the phone; a new ref that takes minutes to appear after publishing is the CDN.
- The git ref is no secret: the repository is public.
- Browser tests replace `version.json` through Playwright's routing to show each answer.
- A-027 in `docs/decisions/agent.md` records the build stamp.
- The building pull request is `guarded`: the version stamp and the changelog function live in `scripts/`, which `.github/guard.py` treats as check configuration, so the owner merges it.
- The build time stamped is the commit's time, not the clock's, so building twice gives the same files and a second `make publish` still says "nothing new to publish" ([[hosting]]); "+ local changes" builds may differ.
- The tooltip uses the panel's check: one check at a time, its answer kept for the session, so hovering back and forth does not fetch each time.
- Only the newest check's answer is shown; an answer arriving after the panel closes is ignored.
- A live ref is accepted only as 7 to 40 hex characters; anything else counts as a failed check. All text is set with `textContent`, never as HTML.
- On any address other than the live one (such as `make start`), no live answer is shown, since a local server would always say "Latest".
- A spec's date is the last ISO date on its `**Status:**` line (lines such as "Built — owner's drive on a real phone — 2026-12-13" carry extra words).
- Epic headings lose both "Epic NN:" and "Epic NN —".
- Among equal dates, the higher epic number comes first.
- A built spec with no date, or an epic with no `**Kind:**`, fails the build with the file name, so `make check` catches it before merge.
- Reload stays `location.reload()`; cached modules may survive one reload until GitHub Pages' cache time runs out (said to be about 10 minutes, unconfirmed), which `docs/current/hosting.md` says.
- `version.json` is fixed as `{ ref, built }`; if it ever changes, old cached copies just see a failed check.
- Without git, or in a shallow checkout, the ref shows "unknown"; CI already clones full history.

- A build with local changes on top of the live commit says nothing about the live version; one on another commit says "newer" like any other.
- The live check runs on the real address and under `?test` (so the browser tests can route it), and nowhere else.
- The tooltip is a small card under the "?", shown for a mouse pointer only (touch opens the panel).

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | How it works without mouse-over on a phone | A "?" in Settings opens a "What's new" panel with the ref at the top; hover on a PC is a bonus |
| 2 | Where the changelog comes from | Made from the docs at build time: one line per epic with something built, newest first |
| 3 | What a line says | The epic's name and date, such as "Drifting · 2026-12-13" |

## Acceptance scenarios
- **Opens on a phone.** Given Settings on both emulated phones, when "?" is tapped, then the "What's new" panel shows the running build's short hash and build time (browser test).
- **Tooltip on a PC.** Given Settings with a mouse, when the pointer rests on "?", then the ref shows without a click (browser test).
- **Latest.** Given the live `version.json` holds the same ref, when the panel opens, then it says "Latest" (browser test).
- **Newer is live.** Given the live `version.json` holds another ref, when the panel opens, then it names that ref with a Reload button, and Reload reloads the page (browser test).
- **No cache.** Given the panel opens twice, when the check runs, then each request bypasses the cache and has a different query (browser test).
- **Offline.** Given the check fails or takes over 3 seconds, when the panel opens, then the ref and changelog show with nothing extra (browser test).
- **Nothing else sent.** Given the panel opens, when the check runs, then the only request is a GET of `version.json` on the game's own address, with no body (browser test).
- **Changelog from the docs.** Given epics with built, complete and specified specs and an operations epic, when the changelog is made, then it has one line per feature epic with a built spec, named without "Epic NN:", newest first, and nothing for the others (unit test).
- **Local changes.** Given a working tree with uncommitted changes, when the version is stamped, then the ref ends with "+ local changes" (unit test).
- **Back.** Given the panel, when Back or Esc is pressed, then Settings shows again (browser test).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[settings]] and [[hosting]] in `docs/current/` describe the panel and how to read the version line
- [x] `make check` passes
