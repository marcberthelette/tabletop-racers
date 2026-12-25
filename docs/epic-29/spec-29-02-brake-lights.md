---
type: spec
status: Complete
epic: "29"
updated: 2026-12-24
---
# Spec 29-02: brake lights

**Status:** Complete — 2026-12-24
**Epic:** [[epic-29]]
**Pass:** later: changes how the shipped cars look
**Deliverable:** frontend: brake lights in the race
**Guarded:** no

## Outcome
A player sees the red lights of a car light up when it brakes: their own, the computer's and friends'.

## Out of scope
Ghosts, the Car screen picture, white reversing lights, sound, beams ([[spec-29-03-headlight-beams]]).

## Contract
Needs: [[spec-29-01-brake-in-lobby]] passes `b`; the lamps of [[spec-24-01-car-lights]].
Provides: the game sends `b: 1` in `pos` while the brake is held.

## Business rules
- A car's brake lights are lit while its brake is held, also in reverse, and off when it is let go.
- Lit lights change only the drawing: no change to driving, times or ghosts.
- No ghost, the player's own or a leaderboard one, ever shows them.

## Decided by the agent
- Also lit when the brake is held on the start line.
- Lit: the two red lamps turn brighter and get a soft red glow behind them, big enough to see on a phone.
- A spectator sees every racer's.
- In a live race a press shorter than the 100 ms between positions may not show for others.
- Pause keeps them as they are; a finish or a restart turns them off.
- Built once with the scene and switched on and off: nothing new is drawn while racing.
- The lights and `b` follow the input the car actually gets, so none show while the menu is open over a live race.
- Brake and gas held together still lights them.
- A finish turns off every car that has stopped, computer cars and friends included.
- A friend's lights follow the car's draw delay, and go off once the car is stale.
- The builder's test drive shows them too.
- The glow is three red circles round each rear lamp, up to 0.095 tiles in radius; the lit lamp is a lighter red.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 5 | Lit while reversing with the brake held? | Yes; white reversing lights are too much for now |

## Acceptance scenarios
- **Own.** Given a race, when the brake is held, then the player's brake lights show, and when it is let go they are gone.
- **Reverse.** Given a car reversing with the brake held, then its brake lights show.
- **Computer.** Given a race with computer cars, when one brakes, then only that car's lights show.
- **Friend.** Given a live race, when a friend's position arrives with `b: 1`, then their car's lights show.
- **Ghost.** Given a race with a ghost, when the brake is held, then the ghost shows none.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/look.md` describes them
- [x] `make check` passes

## Status notes
The owner looked at the brake lights on a phone, and saw a friend's show in a live race between two phones (2026-12-24).
