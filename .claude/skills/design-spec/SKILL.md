---
name: design-spec
description: "Design session for an idea or an epic: ask only what meets the decision rule, in one table, and end with the spec and decisions written to files. Builds and files nothing. Manual only; run with /design-spec [idea, epic or spec]; with none it takes the next unfinished design."
argument-hint: "[the idea in a sentence, an epic number or a spec path]"
disable-model-invocation: true
---

# Design spec

The rules in `docs/shared/agent-rules.md` apply, the decision rule first. `$ARGUMENTS` is an idea, an epic number, a spec path, or empty. One session per epic; split at a spec boundary if it grows.

## 0. Pick
A design is unfinished while its epic is `Planned` or its build order names a spec with no file yet. Sessions do not remember each other: resume from the files (the epic, spec drafts, `Answered by the owner`, `Decided by the agent`, `docs/decisions/`) and say where it left off.
- **An epic or spec, unfinished:** resume it.
- **An epic or spec, finished:** ask "Already designed. Go over it again?" If yes and it is not merged yet, reopen the spec; `/design-review` runs again after. If it is merged, leave it and write a new later-pass spec.
- **Nothing given:** the lowest unfinished epic or spec, by number. None: say "Nothing left to design", list the lines of `docs/ideas.md` as topics, ask which one or what else is next, and wait.
- **An idea:** design it.

An idea the owner mentions that is not for now goes into `docs/ideas.md` as one line (create the file if it is missing).

## 1. Read
`docs/spec-template.md`, `docs/product_overview.md`, `docs/current/` for the area touched, `docs/decisions/`, and the epic file if there is one. Read code only as far as a question needs it.

## 2. Ask once
Choose the pass: first if the spec builds something not shipped yet, later if it changes something shipped. It decides which questions meet the rule. Open with the count. Put every question that meets the decision rule in one table: number, question in plain words, recommendation, what goes wrong if it is the wrong choice. Under it, do not list what you will decide yourself: give one line with how many decisions you will take, and which of them would make the pull request `guarded` ("Who merges" in `docs/shared/agent-rules.md`: architecture, security, money, the guardrails), each in a few words, or "none guarded". The owner uses this to choose between validating during the design (a screen, a layout) and testing in play. Then wait.

**Which epic.** When designing an idea, the table's first row is always "Which epic?", whether or not it meets the rule. Read the heading and Goal of every epic whose status is not `Complete`, `Superseded` or `Dropped`, `epic-00` included. Recommend the one whose goal or specs already touch the same area (the same screens, systems or data), naming the overlapping spec; recommend a new epic only when none does.

## 3. Write
- One spec per `docs/spec-template.md`, with its pass, the owner's answers inside it, and your choices about the feature itself under `Decided by the agent`.
- The spec goes in the epic the owner chose. A new epic: `docs/epic-NN/epic-NN.md` at the next free number, following `docs/shared/docs-convention.md`.
- Your other choices go in `docs/decisions/agent.md`. Never edit `docs/decisions/owner.md`.
- Run `python3 docs/shared/docs_check.py docs`.

## 4. End
If the design touches lines of `docs/ideas.md`, ask last, in one table: each line, fully or partially covered, your recommendation. Fully: remove the line. Partially: rewrite it to what is left.

End only when everything that matters is in files. Do not summarise the questions or the decisions again: they are in the spec and `docs/decisions/agent.md`. Give the count of decisions taken and which are guarded (as in step 2, updated if it changed), the spec path, and tell the owner to run `/design-review <path>`.

## Never
Write code, file an issue, add a label or open a pull request.
