---
type: notes
updated: 2026-12-31
---
# Epic 40: guarded changes

The changes to look at before merging, issue by issue.

## #552
- Server and lobby: a built-in track is found by its trackId code, and at each start the server clears the author, name and surfaces of the built-in rows. A name on one moves to the newest other version of that track, or is dropped ([[spec-40-01-server-built-ins]]).

## #553
- `playwright.config.js`, `scripts/e2e-site.mjs`, `eslint.config.js`, `.prettierignore`, `tsconfig.json`, "guardrails: check configuration": the browser tests play a copy of the built game with the layouts of before [[spec-40-02-new-tracks]], in `dist-e2e/`; `server/main.js` takes the same list from `TABLETOP_RACERS_TRACKS`, read only with `:memory:`. No assertion was weakened for it.
- Two unit assertions change with the behaviour: the check that six built-ins are generator-sized is gone, and a player's own track on a built-in's road with other surfaces now keeps its gates.

## #554
- `Makefile`, "guardrails: check configuration": the new target `reset-boards`. With `CONFIRM=yes` it deletes every time and the old built-in tracks' rows; without it nothing changes. Nothing runs it but the owner ([[spec-40-03-reset-boards]]).
- Database format 12 (`players.kept`): a player whose times or tries a reset deleted is not removed as a name claimed with no run.
- `public/privacy.html`: the 7-day line says so.
