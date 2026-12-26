---
type: spec
status: Complete
epic: "31"
updated: 2026-12-26
---
# Spec 31-02: tournament against the computer

**Status:** Complete — 2026-12-26
**Epic:** [[epic-31]]
**Pass:** first
**Deliverable:** frontend: the tournament setup, its races and its standings, against the computer
**Guarded:** no

## Outcome
A player sets up 4 or 8 races against the computer, drives them one after another, sees the points after each and a winner at the end.

## Out of scope
Friends ([[spec-31-04-lobby-tournament-screens]]), qualifying, keeping a tournament across a reload, tournament results on any board, Restart of a tournament race.

## Contract
Needs: [[spec-31-01-tournament-rules]] gives everything in `src/game/tournament.js`, `createOpponents`' `places` and `finishAll`.

Provides, to [[spec-31-04-lobby-tournament-screens]]:
- The setup screen. The caller gives a flag to leave out Opponents and Level, the confirm button's label, and the confirm and back actions; confirm gets `{ races, laps, order, tracks }` with `tracks` as `{ name, code, layers, surfaces }[]` of length `races`: `code` the plain code, `layers` the `W1` waypoint section or `""`, `surfaces` the surface sections or `""`, as the lobby's messages carry them.
- The standings list: rows of `{ place, name, points, gained, you, gone? }`: `you` marks the player, `gone` shows "left".
- A setting `tournament` in `createSettings` (entry `tabletop-racers:settings`): `{ races, choose, sources, length, road, laps, opponents, level, order }`, with `choose` `"draw"` or `"pick"` and `sources` a list of `"builtIn"`, `"mine"`, `"fresh"`; each invalid field reads as its default. Picked slots are not saved. Additive.

## Business rules
- **Entry:** a "Tournament" button in the Race screen's bottom bar.
- **Setup:** Races (4, 8); Tracks (Draw, Pick); Laps (1 to 5) for every race; Opponents (1, 2, 3); Level (Easy, Medium, Hard); Next grids (Reverse, Standings). The choices are saved.
- **Draw** has the sources Built in, Mine and New, any of them, at least one; New has Length and Road, the choices Generate has. Mine is off with no finished saved lap track. The drawn list shows with a Draw again button.
- **Pick** shows one slot per race; a slot opens the track picker (Built in, Mine, Online) without the laps of an online card. A track may be picked twice. Start is off until every slot is filled.
- **Tracks** are fixed at Start: a saved track edited or deleted afterwards does not change the tournament. Only finished lap tracks this game can race.
- **Before each race** a card shows "Race 2 of 4", the track's name and drawing, the grid and a Start button.
- **Grid:** `gridFor` with the player and the computer cars. The first crossing and collision rules are those of [[spec-23-06-solo-grid]]; on a free-lap track the player takes place 0 and those ahead of them move back one.
- **The race** is a solo race against the computer with Collision, Hits and Skid as set in Race against. No ghost is drawn. The pause menu has Resume, Settings and Menu, no Restart; Menu asks "Leave the tournament?" and drops it, as do Menu on the card before a race and on the finish screen between races.
- **Fixed for the tournament:** a race does not re-read a saved track's waypoints as an ordinary start does.
- The player's run is recorded as usual; no ghost, own or picked, is drawn and there is no Ghost button.
- **The finish:** when the player finishes, `finishAll` places the computer cars at once. The finish screen shows the race's order with points gained and, in the place of the online board, the standings, with Next race in the place of Race again.
- **The end:** after the last race the winner is named over the final standings, with the confetti when the player wins; Done, the only button, returns to the Race screen.
- A tournament race counts as a race and a try as any other, and saves best time, ghost and board run by the rules of a solo race. It asks no publish question and shows no account screen after the 8th race; those wait for the next ordinary race; uploads run as usual.
- No "New version available" line shows during a tournament: the reload would drop it. Opening a track or lobby link drops the tournament.
- A tap meant for one screen starts nothing on the next: taps are ignored for 300 ms after each appears.

## Decided by the agent
- If Mine was the only saved source and there is no saved track now, Built in is used.
- Pick leaves out published tracks that are on the server but not on this phone.
- Defaults: 4 races, Draw from Built in, 3 laps, 3 opponents, Medium, Reverse.
- Reverse is the default: it keeps the races close.
- The computer cars are named by colour, "Blue", "Yellow", "Green"; the player is "You".
- Setup opens with the last choices; drawn tracks are not remembered.
- A generated track is called "New track" with its race number and is not saved.
- Times count in a tournament as they do outside it, since the race is the same.
- The entry is on the Race screen, not a fourth tile on the main menu.
- The pause menu has no Leaderboard button either: its "race its ghost" would draw a ghost.
- A picked online card's laps are not taken: the setup's Laps count.
- The setup's picker opens on Built in, and marks no card as chosen.

## Acceptance scenarios
- **Drawn.** Given Draw from Built in and 4 races, then 4 different tracks show, and Draw again draws anew.
- **Picked.** Given Pick, when 3 of 4 slots are filled, then Start is off; when the 4th is, then it is on.
- **A full tournament.** Given 4 races of 1 lap, when the player drives all four, then the points after each are those of the finishing order and a winner is named after the fourth.
- **Grid.** Given Reverse and a player who leads after race 1, then the player starts race 2 at the back.
- **Leave.** Given race 2, when Menu is confirmed, then the Race screen shows and a new setup starts at race 1.
- **Fits.** Given a 568 by 320 phone, then every choice and button of the setup, the card and the finish screen can be reached.

## Definition of done
- [x] Each scenario passes as a test, written first, on both phones
- [x] `docs/current/` ([[racing]], [[settings]]) describes it
- [x] `make check` passes

## Status notes
- Not tried by a person on a real phone; the owner accepted this at the close of [[epic-31]] (2026-12-26).
- Some unit tests of the setup and standings helpers were written together with their code, not seen failing first.
