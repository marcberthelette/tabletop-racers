---
type: epic
status: Specified
epic: "11"
updated: 2026-12-16
---
# Epic 11: the owner's box as the CI runner

**Status:** Specified — 2026-12-16
**Kind:** Chore

## Goal
Every pull request and every push to `main` is checked in full, on both phones, by a GitHub Actions runner on the owner's Ubuntu machine. Shared CI runners stop deciding whether a change merges on how busy they are, and no bot, token or issue logic is needed: a red check is fixed in its pull request.

## Specs, in build order
1. [[spec-11-04-box-runner]]: the runner, the one workflow change, the fork guard and the setup guide.

## Replaced on 2026-12-16
The first plan (a smoke set in CI, an hourly lab run on the box, a filer that opened issues) is replaced by one spec. Its specs stay as history: [[spec-11-01-smoke-gate]], [[spec-11-02-lab-run]], [[spec-11-03-lab-machine]].

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | How the machine reaches GitHub (2026-12-15) | Superseded by #5: a timer, no runner |
| 2 | The smoke set (2026-12-15) | Superseded by #5 |
| 3 | Does the lab block anything (2026-12-15) | Superseded by #5: now the box's run is the required check |
| 4 | The machine (2026-12-15) | Ubuntu, an old i5 with 12 GB of memory and a dedicated GPU |
| 5 | Use the box as a GitHub Actions runner instead, run the full suite on every commit and pull request, and drop the issue filing? (2026-12-16) | Yes; the loop is the agent fixing its own red check |
| 6 | Make the repository private to be safe? (2026-12-16) | No: it stays public, with the approval setting and a same-repository condition |
| 7 | Is the box wholly disposable? (carried from spec 11-03 answers #22 and #28) | Only the runner's folder and user; the game server's data keeps [[spec-09-01-server]]'s rules |

A first pass: no. It changes a shipped part (CI), so the pull request is `guarded`.

## Out of scope
Frame-rate and input-delay numbers on the box (a later spec, with the numbers in it), more than one runner, running fork pull requests.
