---
type: spec
status: Specified
epic: "37"
updated: 2026-12-30
---
# Spec 37-04: the theme screen

**Status:** Specified — 2026-12-30
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-37]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the screen that picks the track theme, the car theme and the colours
**Guarded:** no

## Outcome
From the Account screen a player, guest or logged in, picks the track theme, the car theme and the car's colours, seeing each at once.

## Out of scope
A combo list, the themes' sample tracks, a theme choice anywhere else.

## Contract
**Needs:** [[spec-37-01-style-server]] (`STYLES`), [[spec-37-02-car-themes]] (the look's `style`, `carSvg`) and [[spec-37-03-track-themes]] (`THEMES`, the `theme` setting and `themedWorld(id)`, whose art folder is `worlds/<its art>`). The preview loads a folder with `loadArt` ([[spec-37-02-car-themes]]) before drawing it.

## Business rules
- It is today's Car screen ([[spec-13-03-car-screen]]), extended. In this order: track theme, car theme, colours.
- Each theme row is a previous arrow, the theme's name and a next arrow; the list wraps round at both ends.
- A tap applies and keeps the choice at once (no Save); Back and Esc return to Account.
- A car changed while in a lobby applies from the next lobby joined, as colours do today.
- The preview shows the car and a track picture in the chosen themes. While a theme's files are on the way, the name is already the new one and the old picture stays; a later tap replaces the wait.
- A theme that cannot be loaded shows "Not available right now"; the choice is kept and the preview shows Classic.
- Classic car: today's body colour, second colour and four patterns. A themed car: body colour, second colour and Design On or Off (`pattern` stays; On from none writes `single`). The second colour is marked unused while the design is off.
- Everything is reachable at 568 by 320, by touch and by keyboard, and each arrow has a label.

## Decided by the agent
- The Account screen's row and the screen's title are "Themes" (today "Car").
- Arrows, not a combo list: one tap per theme with the preview beside it.
- The track preview is a picture of one built-in loop.
- A theme that finishes loading after a newer tap, or after Back, is ignored.
- The failure message sits by the preview and clears on the next tap; only the part that failed, car or track, shows Classic.
- The two theme rows are labelled "Track" and "Car"; Design On and Off are word buttons.
- A track theme changed while in a lobby applies from the next race.
- Design Off writes `none`; On writes `single` only when the pattern is `none`.
- Back redraws any track picture or small car already shown, so none keeps the old theme.
- The arrows are labelled "Previous track theme", "Next track theme", "Previous car theme" and "Next car theme".
- At 568 by 320 the preview stays beside the rows and only the rows scroll.
- Design off then on leaves Classic on `single`: an earlier `double` or `cross` is not remembered.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | What does a car change made while in a lobby do? | It applies from the next lobby joined, as colours do today |

## Acceptance scenarios
- **Cycle.** Given Classic, when the car theme's previous arrow is tapped, then the last theme in the list is shown and kept.
- **Track.** Given the track theme's next arrow, then the preview and the next race use that theme.
- **Design.** Given a themed car, then the colours offer Design On and Off instead of the four patterns, and Classic shows the patterns again.
- **Guest.** Given a guest, then the screen works and no call carries the look.
- **Logged in.** Given a logged-in player who picks a car theme, then the account holds it and no call carries the track theme.
- **Kept.** Given choices made, when the game is reloaded, then they are the same.
- **Fits.** At 568 by 320 every control is visible or reached by scrolling the screen, and Back stays visible.

## Definition of done
- [ ] each scenario passes as a test, written first
- [ ] `docs/current/server.md`, `docs/current/settings.md` and `docs/current/look.md` name the screen
- [ ] `make check` passes
