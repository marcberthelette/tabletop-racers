# Context: the `project-status` skill

This file exists so a future update to `SKILL.md` (or `scripts/generate_report.py`) starts from the same understanding it was designed with, rather than re-deriving intent from the instructions file alone.

## Origin

Written alongside the two init skills as the read-side counterpart to them: once a project has the standard `docs/` hierarchy (from either `project-init-python` or `project-init-go`), there should be one command that turns that hierarchy into a shareable status snapshot, instead of someone manually reading through every epic/spec file to answer "where are we."

## Goal

A single self-contained static HTML file — no server, no build step, safe to regenerate repeatedly — that reports Product Overview, every Epic (status, decisions log, specs table with Acceptance Criteria progress), and Bugs (via GitHub Issues/PRs), read entirely from a project's own documentation rather than from conversation memory or assumption.

## Explicitly not this skill's job

- **Not a task tracker or a place to *change* status.** It only reads `**Status:**` fields, decision bullets, and AC checkboxes as they already exist in the docs — it never edits a spec or epic file to mark something done. If the underlying docs are wrong, the report will faithfully report the wrong thing; fixing that is a docs edit, not a flag on this skill.
- **Not tied to projects built by the init skills specifically.** Anything following the same `docs/` hierarchy convention works, even if scaffolded by hand — the skill checks for the convention's shape, not for provenance.
- **Not a GitHub-required tool.** `gh` integration for bug status is additive; missing or unauthenticated `gh` degrades gracefully rather than failing the whole report, so the skill stays useful for projects that don't use GitHub Issues at all.

## Restored 2026-09-08

A prior edit to this skill had regressed it to a generic default: light theme, flat (non-tabbed) per-epic sections, a spec table with an Acceptance-Criteria-count column, and a hardcoded `docs/product_overview.md` path. All four were unintentional losses, recovered by diffing `canopy-platform`'s committed `project-status.html` history (the dark theme + per-epic Specs/Decisions tabs go back to the report's earliest commit) against the regressed output. Restored:
- Dark theme (`--bg: #15171c` etc.) as the only theme — this report was never meant to support both.
- A `Specs`/`Decisions` tab pair per epic (`<div class='tabs'>`, toggled by a small inline script), replacing flat `<h4>` sections.
- The spec table's middle column back to a plain-text summary (first paragraph of the spec's `## Goal`) rather than an Acceptance Criteria done/total count — the tab label already carries the AC-derived done/total at the epic level.
- Overview file lookup checks `docs/canopy_overview.md` before falling back to the generic `docs/product_overview.md`, so a project using the former name (this one) doesn't get a false "not found."

## Restructured into milestone tabs, 2026-09-08

Requested change: the flat "Product Overview" (full doc dump) → "Epics" (flat list) structure didn't scale once epics started carrying an explicit `**Milestone:**` field and `docs/codenames.md` existed as the canonical milestone registry. Restructured to:
- **Product Overview trimmed to a one-paragraph blurb** (`extract_overview_blurb`) plus a pointer to the full file, instead of rendering the whole doc inline — the full doc is long-form product spec, not a status-report concern.
- **A top-level Milestones tab strip**, one tab per milestone number found across epics' `**Milestone:**` fields, ordered ascending. Each tab shows the milestone's `docs/codenames.md` row (name, codename, version tag) and a status badge rolled up from its epics, then lists those epics — each epic keeping its existing nested Specs/Decisions tab pair unchanged.
- **Milestone labeling deliberately stays data-only**: no epic-authored free-text milestone description exists anywhere in the docs, so the milestone tab shows exactly what `codenames.md`'s table row carries (name/codename/version tag) rather than inventing prose to fill the space. If a milestone has no epics yet, it simply doesn't get a tab — this report reflects assigned work, not the full theoretical roster in `codenames.md`.
- **Fixed a real bug found in the process**: `parse_status_block` only recognized the exact strings `Done`/`In Progress`/`Not Started`, so nearly every real `**Status:** Complete — ...` / `Closed, ...` / `Planned — ...` field in this project's docs was missing that literal match and falling through to (usually wrong) Acceptance-Criteria-checkbox inference — e.g. closed epics with no AC checkboxes of their own were showing as "Not Started". Added `normalize_status()`, matching on the leading word(s) of the status text. This was necessary for the new milestone-status rollup to mean anything, and fixed status badges throughout the whole report as a side effect (verified: recognized "Done" specs went from 30 to 41 on this project's own docs).
- Two independent CSS/JS tab systems now coexist: `.tabs`/`.tab-btn`/`.tab-panel` (per-epic, unchanged) and `.milestone-tabs`/`.milestone-tab-btn`/`.milestone-tab-panel` (top-level, new, visually bigger/more prominent). Kept as separate class names deliberately — `document.querySelectorAll('.tabs')` must not also match the milestone-level container, or a click on a nested epic tab would also toggle sibling milestone panels.

## Design decisions, and why

- **Manual invocation only (`disable-model-invocation: true`)**, same reasoning as the init skills — the command only runs when explicitly typed, and its arguments are forwarded to the script verbatim rather than interpreted.
- **One self-contained `.html` output, not a live dashboard.** The report is meant to be dropped anywhere (attached to an email, opened offline, committed to the repo) without a server — deliberately the simplest possible artifact for "here's where things stand," not a persistent tool.
- **Status has an explicit inference fallback, and says so.** If a spec's `**Status:**` field is missing or unrecognized, the report infers from Acceptance Criteria checkboxes rather than omitting the spec — but marks it `(inferred)` so the reader knows it's a guess derived from checkboxes, not an authored status. Silently treating inferred and authored status the same would make the report look more authoritative than the underlying docs actually are.
- **"Done" means PR-ready, not merged.** `Done` = "PR opened, ready for review, Acceptance Criteria met, CI passed locally." This was picked deliberately over "merged" because the report is meant to reflect the state of *work*, and a project's own merge cadence (batched merges, review backlogs) shouldn't make finished work look unfinished in the status report.
- **Replaced 2026-10-30 (`canopy-platform` `epic-40`, F-40-3):** statuses are a closed list of seven (Planned, Specified, In progress, Built, Complete, Superseded, Dropped), and `Complete` means after merge with every criterion checked. A pull request that is open is `In progress — pull request opened`; merged with something owed is `Built`. The "PR-ready" meaning above conflicted with `/close-epic` and was dropped. The automation instructions now leave a spec at `In progress — pull request opened`; the person who merges moves it on.
- **The optional `report-to-main.yml` workflow commits directly to `main`, no PR.** The report is a derived artifact regenerated from other docs, not application behavior — requiring a PR for every content change would just be process overhead around something with no judgment calls in it. Loop-prevention (`[skip ci]` + author-check guard) and a "only commit if content meaningfully changed" check keep it from creating noise.
- **No pip installs, Python 3.10+ only.** Keeps the skill runnable in any target repo without adding a dependency footprint to a project that isn't otherwise Python.

## Naming

Slash command: `/project-status`. Skill folder in this repo: `.claude/skills/project-status`.
