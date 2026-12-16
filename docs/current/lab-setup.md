---
type: current
updated: 2026-12-16
---
# Setting up the box as the CI runner

A checklist for the owner, top to bottom, on the Ubuntu machine ([[spec-11-04-box-runner]]). About 10 minutes. The agent never runs `sudo`; every command here is yours. What runs where is in [[ci]].

Do it from the pull request's branch, before merging: the pull request moves `check` onto the box, so the box must be online to approve its run.

## 1. The runner's user
1. Make a plain user that holds none of your logins: `sudo useradd -m lab`
2. Close your own home and the tunnel credential to it: `sudo chmod 750 ~` (your home), and `sudo chmod 600 <the Cloudflare tunnel credential file>`.
3. Check the game server's data folder is mode 700 and owned by the server user, not `lab`: `ls -ld <the server's data folder>`. `lab` can reach the server on `127.0.0.1` as spec 09-01 allows, and nothing else of the server's.

## 2. The runner
1. On GitHub, open the repository's Settings → Actions → Runners → New self-hosted runner → Linux x64. Register it to **this repository**, not an organisation.
2. Run GitHub's own commands from that page as `lab` (`sudo -iu lab`), so the version and checksum are always GitHub's current ones. When `./config.sh` asks, give the labels `tabletop-lab` (GitHub adds `self-hosted` and `linux`); keep the default name and work folder.
3. Install it as a service, so it survives a reboot: as `lab`, `sudo ./svc.sh install lab` is run by you from the runner folder (it needs `sudo`), then `sudo ./svc.sh start`. `/home/lab` is private, so from your own account that is `sudo bash -c 'cd /home/lab/actions-runner && ./svc.sh install lab && ./svc.sh start'`.
4. Playwright's browsers need system packages, once: `sudo npx --yes playwright@1.66.0 install-deps chromium`. Run it again after a Playwright bump that needs new ones. (The iPhone tests run on a hosted runner, so the box needs no WebKit libraries.)
5. The graphics card, so the Android tests run about three times faster: `sudo usermod -aG render,video lab`, then restart the runner service so it picks the groups up (check with `sudo -iu lab id`). Chromium reaches the card through Vulkan (`mesa-vulkan-drivers`); to see it works, from the runner's folder run a page with `--use-angle=vulkan --enable-features=Vulkan --ignore-gpu-blocklist` and read `UNMASKED_RENDERER_WEBGL`: a card name such as `AMD Radeon ... (RADV ...)` is the card, `SwiftShader` is software. With no working card the tests still pass, only slower.

## 3. The GitHub settings
1. **Settings → Actions → General → "Fork pull request workflows from outside collaborators"**: "Require approval for all outside collaborators". This is the wall against strangers on a public repository. Never approve a fork's run without reading its workflow diff.
2. **Settings → Environments → New environment** named `lab`: Required reviewers: you. Deployment branches: selected branches, this repository's branches. Leave "Prevent self-review" off (you open risky pull requests too). Keep your own login away from the agents: an agent must never hold the approver's login, or it could approve its own run.
3. **Settings → Branches** (the rule on `main`): require the `check` status check, and turn on "Require branches to be up to date before merging", so two pull requests that are green apart cannot break `main` together. Only you may bypass it; agents never do.

## 4. See it online
Run this on any machine with `gh` signed in as you:

    gh api repos/marcberthelette/tabletop-racers/actions/runners --jq '.runners[]|[.name,.status,.busy]|@tsv'

It shows the runner `online` (or `offline`) and whether it is busy. When it is offline, a pull request's `check` stays pending (never green); GitHub fails a job that waits too long for a runner, about 24 hours (unconfirmed), so a pending check may turn red. Nothing merges while the box is off, and agents never bypass the rule: a fix to a broken workflow waits for the box.

## 5. Approving a run
A pull request that changes CI, `Makefile`, `scripts/`, the check configuration, gate tests, the agent's own limits, owner decisions, `package-lock.json`, or any path with `auth`, `session`, `secret`, `.env`, `billing`, `payment` or `purchase` in it waits for you: GitHub shows "Review deployments" on the run. Read the diff first; the check is written in the workflow file, so it stops mistakes, not someone who can push a branch here. Every new push or rebase of a risky pull request needs a new approval. A run left waiting after its pull request closed: reject it. Re-running a box job on a risky pull request is assumed to ask again (unconfirmed).

## 6. Keeping it
- **Check:** the one command above, and the runner's job list under Actions. After 60 days without repository activity GitHub switches scheduled workflows off, which stops the nightly audit; open Actions → nightly and enable it again.
- **Update:** the runner updates itself to GitHub's current version when idle. To reinstall, remove it (below) and repeat step 2.
- **Clean up now and then:** as `lab`, clear the runner's `_work` folder and old Playwright browsers (`rm -rf ~/.cache/ms-playwright`), since the box is an old i5.
- **Remove:** `sudo ./svc.sh stop && sudo ./svc.sh uninstall` in the runner folder, then `./config.sh remove --token <token from the Runners page>` as `lab`, then `sudo userdel -r lab`.
- **Nightly audit:** it fails on a new high advisory; that GitHub emails you is unconfirmed (it goes to whoever last changed the schedule), so check on its first failure.
