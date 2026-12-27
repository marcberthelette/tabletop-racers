---
name: design-epic
description: "Design session for an epic: a goal plus an ordered chain of specs that together deliver one piece of software. The epic file holds the shared goal, build order, owner answers and out of scope; the specs hold the buildable units. Ask only what meets the decision rule, in one table, and end with the epic file, the specs and the decisions written to files. Then it reviews the specs it wrote, and builds nothing. Run with /design-epic [idea, epic or spec], or ask for a design in words; with none it takes the next unfinished design."
argument-hint: "[the idea in a sentence, an epic number or a spec path]"
---

# Design epic

The rules in `docs/shared/agent-rules.md` apply, the decision rule first. `$ARGUMENTS` is an idea, an epic number, a spec path, or empty. One session writes the epic file and its chain of specs; if it grows, split at a spec boundary. Split by deliverable up front, never because a spec grew.

## 0. Pick
A design is unfinished while its epic is `Planned` or its build order names a spec with no file yet. Sessions do not remember each other: resume from the files (the epic, spec drafts, `Answered by the owner`, `Decided by the agent`, `docs/decisions/`) and say where it left off.
- **An epic or spec, unfinished:** resume it.
- **An epic or spec, finished:** ask "Already designed. Go over it again?" If yes and it is not merged yet, reopen the spec and delete its `**Reviewed:**` line, so it is reviewed again. If it is merged, leave it and write a new later-pass spec.
- **Nothing given:** the lowest unfinished epic or spec, by number. None: say "Nothing left to design", list the lines of `docs/ideas.md` as topics, ask which one or what else is next, and wait.
- **An idea:** design it. When the owner did not name the lane and it is a bug or a tweak ("No work without a record" in the agent rules), say so and follow that lane instead.

An idea the owner mentions that is not for now goes into `docs/ideas.md` as one line (create the file if it is missing).

## 1. Read
`docs/spec-template.md`, `docs/product_overview.md`, `docs/current/` for the area touched, `docs/decisions/`, and the epic file if there is one. Read code only as far as a question needs it.

## 2. Ask once
Choose the pass: first if the spec builds something not shipped yet, later if it changes something shipped. It decides which questions meet the rule. Open with the count. Put every question that meets the decision rule in one table: number, question in plain words, recommendation, what goes wrong if it is the wrong choice. Under it, do not list what you will decide yourself: give one line with how many decisions you will take, and which of them would make the pull request `guarded` ("Who merges" in `docs/shared/agent-rules.md`: architecture, security, money, the guardrails), each in a few words, or "none guarded". The owner uses this to choose between validating during the design (a screen, a layout) and testing in play. Then wait.

**Which epic.** When designing an idea, the table's first row is always "Which epic?", whether or not it meets the rule. Read the heading and Goal of every epic whose status is not `Complete`, `Superseded` or `Dropped`, `epic-00` included. Recommend the one whose goal or specs already touch the same area (the same screens, systems or data), naming the overlapping spec; recommend a new epic only when none does.

## 3. Split
Before writing, list what the idea needs to deliver: backend, frontend, database schema, art assets, anything else that can be built and tested alone. Each is its own spec, whatever its size, and the epic's build order puts a spec after what it needs (schema, backend, frontend; assets before the screen that shows them). Pieces that cannot be tested apart stay one spec; say which and why in one line. Write each spec's `## Contract` first: what it gives to and takes from the others, exact enough to build against with the other side mocked (endpoint request, response and errors; table columns; asset names, sizes, format). The same names appear on both sides. A change to an existing contract is additive; propose a breaking one only as `docs/shared/agent-rules.md` allows, as a question with the additive ways that fail. Show the list in the count line ("4 specs: schema, backend, frontend, art") and never leave a spec to be split by `/design-review`.

## 4. Write
- One spec per deliverable, each per `docs/spec-template.md`, with its pass, its `Guarded` line (will building it touch what "Who merges" lists; keep guarded work in as few specs as the split allows), the owner's answers inside it, and your choices about the feature itself under `Decided by the agent`.
- The epic file lists its specs under `## Specs`, as `[[spec-NN-MM-name]]` links in build order.
- The spec goes in the epic the owner chose. A new epic: `docs/epic-NN/epic-NN.md` at the next free number, following `docs/shared/docs-convention.md`.
- Your other choices go in `docs/decisions/agent.md`. Never edit `docs/decisions/owner.md`.
- Run `python3 docs/shared/docs_check.py docs`.

## 5. End
When the epic has 3 or more specs and no `**Epic review:**` line, ask whether the owner wants a review across the specs (`/review-epic NN`, on Opus) after their design reviews and issues and before building, and say it holds building until then. Yes: write `**Epic review:** pending` under the epic's `**Status:**`. Never require it.

If the design touches lines of `docs/ideas.md`, ask last, in one table: each line, fully or partially covered, your recommendation. Fully: remove the line. Partially: rewrite it to what is left.

End only when everything that matters is in files. Do not summarise the questions or the decisions again: they are in the spec and `docs/decisions/agent.md`. Give the count of decisions taken and which are guarded (as in step 2, updated if it changed) and the spec paths.

**Last step, the design review.** Read `.claude/skills/design-review/SKILL.md` and follow its "A whole design" for the specs you wrote or reopened, without waiting for a command. This is the only time that skill starts without the owner typing it. It lands the design and files the issues; the session ends with it, or when the owner stops it.

## Never
Write code. File an issue, add a label or open a pull request, except in the last step and for a bug or tweak the owner raises during the design.
