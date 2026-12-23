---
type: standard
updated: 2026-12-22
---
# Spec template

Copy the block to `docs/epic-NN/spec-NN-MM-shortname.md`. Replace the `<...>` guidance; keep every heading and write "None" under one with nothing to say. One spec is one deliverable: see "Split by deliverable" in [[agent-rules]]. Then run the [[design-review]].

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
**Deliverable:** <the one thing this spec builds: backend, frontend, database schema, art assets, or another that can be built and tested alone>
**Guarded:** <no, or yes and which: architecture, security, money or the guardrails, in a few words; see "Who merges" in the agent rules>

## Outcome
<What someone can do or see afterwards that they cannot today. Not how.>

## Out of scope
<What a reasonable reader might expect and will not get.>

## Contract
<What this spec gives to, and takes from, the specs next to it, exact enough to build and test against alone: an endpoint's request, response and errors; a table's columns and types; an asset's file names, sizes and format. "Provides: [[spec-NN-MM]] builds on this." "Needs: [[spec-NN-MM]] gives this." "None" if it stands alone. For a change to an existing contract, say additive or breaking; if breaking, the additive ways considered and why each fails.>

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
