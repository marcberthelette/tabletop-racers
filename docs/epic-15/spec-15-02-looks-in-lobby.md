---
type: spec
status: Specified
epic: "15"
updated: 2026-12-19
---
# Spec 15-02: a unique car look for each lobby member

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped live contract)
**Deliverable:** backend: the lobby rules and the socket's `create`, `join` and `state` messages. Guarded: it changes the live socket contract.

## Outcome
No two cars in a lobby look the same. A player who joins a lobby where their look is taken gets a car that differs in one part. Everyone in the lobby learns each member's look.

## Out of scope
- Drawing the cars (see [[spec-15-03-looks-in-race]]).
- The Account screen and the car editor ([[spec-13-01-car-look]]).
- Saving a changed look to the account.
- Changing a look while in a lobby: the next join uses it.

## Contract
- **Provides to [[spec-15-03-looks-in-race]]:**
  - `create` and `join` gain `look`: `{ primary, secondary, pattern }`, with the words of `src/game/cars.js` (`PRIMARIES`, `SECONDARIES`, `PATTERNS`). It is the account look the phone sends, or `DEFAULT_LOOK` when it is missing or not a valid look.
  - Each `state.members` item gains `look`: the look the lobby gave that member, after the clash rule below.
  - No new message types. `PROTOCOL` stays `1`; old clients ignore `look`.
- **Needs:** the look words and validator in `src/game/cars.js` ([[spec-13-01-car-look]]); [[spec-14-01-lobby-rules]] (members, `handle`, `PROTOCOL`); [[spec-14-02-lobby-server]] (the socket).

## Business rules
- Two members never have the same primary, secondary and pattern.
- When a joiner's look is taken, the lobby changes it. Keep the primary and the pattern, and take the next secondary in the order black, white, yellow, starting after the taken one and wrapping, the first one free.
- If all three secondaries are taken with that primary and pattern, keep the primary, take the next pattern in the order none, single, double, cross (wrapping), and the first free secondary.
- A member's look is fixed while the member stays. Later joiners change; existing members never change.
- The host keeps the look sent with `create`, as the lobby is empty.
- A look is taken only while its member is in the lobby. When a member leaves, the look is free again.
- The changed look is kept only in that lobby. It is never written to the account.
- Eight members always find a free look, since each primary has 12 looks.

## Decided by the agent
- The clash rule: keep primary and pattern first, then the secondary, then the pattern.
- The protocol stays at 1 (additive), so no player is asked to update the game.

## Acceptance scenarios
- **A clash changes the joiner's secondary.** Given Ana hosts with red, white, single, when Ben joins with red, white, single, then Ben's look is red, yellow, single (the next secondary after white) and Ana's look is unchanged.
- **The next free secondary.** Given Ana (red, white, single) and Ben (red, yellow, single) are in the lobby, when Cleo joins with red, white, single, then Cleo is red, black, single.
- **The next pattern.** Given three members with red and single in black, white and yellow, when a fourth joins with red, black, single, then the fourth is red, black, double.
- **A left member frees its look.** Given Ben (red, yellow, single) has left, when Dan joins with red, yellow, single, then Dan keeps red, yellow, single.
- **An invalid look is the default.** Given a join sends a look of "purple", then the joiner's look is red, white, single, changed by the rule if taken.
- **The room shows the looks.** Given a lobby with three members, every member's `state` item carries a `look`.

## Definition of done
- [ ] Each scenario passes as a test, written first (`tests/unit/lobby.test.js` and `tests/server/live.test.js`).
- [ ] `make check` passes.
