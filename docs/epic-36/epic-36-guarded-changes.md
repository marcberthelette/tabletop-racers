---
type: notes
updated: 2026-12-30
---
# Epic 36: guarded changes

## #504
- `api/openapi.json`: the guard reports **a breaking API change**, because the longest `layers` in an answer grows from 48 to 97 characters (`W1`, a dot, `G1`), as the spec says. The request limit grows too, and the descriptions and version (1.15.0) change. No game checks the length of an answer's `layers`, so an older one reads the longer string as before.

## #505
- `e2e/gates.spec.js` (renamed from `e2e/waypoints.spec.js`): the guard reports **security**, because the test seeds a made-up account token. It is the same test value as before; nothing about sign-in changes.

## #508
- `.github/workflows/check.yml`: the `iphone` job's limit goes from 30 to 45 minutes, as the lab job's did, with the owner's approval: the epic's tests no longer fit in 30. `tests/gates/ci.test.js` now holds that number.
