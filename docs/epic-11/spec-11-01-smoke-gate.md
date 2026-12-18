---
type: spec
status: Superseded
epic: "11"
updated: 2026-12-18
---
# Spec 11-01: a smoke gate for pull requests

**Status:** Superseded — replaced by [[spec-11-04-box-runner]] on 2026-12-16
**Epic:** [[epic-11]]
**Deliverable:** a smoke subset of about ten browser tests for pull requests. Never built: replaced by [[spec-11-04-box-runner]].
**Pass:** later

## Outcome
A pull request waits for a short set of browser tests on both phones, not the whole suite, so the Android and iPhone jobs finish in a few minutes and a slow shared runner no longer fails a change that is fine. The whole suite still runs with `make check` and, once spec 11-02 is built, every hour on the owner's machine.

## Out of scope
Deleting, skipping or loosening any test; changing a test's timeout; the hourly run (spec 11-02); frame-rate numbers.

## Contract
None. Superseded: the deliverable was taken over by [[spec-11-04-box-runner]]. Nothing was built from this spec.

## Business rules
- A smoke test is a normal browser test given the `tag: '@smoke'` option. Nothing else about it changes.
- Every test still runs in `make check` and `make e2e`. Only the CI jobs for pull requests and pushes to `main` run the smoke set.
- A smoke test does not wait on frame timing: it checks what the player sees and can do, not how fast the page drew it.
- **Built after the lab runs.** This spec is built after spec 11-02, and its pull request is merged only once the hourly lab run of spec 11-02 is running on the owner's machine. Until then, pushes to `main` keep the full suite. (Owner answer #1.)
- **The set is guarded.** A pull request that adds or removes `@smoke` on a test makes `.github/guard.py` mark it `guarded`, so only the owner can change what blocks a merge. (Owner answer #2.) Editing a smoke test's body or a helper it uses is not guarded. (Owner answer #3.)
- **Publish runs the full suite.** `make publish` runs `make e2e` on the commit first and stops without publishing if any test fails. `make publish SKIP_E2E=1` skips it, for the owner's choice. (Owner answer #4.)

## Decided by the agent
- The set is about ten tests, one or two per area, on both phones: the menu opens and lists the tracks; Settings opens and a slider changes; a race starts and the countdown runs out; one drive (gas and steering move the car); one race run to its finish screen; the pause menu resumes; the builder opens and saves a track; a saved setting survives a reload; the version line shows. A test that polls the frame counter is not a smoke test.
- The number to hold: with the smoke set, the Android and iPhone jobs each finish in under 5 minutes on a healthy runner, and the set has 8 to 14 tests.
- The retry stays at one.
- A change that breaks a test outside the set can merge; the hourly run on the owner's machine (spec 11-02) finds it and files an issue. This is the owner's choice (answer #3 of [[epic-11]], confirmed in answer #1 below).
- The tag is Playwright's `tag: '@smoke'` option on the test, not text in a `describe` title, so a whole file cannot become smoke by accident. The count is of tests, not titles.
- `make e2e-smoke` runs `--grep @smoke` on both phones, with `e2e-smoke-android` and `e2e-smoke-iphone` matching the existing targets.
- The count test checks that both phones (`pixel` and `iphone`) list the same smoke tests, and that no smoke test calls the frame-counter helper.
- `check.yml` gets a concurrency group that cancels an older pull-request run when a newer commit arrives, in the same pull request.
- The build pull request is labelled `guarded`: it touches `Makefile`, `.github/` and `guard.py`.
- The count test lists tests with `--list` and accepts only a literal `tag: '@smoke'`; a constant or variable holding the tag, or `@smoke` in a title or `describe` name, fails it.
- `guard.py` flags any added or removed line in `e2e/` that contains `@smoke` (a deleted, renamed or moved test included), with a self-test. CI runs `main`'s copy of `guard.py`, so the check works from the merge on.
- The concurrency group is `check-` plus the pull request number, or the commit for a push (`pull_request.number || github.sha`), and `cancel-in-progress` applies to pull-request runs only, so no push to `main` loses its run and it cannot clash with `guard-N`.
- "Polls the frame counter" means calling `frames` or the frame-wait helper in `e2e/helpers.js`; the boot wait every test uses does not count.
- "Nothing is lost" is checked by comparing `npx playwright test --list` counts with `main`, both numbers in the pull request description.
- A failed smoke job is fixed in its pull request, not re-run until it passes; Playwright's single retry stays.
- `make e2e-smoke` matches the tag exactly (`--grep "@smoke\b"`), so `@smoke-x` or `@smokey` is not smoke; the count test has a case for it.
- If GitHub sends a file in `e2e/` without its patch, `guard.py` treats the pull request as guarded, with a self-test.
- Skipping a smoke test with `describe.skip`, `fixme` or a CI-only skip is a body edit (owner answer #3); the count test still lists it, so nothing more is added. Changing the grep in `Makefile`, `playwright.config.js` or `check.yml` is already guarded by path.
- The count test lives in `tests/gates/`, which `guard.py` already guards, and also fails if the frame-wait helper in `e2e/helpers.js` is renamed.
- Publish runs `make e2e` with a fresh server (`CI=1`), after its check that `main` is level with `origin/main` and before building, so a failure leaves `gh-pages` untouched. No extra lock: git already stops a second publish.
- The final `check` job in `check.yml` uses `!cancelled()` instead of `always()`, so a run cancelled by a newer commit does not post a red `check`.
- The `guard.py` self-tests cover `@smoke` added, removed, on a `describe` block, in `helpers.js`, and a renamed `e2e/` file sent without its patch.
- The set is taken from existing tests that never call the frame-wait helper; for drive and race, the nearest such test, not a new one.
- Publishing now needs Chromium and WebKit on the machine that publishes; `SKIP_E2E=1` is for when they are missing.
- Whether 11-02 is running is the owner's call when merging; the agent cannot check the machine.
- `docs/current/` gets a short section: CI runs `@smoke` on both phones, the lab and `make check` run everything; while the lab is silent, `main` is checked by the smoke set only.

## Answered by the owner (2026-12-15)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Can a pull request that breaks a test outside the smoke set merge? | Yes, but 11-01 is merged only once 11-02 runs on the owner's machine; until then pushes to `main` keep the full suite |
| 2 | Is a pull request that adds or removes `@smoke` guarded? | Yes: `guard.py` spots a `@smoke` change in `e2e/`, and the 8 to 14 count test stays |
| 3 | Is a pull request that edits a smoke test's body, or a helper it uses, guarded? | No: only the tag is guarded; the never-weaken rule, the count test and the hourly full run cover the rest |
| 4 | Does `make publish` run the full browser suite first? | Yes, and it stops if a test fails; `SKIP_E2E=1` skips the run |

## Acceptance scenarios
- **The set is small.** Given the e2e folder, when tests with the `@smoke` tag are counted for one phone, then there are 8 to 14 and none polls the frame counter (a test checks this).
- **CI runs only the set.** Given a pull request, when the Android and iPhone jobs run, then each runs `make e2e-smoke` and reports the same smoke tests on both phones.
- **Nothing is lost.** Given the same commit, when `make check` runs, then every test runs as before, and the number of tests is not smaller than on `main` before this spec.
- **Publish checks first.** Given a commit where a browser test fails, when `make publish` runs, then nothing is published; with `SKIP_E2E=1` the tests are skipped and it publishes.
- **Changing the set is guarded.** Given a pull request that adds or removes `@smoke` on a test in `e2e/`, when `guard.py` runs, then it marks the pull request `guarded` (a test of `guard.py` checks this).
- **A smoke failure blocks.** Given a smoke test that fails, when its job finishes, then `check` fails and the pull request cannot merge.
- **The quick checks are untouched.** Given a change to docs only, when CI runs, then it takes the quick path as today.

## Definition of done
- [ ] Each scenario passes as a test or a CI run, written first
- [ ] `docs/current/` says which tests CI runs and which run in the lab
- [ ] `make check` passes
