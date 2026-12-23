---
type: spec
status: Complete
epic: "19"
updated: 2026-12-23
---
# Spec 19-07: Race's pause and finish screens

**Status:** Complete — 2026-12-23
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the two screens over a race

## Outcome
Race again and Menu are always visible after a race, and Resume is the obvious button on pause.

## Out of scope
Changes to driving, the start lights or what the live results say.

## Contract
Needs: the frame of [[spec-19-01-track-picker]], `openRace` of [[spec-19-02-race-screen]] and `openLeaderboard({ ..., resume: true })` of [[spec-19-08-leaderboard]] (today's board until it is built). Mockup: `docs/ui-revamp/v5-sheet-race.png`; where it differs from this text, the text wins.

## Business rules
- Confetti stays visible on the full-screen finish: over the background, under text and buttons.
- With no board, the result is centred.
- Live races use the same finish layout: the player's result left, today's live rows right, "Back to lobby" in the action bar.
- Finish: the result on the left, the board on the right; the actions are fixed and only the board scrolls. The timer is hidden.
- Menu on either screen returns to the screen the race started from, Race or the builder; after a live race it goes to the main menu, and "Back to lobby" returns to the room.

## Decided by the agent
- Menu on finish asks nothing; after a solo race it calls `openRace` for the track and laps just raced.
- A live spectator's rows, and "Waiting for others", are centred; with a board still loading the result is centred and moves left when rows arrive.
- Only the rules-mismatch message sits on the right; the publish question and the 8th-race Account screen still open over finish.
- "Back to lobby" sits where "Race again" does; the confetti canvas is between the background and the content; the car's glide from the finish goes.
- "Missed a tile" is hidden on finish; a long track name is cut; pause keeps today's 30% dim.
- The finish header reads "Finished · <track>" ("Finished" for a test drive), with no back arrow; place, best lap and best so far show under the time when they apply; the lap counter hides with the timer.
- The board keeps today's rows and scrolls only if they do not fit; "Leaderboard not available right now" takes its place; the update line stays left.
- Pause is a card over the dimmed track: Resume, then Leaderboard and Ghost, then Restart, Settings and Menu; live and test drive pauses keep that order without the buttons they lack; a test drive's button says "Builder".
- Race again and Menu keep the 300 ms tap guard.
- The layout test covers finish with and without a board, live results with 8 players, and pause.
- Best lap and best so far are hidden when they equal the time.
- Pause: Resume is large and first.
- The "Time" label is read by a screen reader only, as in the mockup.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Does confetti stay visible? | Yes, under text and buttons |
| 2 | What fills the right side with no board? | Nothing: the result is centred |
| 3 | Do live races get the new layout? | Yes |

## Acceptance scenarios
- **Full board.** Given a board with entries on 568x320, when a race ends, then Race again and Menu are wholly on screen.
- **No timer.** Given the finish screen, then the race timer is hidden.
- **Back to Race.** Given a race from the Race screen, when Menu is confirmed, then the Race screen shows.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [x] `docs/current/` says how these screens work now
- [x] `make check` passes
- [x] The owner has approved a mockup of each screen (2026-12-22)