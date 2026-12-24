---
type: current
updated: 2026-12-24
---
# Releasing

How a release reaches the players. The rules: [[spec-00-01-release]]. The server: [[server]]. The site: [[hosting]].

**To release:** on GitHub, Releases → Draft a new release, a new tag such as `v1.0.0` with target `main`, then Publish release. Within an hour the box runs `make server` and then publishes the game. `make server` and `make publish` by hand still work.

- The job is `scripts/release.sh`. It takes the latest release (not a draft or a prerelease), and only a tag on `main` that is newer than the last one it deployed. It stops if its clone has local changes.
- It says nothing when there is nothing to do. Everything else goes to `~/tabletop-racers-release.log`. A failure is tried again every hour until it works; nothing notifies you.
- The clone stays on the deployed tag, so a change to `release.sh` itself takes effect from the run after the release that holds it.
- A release runs `main`'s code on the box as a user who can run Docker, the same as `make server` by hand. Release only what you would run there.
- `make reset-player` still works from your usual clone: both use the same containers.

## Setting up the box (once, the owner)
As the server user (the one in the `docker` group, [[server]]), never `lab`. The first release must be made after this job is on `main`.

1. **Tools:** Node 24 (`node -v`), plus `git`, `make`, `curl` and `flock` (Ubuntu has `flock`).
2. **Deploy key:** `ssh-keygen -t ed25519 -N '' -f ~/.ssh/tabletop-release`. Add the `.pub` file under the repository's Settings → Deploy keys, with **Allow write access**. Do not add deploy keys to the bypass list of the rule on `main`.
3. **The release clone**, used for nothing else:

        git clone https://github.com/marcberthelette/tabletop-racers.git ~/tabletop-racers-release
        cd ~/tabletop-racers-release
        git config core.sshCommand 'ssh -i ~/.ssh/tabletop-release -o IdentitiesOnly=yes'
        git remote set-url origin git@github.com:marcberthelette/tabletop-racers.git
        git config user.name "Tabletop Racers release"
        git config user.email "contact@marcberthelette.com"

   Run `ssh -i ~/.ssh/tabletop-release -T git@github.com` once and accept GitHub's host key after checking it against GitHub's published fingerprints: cron cannot answer the question.
4. **`.env`:** copy it from your server clone, `cp <server clone>/.env . && chmod 600 .env`.
5. **Only you make release tags:** Settings → Rules → Rulesets → New tag ruleset, target `v*`, restrict creations, updates and deletions, bypass list: Repository admin only.
6. **Cron** (`crontab -e`), every hour. Cron has a short `PATH`: put the folder of `node` in it (`dirname "$(command -v node)"`).

        PATH=/usr/local/bin:/usr/bin:/bin
        17 * * * * cd ~/tabletop-racers-release && bash scripts/release.sh

7. **Check the setup:** `bash scripts/release-check.sh` from any clone, as the server user. It changes nothing and says what is missing; give it the release clone's folder if it is not `~/tabletop-racers-release`.
8. **Try it:** make a release, run `bash scripts/release.sh` in the release clone without waiting, then read the log.
