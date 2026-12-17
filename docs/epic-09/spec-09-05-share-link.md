---
type: spec
status: Specified
epic: "09"
updated: 2026-12-17
---
# Spec 09-05: share a track by a link

**Status:** Specified — 2026-12-17
**Epic:** [[epic-09]]
**Pass:** first: nothing like it is shipped. (The track code it carries is shipped: [[spec-10-03-track-code]].)

## Outcome
A player can send a friend one link to a track they built or picked. The friend taps it, the game opens with that exact track saved on their phone, and they can race it. The link needs no server and no account. Boards to compete on come in [[spec-09-06-shared-boards]].

## Out of scope
- Boards, the server and publishing the track: [[spec-09-06-shared-boards]].
- Sharing ghosts or a best time, short links kept on the server, a QR code (`docs/ideas.md`).
- The track's name and the sender's identity: the link carries the track only.
- A to B tracks (switched off for now, [[spec-07-07-menu-rework]]; a link to one is read, saved and hidden as other A to B tracks are).

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 09 |
| 2 | One spec or two? | Two: this link, then [[spec-09-06-shared-boards]] |
| 3 | The link | `https://tabletop-racers.marcberthelette.com/#t=<code>`: the code is in the address, nothing kept on a server |
| 4 | Does Share publish? | No: publishing is its own button ([[spec-09-06-shared-boards]]) |

## Business rules
- **The link is the game's address plus `#t=` and the track's code** ([[spec-10-03-track-code]]). The code never changes, so a link stays valid for as long as the game reads that code version. It holds no name, time, ghost, player or ID. The address part is the live site's: from another address (a test page, localhost) the link is made with that page's own address.
- **Who can share:** any track with a code: a built-in track, or a saved valid track. An unfinished track has no code and has no Share button.
- **Where:** a Share button in the builder for a valid track and on the menu next to Track Editor. It uses the phone's share sheet when the browser has one, and otherwise copies the link and says "Link copied". If neither works the link is shown to copy by hand.
- **Opening a link:** the game reads the code from the address with the pure reader of [[spec-10-03-track-code]], then removes `#t=...` from the address so a reload does not import again. A string that is not exactly a valid code is refused: nothing is saved, nothing is run, and the player sees "This link does not work" with OK, then the menu as normal.
- **A new track** is saved as a saved track, marked as opened from a link (so it cannot be published, [[spec-09-06-shared-boards]]), named "Shared track" (then "Shared track 2" and so on, the next free name), sitting in the middle of the full grid (spec 10-03, "Where a track sits"). The game then shows it chosen on the menu with the note "New track from a link: <name>". It does not start a race by itself.
- **A track the phone already has** (a built-in track, or a saved one with the same code) is not saved again: the game chooses it on the menu and says "You already have <name>" with its best time or "no best time yet". Nothing is changed.
- **The 50-track limit** applies: with 50 saved tracks the link is not saved and the player sees "Your phone is full of tracks: delete one first" with OK; the player opens the link again once there is room.
- **Best times and ghosts** belong to the code, so a friend who already raced that layout sees their own best times. Nothing is sent to anyone by opening a link.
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
- No server call, no new storage key, no change to what crosses the network: this spec is not `guarded`.

## Acceptance scenarios
- **Share.** Given a saved valid track, when the player taps Share, then the share sheet (or the copy) gets `<address>#t=<its code>`.
- **No share for unfinished.** Given an unfinished track in the builder, then there is no Share button.
- **Import.** Given a phone that does not have a track, when its link is opened, then the track is saved as "Shared track", chosen on the menu, the note shows, no race starts, and `#t=` is gone from the address.
- **Same track, once.** Given the link is opened twice, then one track is saved, and the second time says "You already have Shared track".
- **Built-in.** Given a link to Short loop, when it is opened, then Short loop is chosen and nothing is saved.
- **Bad link.** Given `#t=not-a-code`, a code with one character changed so it does not close, or two codes, when opened, then "This link does not work" shows, nothing is saved and the menu works.
- **Full.** Given 50 saved tracks, when a new track's link is opened, then nothing is saved and the full message shows.
- **Round trip.** Given a track built, saved and shared, when the link is opened on a phone with empty storage, then the same tiles are raced, with the same code.
- **Reload.** Given an imported link, when the page reloads, then nothing is saved twice.

## Definition of done
- [ ] each scenario passes as a test, written first (unit tests for making and reading the link; Playwright on Android and iPhone for share, open and bad link)
- [ ] `docs/current/tracks.md` describes the link
- [ ] `make check` passes
