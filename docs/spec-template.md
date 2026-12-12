---
type: standard
updated: 2026-12-12
---
# Spec template

Copy the block to `docs/epic-NN/spec-NN-MM-shortname.md`. Replace the `<...>` guidance; keep every heading and write "None" under one with nothing to say. Then run the [[design-review]].

```markdown
---
type: spec
status: Specified
epic: "NN"
updated: YYYY-MM-DD
---
# Spec NN-MM: <name>

**Status:** Specified — YYYY-MM-DD
**Epic:** [[epic-NN]]
**Pass:** <first: builds something not shipped yet; later: changes something shipped>

## Outcome
<What someone can do or see afterwards that they cannot today. Not how.>

## Out of scope
<What a reasonable reader might expect and will not get.>

## Business rules
<What must always hold, whatever the input or order of events.>

## Decided by the agent
<One line per choice the agent made that the owner may want to change after trying it: behaviour in a first pass, numbers it set.>

## Acceptance scenarios
- **<name>.** Given <state>, when <action>, then <observable result>.

## Definition of done
- [ ] <each scenario passes as a test, written first>
- [ ] `make check` passes
```
