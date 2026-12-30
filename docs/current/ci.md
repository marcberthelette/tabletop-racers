---
type: current
updated: 2026-12-30
---
# CI

What runs where today. The rules: [[spec-11-04-box-runner]]. Setting up the machine: [[lab-setup]].

- **`check` is the one required check.** It runs on a hosted runner with `!cancelled()`, so it posts even while the box is off, and it fails unless the path that ran passed.
- **A docs-only change** (only `docs/`, `.claude/` or `*.md`, decided by `scripts/docs_only.sh`) takes the quick path on a hosted runner: `make quick-check`.
- **Anything else** runs `make check` in two parts at the same time. On the owner's box, a self-hosted runner labelled `tabletop-lab`, one job runs `make quality` and then the Android tests (`make e2e-android`) with `PW_GPU=1`, so Chromium draws on the box's graphics card through Vulkan (about three times faster than software; without a working card it falls back to software and the tests still pass). On a hosted runner, the `iphone` job runs the iPhone tests (WebKit, `make e2e-iphone`); it holds nothing of the owner's, so it needs no approval. The box job has a 45-minute timeout and the `iphone` job a 30-minute one. One box runner, one job at a time, so port 4173 never clashes and box jobs queue. The box job logs are public: no artifacts, traces or environment are printed. `tests/gates/ci.test.js` fails if the two parts stop adding up to `make check`.
- **Risky pull requests wait for the owner.** A pull request that changes a path in `.github/guard.py`'s list, or `package-lock.json`, runs in the Actions environment `lab` and waits for the owner's approval; every other pull request, and every push to `main`, runs at once. A hosted `scope` job decides, using the copies of `.github/approval.py` and `.github/guard.py` on the base branch, so a pull request cannot edit the list it is judged by. `guard.py` is unchanged: a lockfile-only change waits for approval but is not `guarded`.
- **Forks never reach the box.** Every box job has the same-repository condition, no workflow uses `pull_request_target` with the box, and no box job has `workflow_dispatch` or `schedule`. A box job skipped on a full run (a fork's pull request) makes `check` fail, never pass. `tests/gates/ci.test.js` holds all of this.
- **A newer push replaces an older run** of the same pull request (concurrency `check-<number>`); runs on `main` are never cancelled.
- **A silent box is visible:** a job waiting for the runner shows as pending, never green. If the box is off, nothing merges; see [[lab-setup]] for how to check.
- **Nightly audit** (`nightly.yml`, hosted, at 03:17 UTC): runs `make deps-scan`; a new high advisory fails the run. It files nothing.
- **A red check is fixed in its pull request.** A test that fails twice in a row for the same cause is a `blocked` issue, never a skipped test.
- **The number to hold:** the whole `check` run, from push to green, takes under 10 minutes. Measured before the split: 11 minutes with both phones one after the other on the box in software; Android alone on the box measured 5.6 minutes in software and 1.9 on the GPU (one run each). The first runs of the split will give the real figure, and this page will state it.
- `make check` on the owner's machine runs none of the runner's commands and calls no GitHub API.
