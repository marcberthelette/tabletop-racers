---
type: current
updated: 2026-12-13
---
# Hosting

Where the game lives today. The rules: [[spec-02-06-go-live]].

- The address is `https://tabletop-racers.marcberthelette.com`, on GitHub Pages (free), served from the `gh-pages` branch.
- `public/CNAME` holds the address, and the build copies it into every publish, so the address never drops.
- At Cloudflare, `tabletop-racers` is a CNAME to `marcberthelette.github.io`, DNS only. The TXT record that verified `marcberthelette.com` for GitHub Pages stays for good: removing it lets someone else claim the subdomain. If the domain ever gets a CAA record, it must allow `letsencrypt.org` (likely GitHub's certificate issuer, unconfirmed).
- `make publish` is the owner's command. It stops with a message unless `public/CNAME` exists, nothing is uncommitted, it runs on `main` level with `origin/main`, and `src/` and `public/` hold no untracked files. Running it twice is safe: the second run says "nothing new to publish". Any other failure while committing or pushing the site stops it with git's own error.
- The first lines of `index.html` move `http://` on the real address to `https://` before anything else runs, so saves never split between the two. Enforce HTTPS in the repository's Pages settings does the same on GitHub's side. Other addresses, such as `localhost`, are left alone.
- No HSTS preload: it is hard to undo, and Enforce HTTPS is enough.
- **Which version runs.** The build stamps the short git hash, the commit's time (UTC) and a changelog into `dist/src/version.js` (what the running code shows) and `dist/version.json` (what the site is asked for), via `scripts/version.mjs`; nothing is committed. Settings has a "?" that opens "What's new": the version line, whether it is "Latest" or "A newer version is live (`<ref>`)" with a Reload button, and one line per feature epic built, newest first, made from the docs by `scripts/changelog.mjs`. A phone showing an old ref with "newer is live" is serving a cached copy; Reload fixes it, though cached modules may survive one reload until GitHub Pages' cache runs out (said to be about 10 minutes, unconfirmed). A new ref that takes minutes to show after publishing is that cache. Only the live address asks; a local server shows no answer. A build with uncommitted changes reads "+ local changes", and one outside git "unknown". The build time is the commit's, so a second publish still has nothing new.
