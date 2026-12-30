---
type: spec
status: Specified
epic: "37"
updated: 2026-12-30
---
# Spec 37-01: car theme on the server

**Status:** Specified — 2026-12-30
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: medium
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

- `style` is one of `classic`, `army`, `blueprint`, `brick`, `candy`, `cartoon`, `clay`, `comic`, `cyberpunk`, `galaxy`, `lowpoly`, `luxury`, `pixel`, `realistic`, `retro`, `sketch`, `steampunk`, `synthwave`, `wasteland`, `watercolour`, `wood`: the list `STYLES` in `src/game/cars.js`, as `[{ id, name }]` with the name from each theme's `theme.json` ("Classic" for `classic`), used by the server and the phone.
- **`PUT /players/{id}/look` and a claim's `look`:** an unknown `style` answers 400 `bad look` and changes nothing. A `PUT` with no `style` keeps the style held, so an older phone changing colours does not lose it.
- **Answers** (the `PUT`, a login): carry `style` when one is held, `classic` included. A look with none is Classic.
- **API description:** `style` is an optional enum of `Look` in `api/openapi.json`, whose version goes up.
- **Lobby** (`create`, `join`, `state.members`): `look` carries `style` when the member is not Classic. An unknown style reads as Classic and the colours are kept. `PROTOCOL` does not change; an older game ignores the field and draws Classic.

**Provides:** [[spec-37-02-car-themes]] sends and draws these.

## Business rules
- A look without `style` behaves exactly as today.
- In a lobby no two cars look the same, whatever their styles. Two cars look the same when they have the same body colour and either both have pattern none, or both have a pattern, the same second colour, and either the same pattern or a themed car among them (a theme draws one design for every pattern).
- A joiner whose look is taken gets another second colour or pattern as today, then, when every one with their body colour is taken, another body colour. The style is never changed.
- A stored or received look with an unknown `style` keeps its colours and drops the style.
- A `PUT` with no `style` takes the held one before the check for an unchanged look and before the answer.
- The server is deployed before the game.
- The style is never in a board, a ghost or a log line.

## Decided by the agent
- A theme's ID is its folder's name; today's car is `classic`.
- The lobby never changes a joiner's theme, only colours and pattern.
- A joiner moved to another body colour gets the next in `PRIMARIES` order, wrapping, with their own second colour and pattern tried first.
- A `style` that is null or not text counts as unknown.
- `strictLook` stays the one validator: strict on `style` for the server's calls, dropping it for the lobby, stored looks and what the phone receives.
- Theme names are written in `src/game/cars.js`; the server never reads `theme.json` at run time.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | On a themed car, do single, double and cross count as the same car? | Yes: design on or off; another second colour or design off, then another body colour |
| 2 | Does a different theme alone let two cars keep the same colours? | No: the colour test ignores the theme |

## Acceptance scenarios
- **Kept.** Given a logged-in player, when the phone puts a look with `style: "pixel"`, then a login from another phone answers `pixel`.
- **Old phone.** Given a held style `pixel`, when a look with no `style` is put, then the colours change and `pixel` stays.
- **Unknown.** Given `style: "gold"`, when put, then 400 and the look is unchanged.
- **Lobby.** Given a member with `pixel`, when another joins, then `state.members` carries `pixel`.
- **Same colours.** Given a member with red, white, single in Classic, when a `pixel` car with the same colours joins, then the joiner's colours or pattern change and their style stays.
- **One design.** Given a `pixel` member with red, white, single, when another joins with red, white, double, then their look is changed.
- **Body colour.** Given four themed members holding every red look, when a themed red car joins, then it gets another body colour.
- **Old member.** Given a join with no `style`, then the member is Classic, as today.

## Definition of done
- [ ] each scenario passes as a test, written first
- [ ] `docs/current/server.md`, `docs/current/multiplayer.md`, `api/openapi.json` and the privacy page (its "three words" line and its lobby line) describe the style
- [ ] `make check` passes
