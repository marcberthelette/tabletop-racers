---
type: spec
status: Specified
epic: "11"
updated: 2026-12-16
---
# Spec 11-03: the lab machine

**Status:** Specified — 2026-12-16
**Epic:** [[epic-11]]
**Pass:** first

## Outcome
Every hour, the owner's Ubuntu machine checks whether `main` has a new commit and, if so, runs every check on both phones behind systemd walls, then hands the results to the filer of [[spec-11-02-lab-run]]. `make lab-setup` prints one root script the owner reads and runs once.

## Out of scope
The issue logic and the `/work-issue` edit ([[spec-11-02-lab-run]]); frame-rate and input-delay numbers; running on pull requests; a GitHub Actions runner; blocking a merge or a release.

## Business rules
- **Nothing from GitHub starts a job on the machine.** A systemd timer on the machine pulls `main` over HTTPS, and nothing connects to it from outside.
- **The lab runs walled off.** A dedicated `lab` user with no sudo and no access to the server's data of [[epic-09]] runs everything. The install, build and tests run as a step that cannot read the key; only the issue-filing step, as its own user, reads it. (Spec answer #2.)
- **One root script, reviewed by the owner.** `make lab-setup` prints one root script for the owner to read and run: it creates the users, installs both system units (the test run and the filing step) and gives the key only to the filing unit. The agent never runs it. (Spec answer #6.)
- **The filing code is not the tested code.** `make lab-setup` installs a copy of the issue logic outside the checkout; the filing step runs nothing from the checkout and changes only when the owner reruns setup. It reads the test results as untrusted data. (Spec answer #7.)
- **The tested code has no network.** Install and audit run with network access; build and tests run with systemd `PrivateNetwork=yes` (their own loopback only), `ProtectSystem=strict`, `ProtectHome`, `NoNewPrivileges` and `PrivateTmp`, so they cannot reach the home network or the server's ports. (Spec answer #8.)
- **Install is walled too.** The install and audit step keeps internet access but is denied private address ranges (`IPAddressDeny=` on 10/8, 172.16/12, 192.168/16, link-local, loopback 127/8 and ::1, IPv6 private fc00::/7 and link-local fe80::/10), and all of IPv6 (`IPAddressDeny=::/0`, IPv4 to the internet only; spec answer #17), and 100.64/10, 0/8, 198.18/15 and 224/4, except `IPAddressAllow=127.0.0.53` so name lookup through systemd-resolved works; the filer unit has the same allow (spec answer #13), with `ProtectSystem=strict`, `ProtectHome`, `NoNewPrivileges` and `PrivateTmp`. (Spec answer #9.)
- **A run that only fails to start is not a bug in the game.** If the install, the build or the browser setup fails, the lab files at most one `lab-down` issue, without `ready`, and runs no tests.
- **Built after 11-02.** The root script installs the filer of [[spec-11-02-lab-run]]; this spec runs the tests and writes the results file it reads.

## Decided by the agent
- **What runs:** a clean checkout of `main` in a folder of its own, `make setup`, then the full `make check` with both phones (Chromium and WebKit). One worker count (2) and a fixed window size are set for the old i5, so runs compare.
- **Setup:** `make lab-setup` takes the key file path as an argument and prints the root script (with the system packages for WebKit) for the owner to run; the agent never runs `sudo`. Rerunning it replaces the units, never adds a second timer. It is a separate target, not part of `make setup`, run next to `make server` of [[epic-09]] on the same machine. (Spec answer #1, amending answer #1 of [[epic-11]].)
- **Lock:** a non-blocking `flock`; a second run exits at once.
- **Retries:** Playwright runs with `--retries=0`, then each failure is rerun once by itself.
- **The clone is anonymous:** the repository is public (checked 2026-12-16), so the App needs no Contents access. The key and its tokens never go in the clone URL, the environment or the logs.
- Rerunning `make lab-setup` stops the timer and waits for the lock before replacing the units.
- Only the last 5 runs' traces and logs are kept.
- `make check` is split: `npm audit` runs in the install step (it needs the network); everything else in `quality`, plus `e2e`, runs in the offline step.
- The filing step has its own walls: `ProtectSystem=strict`, `ProtectHome`, `NoNewPrivileges`, `PrivateTmp`, write access only to its state folder, and the install step's network wall: internet, with private ranges and loopback denied. It runs only the copy the owner reviewed. (Spec answer #12.)
- The tests write their JSON into a drop folder; the filer moves it into its own folder before reading it.
- The root script copies `scripts/lab/` from a stated `main` commit and prints that commit and a sha256 of the copied files; `scripts/` changes are already guarded.
- The users are `lab` (install, build, tests) and `lab-filer` (key, issues).
- Lab units run at low priority (`Nice`, `CPUWeight`, `IOWeight`) so the game server stays responsive.
- The timer has `Persistent=false`: no catch-up runs after a suspend or reboot.
- The root script can run twice: it checks for the users, resets ownership and replaces both units.
- The checkout and state live under `/var/lib`, so `ProtectHome` does not hide them.
- `quality` and `check` in the Makefile stay as they are; the lab calls `make deps-scan` in the install step and the other targets one by one offline.
- The lab clones with full history, so gitleaks and the version stamp match CI.
- Playwright's browsers go under `/var/lib/lab` (`PLAYWRIGHT_BROWSERS_PATH`).
- A Playwright upgrade that needs new system packages makes setup fail: `lab-down`, never `bug`; the fix is to rerun `make lab-setup`.
- One machine runs the lab; the docs say not to install it on a second.
- The offline step can write only to the checkout, the drop folder and its temporary folder (`ReadWritePaths`).
- The root script installs Node 24 (CI's version) from the official tarball, checked against a pinned sha256, into `/opt`; no new apt repository.
- The install step runs `npm ci --ignore-scripts`, so a merged change to `package-lock.json` cannot run package install scripts on the machine.
- Each unit has a time limit of about 50 minutes; hitting it files `lab-down`.
- The test unit has `MemoryMax=6G`; a run that starts with under 5 GB free disk files `lab-down` instead.
- One lock, in a folder both users reach, covers the test unit and the filer; the timer starts the whole chain.
- The lab is built on its own: the walls apply whether or not the server of [[epic-09]] exists yet.
- **No clash with the server:** the checkout has its own folder, no `git clean` runs near the server's data, and the test port 4173 differs from the server's.
- The root script installs WebKit's system packages from a fixed `apt-get` list; root never runs `npx playwright install-deps`.
- The lab's Node lives under `/opt`, off the system PATH, used only by the lab units.
- The filer opens the results file without following links and accepts only a regular file owned by `lab`; a symlink or hardlink is "setup failed".
- The key reaches the filer through systemd `LoadCredential=`.
- Only the offline test unit can write the drop folder.
- The lock file belongs to `lab-filer`; `lab` can only take it. `KillMode=control-group` ends leftover processes, so tested code cannot keep holding it.
- The filer reads the last-tested commit and decides whether a run is needed; `lab` never writes that state.
- `InaccessiblePaths=` covers the server's data folder when one is set.
- The docs say a manual `systemctl start` takes the same lock.
- Accepted and written in `docs/current/`: the install step keeps internet access (spec answer #9), so code on `main` could use the home connection for up to about 50 minutes an hour, at low priority.
- The build pull request is `guarded`: it adds a host and runs on the owner's machine.
- The run writes the results file of [[spec-11-02-lab-run]]; a timeout, low disk or a failed install is written as "setup failed".

## Answered by the owner (2026-12-15)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Is the lab installed by `make setup`, as answer #1 of epic 11 says? | No: a separate `make lab-setup`, run next to `make server`; this amends answer #1 of epic 11 |
| 2 | How walled off is the lab run? | A dedicated `lab` user, no sudo, no access to the server's data; tests run where the token cannot be read |
| 6 | May `make lab-setup` print one root script for the owner to run? | Yes: it creates the users, installs both units, and gives the key only to the filing unit |
| 7 | Where does the filing step run its code from? | A copy installed by `make lab-setup` outside the checkout; nothing from the checkout runs next to the key |
| 8 | Is the tested code cut off from the home network and the server's ports? | Yes: build and tests run with `PrivateNetwork=yes` and systemd hardening; install and audit keep network |
| 9 | Is the install step walled off from the home network too? | Yes: internet only, private ranges denied, same systemd hardening |
| 12 | Which network wall does the filer get? | The install step's: internet, private ranges and loopback denied |
| 13 | May the install and filer units reach 127.0.0.53 for name lookup? | Yes: `IPAddressAllow=127.0.0.53` on both; every other loopback and private range stays blocked |
| 14 | Build 11-02 as one spec or two? | Two: 11-02 the issue logic (cloud-testable), 11-03 the lab machine, built after |
| 17 | Block IPv6 entirely on the install and filer units? | Yes: IPv4 to the internet only |

## Acceptance scenarios
- **No new commit.** Given `main` at the last tested commit, when the timer fires, then nothing runs and no issue changes.
- **The token stays secret.** Given any run, when its output and the issues are read, then the key and any token made from it do not appear in them.
- **Tests cannot read the key.** Given a test that tries to read the key file, when the run goes, then it cannot (the file belongs to a user the test step does not run as).
- **The checkout cannot change the filer.** Given a commit that changes `scripts/lab/`, when the lab runs it, then the filing step still runs the installed copy.
- **No network for tests.** Given a test that tries to reach a host outside its own loopback, when the run goes, then the connection fails.
- **No home network for install.** Given an install script that tries to reach a private address, when the install step runs, then the connection is refused.
- **Name lookup works.** Given the install step's walls, when it looks up a public host by name, then the lookup succeeds, and a connection to another loopback address is refused.
- **Two runs at once.** Given a run in progress, when the timer fires again, then the second stops at once.
- **No IPv6.** Given the install step's walls, when it connects to any IPv6 address, then the connection is refused.

## Definition of done
- [ ] Each scenario passes as a test or a check the owner runs on the machine, written first; what only the machine can prove is listed in the pull request for the owner
- [ ] `docs/current/` describes the lab run and how to set it up
- [ ] `make check` passes and runs none of the lab's own commands
