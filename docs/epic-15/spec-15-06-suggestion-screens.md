---
type: spec
status: Specified
epic: "15"
updated: 2026-12-19
---
# Spec 15-06: the suggestion screens

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped lobby room)
**Deliverable:** frontend: the host's badge, the suggestion card with Accept and Decline, and the guest's result line. Validated during design with a mockup: [the room with the badge and the host's Map window](https://claude.ai/artifact/8ciDVfauh1EpGLekk6fEfu).

## Outcome
The host sees a waiting suggestion without being interrupted and can accept or decline it. A guest sees what happened to their suggestion.

## Out of scope
- A pop-up or sound for the host.
- Anything outside the room.

## Contract
- **Needs from [[spec-15-05-map-suggestions-backend]]:** `suggest`, `accept`, `decline` (sent); `suggestion` and `suggested` (received).
- **Needs from [[spec-15-04-map-window]]:** the Map button and the Map window.
- **Provides:** none.

## Business rules
- Host: while a `suggestion` is pending, the Map button shows a badge with the number 1. The badge goes when the clear message arrives. Nothing pops up and the focus does not move.
- Host: the Map window shows a card, "<name> suggests <track> · <laps> laps", with Decline and Accept. Accept sends `accept`; Decline sends `decline`. Set for the lobby still works and does not clear the card.
- Host: a suggested track this game cannot read shows "Update the game to race this", and Accept is off.
- Guest: after Suggest, a line reads "Waiting for the host to accept." It changes to "Accepted" on `accepted`, "Declined" on `declined`, and "Replaced by another suggestion" on `replaced`.
- The guest's result line clears when the Map window closes or when the guest sends a new suggestion.

## Decided by the agent
- The host's notice is the badge plus the card in the Map window: no pop-up.
- The result line stays until the window closes, so a guest who looked away still sees it.

## Acceptance scenarios
- **A badge, not a pop-up.** Given Ben's suggestion is pending, when the room is shown to Ana, then the Map button shows the badge 1 and no dialog opens.
- **Accept from the window.** Given Ana opens Map with Ben's suggestion, when she taps Accept, then the room shows the suggested map and laps, the badge is gone, and Ben sees "Accepted".
- **Decline.** Given Ben's suggestion is pending, when Ana taps Decline, then the badge is gone and Ben sees "Declined".
- **Replaced.** Given Ben's suggestion is pending, when Cleo suggests, then Ben sees "Replaced by another suggestion".
- **Unreadable.** Given the suggested track is one this game cannot read, then Accept is off and the card says "Update the game to race this".

## Definition of done
- [ ] Each scenario passes as a test, written first (`e2e/lobby.spec.js`).
- [ ] `make check` passes.
