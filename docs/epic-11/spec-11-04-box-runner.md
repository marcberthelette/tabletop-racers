---
type: spec
status: Complete
epic: "11"
updated: 2026-12-18
---
# Spec 11-04: the owner's box as the CI runner

**Status:** Complete — 2026-12-18
**Epic:** [[epic-11]]
**Deliverable:** the CI that runs the whole `make check` on the owner's machine: `.github/workflows/check.yml`, `nightly.yml`, and the setup guide `docs/current/lab-setup.md`.
**Pass:** later

## Outcome
Every pull request from this repository, and every push to `main`, runs the whole `make check` (every test, both phones) on the owner's Ubuntu machine, and that run is the check a merge waits for. Shared runners no longer decide whether a change merges. Setting the machine up takes the owner one guide and about 10 minutes.

## Out of scope
Issues filed by a bot, a results file, a token, an hourly timer ([[spec-11-02-lab-run]] and [[spec-11-03-lab-machine]] are replaced); a smoke subset ([[spec-11-01-smoke-gate]] is replaced); running fork pull requests; frame-rate and input-delay numbers; more than one runner; hardening the box.

## Contract
**Provides:** `check`, the one check a merge requires, as a hosted job that follows the full run on a self-hosted runner labelled `tabletop-lab` (a docs-only change takes a quick hosted path); the `lab` environment with the owner as reviewer for pull requests that match `.github/guard.py`; and a nightly `make deps-scan` on a hosted runner. Every later spec ends with `make check` passing.

**Needs:** [[spec-01-02-ci-pipeline]] for `make check`. Written after the build, from the files as shipped.

## Business rules
- **Fork code is held by one setting, not by the workflow.** Every job on the box has `if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository`, and no workflow uses `pull_request_target` with a job on the box. A fork's pull request runs its own copy of the workflow file, so the condition is a guard against mistakes, not against a hostile fork; the wall is the next rule. A test in `tests/gates/` reads `.github/workflows/` and fails if either breaks.
- **Only people the owner added can run code there.** This setting is the wall against strangers, and the owner accepts that it is enough on a public repository (owner answer #2). The guide has the owner set Settings → Actions → General → "Fork pull request workflows from outside collaborators" to "Require approval for all outside collaborators".
- **The box is disposable, with one exception.** It sits on the owner's closed network behind a Cloudflare tunnel. Losing the runner's own folder and user is acceptable; the game server's data on the same box keeps the rules of [[spec-09-01-server]]. (Epic 11 answers #5 and #7.)
- **The runner is a plain `lab` user.** It holds none of the owner's logins and no secret: the job's `GITHUB_TOKEN` stays `contents: read`, and the repository is public. The guide adds two `chmod` lines to its `sudo` step: the owner's home to 750, the tunnel credential to 600. (Carried over from spec 11-03 answer #29.)
- **One required check.** `check` stays the one check the branch rule requires. Its full run is one job on the box that runs `make check`, so CI and the owner's `make check` cannot differ. A docs-only change keeps today's quick path on a hosted runner.
- **A red check is fixed in its pull request.** There is no lab issue, no filer and no token; the existing agent rule ("a red check on your own pull request is fixed there") is the loop. A test that fails twice in a row for the same cause is a `blocked` issue, never a skipped test.
- **No merge on a stale branch.** The guide has the owner turn on "Require branches to be up to date before merging", so two pull requests that are green apart cannot break `main` together.
- **A silent box is visible.** A job waiting for the box shows as pending, never green. The guide says how to see whether the runner is online and when it last ran a job.
- **A nightly audit needs no box.** A scheduled workflow on a hosted runner runs `make deps-scan`; when it fails GitHub emails the owner. It files nothing.
- **Setup is a guide, not a script.** `docs/current/lab-setup.md` is a numbered checklist the owner follows top to bottom: `sudo useradd -m lab`, the `chmod` lines, GitHub's own "New self-hosted runner" commands run as `lab` (so the version and checksum are always GitHub's current ones), the service install, the one `sudo` line for Playwright's system packages, the three settings above, and one command that shows the runner online. It ends with how to update, check and remove the runner. The agent never runs `sudo`.
- **Risky paths wait for the owner.** The box job uses an Actions environment named `lab` with the owner as required reviewer, but only for a pull request whose changed files match the path patterns of `.github/guard.py` (CI, check configuration, gate tests, the agent's own limits, owner decisions), plus `package-lock.json`, so one list decides both `guarded` and approval apart from that file; any other pull request, and every push to `main`, runs at once. The workflow picks the environment from those paths, and a gate test fails if a box job on a pull request has neither the environment nor a path check. The guide has the owner create the environment. (Owner answers #1 and #4.)
- **What approval does and does not stop.** The approval and the path check are written in the workflow file, so anyone who can push a branch here can remove them; they stop mistakes, not a hostile pusher, and the spec and guide say so. Approval on every pull request is not wanted, so agents can merge their own. (Owner answer #3.)
- **Agents never hold the approver's login.** The agents' pipeline does not use the owner's GitHub login, so an agent cannot approve its own `lab` run; the guide has the owner keep it so. (Owner answer #5.)
- **The box exists before the merge.** The build pull request moves `check` onto the box, so the owner sets the runner up from the guide on that branch, sees it online and approves the run before merging. (Owner answer #6.)
- **The build pull request is `guarded`:** it edits CI workflows and adds a host.

## Decided by the agent
- **Number to hold:** the whole `check` run, from push to green, takes under 10 minutes on the box. The first build measures one run, and `docs/current/` states the real figure; a later pass tightens or loosens the number.
- **One runner, one job at a time:** a single runner service labelled `tabletop-lab`, so the browser port 4173 never clashes and the jobs queue instead of racing. More runners are a later spec with a number.
- **Labels:** the jobs say `runs-on: [self-hosted, linux, tabletop-lab]`, so no other self-hosted runner ever picks them up.
- **Concurrency:** `check-` plus the pull request number, or the commit for a push, with `cancel-in-progress` for pull requests only, so a newer push replaces an older queued run and no run on `main` is lost.
- **`check` itself** runs on a hosted runner with `!cancelled()` and reads the box job's result, so it posts even while the box is off.
- **Playwright:** the job runs `npx playwright install chromium webkit` without `--with-deps`, since `lab` has no `sudo`; the system packages come from the guide's one `sudo` line, and the guide says to run it again after a Playwright bump that needs new ones. Browsers stay cached in the runner user's home.
- **Node:** `actions/setup-node` with version 24, as CI does now.
- **Not ephemeral:** the runner is registered once and stays; `actions/checkout` cleans the workspace each run. A poisoned workspace is a box to rebuild, which is accepted.
- **Job timeout:** 30 minutes, so a hung browser frees the runner.
- **Nightly time:** a minute off the hour, hosted, with a note in the workflow that GitHub emails the account that last changed its schedule.
- **A skipped box job is never a pass:** on a full run `check` fails if the box job was skipped, as it is for a fork pull request, with the reason in its log; the gate test asserts it.
- **Cancelled runs:** a run cancelled by a newer push posts no result; the required check is the one on the latest commit.
- **Runs twice by design:** a branch with an open pull request runs once, on the pull request event; the merge runs once more on `main`, and `main` runs are never cancelled.
- **No other triggers on the box:** no workflow puts `workflow_dispatch` or `schedule` on a box job; the gate test checks it.
- **Server data:** the guide checks that the game server's data folder is mode 700 and owned by the server user, not `lab`, and says `lab` can reach the server on `127.0.0.1` as spec 09-01 allowed.
- **Box off for days:** only the owner may bypass the branch rule; agents never do, so a fix to a broken workflow waits for the box.
- **Nightly audit:** GitHub disables scheduled workflows after 60 days without repository activity; the guide's check section says how to notice it.
- **Rebase churn:** with "up to date before merging" the agent rebases once and merges when that run is green.
- **Leftovers:** a job first kills any process left on port 4173; the job timeout covers hangs.
- **Box job permissions:** every box job has `permissions: contents: read`; the gate test also fails if any workflow other than `check.yml` uses the `tabletop-lab` label.
- **Fresh approval:** the guide says each new push or rebase of a risky pull request needs a new approval, and never to approve a fork run without reading its workflow diff.
- **Runner scope:** the runner is registered to this repository, not an organisation, and the guide says so.
- **Nightly email:** that GitHub emails the owner when the nightly audit fails is unconfirmed (it goes to whoever last changed the schedule); the guide has the owner check on the first failure.
- **Offline box:** the guide says GitHub fails a job that waits too long for a runner (about 24 hours, unconfirmed), so a pending check may turn red.
- **Housekeeping:** the guide says to clear the runner's `_work` folder and old Playwright browsers now and then, since the box is an old i5.
- **Environment choice:** if GitHub rejects an empty `environment:` expression, the workflow has two box jobs (risky and normal) with the same steps.
- **Path list:** risky paths come from running `guard.py`'s `PATHS` against the changed files; its content checks (`SENSITIVE`) do not gate approval. `package-lock.json` is added to the approval list only (owner answer #7); `guard.py` is unchanged, so a lockfile-only fix is not `guarded` and still merges unattended, but its box run waits for the owner.
- **Public logs:** box job logs are world-readable, so a job uploads no artifacts or traces and prints no environment, hostnames or addresses.
- **Queue:** the 30-minute timeout and the one-job queue are the only limit on a stuck or spammed queue.
- **Re-runs:** re-running a box job on a risky pull request is assumed to ask for approval again; the guide marks this unconfirmed.
- **Docs-only skip:** a pull request that edits `scripts/docs_only.sh` is already `guarded` through `scripts/`; no new rule.
- **The `lab` environment:** deployment branches are limited to this repository's branches; "prevent self-review" stays off, since the owner opens risky pull requests too and agents never hold the approver's login (owner answer #5).
- **A stale approval:** a run waiting for approval is cancelled by the concurrency group when its pull request is superseded; the guide says to reject one left over after a close.
- **Bot branches:** Dependabot and other bot branches in this repository follow the same path rule, with no special case.
- **More gate assertions:** the gate test also checks that `check` has no `environment:` and runs on a hosted runner, and that box jobs have `permissions: contents: read` and nothing else.
- **Ports:** tests use 4173 and the game server 8787, so they do not clash.
- **The list is read from `main`:** a hosted pre-job runs `guard.py`'s path list from the base branch's copy, so a pull request cannot edit the list it is judged by.
- **A wide list:** `guard.py`'s patterns also match any path with `auth`, `session`, `secret`, `.env`, `billing`, `payment` or `purchase` in it (for example `src/game/session.js`), so such a change waits for approval; the guide says so.
- **Publish:** [[spec-11-01-smoke-gate]]'s "`make publish` runs `make e2e` first" is not carried over, since every commit on `main` is already fully checked; the owner can ask for it again.
- **Docs:** `docs/current/` gets a short CI page: what runs where, the 10-minute number, what to do when the box is off.
- **Split (owner, 2026-12-16, after the first runs):** the browser tests took 11 minutes on the box in software, and the flaky tests were all Android. So the box runs `make quality` and the Android tests with `PW_GPU=1` (Chromium on the graphics card, about three times faster), and the iPhone tests run in a hosted `iphone` job at the same time; `check` needs all of them. This reverses "the whole `make check` on the box" and "shared runners no longer decide" above for the iPhone half only; a gate test checks the two parts equal `make check`. The review of the whole suite stays open.
- **At build:** the two box jobs are `lab` (with the `lab` environment, for a risky pull request) and `lab-fast` (without); the spec's fallback for an environment expression GitHub might reject, taken from the start, so no guess about how GitHub reads an empty `environment:` is needed. Both run `make setup-tools`, `npx playwright install chromium`, `make quality` and `make e2e-android` (with `PW_GPU=1`) on the box. The approval list is `.github/approval.py`, which imports `guard.py`'s `PATHS` and adds the lockfile.

## Answered by the owner (2026-12-16)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Should a pull request that edits CI, `Makefile`, `scripts/` or `package.json` wait for the owner's OK before its branch code runs on the box? | Yes: an Actions environment with the owner as required reviewer, for those paths only |
| 2 | Is the outside-collaborator approval setting enough of a wall against forks on a public repository? | Yes; the guide says never to approve a fork run without reading its workflow diff |
| 3 | Accept that the path check can be removed by anyone who can push a branch, so approval stops mistakes, not a hostile pusher? | Yes, accepted; approval on every pull request is not wanted |
| 4 | Should changes to lint, type, format, secrets-scan config, `tests/gates/`, `docs/shared/` and `.claude/` also wait for approval? | Yes: use the path patterns of `.github/guard.py` for both |
| 5 | Do agents push and call `gh` as the owner's login or another? | Not the owner's: the agents' pipeline does not use the owner's GitHub login (read as: the approver's login is never an agent's) |
| 6 | Will the owner set up the runner from the guide, on the build branch, before merging it? | Yes |
| 7 | Should a pull request that changes only `package-lock.json` wait for approval before running on the box? | Yes: add the lockfile to the approval list only; `guard.py` is unchanged |
| 8 | Split CI: Android and the quality checks on the box with the graphics card, iPhone on a hosted runner? | Yes (2026-12-16): a quick win; reviewing the whole suite comes later |

## Acceptance scenarios
- **A pull request runs everything.** Given a pull request from a branch of this repository, when it opens, then the box job runs `make check` and `check` passes only if it passes (the owner confirms on the machine; the pull request lists it).
- **A failing test blocks.** Given a test that fails, when the box job ends, then `check` fails and the pull request cannot merge.
- **A fork never reaches the box.** Given the workflows, when the gate test reads them, then every box job carries the same-repository condition and no workflow pairs `pull_request_target` with the box (test, written first).
- **A newer push replaces an older run.** Given a queued run for a pull request, when a newer commit arrives, then the older run is cancelled and `main` pushes are never cancelled.
- **A docs-only change is quick.** Given a change to docs only, when CI runs, then it takes the hosted quick path and does not wait for the box.
- **A risky change waits.** Given a pull request that changes `.github/` or `Makefile`, when it opens, then the box job waits for the owner's approval before it starts; a pull request that changes only `src/` starts at once.
- **A lockfile change waits.** Given a pull request that changes only `package-lock.json`, when it opens, then the box job waits for approval and `guard.py` does not mark it `guarded` (a gate test checks both).
- **The box is off.** Given the runner is offline, when a pull request opens, then `check` stays pending and the guide's one command shows the runner offline.
- **The guide is enough.** Given a fresh Ubuntu machine and `docs/current/lab-setup.md`, when the owner follows it step by step, then the runner is online in about 10 minutes with no step missing (checked by the owner on the machine).
- **The nightly audit.** Given a new high advisory, when the nightly run happens, then it fails and GitHub emails the owner; no issue is filed.
- **Local checks are untouched.** Given the owner's machine, when `make check` runs, then it runs none of the runner's commands and calls no GitHub API.

## Definition of done
- [x] The gate test and each scenario a test can prove pass, written first; what only the machine proves is listed in the pull request
- [x] `check.yml` moves its browser and quality jobs to the box job; a hosted nightly workflow exists
- [x] `docs/current/lab-setup.md` exists as the checklist above, and a short CI page says what runs where
- [x] The pull request is labelled `guarded`
- [x] `make check` passes (the quality checks and the gate test here; the browser tests, and the run on the box, are the owner's to see)
