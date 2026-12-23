---
type: spec
status: In progress
epic: "23"
updated: 2026-12-23
---
# Spec 23-07: hits and skid

**Status:** In progress — 2026-12-23
**Epic:** [[epic-23]]
**Pass:** later: changes how hard the shipped solo collision hits
**Deliverable:** frontend: the Hits and Skid choices, and the rules they set
**Guarded:** no

## Outcome
In Race against, a player chooses how hard cars knock each other and whether a knocked car slides, and can try the combinations from one race to the next.

## Out of scope
Lobby races: whether they use these choices, and who picks them, is not decided and is to be settled before [[spec-23-03-lobby-collision-server]] and [[spec-23-04-live-collision]] are made `ready`. Spin, weight, bounce and hit shape as settings.

## Contract
Needs: [[spec-23-01-contact-rules]] gives the contacts and `race.push`; [[spec-23-02-solo-collision]] gives collision against the computer.

Provides, all additive:
- `src/game/collision.js`: `HIT_STRENGTHS` (`light` 1, `normal` 1.5, `strong` 3) and `SKID_STEPS` (`none` 0, `short` 20, `long` 45); `createContacts(strength = 1, skid = 0)`, so a call with no argument behaves as in [[spec-23-01-contact-rules]].
- A push may carry `skid`, race steps of loose tyres. `race.push` and `opponents.push` take it; a car's state holds the steps left as `skid`.
- Settings `hits` (`"light"`, `"normal"`, `"strong"`; default `"normal"`) and `skid` (`"none"`, `"short"`, `"long"`; default `"none"`) in `createSettings` (entry `tabletop-racers:settings`); anything else reads as the default.

## Business rules
- **The choices** are a "Hits" row (Light, Normal, Strong) and a "Skid" row (None, Short, Long) in Race against, under Collision. Each applies and is saved on the tap, and is read when a race starts. They do something only when collision acts.
- **Hits** multiplies the speed two cars exchange in a hit. How far overlapping cars are moved apart does not change.
- **Skid.** A hit closing faster than 0.2 tiles per second gives both cars the chosen steps of skid, in which a car keeps a fifth of its grip. A new knock never shortens a skid, and steps do not add up. A slower contact gives none.
- **No boost from a knock.** A slide during a skid earns no drift boost, and a knock during the player's own drift loses the boost progress built up.
- A car put back after a fall has no skid.
- Times are not saved with collision on, whatever these say ([[spec-23-02-solo-collision]]).

## Decided by the agent
- Light is the strength first shipped; Normal, the default, is 1.5 times it, so hits are stronger for a player who changes nothing.
- Strong at 3 times gives back more speed than the cars brought, on purpose.
- Skid is None by default.
- The numbers: 20 and 45 steps, a fifth of the grip, 0.2 tiles per second.
- Both cars of a hit skid, the slower one too.
- The rows show with Collision off and with no opponents.

## Acceptance scenarios
- **Kept.** Given no setting, then Normal and None; given Strong and Long tapped and the game reloaded, then Strong and Long.
- **Harder.** Given the same hit, then Strong exchanges three times the speed of Light and moves the cars apart no farther.
- **Knock or nudge.** Given Long, when a car hits another at 1 tile a second, then the push carries 45 steps; at 0.1, none.
- **Slides.** Given the same sideways knock, then a car slides farther with Short than with None, and farther with Long than with Short, and grips again.
- **No boost.** Given a car knocked into a long slide with gas held, then no boost follows.
- **Still finishes.** Given computer cars knocked about with skid, then they return and finish.
- **Fits.** Given a 568 by 320 phone, then every choice in Race against and its Done button can be reached.

## Definition of done
- [ ] Each scenario passes as a test, on both phones for the screen ones
- [ ] `docs/current/` ([[racing]], [[settings]], [[driving]]) describes it
- [ ] `make check` passes

## Status notes
Written after the code, on the owner's request (2026-12-23); its tests were written first. Design reviewed the same day: one round, no open questions.
