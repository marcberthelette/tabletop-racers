---
type: spec
status: Specified
epic: "08"
updated: 2026-12-13
---
# Spec 08-01: the version in Settings

**Status:** Specified — 2026-12-13
**Epic:** [[epic-08]]
**Pass:** first

## Outcome
At the bottom of Settings, a small line shows the git ref and build time of the code that is running, and says whether it matches the version live on the site. A phone showing an old ref with "A newer version is live" is serving a cached copy; reloading fixes it.

## Out of scope
Reloading by itself, release notes, a version history, a check anywhere but Settings, sending anything about the player.

## Business rules
- **What runs, not what was asked for:** the ref shown comes from a module of the running code, written at build time, so a cached script shows its own old ref even when the page around it is new.
- **The live check:** each time Settings opens, the game asks its own site for the published version, bypassing every cache, and compares. It sends nothing but that request: no player data, no settings, no saved tracks.
- **Three answers:** "Latest" when the refs match; "A newer version is live (`<ref>`)" with a Reload button when they differ; nothing extra when the check fails (offline, or a local build with no live version to compare).
- **Local builds say so:** a build from uncommitted changes shows the ref followed by "+ local changes"; a build outside git shows "unknown".
- The line never blocks or delays Settings; the check runs in the background and fills in when it answers.

## Decided by the agent
- `scripts/build.mjs` writes the short commit hash and the build time (UTC) into `dist/version.json` and `dist/src/version.js`; nothing generated is committed. `make publish` already builds from a clean `main`, so the published ref is the merged commit.
- Shown as "Version a1b2c3d · built 2026-12-13 14:05 UTC", in muted text under Back, small (13 pixels) and not a button.
- The check fetches `./version.json` with `cache: "no-store"` and a query of the current time, so neither the browser nor the CDN can answer from a cache; a 3-second timeout counts as failed.
- Reload calls `location.reload()`; it is a normal button, 44 pixels high, keyboard-reachable after Back.
- The ref is read by `src/ui/settings.js`; `src/game/` is untouched.
- Cloudflare is DNS only for the game's address ([[hosting]]), so it caches nothing; the caches that can be stale are the phone's browser and GitHub Pages' CDN (said to keep files about 10 minutes, unconfirmed for this site). The line tells them apart: an old ref with "newer is live" is the phone; a new ref that takes minutes to appear after publishing is the CDN.
- The git ref is no secret: the repository is public.
- With `?test`, the browser tests replace `version.json` through Playwright's routing to show each answer.

## Acceptance scenarios
- **Shows the ref.** Given a build from a clean commit, when Settings opens, then the line shows that commit's short hash and the build time (browser test).
- **Latest.** Given the live `version.json` holds the same ref, when Settings opens, then the line says "Latest" (browser test).
- **Newer is live.** Given the live `version.json` holds another ref, when Settings opens, then the line names it with a Reload button, and Reload reloads the page (browser test).
- **No cache.** Given Settings opens twice, when the check runs, then each request bypasses the cache and has a different query (browser test).
- **Offline.** Given the check fails or takes over 3 seconds, when Settings opens, then the ref shows with nothing extra and Settings works as usual (browser test).
- **Local changes.** Given a build from a working tree with uncommitted changes, when the build runs, then the ref ends with "+ local changes" (unit test of the build's version step).
- **Nothing else sent.** Given Settings opens, when the check runs, then the only request is a GET of `version.json` on the game's own address, with no body (browser test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[settings]] and [[hosting]] in `docs/current/` describe the version line and how to read it
- [ ] `make check` passes
