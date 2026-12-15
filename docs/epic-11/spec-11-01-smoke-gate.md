---
type: spec
status: Specified
epic: "11"
updated: 2026-12-15
---
# Spec 11-01: a smoke gate for pull requests

**Status:** Specified — 2026-12-15
**Epic:** [[epic-11]]
**Pass:** later

## Outcome
A pull request waits for a short set of browser tests on both phones, not the whole suite, so the Android and iPhone jobs finish in a few minutes and a slow shared runner no longer fails a change that is fine. The whole suite still runs with `make check` and, once spec 11-02 is built, every hour on the owner's machine.

## Out of scope
Deleting, skipping or loosening any test; changing a test's timeout; the hourly run (spec 11-02); frame-rate numbers.

## Business rules
- A smoke test is a normal browser test with `@smoke` in its title. Nothing else about it changes.
- Every test still runs in `make check` and `make e2e`. Only the CI jobs for pull requests and pushes to `main` run the smoke set.
- A smoke test does not wait on frame timing: it checks what the player sees and can do, not how fast the page drew it.

## Decided by the agent
- The set is about ten tests, one or two per area, on both phones: the menu opens and lists the tracks; Settings opens and a slider changes; a race starts and the countdown runs out; one drive (gas and steering move the car); one race run to its finish screen; the pause menu resumes; the builder opens and saves a track; a saved setting survives a reload; the version line shows. A test that polls the frame counter is not a smoke test.
- The number to hold: with the smoke set, the Android and iPhone jobs each finish in under 5 minutes on a healthy runner, and the set has 8 to 14 tests.
- The retry stays at one.
- A change that breaks a test outside the set can merge; the hourly run on the owner's machine (spec 11-02) finds it and files an issue. This is the owner's choice (answer #3 of [[epic-11]]).

## Acceptance scenarios
- **The set is small.** Given the e2e folder, when tests with `@smoke` in their title are counted for one phone, then there are 8 to 14 and none polls the frame counter (a test checks this).
- **CI runs only the set.** Given a pull request, when the Android and iPhone jobs run, then each runs `make e2e-smoke` and reports the same smoke tests on both phones.
- **Nothing is lost.** Given the same commit, when `make check` runs, then every test runs as before, and the number of tests is not smaller than before this spec.
- **A smoke failure blocks.** Given a smoke test that fails, when its job finishes, then `check` fails and the pull request cannot merge.
- **The quick checks are untouched.** Given a change to docs only, when CI runs, then it takes the quick path as today.

## Definition of done
- [ ] Each scenario passes as a test or a CI run, written first
- [ ] `docs/current/` says which tests CI runs and which run in the lab
- [ ] `make check` passes
