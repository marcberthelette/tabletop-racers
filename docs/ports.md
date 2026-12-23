---
type: ideas
updated: 2026-12-23
---
# Ports and platforms

Ways to get the game onto other platforms. Nothing here is designed or decided: each is a note for later, one line in [[ideas]]. The owner decides cost and architecture (see `docs/shared/agent-rules.md`).

## Godot (rebuild in another engine)
- **What:** rewrite the game in Godot. The rules in `src/game/` (about 3,300 lines, no engine code) translate most directly; the drawing, screens and touch input are rebuilt.
- **Gap:** large. The UI (about 1,900 lines of page screens) is the biggest part. Rough guess: a few weeks for one developer, working from the existing specs.
- **Keeps:** the existing server, the leaderboards and the privacy work. Godot can export to HTML5, so the web link can survive.
- **Does not fix:** the iPhone zoom bug (issue #247). A Godot web export runs in the same Safari, with the same zoom and sizing rules.

## Roblox
- **Status:** ruled out by the owner. Reason: prefers to keep server ownership, and does not want to use the platform.
- **What it would have given:** an audience boost. Most of the work would be a rewrite in Luau.

## Google Play (wrap the web game)
- **What:** a Trusted Web Activity (TWA), built with Bubblewrap or PWABuilder, that opens the site full screen. The game code stays as it is.
- **Gap:** small. The web app needs a web app manifest, icons (192 and 512 px, plus a maskable one), `/.well-known/assetlinks.json` on the domain, and optionally a service worker for offline play. Repo check: no manifest and no service worker exist today.
- **Cost:** $25 once for the developer account. Store work: listing assets, data safety form, content rating, and Google's closed-test rule for new personal accounts (check the current rule before planning a launch).
- **Saves:** the TWA shares Chrome's storage on the phone, so saves carry over between the app and Chrome, but clearing Chrome data clears them.

## iPhone App Store (native wrapper)
- **What:** a native wrapper such as Capacitor around the web game. Needs a Mac with Xcode to build, or a cloud build service (which has its own cost).
- **Cost:** the Apple Developer Program, $99 a year. It is needed to publish and for anyone to download the app. A free Apple ID only lets you install on your own phone, for about 7 days.
- **If the membership lapses:** people who already installed the app usually keep it. New downloads stop, updates stop, and TestFlight builds stop working. Online features still need the server to be running.
- **Risk:** Apple may reject a plain web wrapper as having too little native function. Fees and terms can change; check Apple's developer page before paying.

## Nintendo Switch eShop
- **What:** a Switch build. Nintendo's developer program is closed: you apply through its portal and Nintendo approves who gets in. Terms are under NDA, so the fees and requirements here are unconfirmed.
- **Gap:** very large. There is no wrapper for the web game. Godot has no official Switch export, so it would need a third-party porting partner or a rebuild in a supported engine.
- **Order:** a later decision, after the phone routes.

## Order suggested so far
1. Fix the iPhone zoom bug (issue #247) in the web game; it affects every phone.
2. Google Play (TWA): the smallest gap and the lowest cost.
3. iPhone App Store: once the owner decides on the $99 a year.
4. Godot or Switch: only after the owner decides the architecture change.
