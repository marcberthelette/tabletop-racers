---
type: spec
status: Built
epic: "00"
updated: 2026-12-24
---
# Spec 00-01: release from a GitHub release

**Status:** Built — 2026-12-24, the setup and first release on the box are the owner's
**Epic:** none (the `epic-00` bucket)
**Pass:** first
**Deliverable:** the box's hourly release job: `scripts/release.sh`, the publish of a tag, and the setup guide [[releasing]].
**Guarded:** yes: the guardrails (`scripts/`), and security (a deploy key on the box).

## Outcome
The owner publishes a GitHub release. Within about an hour the box updates the server, then publishes the game.

## Out of scope
Notifications, rollback or deploying an older release, a database backup before the update, any change to CI or its runner.

## Contract
None.

## Business rules
- Only a commit already on `main` is deployed.
- The server is updated before the game is published; if the update fails, nothing is published.
- A release already deployed is not deployed again. An older one is refused.
- A failed run is logged on the box and tried again at the next run. Two runs never overlap.
- No secret goes in the repository.

## Decided by the agent
- A release tag starts with `v` and holds only letters, digits, `.`, `_` and `-`.
- Drafts and prereleases are not deployed: the job asks GitHub for the latest release.
- A run with nothing to do writes nothing to the log.
- Packages are installed without their install scripts, because the user running the job can run Docker.
- The log is `~/tabletop-racers-release.log`; it is never trimmed.

## Acceptance scenarios
- **A release deploys.** Given a new release on `main`, when the job runs, then the server is updated, then the game is published, from the tag.
- **Nothing new.** Given no release, or the one already deployed, when the job runs, then nothing runs.
- **Not on main.** Given a tag whose commit is not on `main`, when the job runs, then it is refused and logged.
- **A failed update.** Given `make server` fails, when the job runs, then nothing is published, and the next run tries again.
- **Older release.** Given the latest release is older than the deployed one, when the job runs, then it is refused.

## Definition of done
- [x] Each scenario passes as a test, written first, without Docker or GitHub
- [x] `make check` passes
- [ ] The owner set up the box from [[releasing]] and one release went through
