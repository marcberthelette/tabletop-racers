---
type: spec
status: Complete
epic: "10"
updated: 2026-12-18
---
# Spec 10-04: track names from lists

**Status:** Complete — 2026-12-18
**Epic:** [[epic-10]]
**Deliverable:** track names picked from lists: `src/game/track-names.js`, the picker in the save dialog (`src/game/builder.js`) and the renaming of tracks already saved on a phone.
**Pass:** later. It changes how shipped tracks are named and how Save works. The word lists are new.

## Outcome
A player never types a track name. A name is picked from drop-down boxes: one to two words before a noun, the noun, and an optional word after it, such as "Sticky Toast Run". Every saved track already on a phone gets a name built the same way, so nothing is lost and nothing waits to be fixed. Save also learns to tell three cases apart: a new track, a saved track whose layout did not change (only a rename), and a saved track whose layout changed (replace it, or save the edit as a new track).

## Out of scope
- Names of the built-in tracks ("Short loop" and the other seven): they stay as they are.
- Sending a track name to the server, and a server check of names: no name is sent (spec 09-06, owner answer #10), so none is needed. Revisit when a name is first sent.
- Other worlds' lists, and saved tracks remembering their world: only the breakfast table exists. The lists are kept per world so a second world adds its own.
- Renaming a track from the menu: renaming stays in the builder's Save.
- Copying a saved track while it is unchanged: the same code is the same track ([[spec-10-03-track-code]]).
- Contributors, and which name a merged track keeps once tracks can be merged live: no live merge exists (a duplicate is refused at Save), and the merge at load is a one-time move.
- Leaderboards for saved tracks, track search, A to B tracks (switched off).

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic | Epic 10 |
| 2 | Names | Picked from the world's lists, never typed: words before a noun, the noun, and a word after it |
| 3 | Tracks already saved with typed names | Not turned into drafts: each gets a random name built from the lists |
| 4 | Save, layout unchanged | Only a rename |
| 5 | Save, layout changed | Two buttons: **Replace** (the edits go into this track, and its name may be changed in the same step, so replace and rename are one action) and **Save as new track** (the original stays as it was and the edit needs a different name) |
| 6 | Tell the player about the random names given to existing tracks | Yes, once, with OK and one line per track |
| 7 | Tracks added from a link | A random list name, shown in the card ("Add Sticky Toast Run?"); the player can rename it in the builder |
| 8 | Reviewing the word lists | The agent drafts them; the build pull request is labelled `guarded`, so the owner reads every word before it merges |
| 9 | A word removed from a list (review round 1) | Yes: tracks whose name holds it are renamed on every phone at the next load, with the notice, even when the player picked the name |
| 10 | The notice with many renamed tracks (review round 2) | Every one is listed, no limit; the lines are paged so the card fits the screen |
| 11 | Saved tracks' order (review round 3) | Keep sorting by name, as today; a rename can move a track, and the notice says the order may have changed |

## Contract
**Provides:** `readTrackName(name, lists)`, `randomTrackName(random, lists)`, `freeName(random, taken, lists)` and `joinName`, with the lists per world (`BREAKFAST_NAMES`); no name is typed and none is sent to the server.

**Needs:** [[spec-02-04-builder]] for the save dialog and saved tracks. Written after the build, from the code as shipped.

## Business rules
- **A name is made of list words only.** In order: one or two *prefix* words, one *noun*, then no or one *postfix* word. So a name has 1 to 3 words besides its noun and 2 to 4 words in all: "Sticky Toast", "Sticky Toast Run", "Soggy Sticky Toast Run". A name is written with one space between words. No word is in two lists, and every word is a single word of letters only, at most 7 letters, so a name has at most 31 characters (a test holds this). The typed-name limit of 30 characters goes. A name that reads as no list name (typed, or with a word since removed from a list) is not a valid name.
- **Pure rules:** reading, making and picking names are pure functions in `src/game/` that take what they need as arguments, a random function included. Reading a name never throws: a name that does not read comes back as `null`, like `readName` for racers.
- **Unique, as today:** two saved tracks never share a name (case and outer spaces do not count), and no saved track has a built-in track's name. A name the picker holds that is taken says "That name is taken" and is not saved.
- **A random name** is made by drawing words until the name is free; after 20 draws that are all taken, the first free combination in list order is used. A free name always exists (a test holds that the lists give more than 50 times the 50-track limit in free names).
- **Where names come from:** the picker offers only the world's three lists. There is no free-text field for a track name anywhere (builder, menu, link, share).
- **Save, in this order:**
  1. **A track that already exists** says "This track already exists: <name> · best ..." at once and saves nothing, exactly as today ([[spec-10-03-track-code]]); no name is asked.
  2. **A new track** (a new grid, or an unsaved copy of a built-in): a card "Name your track" with the picker set to a random free name, a Random button that draws another, Save and Cancel. After saving it is a saved track with its own storage id.
  3. **A saved track, tiles and mode unchanged** since it was opened or last saved: the same card, with the picker set to its name and one button, Save: this is a rename. Saving with its name unchanged is allowed and changes nothing, as today's "saving as itself".
  4. **A saved track, tiles or mode changed** (an unfinished track counts too): the card "Save changes" with the picker set to the current name, and two buttons.
     - **Replace** puts the edits in this track and keeps its storage id. If the picker's name was changed, that is its new name. The track gets its new code ([[spec-10-03-track-code]]): best times and ghosts of the old layout stay with the old code, and the card says "Its best times stay with the old layout" when the old code has any. The track loses its `from: "link"` mark, as in 10-03.
     - **Save as new track** leaves the original exactly as it was and saves the edit as a second track with a new storage id. If the picker still shows the original's name, a random free name is used instead and the builder says "New track: <name> · ..." so the player sees it; a different name from the picker is used as picked. The builder then holds the new track, so the next Save is a rename or a change of that one.
  Cancel on the card changes nothing and keeps the edits. The result lines of 10-03 ("New track: no best time yet", "Saved: best <time>") are unchanged.
- **Tracks already saved** are renamed at load, after the 10-03 move and merge: every saved track, finished or unfinished, whose name is not a valid list name gets a random free name. A name that already reads (such as one picked after this release, or one a list still holds) is left alone, so the rename runs once per track and is safe to run twice or in two tabs. A track renamed while the page runs another tab is not renamed twice: the entry is re-read before it is written. The entry is rewritten the same way as the 10-03 move: write, read back, and only then is the change real; if storage fails, the old name stays and the next load tries again. The storage id, the code, the best times and the ghosts are not touched.
- **The notice:** once, when names were changed at a load, a card says "Your tracks have new names" with one line per track, "<old name> → <new name>", and OK. The old name is set as plain text, never HTML. A track renamed in an earlier load is not listed again. Every renamed track is listed, with no limit: the lines are shown in pages that fit the card on the narrowest phone (5 lines a page, with Previous and Next and "Page 2 of 4" when there is more than one page), and OK closes the card from any page (owner answer #10). The card ends with the line "The menu lists tracks by name, so their order may have changed" (owner answer #11).
- **A track added from a link** ([[spec-09-05-share-link]]) is named by a random free name at the moment the card is shown, so the card reads "Add <name>?" with Add and Cancel and Add saves that name. The old "Shared track", "Shared track 2" rule goes. Cancel keeps nothing; the next link draws a new name.
- **Track Editor on a built-in track** opens an unsaved copy; its Save is case 2, so the copy's name is a random list name and not "Short loop copy".
- **A removed word** from a list makes names that hold it invalid, so those tracks get a new name at the next load, with the notice, even when the player picked the name (owner answer #9). A word the owner later finds wrong disappears from every phone; a harmless fix, such as a typo, renames tracks too, so a typo is fixed by adding the right word and then removing the wrong one only when that is wanted.
- **Names are plain text**, never HTML, wherever shown (menu slider, builder line, boards, notices, the cards above).
- **Nothing about the server changes:** no name is sent and the server's code, tests and storage are not touched.

## Decided by the agent
- **Picker:** native `<select>` boxes (the phone's own wheel), one for each of Prefix, Prefix 2 (optional), Noun and Postfix (optional), each at least 44 by 44 CSS pixels ([[STYLE_GUIDE]]), with a dice button "Random" that draws a free name. Optional boxes start on "—" for "none". Sketch:
  ```
  Name your track
  [ Sticky  v] [ —     v]
  [ Toast   v] [ Run   v]      (Prefix, Prefix 2 / Noun, Postfix)
  [ Random ]        Sticky Toast Run
  [ Save ]  [ Cancel ]
  ```
  The line under the boxes shows the name as it will be saved.
- **Replace vs rename:** with an unchanged layout the one button is "Save" and the card is titled "Rename track"; with changes it is "Save changes", and its buttons read "Replace <name>" and "Save as new track".
- **Save as new with the old name** takes a random free name instead of refusing, so one tap always works.
- **Words:** about 70 prefix words (adjectives for breakfast, such as Sticky, Soggy, Crispy), about 70 nouns (kitchen things: Toast, Spoon, Waffle, Bowl), about 30 postfix words (Run, Dash, Lap, Rally). Drafted for the owner's review in the build pull request, with the same care as the racer-name lists.
- **Where they live:** a new file `src/game/track-names.js`, one set of lists per world (`breakfast` now), separate from `names.js` (racer names have their own rules and a server that reads them).
- **A name in storage** is the plain string it is today: no format bump, no new field. The version 2 entry stays version 2.
- **No unread names are shown:** a track whose name does not read is renamed at load, so the menu never shows one after a successful load. If the rename could not be written (storage full), the old name is shown until the next load.
- **The menu slider and builder line** show names as before; at 31 characters a name is checked at the narrowest phone width in a browser test ("unconfirmed" that the menu slider fits 31 characters).
- **`copyName`** and the typed-name checks it served are removed, since nothing uses them any more (the "name is 1 to 30 characters" message goes with them).
- **Opening a saved entry whose name is not valid** (an older tab writing a typed name after this release) is renamed at the next load, with the same notice, like the 10-03 duplicates.
- **A very full phone:** 50 saved tracks and a Save as new track says "The list is full: delete a track to save another", as today.
- **An unfinished track "changed"** means its tiles or mode differ from when it was opened or last saved, the same test as today's "Discard changes?".
- **Under `?test`:** `window.__game` can report a track's name and a seeded random, so browser tests give fixed names.
- **Tests first:** the pure rules in `tests/` (the lists, reading and making names, random free names, the rename of old entries, the Save case chosen from tiles and codes), then the cards in `e2e/` on both phones.
- **Menu order:** saved tracks stay sorted by name, as the code does today (`src/storage.js`; the older "list order" wording in [[spec-07-07-menu-rework]] is wrong, and `docs/current/` is corrected when this is built). A rename, and the rename at load, can move a track in the slider (owner answer #11).
- **The 31-character limit in code:** `cleanName` and `NAME_LENGTH` in `src/game/builder.js` (read at `src/storage.js`) are replaced by the list rule, so a 31-character list name never loads as "could not be read".
- **A cached old page** reads such a name as broken and offers "Delete it"; accepted, since a reload fixes it.
- **A track deleted or replaced in another tab:** Save, Replace and rename re-read storage first; if the storage id is gone, the edit is saved as a new track and the builder says so.
- **The notice closed early:** closing the app before OK means the old names are not shown again ("once").
- **Odd word pairs** from random combinations are not tested: the owner reads the words, and the combinations are too many to review.
- **Removed with their use:** `copyName`, the "1 to 30 characters" message and `tracks.sharedName()` (the "Shared track" code).
- **Rename and Save as new keep the link mark rules:** a rename keeps `from: "link"`; a Save as new copy gets none.
- **Replace on a published track:** the old code keeps its board on the server and the replaced track is unpublished (it has a new code); the card adds "Its board stays with the old layout" when the old code was published, like the best-times line. The `asked:<code>` and `published:<code>` marks stay with the old code, and the new code asks again.
- **Long old names in the notice** wrap or are cut with an ellipsis, as plain text, so 5 lines still fit a page on the narrowest phone.
- **The pager:** Previous and Next are at least 44 px, Previous is off on page 1 and Next on the last page, and the page starts at 1 whenever the card opens.
- **A rename card on a stored name:** the optional boxes show "—" when the stored name has no such word, and each box shows the stored name's own words.
- **Unfinished tracks** keep their " · unfinished" suffix in the menu after a rename.
- **Two tabs:** the rename at load re-checks that the new name is still free at the moment of writing; Save, Replace and Save as new check "taken" against the freshly read storage, not the list in memory.
- **A double tap:** the card's buttons are off after the first tap until the write finishes, so one tap saves once.
- **A link opened twice or in two tabs** still ends at "This track already exists" at Add; the random name drawn for the card is dropped.
- **The notice counts as shown** only after the rename is written; a failed write shows none and retries at the next load.
- **Names compare as stored**, with outer spaces trimmed; a name with extra inner spaces or other casing is not valid and is renamed.
- **Old layouts' times** left after Replace are not pruned, as in 10-03.
- **The link mark:** Replace clears `from: "link"` (10-03); Save as new gives the copy none.
- **"That name is taken"** shows on the card, which stays open with the edits kept.
- **Name soundness** (list checks, 31 characters, no built-in name) is a unit test, not a runtime check.
- **Docs:** `docs/current/builder.md` (Save, names) and `docs/current/tracks.md` (names, links) are updated when this is built.
- **Built (2026-12-18), numbers and choices set while building:** the lists hold 70 prefix words, 69 nouns and 32 postfix words, drafted for the owner to read in the pull request (the build is `guarded`, owner answer #8); one prefix and one noun alone give 4,830 names, far past the 50 times 50 the spec asks for. A random name takes a second prefix a quarter of the time and a postfix half of it; after 20 draws that are all taken, the first free "prefix noun" in list order is used. A second prefix may repeat the first (the spec says nothing against it). A name is case-sensitive and spaced as the lists spell it. A saved entry is read as any text of 1 to 31 characters, so an old typed name loads and is renamed at load; only Save is strict.
- **Built, the cards:** the card's main button reads "Save" (a new track or a rename) or "Replace <name>" (a change); the lines "Its best times stay with the old layout" and "Its board stays with the old layout" sit under the title; a new track's card offers the copy's own name when it is a list name, else a random one. The rename notice is a second card inside the saves notice's overlay and comes first; its Previous and Next are hidden when there is one page. Under `?test`, `names=<number>` seeds the random that draws track names.

## Acceptance scenarios
- **Lists are sound.** Given the lists, when checked, then no list is empty, no word repeats or sits in two lists, each word is 1 to 7 letters, and the longest name is at most 31 characters; no built-in track's name can be made from them.
- **Reading names.** Given "Sticky Toast Run", "Soggy Sticky Toast Run" and "Sticky Toast", when read, then each is a valid name; given "Toast Sticky", "Toast", "Sticky Run", "Sticky Toast Run Run", "My Track", an empty string and a non-string, then each reads as `null` and nothing throws.
- **A random free name.** Given 50 taken names and a fixed random, when asked, then a free name comes back; given every draw taken, then the first free name in list order is used.
- **Name a new track.** Given an empty grid with a valid loop, when the player taps Save, then the card "Name your track" shows with a free random name; when they change a box and tap Save, then the track is saved under the picked name and the menu shows it.
- **Random button.** Given the card, when the player taps Random, then the name changes to another free one.
- **Unchanged layout is a rename.** Given a saved track opened and untouched, when Save is tapped, then the card titled "Rename track" has one button, Save; picking another name and Save renames it, keeping its code, best times and ghost.
- **Changed layout, Replace.** Given a saved track with a best time, when one tile is changed and Replace is tapped with the same name, then the track keeps its name and storage id with the new code, the card said "Its best times stay with the old layout", and the builder says "New track: no best time yet".
- **Changed layout, Replace with a new name.** Given the same edit, when the picker is changed before Replace, then the track has the new name and the new code, and there is still one track.
- **Changed layout, Save as new.** Given the same edit, when Save as new track is tapped with the name unchanged, then there are two tracks: the original, as it was with its best time, and a new one with a random free name and the edit; the builder says "New track: <name> · no best time yet".
- **A taken name.** Given the picker set to another saved track's name, when Save as new track or Replace is tapped, then it says "That name is taken" and nothing is saved.
- **Already exists comes first.** Given an edit whose layout is another saved track's, when Save is tapped, then it says "This track already exists: <name>" and no card shows.
- **Cancel.** Given any card, when Cancel is tapped, then nothing is saved and the edits stay.
- **Built-in copy.** Given Short loop opened with Track Editor, when Save is tapped, then the card offers a random list name, not "Short loop copy".
- **Many renames.** Given 12 old typed names, when the game loads, then the notice pages them, 5 to a page, with all 12 reachable and OK closing it from any page (browser test, narrowest phone).
- **Existing tracks are renamed once.** Given storage with saved tracks named "Mine", "Zoom 2" and an unfinished "Test", all typed, when the game loads, then each has a list name, their storage ids, codes, best times and ghosts are unchanged, and one card lists the three old names with their new ones; a second load shows no card and changes nothing.
- **A failed rename loses nothing.** Given storage that fails on the first write, when the game loads twice (the second working), then the first load keeps the old names, the second renames them, and no track, best time or ghost is lost.
- **A valid name stays.** Given a saved track already named "Sticky Toast Run", when the game loads, then it is not renamed and not listed.
- **A removed word.** Given a track named with a word taken out of the list, when the game loads, then it gets a new name and is listed in the card.
- **Link.** Given a link to a track the phone does not have, when it opens, then the card reads "Add <list name>?"; Add saves that name; Cancel saves nothing; no track is called "Shared track".
- **No typed names.** Given the builder, the menu and the link card, when searched for text fields that take a track name, then there are none (browser test).
- **Narrow phone.** Given the longest possible name on the narrowest emulated phone, when the menu shows it, then it fits or is cut with an ellipsis without breaking the layout (browser test on both phones).

## Definition of done
- [x] Each scenario passes as a test, written first: the rules in `tests/`, the Save cards, the notice and the link in `e2e/` on both phones. (Rules and storage tests written first and seen to fail; the new browser tests `e2e/track-names.spec.js` and the changed ones pass on the Android project here; the iPhone project could not run in the cloud container, A-085.)
- [x] `docs/current/builder.md` and `docs/current/tracks.md` describe the picker, the three Save cases and the rename at load.
- [x] The word lists were read by the owner (the pull request is `guarded` for this, owner answer #8).
- [x] `make check` passes.

## Status notes
- 2026-12-18: the owner played the game and confirmed the manual checks are done, the fit of a 31-character name on the slider included. No track name is sent to the server: the publish call carries only the track's id and code, so no server check of names is needed until a name is first sent.
