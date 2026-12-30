---
type: spec
status: Specified
epic: "37"
updated: 2026-12-30
---
# Spec 37-01: car theme on the server

**Status:** Specified — 2026-12-30
**Epic:** [[epic-37]]
**Pass:** first: builds something not shipped yet
**Deliverable:** backend: the car theme in the look, on the account and in the lobby
**Guarded:** no: an additive contract change

## Outcome
The server keeps a player's car theme with their colours, and a lobby tells each member the others' themes.

## Out of scope
The track theme, drawing anything, the phone's side and a database change (the look is already one JSON text).

## Contract
**Additive** to [[spec-13-02-look-on-account]] and [[spec-15-02-looks-in-lobby]]. A look is `{ primary, secondary, pattern, style? }`.

- `style` is one of `classic`, `army`, `blueprint`, `brick`, `candy`, `cartoon`, `clay`, `comic`, `cyberpunk`, `galaxy`, `lowpoly`, `luxury`, `pixel`, `realistic`, `retro`, `sketch`, `steampunk`, `synthwave`, `wasteland`, `watercolour`, `wood`: the list `STYLES` in `src/game/cars.js`, with each theme's name, used by the server and the phone.
- **`PUT /players/{id}/look` and a claim's `look`:** an unknown `style` answers 400 `bad look` and changes nothing. A `PUT` with no `style` keeps the style held, so an older phone changing colours does not lose it.
- **Answers** (the `PUT`, a login): carry `style` when one is held, `classic` included. A look with none is Classic.
- **Lobby** (`create`, `join`, `state.members`): `look` carries `style` when the member is not Classic. An unknown style reads as Classic and the colours are kept. `PROTOCOL` does not change; an older game ignores the field and draws Classic.

**Provides:** [[spec-37-02-car-themes]] sends and draws these.

## Business rules
- A look without `style` behaves exactly as today.
- In a lobby, cars of different styles are different cars: a joiner's colours and pattern are changed only when a member has the same style, body colour, pattern and (unless the pattern is none) second colour. The style is never changed.
- The style is never in a board, a ghost or a log line.

## Decided by the agent
- A theme's ID is its folder's name; today's car is `classic`.
- The lobby never changes a joiner's theme, only colours and pattern as today.

## Acceptance scenarios
- **Kept.** Given a logged-in player, when the phone puts a look with `style: "pixel"`, then a login from another phone answers `pixel`.
- **Old phone.** Given a held style `pixel`, when a look with no `style` is put, then the colours change and `pixel` stays.
- **Unknown.** Given `style: "gold"`, when put, then 400 and the look is unchanged.
- **Lobby.** Given a member with `pixel`, when another joins, then `state.members` carries `pixel`.
- **Same colours.** Given two members with the same colours and different styles, then both keep their colours.
- **Old member.** Given a join with no `style`, then the member is Classic, as today.

## Definition of done
- [ ] each scenario passes as a test, written first
- [ ] `docs/current/server.md`, `docs/current/multiplayer.md` and the privacy page describe the style
- [ ] `make check` passes
