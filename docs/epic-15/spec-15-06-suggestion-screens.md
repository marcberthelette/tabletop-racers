---
type: spec
status: Specified
epic: "15"
updated: 2026-12-21
---
# Spec 15-06: the suggestion screens

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped lobby room)
**Deliverable:** frontend: the host's badge, the suggestion card with Accept and Decline, and the guest's result line. The badge was validated during design with a mockup: [the room with the badge](https://claude.ai/artifact/8ciDVfauh1EpGLekk6fEfu).

## Outcome
The host sees a waiting suggestion without being interrupted and can accept or decline it. A guest sees what happened to their suggestion.

## Out of scope
- A pop-up or sound for the host.
- Anything outside the room.

## Contract
- **Needs from [[spec-15-05-map-suggestions-backend]]:** `suggest`, `accept` { `id` }, `decline` { `id` } (sent); `suggestion` { `id`, `name`, `track`, `laps` }, all four null when none is pending, and `suggested` { `result` } (received).
- **Needs from [[spec-15-04-map-window]]:** the Map button and the Map window.
- **Provides:** none.

## Business rules
- Host: while a `suggestion` is pending, the Map button shows a badge with the number 1. The badge goes when the clear message arrives. Nothing pops up and the focus does not move.
- Host: the Map window shows a card, "<name> suggests <track> · <laps> laps", with Decline and Accept. Accept sends `accept` and Decline sends `decline`, each with the `id` of the suggestion on the card. A newer `suggestion` replaces the card. Set for the lobby still works and does not clear the card.
- Host: a suggested track this game cannot read shows "Update the game to race this", and Accept is off.
- Guest: after Suggest, a line reads "Waiting for the host to accept." It changes to "Accepted" on `accepted`, "Declined" on `declined`, and "Replaced by another suggestion" on `replaced`.
- Closing the Map window does not lose the line: a waiting or answered line shows again at the next opening. An answered line clears when the window closes after showing it, or when the guest suggests again.
- The phone keeps the latest `suggestion` even while the host is still on the race results, and shows the badge when the room returns.
- Accept and Decline ignore taps for 300 ms after the card changes, so a tap meant for the old suggestion does not answer the new one.
- A member who becomes host loses their guest line, and sees the badge and card for any suggestion that reaches them.

## Decided by the agent
- The host's notice is the badge plus the card in the Map window: no pop-up.
- The result line stays until the guest has seen it, so a guest who looked away or closed the window still sees it.
- "Waiting for the host to accept." shows on `suggested` pending, not on the tap, so an ignored `suggest` leaves no stuck line.
- On `start` the Map window closes and the badge, card and guest line are cleared; a `suggestion` that arrives while the host is still on the results is kept, not ignored.
- The suggestion is kept through `state` redraws, since `state` does not carry it.
- Accept closes the window to show the new map; Decline and Suggest leave it open.
- The track is named as the room names it (the menu's list, else "Shared track"), and the racer name is set as text only.
- The phone adds no send limit of its own; the server's is enough.
- The unreadable-track case is tested with the `fake` server of `e2e/lobby-helpers.js`, since the real one rejects such a track.
- The Map button of [[spec-15-04-map-window]] already sends `suggest`; this spec adds the guest's line.
- A `suggestion` that arrives before the `state` making this member host is kept.
- Leaving, a closed lobby or a lost connection clears the suggestion and the guest line, so the next lobby starts clean.
- In an open window the card appears and changes live, without touching the host's picked track or laps.
- The card says "1 lap", not "1 laps"; a repeat tap on Accept or Decline sends nothing more.
- Accept and Decline are at least 44 pixels high, and the badge is read out to screen readers.
- [[multiplayer]] in `docs/current/` gets the screen behaviour.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | A suggestion is replaced as the host taps Accept. What is answered? | Each suggestion has an `id`; an answer to an old one is ignored. |
| 2 | The host leaves with a suggestion waiting. What happens to it? | It goes to the new host; it is dropped if they made it. |
| 3 | The guest closes the window before the answer. Do they see it? | Yes, at the next opening. |
| 4 | A guest suggests while the host is still on the race results. Does the host see it? | Yes: it is kept and the badge shows in the room. |
| 5 | A new suggestion replaces the card as the host taps. Does the tap count? | No: taps are ignored for 300 ms after the card changes. |

## Acceptance scenarios
- **A badge, not a pop-up.** Given Ben's suggestion is pending, when the room is shown to Ana, then the Map button shows the badge 1 and no dialog opens.
- **Accept from the window.** Given Ana opens Map with Ben's suggestion, when she taps Accept, then the room shows the suggested map and laps, the badge is gone, and Ben sees "Accepted".
- **Decline.** Given Ben's suggestion is pending, when Ana taps Decline, then the badge is gone and Ben sees "Declined".
- **Replaced.** Given Ben's suggestion is pending, when Cleo suggests, then Ben sees "Replaced by another suggestion".
- **Unreadable.** Given the suggested track is one this game cannot read, then Accept is off and the card says "Update the game to race this".
- **The answer waits.** Given Ben closed the Map window while waiting and Ana has since declined, when Ben opens Map, then it reads "Declined".
- **The newest card.** Given Ana's card shows Ben's suggestion, when Cleo suggests, then the card shows Cleo's and Accept sends its `id`.
- **Suggested during the results.** Given Ana is still on the race results, when Ben suggests and Ana taps Back to lobby, then the Map button shows the badge.
- **A tap just after a change.** Given Ana's card has just changed to Cleo's suggestion, when she taps Accept within 300 ms, then nothing is sent.

## Definition of done
- [ ] Each scenario passes as a test, written first (`e2e/lobby.spec.js`).
- [ ] `make check` passes.
