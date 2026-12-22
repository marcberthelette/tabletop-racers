---
type: spec
status: Specified
epic: "17"
updated: 2026-12-22
---
# Spec 17-02: find a track, screen

**Status:** Specified — 2026-12-20
**Epic:** [[epic-17]]
**Pass:** first
**Deliverable:** frontend

## Outcome
A player with Sync on opens "Find a track" from the menu and sees published tracks, most tried first, with their tries and whether they have a best time on each. Tapping one races it. A guest sees the button greyed out and is told why.

## Out of scope
Search by track name. Unpublished tracks. Best times or boards on the list (a row only says whether there is a best time). Ratings and favourites. Saving a found track to the player's own list (racing it does not save it).

## Contract
**Needs:** [[spec-17-01-find-backend]]: `GET /api/v1/tracks` and `GET /api/v1/tracks/authors` as written there, sent with the player's ID and token. This spec is built and tested with both calls mocked; the mocks return the answers' exact shapes, including a `more` true case, a `mine` true row and an `author` null row.

**Provides:** the screen, and a race of a row's track (its `code`, read with `readCode`, in laps mode with the row's laps). The race is the same as a race from the menu: a best time and a ghost are kept under the track's code, and a finished run syncs as for any published track.

## Business rules
- **Greyed out for a guest.** With Sync off, the Find a track button on the menu is greyed out. Hovering it on a PC shows "Turn Sync on to find tracks". On a phone, tapping it shows the same words for a few seconds, since there is no hover. It does nothing else.
- **Sync on.** With Sync on and logged in, the button opens the screen, which asks for the first page, most tried first.
- **Rows.** Each row shows the author, laps, mode, total tries, and either "Best time" or "No best yet" for the player. A row also shows the phone's own name for the track where it has one (built-in or saved); no name goes to or comes from the server.
- **Best time.** "Best time" shows when the phone has a saved best for that code, mode and laps, or the row has `mine` true.
- **Author words.** A racer name as sent; with no name, "Tabletop Racers" for a built-in track and "former racer" otherwise.
- **Filters.** Laps (any, 1 to 5) and an author box. The screen lists loops only (it always asks for `mode=laps`), since A to B is hidden in the menu. Changing a filter starts again from the first page.
- **Author box.** A text box that autocompletes: it offers only authors of a published track. Choosing one filters by it; an empty box shows every author.
- **More.** A "More" button at the end loads the next page when `more` is true. A row already showing is not added again.
- **Race.** Tapping a row races that track with its laps, and Menu returns to the list.
- **Server off.** The screen says "Not available right now", as the boards do.
- **Nothing found.** The screen says "No tracks found".

## Decided by the agent
- **The button sits beside Track Editor** on the menu, in the same style as Share and Publish, so the menu's layout does not change.
- **Touch message** shown for a few seconds on tap, the only way to show the reason on a phone.
- **"Best time" or "No best yet"** only, with no time shown in the row, to keep the list short; a found track's board is reached once it is racing, from the pause menu or the finish panel.
- **Racing from the list** keeps nothing new: the track is raced with its code and is not saved to the player's list.
- **A refused token** (401, or 404 `no player`) logs the phone out as the other calls do; the menu shows again with the button greyed out. Any other failure, a plain 404 from a server without the list included, shows "Not available right now".
- **Author suggestions** match the start of either word of a name, ignoring case. The names are asked once when the screen opens.
- **Typed text that is no suggestion** changes nothing, so the filter is always a real author.
- **Leaving the screen** is a Back button or Esc. Enter there does not start the menu's race, taps are ignored for 300 ms after the screen appears, and a share link waits.
- **One page request at a time**, and answers for an old filter are dropped.
- **The laps filter** asks when the control is let go, not at each step of a drag, as the server limits calls a minute.
- **Back from a race** keeps the filters and rows, and reads "Best time" from the phone again.
- **A found track's title** on the finish panel and pause board is the phone's own name for it, else "Shared track".
- **A row whose code does not read**, such as one from a newer version, is left out.
- **The greyed button** uses `aria-disabled`, so hover and tap still work; a logged-in player on Pause counts as Sync off.
- **The menu still fits** at 640 by 320 with the new button.
- **If only the author names fail**, the list still shows.
- **Update the server before `make publish`**, so the screen has its calls.
- **The pull request that builds this is `guarded`**: the screen sends the player's ID and token.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | What can a player search by, and how is the list ordered? | The list is sorted by total tries; there is no search by track name (2026-12-22) |
| 2 | Does "Best time" come from the server or from the phone? | The best of both (2026-12-22) |
| 3 | How is the author searched? | A text box autocompletes, offering only authors of a published track (2026-12-22) |
| 4 | What does an anonymous user get? | It is just disabled for them (2026-12-22) |

## Acceptance scenarios
- **Greyed out for a guest.** Given Sync off, when the menu is shown, then Find a track is greyed out and cannot be opened (browser test).
- **The reason on hover.** Given Sync off, when the pointer rests on Find a track on a PC, then "Turn Sync on to find tracks" shows (browser test).
- **The reason on tap.** Given Sync off, when Find a track is tapped on a phone, then "Turn Sync on to find tracks" shows for a few seconds (browser test, both phones).
- **Ordered list.** Given Sync on and the list answering three tracks with 9, 5 and 2 tries, when the screen opens, then they show in that order with their tries (browser test).
- **Best time shown.** Given a row with `mine` true, a row with a best saved on the phone only, and a row with neither, when the screen opens, then they show "Best time", "Best time" and "No best yet" (browser test).
- **Author suggestions.** Given the authors "Zany Taco" and "Goofy Yeti", when "ta" is typed, then only "Zany Taco" is offered, and choosing it loads page 1 for that author (browser test).
- **Filter starts again.** Given page 2 is showing, when the laps filter is changed, then page 1 for the new filter loads (browser test).
- **More.** Given `more` true, when More is tapped, then the next page's rows are added below (browser test).
- **Race a found track.** Given a row, when it is tapped, then the track races and its best time and ghost are kept under its code (browser test).
- **Server off.** Given the server unreachable, when the screen opens, then "Not available right now" shows and the menu still races (browser test).
- **Server without the list.** Given the list call answering a plain 404, when the screen opens, then "Not available right now" shows and the player stays logged in (browser test).
- **Nothing found.** Given a filter with no rows, when the screen opens, then "No tracks found" shows (browser test).

## Definition of done
- [ ] Each scenario passes as a test, written first, with both calls mocked
- [ ] [[racing]] in `docs/current/` describes the screen and the menu button
- [ ] `make check` passes
