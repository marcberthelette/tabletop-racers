---
type: standard
updated: 2026-12-24
---
# Documentation convention

```
docs/product_overview.md           what the product is
docs/ideas.md                      future features, not yet designed
docs/epic-XX/epic-XX.md            one folder per epic: goal and scope
docs/epic-XX/spec-XX-YY-name.md    one buildable unit, from [[spec-template]]
docs/epic-XX/epic-XX-guarded-changes.md  what the epic's pull request changes that is guarded, by issue; `/close-epic` deletes it
docs/current/                      how the system works today, one file per capability
docs/decisions/owner.md            the owner's decisions: binding, agents never edit
docs/decisions/agent.md            the agent's: what, why, how to undo
docs/autoincluded/                 coding standards and style guide
docs/shared/                       agent rules, this page, the docs check
```

- `docs/` is an Obsidian vault. Files carry the properties `type` and `updated` (epics and specs also `status` and `epic`), link with `[[wikilinks]]` and have unique names. `python3 docs/shared/docs_check.py docs` checks this.
- `CLAUDE.md`, `README.md` and `SKILL.md` keep their standard format.
- Specs are frozen once shipped. Plans are temporary files that `/close-epic` deletes.
- Fill `docs/current/` for areas as they are touched.
- `epic-00` is a fixed bucket for foundational and unassigned work. Numbers are `01` to `99`, then `a0`, `a1` and so on. Milestone numbers are never shifted.

## Status
`**Status:**` is the record, and the `status` property equals its first word(s): `Planned` (purpose known, no detailed scope), `Specified` (ready to build), `In progress`, `Built` (merged, something still owed, named after ` — `), `Complete` (every item checked, or deferred to a named epic; an epic only by `/close-epic`), `Superseded` (names the replacement), `Dropped` (says why). The line is at most 120 characters; the rest goes under `## Status notes`. A `Complete` spec has no unchecked box: check it, or strike it through with a reason.

## Epic header
`**Status:**` and `**Kind:**` (`Feature`, `Operations`, `Review`, `Verification`, `Hardening`), optionally `**Milestone:** N` and `**Epic review:**` (`pending`, which holds `ready` until `/review-epic`, or `done <date>`). `## Specs` links the specs in build order.

## Decisions
One line each in `docs/decisions/`: `O-N` (owner) or `A-N` (agent), date, the decision; agent entries say why and how to undo. A replaced entry stays and the new one says `(replaces A-N)`.
