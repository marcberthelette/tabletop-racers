---
name: project-status
description: Generate a static HTML project status report. Manual invocation only — run with /project-status, never automatically.
argument-hint: "[--repo-root <path>] [--output <file.html>] [--no-github]"
disable-model-invocation: true
allowed-tools: Bash(python3 ${CLAUDE_SKILL_DIR}/scripts/generate_report.py *)
---

# Project Status

**Manual invocation only.** Never triggers automatically — only via `/project-status <args>`. Whatever follows becomes `$ARGUMENTS`, forwarded verbatim. Do not interpret or ask clarifying questions.

Run exactly this and report the result:
```bash
python3 ${CLAUDE_SKILL_DIR}/scripts/generate_report.py $ARGUMENTS
```

All flags are optional — `--repo-root` defaults to the current directory, `--output` defaults to `project-status.html`. See `argument-hint` above; matches `scripts/generate_report.py --help` exactly.

After running, briefly report what was found (epic/spec/bug counts the script prints) and where the file was written — do not re-describe the report's contents at length; the person can open the file.

Reads the project's documentation hierarchy — the product overview doc, `docs/codenames.md`, `docs/epic-XX/`, and each epic's `decisions.md` and `spec-XX-YY-*.md` files — plus (optionally) GitHub Issues/PRs for bug status, and produces one self-contained static HTML file: dark-themed, a one-paragraph product blurb, a big Milestones tab strip (one tab per milestone), and inside each milestone tab, its epics each with their own nested Specs/Decisions tab pair.

## What it reads

- **The product overview doc** — `docs/canopy_overview.md` if present, else `docs/product_overview.md`. Only the pitch is used: the first plain paragraph after the H1 (and after any leading blockquote metadata block), shown under "Product Overview" alongside a pointer to the full file. The full doc is never inlined. Missing or empty is shown plainly, not skipped.
- **`docs/codenames.md`**'s `## Assigned codenames` table — looked up by milestone number to label each milestone tab (`Milestone N — <name>`) and show its codename/version tag. Missing file or missing row just means the tab shows a plain "not yet assigned" line; not a failure.
- **`docs/epic-XX/epic-XX.md`** — its `**Milestone:** N` field groups the epic into that milestone's tab (milestones sorted ascending; an epic with no parseable milestone number lands in a trailing "Unassigned" tab). Title and `**Status:**` read from the file; its `## Goal` section is rendered as a summary above the epic's own tabs.
- **`docs/decisions/`** is not shown in the report.
- **`docs/epic-XX/decisions.md`** — every bullet line rendered as a decision entry in that epic's Decisions tab, with a count on the tab label. A `decisions.md` is not required: until the epic has one, the bullets of a `## Decisions` section in its own `epic-XX.md` are used instead; once `decisions.md` exists it is the record.
- **`docs/epic-XX/spec-XX-YY-*.md`** — grouped under their epic's Specs tab, one row per spec (title, first paragraph of `## Goal` as the summary, status).
- **Status** (epics and specs alike): the first word(s) of `**Status:**` must be one of a closed list — `Planned` (named, purpose known, no detailed scope), `Specified` (scope and acceptance criteria written, ready to build), `In progress` (being built on a branch), `Built` (merged to `main`, with something still owed before Complete — a live check, another repository's half, an open choice — named after ` — `), `Complete` (every criterion checked, or deferred to a named epic; a spec is set Complete by whoever checks its last criterion, an epic only by `/close-epic`), `Superseded` (replaced or moved; names the replacement), `Dropped` (abandoned with no replacement; says why). Anything after it (a date, ` — ` and a short note) is free text, at most 120 characters in all; longer narrative goes under a `## Status notes` heading, and a longer line prints a warning. A missing or unknown value prints a warning and is inferred from the Acceptance Criteria checkboxes, marked "(inferred)".
  - A milestone's badge rolls up from its epics: `Complete` if every epic is Complete, Superseded or Dropped; `Planned` if every epic is Planned or Specified; otherwise `In progress`.
  - The Specs tab label shows `(finished/total done)`, where finished is Complete, Superseded or Dropped, counted from `**Status:**`, not from Acceptance Criteria.
- **Bugs** — via `gh issue list --label bug --state all` and `gh pr list --label bug-fix --state all`, cross-referencing PR bodies for `Fixes #<n>` to derive status: `Open`, `In Review`, `Fixed`, `PR Closed (unmerged)`. Degrades gracefully if `gh` isn't installed/authenticated.

No setup beyond Python 3.10+ and, optionally, `gh` authenticated against the target repo. No pip installs.

## Keeping it current automatically: `templates/workflows/report-to-main.yml`

Regenerates `project-status.html` on every push to `main` and **commits it directly, no PR** — a derived report, not app behavior. Needs only the standard `secrets.GITHUB_TOKEN`, never invokes Claude Code. Loop-prevented via `[skip ci]` plus an author-check guard; only commits when content meaningfully changed.

## Notes on Status
`Complete` means every Definition of done item is checked or deferred to a named epic — after merge, not when a pull request is opened. Work that is merged with something still owed is `Built`.

## Output
One `.html` file: Product Overview (blurb + file pointer), then Milestones (a tab per milestone — codename/version line, then each epic with status badge, goal summary, decisions log, specs table), then Bugs. Safe to regenerate repeatedly.
