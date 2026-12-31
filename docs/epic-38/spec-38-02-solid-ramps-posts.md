---
type: spec
status: Complete
epic: "38"
updated: 2026-12-31
---
# Spec 38-02: solid jump ramps and gate posts

**Status:** Complete — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: high · Size: big
**Epic:** [[epic-38]]
**Pass:** later: changes something shipped
**Deliverable:** the driving rules for two solid things
**Guarded:** no

## Outcome
A car cannot drive through a jump ramp's sides or raised end, or through a post of a checkpoint gate or of the finish line. It bounces off as off a cup.

## Out of scope
The gate's bar, the gap of a jump, new drawing or effects, and hit sounds.

## Contract
Stands alone. Takes the cup's size (`CUP_RADIUS`, `src/game/objects.js`), the gates' lines (`src/game/gates.js`), `POST` (`src/game/gate-shape.js`) and `jumpParts` (`src/game/pieces.js`) as they are. No stored data changes; `RULES_VERSION` goes up by one. The server's run check is unchanged.

## Business rules
- A post is a circle at each foot of every gate and of the finish line, as wide as the drawn post (`POST`).
- A ramp has a wall along each side, from its low end to its lip, and one across its raised end, drawn and solid at the same place.
- A side wall holds from both sides: a car on a ramp cannot slide off it, a car beside it cannot get on.
- The raised end pushes only a car whose middle is on the gap side. A car going up and off the lip is never stopped, at any speed, and a car landing on the far ramp is not thrown back.
- A car on the road entering a ramp from its low end touches nothing.
- A car in the air or falling touches neither. A car already overlapping one (back from a fall, on the grid) is not stopped by it until it is clear.
- Player and computer cars are treated the same; in a live race each phone does its own car; ghosts touch nothing.
- A hit does not change whether a gate or the line counts.
- Where cups leave no room for a car to pass between a gate's two posts, neither post of that gate is solid; the cups still are.
- Where a cup on a ramp leaves no room for a car to pass it, that ramp's side walls are not solid; its raised end and the cup are.
- The server is updated before the game is published.

## Decided by the agent
- Walls stand 0.34 tile either side of the ramp's middle, which is where its sides are drawn.
- A hit bounces as off a cup, with no extra speed loss and no skid.
- A computer car held up for 3 seconds is put back as after a fall.
- The builder's test drive is solid like a race.
- "No room" is judged once from where the gate and cups are laid, against the car's width.
- The end wall stands at the ramp cell's edge, where take-off happens; the side walls are straight, though the art tapers.
- A car that has just left the lip or landed is not stopped until no part of it touches.
- Which side of a wall a car is on comes from where it was before the step, so a knock cannot carry it through.
- A post's radius is half of `POST`, not of the wider foot.
- Posts follow the gates of the mode being raced, default ones included; two posts on one point act once.
- "Held up for 3 seconds" is 180 racing steps without moving a set small distance, the same every run.
- Computer cars aim between the posts, and their steering is adjusted where a cup just before a gate would lead them into one.
- Posts stand where the gates are drawn (`gateShape`, `finishLine`).
- "Held up" counts only while racing: not in the countdown, a fall or after the finish.
- Live races between old and new versions are left as they are.
- "No room" counts any cup that reaches between a ramp's walls, one just before the low end included.
- Only a car between the walls takes off.
- The walls and posts act wherever a car is driven, the finishing of computer cars' races included.
- Computer cars steering round a cup on a ramp stay between its walls.
- The side walls run to the ramp cell's edge, where the end wall stands.
- Held up is moving less than 0.3 tile in those 180 steps.
- Within 0.45 tile of a gate or a ramp, a computer car going round a cup keeps its line between the posts or sides.
- A car that has dropped fully clear of a lip cannot back up the ramp: the raised end stops it, and it leaves by the gap's sides.
- The epic raises `RULES_VERSION` once, to 3.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | A cup near the middle of a narrow-road gate and solid posts leave no way through: what gives? | That gate's posts are not solid |
| 2 | A cup in the middle of a ramp and solid sides leave no way past: what gives? | That ramp's sides are not solid |
| 3 | Split into posts and ramps, as the spec is big? | No: they share the bounce, "no room" and computer car rules |

## Acceptance scenarios
- **Post.** Given a gate, when a car drives into a post, then it bounces and does not pass through.
- **Between posts.** Given a narrow road, when a car drives along its middle, then nothing happens and the gate counts.
- **No room.** Given a cup in the middle of a narrow road at a gate, when a car passes beside the cup, then it goes through the post's place and the gate counts.
- **Cup on a ramp.** Given a cup in the middle of a ramp, when a car passes beside it through the side, then it is not stopped by the side and can take off.
- **Ramp in a gap.** Given a ramp lying in another jump's gap, when a slow car drops there, then it can drive out.
- **Finish post.** Given the finish line, when a car drives into one of its posts, then it bounces.
- **Ramp side.** Given a jump, when a car drives at a ramp from beside it, then it bounces off.
- **Raised end.** Given a car in the gap, when it drives at a ramp's raised end, then it bounces off.
- **Jump.** Given a car at racing speed from the low end, when it reaches the lip, then it flies and lands on the far ramp as today.
- **Slow.** Given a car below the take-off speed, when it drives off the lip, then it drops into the gap.
- **Road under.** Given a road crossing through the gap, when a car drives along it, then it touches nothing.
- **Computer.** Given a track with jumps and gates, when computer cars race, then each finishes.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/driving.md` and `docs/current/racing.md` updated, and `server.md` with the rules version
- [x] `make check` passes
