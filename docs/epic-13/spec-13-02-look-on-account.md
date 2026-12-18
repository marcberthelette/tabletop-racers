---
type: spec
status: Complete
epic: "13"
updated: 2026-12-18
---
# Spec 13-02: look on the account

**Status:** Complete — 2026-12-18
**Epic:** [[epic-13]]
**Deliverable:** the look kept with the account: a `look` column on `players` and `PUT /players/{id}/look` in `server/`, and the phone sending it in `src/sync.js`.
**Pass:** first: it builds the account's look, which is not shipped; it uses the server of [[server]]. `guarded`: it adds to the server's API contract.

## Outcome
A player logged in to an account sees the same car on every phone they log in on: the look chosen on the Car screen ([[spec-13-03-car-screen]], on the look of [[spec-13-01-car-look]]) is kept with the account. Someone not logged in can still change it, and it stays on their phone only.

## Out of scope
- Other players seeing the look (owner answer #4): no board, ghost or run carries it.
- Sync's switch and Pause: the look is not a time and is not on a board.
- Looks for a guest on the server.

## Contract
**Provides:** `PUT /players/{id}/look` with the player's token (the same look again answers 200 and changes nothing), a login that answers the stored look, and a first look that a new claim may carry. The look is in no board or ghost answer and never in the log.

**Needs:** [[spec-13-01-car-look]] for the three words and the lists the server validates against, and [[spec-09-01-server]] for the account. Written after the build, from the code as shipped.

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
- Last write wins: the look is the last one the server receives; a phone that comes back online late can replace a look set on another phone, accepted since a look is cosmetic.
- The look write counts under the existing per-player and per-address limits; a PUT with the same look answers 200 and changes nothing, so a retry, a double tap or a replayed owed send leaves one value.
- Two phones logging in to an account with no look at once both upload and the later wins; the phone then reads the account's look back.
- The token must belong to the `<id>` in the path; another player's or a logged-out token gets 401. Order of answers: token (401), unknown player (404), bad words (400); a refusal never echoes the body.
- The server stores the three known words in a fixed order and ignores extra fields; a stored look that no longer validates reads as none.
- The database format goes from 6 to 7 with the `look` column added at start in one transaction, held by a migration test that starts from a format 6 database.
- The 12-month cleanup and Opt out remove the look with the player row; the log shows the route as `/players/:id/look` and the status, never the look.
- The wait before a send is 700 ms after the last tap on the Car screen; a send owed is a `lookOwed` flag in the account entry on the phone, so it survives a reload; a refusal (400) is dropped, not retried, and a send is cleared only if the look is still the one sent.
- A claim for an ID that exists (sent again after a lost reply) may carry a `look`: it is checked (400 if bad) and not used, so it never replaces the look held.
- The server answers the look it keeps (200 with the three words), and a login answers `look` only when the account has one.
- A phone that does not send a look leaves the account's look as it is; `RULES_VERSION` does not change. A logged-out phone is a guest: it keeps its look and sends nothing.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Where is the look kept? | At the account level on the server; someone not logged in keeps it on the phone only ([[epic-13]], answer 2). |
| 2 | Who sees it? | Only the player; nothing public carries it (answer 4). |

Review round 1 (2026-12-18): nothing open.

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
- [x] each scenario passes as a test, written first (server tests; Playwright against the local server)
- [x] `docs/current/server.md` and the privacy page describe the look
- [x] the pull request is labelled `guarded`
- [x] `make check` passes
