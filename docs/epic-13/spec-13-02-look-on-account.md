---
type: spec
status: Specified
epic: "13"
updated: 2026-12-18
---
# Spec 13-02: look on the account

**Status:** Specified — 2026-12-18
**Epic:** [[epic-13]]
**Pass:** first: it builds the account's look, which is not shipped; it uses the server of [[server]]. `guarded`: it adds to the server's API contract.

## Outcome
A player logged in to an account sees the same car on every phone they log in on: the look chosen on the Car screen ([[spec-13-01-car-look]]) is kept with the account. Someone not logged in can still change it, and it stays on their phone only.

## Out of scope
- Other players seeing the look (owner answer #4): no board, ghost or run carries it.
- Sync's switch and Pause: the look is not a time and is not on a board.
- Looks for a guest on the server.

## Business rules
- **Account only:** a look is sent only for a logged-in player (one with a token); a guest's look never leaves the phone.
- **Set:** when a logged-in player changes the look, the phone sends it with the token (`PUT /api/v1/players/<id>/look` with `{ primary, secondary, pattern }`); the server keeps one look per player, the last one set.
- **Read:** the answer to a login carries the account's look, if it has one.
- **Which wins at login:** an account with a look keeps it and the phone takes it; an account with none takes the phone's look (it goes up once). The phone's old look is replaced, not merged.
- **Creating an account** sends the phone's look with it, as the account's first.
- **Opt out and Delete:** Opt out deletes the look with the player; the phone keeps its own look as a guest. Delete my times does not touch it.
- **Validation:** the server accepts only the known words and answers 400 for anything else; without the player's token 401; an unknown player 404. A write is under the server's usual limits and the 256 KB body cap.
- **Not shown:** the look is never in a board, a ghost or a log line.
- **Offline:** a change made when the server does not answer stays on the phone, is marked owed and goes up with the next call to the server, as what is owed does ([[server]]); the game plays fully without the server.
- **Never blocks play:** a failure to send or read the look never stops a race or the menu.

## Decided by the agent
- A column `look` on the `players` table holding the three words as one short JSON text, empty for none; the server is not open to players yet, so the move is mine (agent rules). The server validates against its own copy of the word lists, as it does for names.
- The look is sent when the Car screen's choice changes, with a short wait so quick taps send once, and also at login when the account has none.
- The look is sent whatever Sync is set to, since it is not a time or on a board; it is not sent while logged out.
- A failed send is retried on the next Account screen open or race end, like the owed times.
- No cache or board change: the look is not in any board answer.
- Privacy page: one line, "your car's look is kept with your account"; no new data about the player beyond three words.

## Acceptance scenarios
- **Guest.** Given a guest who picks green, when the phone is online, then no call carries the look.
- **Logged in.** Given a logged-in player, when they pick blue and double, then the server holds blue, the secondary and double for that player.
- **Another phone.** Given an account with a look, when another phone logs in to it, then that phone shows the same car.
- **First account look.** Given a guest with a violet car who creates an account, then the account holds violet.
- **Login to an account with a look.** Given a phone with a green car and an account holding blue, when logged in, then the phone shows the blue car.
- **Login to an account with none.** Given a phone with a green car and an account with no look, when logged in, then the account holds green.
- **Bad words.** Given a call with an unknown colour, then the server answers 400 and keeps the old look.
- **No token.** Given a call with no token or a wrong one, then the server answers 401 and nothing changes.
- **Offline.** Given the server does not answer, when the look changes, then the phone shows it and sends it on the next call that works.
- **Opt out.** Given an account with a look, when the player opts out, then the server holds none for that player and the phone keeps its look.
- **Not public.** Given any board or ghost answer, then it carries no look.

## Definition of done
- [ ] each scenario passes as a test, written first (server tests; Playwright against the local server)
- [ ] `docs/current/server.md` and the privacy page describe the look
- [ ] the pull request is labelled `guarded`
- [ ] `make check` passes
