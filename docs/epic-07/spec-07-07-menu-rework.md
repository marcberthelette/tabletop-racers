---
type: spec
status: Complete
epic: "07"
updated: 2026-12-18
---
# Spec 07-07: menu rework and the account screen

**Status:** Complete — 2026-12-18
**Epic:** [[epic-07]]
**Deliverable:** the simpler menu and the Account screen: one Track name slider for the loop tracks, Laps, Track Editor and Race, with Leaderboard, Account and Settings as icons, and `src/ui/account.js` for the racer name and Sync.
**Pass:** later

## Outcome
The menu is simpler: one Track name slider for the loop tracks, Laps, one Track Editor button and Race, with Leaderboard, Account and Settings as three icons in the card's top-right corner. Settings keeps only the look and feel of the game. A new Account screen holds everything about the racer name and Sync: a guest sees Log in and New; a logged-in player sees their name, one Sync slider, Delete my times, Privacy and Log out.

The approved look (owner answer #58); the build matches it:

![[spec-07-07-menu-rework.png]]

## Out of scope
Playing or building A to B tracks (switched off, owner answer #66; the code stays), renaming a logged-in player (an idea), a Random track on the menu (an idea), changing a PIN or a forgotten PIN ([[spec-09-01-server]] answers #23 and #30), the server, its calls and limits, the leaderboard screen itself, the builder's palette, the pause menu, and what any slider or switch in Settings does.

## Contract
**Provides:** the Account screen (racer name, sign-in and the sync choice), the menu that [[spec-14-03-lobby-screens]] later adds a Multiplayer button to, and the rule that A to B tracks are switched off in play while the code stays.

**Needs:** [[spec-07-05-sliders]] for the sliders, [[spec-09-01-server]] and [[spec-09-02-leaderboard]] for the account and the board, and `src/game/names.js` for racer names. Written after the build, from the code as shipped.

## Business rules
- **The approved picture is the look** (owner answer #58): the build matches `spec-07-07-menu-rework.png`. The look needs no `guarded` label; the account screens (log in and PIN) are authentication, so the pull request is labelled `guarded` anyway (agent rules: when in doubt, label it).
- **Track type is gone, and A to B is switched off for now** (owner answers #59 and #66; replaces [[spec-07-05-sliders]] answers #6 and #7). One Track name slider goes through the loop tracks only: Short loop first (still what the menu opens on), the other built-in loops, then the player's saved loops in list order, then unfinished saved tracks last, with " · unfinished". There is no A to B stop, and a saved A to B track does not show; nothing is deleted. Laps (1 to 5, 3 at first) always shows. The chosen track is remembered for the visit as today. The code for A to B stays (rules, `mode`, the check, boards, saved tracks and best times); the player just cannot choose or build one until it is switched back on.
- **The builder is loops only for now** (owner answer #66): the Laps / A to B joined row is hidden and every track is built, tested and saved as a loop. A saved A to B track is never opened by Track Editor (it does not show), and saving a loop never changes another track.
- **Random is gone for now** (replaces [[spec-10-02-more-tracks]] answer #2 on the menu): no Random stop. The generator and the built-in loops are untouched. Back on the menu it is a line in `docs/ideas.md`.
- **Track Editor** (owner answer #60) replaces Edit, Copy, Delete track and New track. It opens the builder on the chosen track: a saved track to edit, a built-in one as an unsaved copy (as Copy does today, nothing saved until Save, which offers the next free name). An unfinished saved track opens to edit. The builder gains New track (an empty grid) and Delete track (saved tracks only; the same "Delete" question and saves notice as today), so nothing the player could do is lost. Copying a saved track is Save with a new name.
- **Three icons** (owner answer #61): Leaderboard, Account and Settings, in that order left to right, in the card's top-right corner on the title's line, each at least 44 by 44 pixels. They replace the trophy and gear that sat at the screen's corner. On the Settings screen the gear becomes a back arrow; on the Account screen the account icon does. Leaderboard and the other icon stay. The bottom Back button is gone from both, Esc is still Back, and the panel's "What's new" (?) moves to the bottom left of Settings. The button preview pads stay below, as today.
- **A label on the Account icon:** the pointer resting on it, or keyboard focus, shows the racer name, or "Guest". A touch screen has no hover: tapping opens the Account screen, which shows it.
- **Settings** keeps Button size, On-screen controls and Next tile, and the "?"; it loses the Racer name row and every Sync control. The 300 ms tap guards, the saved entry and every effect are as today.
- **A guest** (owner answer #62) is a phone whose name is not claimed: Sync off, nothing sent, the racer name shown as "Guest". Every phone that has not claimed its name is a guest, whatever random name it holds; a phone logged in stays logged in. Guests play fully; leaderboards show for guests without their own row, as today.
- **Account, as a guest:** the title "Account", Racer name "Guest", Log in and New, a line saying guests play fully and times stay on the phone, and the Privacy link.
- **Log in** opens a pop-up over the Account screen with the two name lists and the PIN, Back and Log in. Messages and rules are as today: "Wrong name or PIN" (the same for an unknown name), "Too many wrong PINs: try again later", a PIN never kept on the phone. Logged in, the Account screen shows the player's name and the phone sends its unsent bests.
- **New** opens a pop-up with the same two lists, the PIN and the PIN again. Create stays off until both PIN fields match and pass the PIN rules (6 digits, not one digit repeated, not a straight run). If they differ the pop-up says "The two PINs do not match". The lists start at the name this phone already holds. Create claims the name for the phone's ID with that PIN, as Sync does today: a taken name is replaced by a free one the server gives, with the same line, and the phone then sends its unsent bests, with Sync on. A call that fails says "Not available right now" and the player stays a guest; a refusal (server full, too many new players) says what the game says today.
- **Times set before an account belong to whoever logs in next** (owner answer #68). Best times are the phone's: one per track and laps, kept on the phone. Log in and New send every best not yet sent, whoever set it: times set as a guest, on Pause, or after a Log out. The person who logs in or creates the account takes them as their own, and they go up under that name; bests already sent stay marked and are never sent again under another name. Both pop-ups say so in one line: "Times set on this phone will be sent to this account." The server's check of each run is unchanged.
- **Best times stay the phone's, for now** (owner answer #69): one best per track and laps on the phone, whoever races. Bests per player on a shared phone are a separate spec (an idea in `docs/ideas.md`), not this one.
- **Opt out and the times** (owner answer #70): Opt out clears every "sent" mark, as today, so the phone's bests are all unsent again and go up with the next Log in or New, whoever that is. The Opt out question says so: "Your times on the server are deleted. Times on this phone will be sent to the next account that logs in here."
- **The privacy page follows the game** (owner answer #71): `public/privacy.html` changes its consent line from "turning Sync on" to "logging in or creating an account", says that times set on this phone before an account are sent under the account that logs in, and that Opt out deletes the server's copy but not the phone's. The new wording goes to the owner for review in the pull request, and `tests/unit/privacy.test.js` covers it.
- **Logging in lands on Sync** (owner answer #67): after Log in or New the Sync slider stands on Sync, and the Account screen shows it.
- **Account, logged in:** the title "Account", Racer name (the name, not editable: owner answer #64), the Sync slider, Delete my times, Log out and Privacy. The Sync slider has three stops, Sync, Pause and Opt out, with the chosen one's name on the right (owner answer #63). It replaces the joined switch; every stop does what it does today. Pause is the default for a phone that has no choice saved, and a new account starts on Sync. Opt out asks first ("are you sure", as today); on Cancel the handle goes back where it was; once done the player is a guest again, with a new ID and name, and the times on the server are deleted as today.
- **Delete my times, Log out, Privacy** work as today (Delete my times asks first; Log out asks first, revokes this phone's token, takes a new ID and a new random name kept in the background, and the player is a guest). Privacy opens `privacy.html`. They sit on the Account screen only; Settings no longer links to Privacy (replaces [[spec-09-01-server]] answers #8 and #19 for where).
- **The 8th-race panel** (replaces [[spec-09-01-server]] answer #10): after the 8th finished race the guest Account screen shows once over the finish panel, with its line asking whether to send best times; Back returns to the finish panel. It never shows to a logged-in player. The choices are the same as the Account screen's: Log in or New.
- **Nothing else changes:** what any button does in a race, the pause menu, Leaderboard, the table, the car beside the card (the card still moves left when there is no room), the fade-in and the 300 ms guard after a screen shows.
- **Touch rules:** every control is at least 44 by 44 pixels, nothing scrolls on the menu, Settings or Account on 568 by 320, the PIN fields use a numeric keypad and never keep the PIN, and Tab and Enter work every button and slider.

## Decided by the agent
- Saved A to B tracks do not count toward the 50-track cap, so a hidden track cannot block a save; unsent A to B bests already on the phone are still sent at Log in or New, like any other best.
- Esc closes a pop-up before it closes the Account screen; Log in and New cannot start while another call is in flight; a send in flight when the player logs out or opts out finishes under the token that started it, and its marks are set only on the server's confirmation.
- The Account label's text comes from the stored name, never from a server reply; the 8th-race panel stays closed for a phone that is already logged in.
- A remembered track that is gone, or that was a saved A to B track, falls back to Short loop, and so does the menu after the chosen track is deleted.
- A logged-in phone whose token the server revoked becomes a guest and keeps its unsent bests; a phone whose claim never finished counts as a guest.
- Two tabs or a lost reply are safe: a best is marked sent only after the server confirms it, the server keeps the faster entry, and the other tab re-reads the stored account before Create or Log in.
- The builder's New track and Delete track ask before dropping unsaved changes, with the existing wording.
- The 8th-race panel is marked shown when it opens, not when it closes; a guest's backlog is not capped apart from the server's own limits.
- A phone that was a guest with Sync on or Opt out saved keeps that stored choice for when it logs in, but is a guest (Sync off) until then; a guest is a phone with no token, so there is no separate stored 'claimed' state and phones logged in before the update need no marking.
- The 8th-race Account screen shows once: a phone already past 8 races, or one that has shown it, is marked and never shows it again.
- A double tap on Create or Log in is ignored while the call runs (the 300 ms guard and a busy state), so a second call cannot claim a second name; both clear the PIN fields after every attempt, success or not.
- Saved A to B tracks stay in storage, are skipped by the slider and take no slot in it.
- Icons: a 🏆 trophy, a 👤 person and a ⚙ gear in outlined round buttons; the back arrow is a red ← in the same outline. The Account icon looks the same for a guest and a logged-in player; the label tells them apart.
- The label is a small dark tag under the Account icon, shown after the pointer rests 0.4 s, hidden on leaving; it has no effect on touch.
- Log in and New open as pop-ups of the same card style over the Account screen, with the screen behind shut; Esc is Back.
- The New and Log in lists are the two lists of today's Racer name panel (an adjective and a noun, from `src/game/names.js`); no rude name can be built.
- Create checks both PIN fields as the player types; the mismatch line shows once the second field has 6 digits.
- The browser tests that choose or build A to B through the menu or the builder are switched off with this spec, each with a line naming it; the rules' unit tests stay. Without this the tests would fail on a choice that is gone on purpose.
- Removing Random removes its stop, its `Race` line and its tests; `pickTrack` in `src/game/pick.js` is kept for when it returns, with its unit test.
- Track Editor's Delete track reuses the existing delete question; a saved track's Save name rules are unchanged.
- Settings opened from the pause menu, and the Account screen of the 8th race, show only the back arrow; Settings and Account replace each other directly, and Leaderboard from either closes it and opens the board over the menu.
- Opt out gives the phone a new ID and a new random name, and Tries are counted only while logged in with Sync.
- New starts its name lists at the name the phone holds; Log in starts its lists at their first words.
- New track asks "Discard changes?" only when there are unsaved changes; Delete track asks only "Delete <name>?" (no second question) and returns to the menu.
- Copying a saved track is not possible for now: Save keeps a saved track as itself (renaming it), so only built-in tracks are copied. Parked for the owner (see the pull request).
- The builder has no keyboard operation, as before; the keyboard delete test became a mouse-driven one in the builder.
- Docs updated when built: `docs/current/racing.md`, `settings.md`, `server.md`, `builder.md`.
- The tests are written first: the unit tests for the slider's stops and the PIN match rule, then `e2e/` on both phones for each scenario below.
- The picture is a layout, not a pixel match: the card's colours and radius come from the world's panel as today.

## Acceptance scenarios
- **One slider for every loop track.** Given the menu, when it opens, then there is no Track type row; Track name starts on Short loop and its stops run built-in loops, saved loops, unfinished ones last; no stop is A to B, a saved A to B track does not show, and Laps always shows (browser test, both phones).
- **A to B is off.** Given a saved A to B track in storage, when the menu and the builder show, then neither offers it nor the A to B choice, and the stored track and its best times are untouched (unit test of storage, browser test); the rules' own unit tests for A to B still pass.
- **No Random.** Given the menu, when every stop is visited, then none is "Random" (unit test).
- **Track Editor on a saved track.** Given a saved track chosen, when Track Editor is tapped, then the builder opens on that track to edit (browser test).
- **Track Editor on a built-in track.** Given Short loop chosen, when Track Editor is tapped, then the builder opens on an unsaved copy and Save offers "Short loop copy" (browser test).
- **New and Delete in the builder.** Given the builder, when New track is tapped, then an empty grid opens; when Delete track is tapped on a saved track and confirmed, then it is deleted and the menu shows another track; it is absent for an unsaved copy (browser test).
- **Three icons.** Given the menu on both phones, when it shows, then Leaderboard, Account and Settings sit in the card's top-right corner, each at least 44 pixels, and none is outside the card (browser test).
- **The back arrow.** Given the Settings screen, when it shows, then the settings icon is a back arrow and tapping it, or Esc, returns to the menu; the same for Account with its own icon; no bottom Back button shows on either (browser test).
- **Settings is smaller.** Given Settings, when it shows, then it has no Racer name row and no Sync control, and "?" is at the bottom left (browser test).
- **The label.** Given a guest, when the pointer rests on the Account icon, then it says "Guest"; given a logged-in player it says their racer name (browser test).
- **A guest's Account screen.** Given a phone that has not claimed its name, when Account opens, then it shows Racer name "Guest", Log in and New, and no Sync slider (browser test).
- **New needs matching PINs.** Given the New pop-up, when the two PINs differ, then Create is off and it says "The two PINs do not match"; a 6-digit PIN that is a repeat or a run is refused; when both match, Create claims the name and the Account screen shows the name and Sync (unit test of the rule, browser test of the flow against the test server).
- **A taken name.** Given the New pop-up with a name another player holds, when Create is tapped, then the server's free name is taken with the same line as today (browser test).
- **Log in.** Given a claimed name on the test server, when the player logs in from a guest phone, then the Account screen shows that name; a wrong PIN says "Wrong name or PIN" (browser test).
- **Sync is one slider.** Given a logged-in player, when Account opens, then the Sync slider has three stops (Sync, Pause, Opt out); Opt out asks first, Cancel returns the handle, and confirming makes the player a guest (browser test).
- **Log out and Delete my times.** Given a logged-in player, when Log out is confirmed, then the Account screen shows Guest; Delete my times asks first and deletes the times on the server (browser test).
- **The 8th-race panel.** Given a guest who finishes an 8th race, when the finish panel shows, then the guest Account screen shows once over it, with Back; a logged-in player never sees it (browser test).
- **Times belong to the next login.** Given a phone where a guest set bests on 4 tracks, when the player logs in, then those 4 go up under that name and are marked sent; given 2 more races after, 2 more bests go up; given a Log out and 3 more races with 1 new phone best, when another player logs in, then only that 1 new best goes up under the second name and the first player's 6 do not (browser test against the test server).
- **A slower time is not a best.** Given a phone holding a best on a track, when another player logs in and races it slower, then nothing new is recorded or sent for that track (the phone keeps one best per track and laps, as today); a faster time is a new best and goes up under the logged-in name (unit test of storage).
- **Nothing was lost.** Given a phone with Sync on and saved tracks, when the update loads, then the player is still logged in, their tracks and best times are there, and Settings values are kept (unit test of storage).

## Definition of done
- [x] each scenario passes as a test, written first and seen to fail (Android project run here; the iPhone project is left to CI)
- [x] the build matches `spec-07-07-menu-rework.png`
- [x] the owner reviewed the privacy page's new wording
- [x] `docs/current/` is updated (racing, settings, server, builder)
- [x] `make check` passes
- [x] the owner looked on a phone

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 58 | The look | The owner's description, drawn as seven screens in `spec-07-07-menu-rework.png`; approved by the owner on 2026-12-17 |
| 59 | Track type gone: stops of the one slider | Short loop first, other built-in loops, saved loops, unfinished last; Laps always shows (changed by #66: no A to B) |
| 60 | Track Editor | Opens the chosen track (a built-in one as an unsaved copy); the builder gains New track and Delete track |
| 61 | Where the three icons sit | In the card's top-right corner: Leaderboard, Account, Settings; the screen's own icon becomes Back, the bottom Back button goes, "?" moves bottom left |
| 62 | Guest and existing phones | A guest has no claimed name; existing unclaimed phones become guests; New starts at the phone's random name; bests go up after New; logged-in phones stay logged in |
| 63 | Sync slider | Three stops Sync, Pause, Opt out; Opt out asks first; Pause is the default, a new account starts on Sync |
| 64 | Rename after logging in | Not for now (an idea) |
| 65 | The 8th-race panel | Shows the guest Account screen once, with its line about sending times; never to a logged-in player |
| 66 | A to B tracks | Switched off for now: not on the menu, hidden in the Track Editor and the builder; the code stays; only loops are played and built |
| 67 | After Log in or New, which Sync stop | Sync (as shipped: a logged-in phone has Sync on) |
| 68 | Whose are the times set before an account | Option A: Log in and New send every unsent best; the person who logs in or creates the account takes ownership of them; both pop-ups say so in one line |
| 69 | Bests per player on a shared phone | A separate spec later; this one keeps one best per track and laps on the phone |
| 70 | Opt out and the sent marks | Keep clearing them, as today, and say so in the Opt out question |
| 71 | The privacy page | Yes: consent is logging in or creating an account; the new wording is the owner's to review in the pull request |
| 72 | Random on the menu | Removed for now (the owner's request of 2026-12-17); `pickTrack` and its test stay, the idea is in `docs/ideas.md` |
