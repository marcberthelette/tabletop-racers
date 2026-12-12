---
type: spec
status: Specified
epic: "02"
updated: 2026-12-12
---
# Spec 02-06: go live on tabletop-racers.marcberthelette.com

**Status:** Specified — 2026-12-12
**Epic:** [[epic-02]]

## Outcome
Players open `https://tabletop-racers.marcberthelette.com` and play. Their saved best times and tracks survive every later `make publish`, because the address never moves again.

## Out of scope
Choosing the game's final name: the project name stands for now. Other hosting, a paid plan, analytics, or anything that sends player data. Publishing on merge. The game itself ([[spec-02-03-race]] and the rest of the epic).

## Business rules
- **Address:** `tabletop-racers.marcberthelette.com`, on the owner's domain. HTTPS only: browsers keep `http://` and `https://` saves apart, so `http://` must redirect before any player saves a time.
- **Hosting:** GitHub Pages, free, served from the `gh-pages` branch that `make publish` (the owner's command) writes.
- **When:** before any `make publish` that includes saving ([[spec-02-03-race]]). The starter game was already published once to github.io; it saves nothing, so moving now loses nothing.
- **Who:** the owner does the Cloudflare and GitHub settings steps; this session cannot reach the Pages settings. The agent does the repository change.
- **Order:**
  1. Owner: verify `marcberthelette.com` for GitHub Pages in the GitHub account settings (Pages, verified domains). GitHub gives a TXT record; add it at Cloudflare and finish the check. This stops anyone else from claiming the subdomain.
  2. Owner: at Cloudflare, add `tabletop-racers` as a CNAME record pointing at `marcberthelette.github.io`, set to DNS only (grey cloud). A proxied record likely stops GitHub from issuing the certificate (unconfirmed).
  3. Agent: a `guarded` pull request adds `public/CNAME` holding `tabletop-racers.marcberthelette.com` (the build copies `public/`), and makes `make publish` stop with a message when that file is missing. The owner merges it after steps 1 and 2.
  4. Owner: run `make publish`. In the repository's Pages settings, check the source is the `gh-pages` branch and the custom domain shows the address, wait for the certificate, then turn on Enforce HTTPS.
  5. Share the link only after step 4.
- `make publish` replaces everything on `gh-pages`, so the domain lives in `public/CNAME` and is published every time.

## Answered by the owner (2026-12-12)
| # | Question | Answer |
| --- | --- | --- |
| 1 | In what order do the steps go? | As listed under Order. The `gh-pages` branch already exists from the first publish |
| 2 | Does "GitHub's domain check" mean verifying `marcberthelette.com` in the account settings? | Yes, with a TXT record, before the DNS record goes live |
| 3 | Is the Cloudflare record DNS only, pointing at `marcberthelette.github.io`? | Yes |
| 4 | Should `make publish` refuse to run without `public/CNAME`? | Yes, in the same `guarded` pull request |
| 5 | Who does the Cloudflare and GitHub settings? | The owner. The agent does the repository change |

## Acceptance scenarios
- **Domain in the build.** Given a build, when it finishes, then `dist/CNAME` holds exactly `tabletop-racers.marcberthelette.com` (unit test).
- **Publish guard.** Given `public/CNAME` is missing, when `make publish` runs, then it stops with a message before building or pushing anything (test).
- **Live over HTTPS.** Given steps 1 to 4 done, when `https://tabletop-racers.marcberthelette.com` opens on a phone, then the game loads, and `http://` redirects to `https://` (checked by the owner).

## Definition of done
- [ ] Each automated scenario is a test, written first and seen failing
- [ ] The `guarded` pull request carries the owner's steps 1, 2 and 4 as a checklist, and the owner merges it
- [ ] The owner ticks steps 1, 2 and 4 and checks the live scenario
- [ ] `make check` passes on both phones
