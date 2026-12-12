---
name: design-spec
description: "Design session for an idea or an epic: ask only what meets the decision rule, in one table, and end with the spec and decisions written to files. Builds and files nothing. Manual only; run with /design-spec <idea, or epic number>."
argument-hint: "<the idea in a sentence, or an epic number>"
disable-model-invocation: true
---

# Design spec

The rules in `docs/shared/agent-rules.md` apply, the decision rule first. `$ARGUMENTS` is the idea or an epic number. One session per epic; split at a spec boundary if it grows.

## 1. Read
`docs/spec-template.md`, `docs/product_overview.md`, `docs/current/` for the area touched, `docs/decisions/`, and the epic file if there is one. Read code only as far as a question needs it.

## 2. Ask once
Choose the pass: first if the spec builds something not shipped yet, later if it changes something shipped. It decides which questions meet the rule. Open with the count. Put every question that meets the decision rule in one table: number, question in plain words, recommendation, what goes wrong if it is the wrong choice. Under it, one line each for what you will decide yourself. Then wait.

## 3. Write
- One spec per `docs/spec-template.md`, with its pass, the owner's answers inside it, and your choices about the feature itself under `Decided by the agent`.
- A new epic: `docs/epic-NN/epic-NN.md` at the next free number, following `docs/shared/docs-convention.md`.
- Your other choices go in `docs/decisions/agent.md`. Never edit `docs/decisions/owner.md`.
- Run `python3 docs/shared/docs_check.py docs`.

## 4. End
End only when everything that matters is in files. Give the spec path and tell the owner to run `/design-review <path>`.

## Never
Write code, file an issue, add a label or open a pull request.
