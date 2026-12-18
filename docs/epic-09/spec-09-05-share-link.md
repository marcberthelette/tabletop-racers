---
type: spec
status: Complete
epic: "09"
updated: 2026-12-18
---
# Spec 09-05: share a track by a link

**Status:** Complete — 2026-12-17
**Epic:** [[epic-09]]
**Deliverable:** the share link: a `#t=` fragment that carries a track, a Share button, and the import of a linked track as "Shared track N", in `src/game/link.js`, `src/main.js` and `index.html`.
**Pass:** first: nothing like it is shipped. (The track code it carries is shipped: [[spec-10-03-track-code]].)

## Outcome
A player can send a friend one link to a track they built or picked. The friend taps it, the game opens with that exact track saved on their phone, and they can race it. The link needs no server and no account. Boards to compete on come in [[spec-09-06-shared-boards]].

## Out of scope
- Boards, the server and publishing the track: [[spec-09-06-shared-boards]].
- Sharing ghosts or a best time, short links kept on the server, a QR code (`docs/ideas.md`).
- The track's name and the sender's identity: the link carries the track only.
- A to B tracks (switched off for now, [[spec-07-07-menu-rework]]; a link to one is refused while they are off, see Decided by the agent).

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 09 |
| 2 | One spec or two? | Two: this link, then [[spec-09-06-shared-boards]] |
| 3 | The link | `https://tabletop-racers.marcberthelette.com/#t=<code>`: the code is in the address, nothing kept on a server |
| 4 | Does Share publish? | No: publishing is its own button ([[spec-09-06-shared-boards]]) |
| 5 | Review round 1: with Sync on, times on a track from a link go up under its fingerprint, so the server can see who raced the same private track. Acceptable? | Yes: 09-06's boards need it; the privacy page says a shared track's fingerprint is the same for everyone who races it |

## Contract
**Provides:** `src/game/link.js` (a track to and from a link, a link to an A to B track is refused while they are off). The fragment is never sent to the host. [[spec-09-06-shared-boards]] marks an opened track as `from: "link"`.

**Needs:** [[spec-10-03-track-code]] for the track code and [[spec-02-04-builder]] for saved tracks. Written after the build, from the code as shipped; the exact calls are in `api/openapi.json`.

## Business rules
- **The link is the game's address plus `#t=` and the track's code** ([[spec-10-03-track-code]]). The code never changes, so a link stays valid for as long as the game reads that code version. It holds no name, time, ghost, player or ID. The address part is the live site's: from another address (a test page, localhost) the link is made with that page's own address.
- **Who can share:** any track with a code: a built-in track, or a saved valid track. An unfinished track has no code and has no Share button.
- **Where:** a Share button in the builder for a valid track and on the menu next to Track Editor. It uses the phone's share sheet when the browser has one, and otherwise copies the link and says "Link copied". If neither works the link is shown to copy by hand.
- **Opening a link:** the game reads the code from the address with the pure reader of [[spec-10-03-track-code]], then removes `#t=...` from the address so a reload does not import again. A string that is not exactly a valid code is refused: nothing is saved, nothing is run, and the player sees "This link does not work" with OK, then the menu as normal.
- **A new track** is saved after the player taps Add on "Add this track?" (Cancel saves nothing), as a saved track, marked as opened from a link (so it cannot be published, [[spec-09-06-shared-boards]]), named "Shared track" (then "Shared track 2" and so on, the next free name), sitting in the middle of the full grid (spec 10-03, "Where a track sits"). The game then shows it chosen on the menu with the note "New track from a link: <name>". It does not start a race by itself.
- **A track the phone already has** (a built-in track, or a saved one with the same code) is not saved again: the game chooses it on the menu and says "You already have <name>" with its best time or "no best time yet". Nothing is changed.
- **The 50-track limit** applies: with 50 saved tracks the link is not saved and the player sees "Your phone is full of tracks: delete one first" with OK; the player opens the link again once there is room.
- **Best times and ghosts** belong to the code, so a friend who already raced that layout sees their own best times. Nothing is sent to anyone by opening a link.
- **Times on a linked track** (owner answer #5): with Sync on they are sent like any saved track's, under its fingerprint, which is the same for everyone who races it. `public/privacy.html` says so in one line.
- **Nothing from the link is trusted:** the code is read, never run; the track name is made by the game; the link is never put into the page as HTML.
- **The game always plays without the link or the share sheet:** a browser with neither still races, builds and saves.

## Decided by the agent
- The imported name is "Shared track" plus a number, never the sender's name: a typed name in a link would be text from a stranger shown to the friend, and names from lists are a later spec (`docs/ideas.md`).
- The link's key is `#t=` in the fragment, not `?t=`: the fragment is never sent to the host, so it appears in no server log.
- The Share button is a secondary button; its look follows the existing panels, no new look.
- The share sheet's text is "Race my track in Tabletop Racers" with the link.
- A link opened in a page already showing a race pauses and waits: the link is handled only on the menu (at load, the game is on the menu).
- Two codes in one link, or text after the code, are refused as a whole.
- The link is read at load and when the address changes (a link tapped while the game is open in another tab), once each.
- A track saved from a link is marked `from: "link"` in its saved entry, kept even if it is edited back to the same code, so it never offers Publish ([[spec-09-06-shared-boards]]). Editing it to a new code makes it the friend's own track, as for any saved track.
- Under `?test` the page address is the test page's own, so browser tests can open a link directly.
- No server call and no new storage key; the privacy page gains a line (owner answer #5), so the pull request is `guarded` (personal data).
- Opening a link asks "Add this track?" with Add and Cancel before anything is saved, so a stranger's links cannot fill the 50 slots; a track the phone already has skips the question.
- An A to B link is refused with "This track type is not available yet" while A to B is switched off, rather than saved hidden.
- A fragment longer than 2 KB is refused before the code reader runs.
- The track is saved first, then `#t=` is removed with `history.replaceState` (no new history entry); a crash in between gives "You already have" on reload.
- Two tabs opening the same link need nothing new: the duplicate check at save and the merge at load handle it.
- A code with an unknown version says "This link needs a newer version of the game: reload".
- A link opened mid-race or in the builder waits for the menu; a newer link replaces a waiting one; "Discard changes?" still protects the builder's edits.
- `from: "link"` is an optional field of the version 2 entry, with no format bump; older tabs ignore it.
- The link's address is `location.origin` plus `/#t=`.
- With no share sheet the link is copied; when copying is blocked, or the share sheet failed (Safari may then refuse to copy), it shows in a read-only field to select. A share sheet the player closes does nothing.
- A second tap on Share while the share sheet is open is ignored.
- Add tapped twice saves one track (the duplicate check at save), held by a unit test.
- Checks run in this order: "You already have", then the full phone, then "Add this track?".
- The privacy page's "Never your saved tracks" gains "unless you share one yourself; the link goes through the app you pick, never the server", with the line of owner answer #5.
- Only `#t=...` is cleared from the address; `?test`, `?v=` and the rest stay.
- As built: the `from: "link"` mark is kept while the track's code is the same, so an edit that changes nothing (or a rename) keeps it, and an edit to another layout drops it; the shared name is `tracks.sharedName()`; the read-only link field is part of the existing question dialog (`confirm-field`); a link waits (in the address) while a race, the builder, a dialog or the saved-tracks notice is up, and is handled when the menu shows again; "You already have" says the best time for the laps chosen on the menu, as a save does.
- A unit test feeds hostile fragments (HTML, script text, a huge string, `%`-encoded text) and checks nothing is saved or put into the page.

## Acceptance scenarios
- **Share.** Given a saved valid track, when the player taps Share, then the share sheet (or the copy) gets `<address>#t=<its code>`.
- **No share for unfinished.** Given an unfinished track in the builder, then there is no Share button.
- **Import.** Given a phone that does not have a track, when its link is opened and Add is tapped, then the track is saved as "Shared track", chosen on the menu, the note shows, no race starts, and `#t=` is gone from the address.
- **Same track, once.** Given the link is opened twice, then one track is saved, and the second time says "You already have Shared track".
- **Built-in.** Given a link to Short loop, when it is opened, then Short loop is chosen and nothing is saved.
- **Bad link.** Given `#t=not-a-code`, a code with one character changed so it does not close, or two codes, when opened, then "This link does not work" shows, nothing is saved and the menu works.
- **Full.** Given 50 saved tracks, when a new track's link is opened, then nothing is saved and the full message shows.
- **Cancel.** Given a new track's link, when Cancel is tapped, then nothing is saved and the menu shows.
- **A to B.** Given a link to an A to B track, when opened, then "This track type is not available yet" shows and nothing is saved.
- **Round trip.** Given a track built, saved and shared, when the link is opened on a phone with empty storage, then the same tiles are raced, with the same code.
- **Reload.** Given an imported link, when the page reloads, then nothing is saved twice.

## Definition of done
- [x] each scenario passes as a test, written first (unit tests for making and reading the link; Playwright on Android and iPhone for share, open and bad link)
- [x] `docs/current/tracks.md` describes the link, and `public/privacy.html` the shared fingerprint
- [x] the pull request is labelled `guarded`
- [x] `make check` passes
