---
type: epic
status: Specified
epic: "11"
updated: 2026-12-15
---
# Epic 11: a lean CI and a lab run

**Status:** Specified — 2026-12-15
**Kind:** Chore

## Goal
Pull requests are checked by a short, steady set of tests, and the full suite, on both phones, runs every hour on the owner's Ubuntu machine. When the full suite fails on `main`, the machine files an issue that `/work-issue` can pick up. Shared CI runners stop deciding whether a change merges on how busy they are.

## Specs, in build order
1. [[spec-11-01-smoke-gate]]: a small tagged set of browser tests for pull requests and `main`; the full suite stays in `make check`.
2. [[spec-11-02-lab-run]]: the lab's issue logic, the issues a full run on `main` files.
3. [[spec-11-03-lab-machine]]: the hourly run on the owner's machine, behind systemd walls.

A first pass: nothing like it is shipped. Both specs change CI or add a host, so their pull requests are `guarded`.

## Answered by the owner (2026-12-15)
| # | Question | Answer |
| --- | --- | --- |
| 1 | How the machine reaches GitHub | Option 1: a timer on the machine, no GitHub Actions runner; installed with the same `make setup` step as the server of [[epic-09]] |
| 2 | The smoke set | The agent picks it (about ten tests) |
| 3 | Does the lab block anything | No, report only; a failure becomes an issue that `/work-issue` picks up |
| 4 | The machine | Ubuntu, an old i5 with 12 GB of memory and a dedicated GPU |

## Out of scope
Frame-rate and input-delay numbers on the lab machine (a later spec, with the numbers in it), a GitHub Actions self-hosted runner, running the lab on pull requests.
