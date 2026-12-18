---
type: spec
status: Superseded
epic: "11"
updated: 2026-12-18
---
# Spec 11-03: the lab machine

**Status:** Superseded — replaced by [[spec-11-04-box-runner]] on 2026-12-16
**Epic:** [[epic-11]]
**Deliverable:** an hourly timer on the owner's machine that runs every check. Never built: replaced by [[spec-11-04-box-runner]].
**Pass:** first

## Outcome
Every hour, the owner's Ubuntu machine checks whether `main` has a new commit and, if so, runs every check on both phones and hands the results to the filer of [[spec-11-02-lab-run]]. Setting it up takes the owner one command and about 10 minutes, making the token of 11-02 included.

## Out of scope
The issue logic and the `/work-issue` edit ([[spec-11-02-lab-run]]); hardening the machine; frame-rate and input-delay numbers; running on pull requests; a GitHub Actions runner; blocking a merge or a release.

## Contract
None. Superseded: the deliverable was taken over by [[spec-11-04-box-runner]]. Nothing was built from this spec.

## Business rules
- **The box is disposable.** It sits on the owner's closed network behind a Cloudflare tunnel, and losing it is acceptable: no sandboxes or network walls. "Disposable" covers the lab's own folder and the `lab` user only; the game server's data on the same box keeps the rules of [[spec-09-01-server]]. (Spec answers #22 and #28.)
- **The lab shares the box with the server.** The server's own user and private data folder of 09-01 keep the lab out; the docs say `lab` is the "other local user" that 09-01 already allowed for. (Spec answer #27.)
- **The lab runs as a plain `lab` user.** It holds none of the owner's logins: the repository is public, so the clone needs no key, and the only secret it has is the Issues token. No other walls. (Spec answer #24.)
- **Nothing from GitHub starts a job on the machine.** A timer on the machine pulls `main` over HTTPS; nothing connects to it from outside.
- **Setup is one command, about 10 minutes.** `make lab-setup TOKEN=<path to the token file>` installs everything as the `lab` user and prints the `sudo` lines to run once: `useradd lab`, `loginctl enable-linger lab` and WebKit's system packages; the docs give the few clicks to make the token. The agent never runs `sudo`. It is a separate target, not part of `make setup`. (Spec answer #1, amending answer #1 of [[epic-11]].)
- **One guide to follow.** `docs/current/lab-setup.md` is a numbered checklist the owner follows top to bottom with nothing else open: make the token (the exact clicks and settings), clone, run `make lab-setup TOKEN=...`, paste the printed `sudo` lines, then one command that shows the lab ran and is healthy. It ends with how to renew the token, how to check the last run, and how to remove the lab. (Owner, 2026-12-16.)
- **`lab` cannot read the owner's logins.** `make lab-setup` checks and adds two `chmod` lines to the printed `sudo` step: the owner's home to 750, the tunnel credential to 600. (Spec answer #29.)
- **Built after 11-02.** This spec runs the checks and writes the results file the filer of [[spec-11-02-lab-run]] reads.

## Decided by the agent
- **When:** a systemd user timer every hour (linger on, so it runs without a login); `Persistent=false`, so no catch-up runs after a suspend.
- **Lock:** a non-blocking `flock`; a second run, or a manual start, exits at once.
- **What runs:** a fresh clone of the recorded `main` commit in `~/.local/share/tabletop-lab/`, `make setup`, then the full `make check` on both phones, with Playwright's retries off and each failure rerun once by itself. Two workers and a fixed window size, so runs compare.
- **The results file** of 11-02 is written at the end; an install, build or browser failure, or the run passing 50 minutes, is written as "setup failed".
- **The filer** runs from the same clone, right after the checks.
- **Disk:** only the last 5 runs' traces and logs are kept.
- **Priority:** the run uses `Nice=10`, so the game server on the same machine stays responsive.
- **No clash with the server:** the clone has its own folder and the test port 4173 differs from the server's.
- **Node:** the version CI uses, installed by `make lab-setup` if missing.
- **Rerunning `make lab-setup`** replaces the timer, never adds a second one.
- **Removal:** the docs give the commands to remove the timer, the folder and the `lab` user.
- The last-tested commit and the 5 kept runs live outside the clone; each run deletes only its own old clone.
- Port 4173 already in use, or a run cut off by a suspend, is "setup failed", never `bug`.
- The docs say one machine only.
- The lab's checks make no calls to the live API, as in CI.
- The clone is over HTTPS with no login; the repository is public.
- Playwright runs with `CI=1 --retries=0`, so it never reuses a dev server on port 4173.
- Playwright's browsers and `.tools/` stay in the lab folder (`PLAYWRIGHT_BROWSERS_PATH`).
- `make check` runs with a clean environment (only `PATH` and `HOME`); only the filer step gets the token path.
- `make lab-setup` saves only the token's path and refuses a token file other users can read; it takes the run's lock, so it never deletes a clone in use.
- Node 24 is installed from nodejs.org with its checksum checked, into the lab folder, without `sudo`.
- The browsers' sandbox is turned off only if it fails to start (#20), by a flag in the lab runner; `playwright.config.js` is left alone.
- The results file is written to a temporary name and renamed when done.
- After a Playwright bump that needs new packages, the `lab-down` issue says to run the printed `sudo` line again.
- Removal also runs `loginctl disable-linger lab` and deletes the token file.
- The guide's order: `sudo useradd lab`, then `sudo -iu lab`, then clone and `make lab-setup`; the token file is moved into `lab`'s home with mode 600.
- `make lab-setup` refuses to run as any user but `lab`, and names the right one.
- The docs name the lab's test port 4173 and the server's local port, which differ.
- The results file lives in the lab folder, outside the clone, next to the last-tested commit.
- A run past 50 minutes is stopped by systemd (`RuntimeMaxSec`) and written as "setup failed"; the lock frees for the next hour.
- The guide's health command shows the timer's next run, the last run's result and the last-tested commit.
- Test runs use a data folder in the lab's own folder, never the server's.
- Downloads are cached in the lab folder.
- The filer receives the run's lock instead of taking it again.
- The build pull request is `guarded`: it adds a host.

## Answered by the owner (2026-12-15)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Is the lab installed by `make setup`, as answer #1 of epic 11 says? | No: a separate `make lab-setup`; this amends answer #1 of epic 11 |
| 2, 6–9, 12, 13, 17 | Users, root script, filer copy and network walls | Replaced by #22 |
| 20 | What may change if the browsers' sandbox will not start? | Turn off the browsers' own sandbox for the lab only |
| 21 | Accept that code on `main` runs with internet on the box, lock-file bumps included? | Yes |
| 22 | How hard should the lab box be walled? | Not at all: disposable, on a closed network; setup takes about 10 minutes |
| 24 | Run the lab as a separate `lab` user? | Yes: a plain `lab` user with no logins; the public repo needs no key to clone |
| 27 | May unreviewed code from `main` run on the box that holds the player server? | Yes: the server's own user and private folder (09-01) keep it out |
| 28 | Does "disposable" cover the player data? | No: only the lab's folder and user; the server's data keeps 09-01's rules |
| 29 | Can `lab` read the owner's logins? | No: two `chmod` lines in the printed `sudo` step |

## Acceptance scenarios
- **No new commit.** Given `main` at the last tested commit, when the timer fires, then nothing runs and no issue changes.
- **A new commit.** Given a new commit on `main`, when the timer fires, then the full `make check` runs on both phones and the results file names that commit.
- **A failure is rerun.** Given a test that fails, when the run goes on, then it is run once more by itself and the results file holds both outcomes.
- **Setup fails.** Given `make setup` fails, when the run ends, then no tests ran and the results file says "setup failed".
- **Two runs at once.** Given a run in progress, when the timer fires again, then the second exits at once.
- **The guide is enough.** Given a fresh Ubuntu machine and `docs/current/lab-setup.md`, when the owner follows it step by step, then the lab is running in about 10 minutes with no step missing (checked by the owner on the machine).
- **The token stays secret.** Given any run, when its output is read, then the token does not appear.

## Definition of done
- [ ] Each scenario passes as a test or a check the owner runs on the machine, written first; what only the machine can prove is listed in the pull request
- [ ] `docs/current/lab-setup.md` exists as the checklist above, and `make lab-setup` prints its path at the end
- [ ] `make check` passes and runs none of the lab's own commands
