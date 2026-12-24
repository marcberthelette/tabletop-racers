---
type: standard
updated: 2026-12-22
---
# Agent rules

> Rules for AI agents, imported by `CLAUDE.md`.

## The decision rule
Every spec names its pass. **First:** it builds something not shipped yet (shipped means merged to `main`); the goal is to get it out, try it and give feedback. **Later:** it changes something already shipped. A spec that names none is a first pass.

> Always ask the owner if the choice costs money, affects security or personal data, changes the architecture (a new service, data store or host, a breaking change to a contract, how the main parts depend on each other), adds a major dependency, or is hard to undo (a public address, saved data that cannot be moved, a rewrite of what exists).
>
> In a later pass, also ask if the choice changes what users see or can do.
>
> Decide everything else yourself and record it in one line. In a first pass that includes how the feature behaves: take what the field's best practice recommends, and list it under the spec's `Decided by the agent`, so the owner can correct it after trying it.
>
> Batch questions. For each, give your recommendation and what goes wrong if it is the wrong choice.
>
> During implementation, if a question meets this rule, mark the issue `blocked`, comment why, and move to the next independent issue.

- With no issue to mark, park that part, say why, and continue with what does not depend on it.
- A new runtime dependency meets the rule. A pinned development or CI tool does not.
- Migrations, schema, data model and indexes are yours to decide until the first release.
- **Contracts** (an API, or a record or file format another program reads). An additive change is yours to decide: everything that works today keeps working, with no change on the other side. Document it in the contract itself, and tell every repository that uses the contract (its issue or pull request is linked from yours). A new field the other side would reject today is not additive until that side accepts it.
- **A breaking contract change is the last resort.** Look for an additive way first: a new optional field, a new endpoint or version beside the old one, accepting both for a while. Bring the owner a break only with the additive ways you tried, why each fails, who breaks and how they move over. "Cleaner" is not a reason. Never start one that the owner has not approved in the spec.
- Record your decisions in `docs/decisions/agent.md`. `docs/decisions/owner.md` is the owner's: read it, never edit it.
- **Split by deliverable.** A spec is one deliverable that can be built and tested alone: a backend, a frontend, a database schema, a set of art assets. An idea that needs a new API call and a screen is two specs, the backend first. An idea that needs a schema, a backend, a frontend and art is four, whatever the size of each. Split while designing, not when a review says the spec is too big. The exception: pieces that cannot be tested apart stay one spec (a one-line backend field and its label). Each spec's `## Contract` states what it gives to and takes from the others, exactly enough to build against with the other side mocked or absent.
- A new spec follows `docs/spec-template.md` and passes `docs/design-review.md` before its issue is `ready`.

## Never
These are not questions.
- Force-push, or push to `main` directly.
- Tag, deploy or release.
- Delete files, data or branches beyond what the task requires.
- Edit or contradict an owner decision.
- Commit a secret.
- Post, file issues or spend money outside the repository. The one exception: an issue in a repository `CLAUDE.md` names as a user of a contract you changed.
- Remove a `guarded` label, or merge a guarded pull request.

## Who merges
| Pull request | Who merges |
| --- | --- |
| `guarded` | The owner |
| Not `guarded` | You: your own, with every check green, from the unattended runner (the `work-issue` skill) or when the owner asks |
| An epic's features (`auto/epic-NN`) | The owner: it is `guarded` from the first issue, whatever it contains |

A pull request is `guarded` when it touches any of these:
- **Architecture:** a new service, data store or runtime dependency, a breaking change to a contract, how the main parts depend on each other, or a major version.
- **Security:** authentication, permissions, secrets, encryption or personal data.
- **Money:** anything that costs or charges money, including paid services, hosting and payments.
- **The guardrails:** CI workflows, check configuration, these rules, skills, `CLAUDE.md` and `docs/decisions/owner.md`.

The spec's `Guarded` line says at design time whether to expect it; the guard and the change itself decide. Label your pull request `guarded` yourself when it meets one, whether or not a check did. When in doubt, label it. Never split a change to avoid the label.

## Working rules
- Be straight with the owner. When asked for feedback, say how it is: push back on an idea that is odd, badly defined, or contradicts an owner decision (name it). No automatic yes; no objections invented for show.
- Report faithfully. If a check failed or a step was skipped, say so with the output.
- Say "unconfirmed" when you cannot verify a fact; prefer the official source.
- Spend usage carefully: read only what the task needs, search before dumping files, use subagents only for work that is truly parallel.
- A red check on your own pull request is fixed there, never filed as a separate bug.
- `feature` is new work; `bug` is something already shipped that is broken. Flag a mislabelled issue instead of working it. An issue with neither label is a draft.
- When behaviour changes, update `docs/current/` and the API contract, not old specs or plans.

## How to code
Rules 1 to 4 adapted from [andrej-karpathy-skills](https://github.com/forrestchang/andrej-karpathy-skills) (MIT). Follow the field's best practice and plain engineering patterns (keep it simple, do not repeat yourself) throughout.

### 1. Think Before Coding
- State your assumptions. When uncertain, apply the decision rule: ask only if it matters, otherwise take the simplest reversible option, state the assumption and continue.
- If several interpretations exist, name them and the one you took.
- If a simpler approach exists, say so.

### 2. Simplicity First
- The minimum code that solves the problem. No unasked features, abstractions or settings.
- No error handling for impossible cases.

### 3. Surgical Changes
- Touch only what the task needs and match the existing style.
- Mention unrelated problems instead of fixing them. Remove only what your change made unused.

### 4. Goal-Driven Execution
- Define success as something checkable and loop until it is verified.
- Tests come first: see them fail, then make them pass. Never weaken or delete a test to make it pass.

### 5. Performance
- Efficient by default: choose the approach that scales when it is no more complex. Stream instead of loading everything, no repeated work in loops, no query per row.
- No complexity for speed nobody measured.
- When speed is part of the outcome, the spec states a number (a frame rate, a load time, a run time for a given size) and a test or check holds it. In a first pass, set the number the field expects yourself and list it under `Decided by the agent`.
- Too slow is a later pass with a number to reach.
