---
type: notes
updated: 2026-12-30
---
# Epic 36: guarded changes

## #504
- `api/openapi.json`: the guard reports **a breaking API change**, because the longest `layers` in an answer grows from 48 to 97 characters (`W1`, a dot, `G1`), as the spec says. The request limit grows too, and the descriptions and version (1.15.0) change. No game checks the length of an answer's `layers`, so an older one reads the longer string as before.
