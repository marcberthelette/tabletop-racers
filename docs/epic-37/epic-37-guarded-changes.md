---
type: notes
updated: 2026-12-30
---
# Epic 37: guarded changes

What the guard flags in this epic's pull request, by issue.

## #521
- `scripts/budget.mjs`: the download check counts the site without its themes (500 KB, as before) and holds each car theme to 15 KB and each track theme to 60 KB gzipped. The themes are fetched only when picked, so counting them all would nearly fill the limit ([[spec-37-02-car-themes]]).
