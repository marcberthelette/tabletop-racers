---
type: spec
status: Specified
epic: "15"
updated: 2026-12-21
---
# Spec 15-05: map suggestions from guests

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped live contract)
**Deliverable:** backend: the lobby rules and the socket for suggestions. Guarded: it changes the live socket contract.

## Outcome
A guest can suggest a map and laps for the lobby. Only the host sees it, and only the host can accept or decline it. The guest learns the result.

## Out of scope
- The screens for the host and the guest ([[spec-15-06-suggestion-screens]]).
- A pop-up, sounds, and a list of suggestions (one at a time).
- Suggestions during the countdown or a race.

## Contract
Client to server (new):
- `suggest` { `track` (a track code, at most 39 characters), `laps` (1 to 5) }: from a member who is not the host, in the room only.
- `accept` { `id` }: from the host only; `id` is that of the `suggestion` it answers.
- `decline` { `id` }: from the host only; the same.

Server to the suggesting member only (new):
- `suggested` { `result`: `"pending"`, `"accepted"`, `"declined"` or `"replaced"` }.

Server to the host only (new):
- `suggestion` { `id`, `name`, `track`, `laps` }: a suggestion is pending; `id` is a whole number, new for every suggestion in the lobby; `name` is the suggester's racer name.
- `suggestion` { `id`: null, `name`: null, `track`: null, `laps`: null }: no suggestion is pending.

Existing messages are unchanged. `state` does not carry suggestions. `PROTOCOL` stays `1`.

Ignored (no reply, nothing changes): `suggest` from the host, outside the room, or with a track that fails the track check or laps outside 1 to 5; `accept` or `decline` from anyone but the host, with nothing pending, or with an `id` that is not the pending one; a `suggest` less than 2 seconds after the same member's last one that was taken.

- **Needs:** [[spec-14-01-lobby-rules]] (members, the track check of the `track` message (`readTrack` with laps mode; `readCode` alone also accepts A-to-B codes), the `track` message's rules) and [[spec-14-02-lobby-server]].

## Business rules
- A lobby has at most one pending suggestion.
- A new `suggest` replaces the pending one: its sender gets `pending`; the replaced sender gets `replaced`; the host gets the new `suggestion`.
- `accept`: the lobby takes the suggestion's track and laps, as the `track` message does (clears everyone's ready, `state` to all); the suggester gets `accepted`; the host gets the clear message.
- `decline`: the suggester gets `declined`; the host gets the clear message.
- A host's own `track` message does not clear a pending suggestion.
- The suggestion ends, with the clear message to the host, when the suggester leaves, the lobby closes, or the race starts. The suggester gets no further message in those cases.
- Each message reaches only the member it is for.
- A member's `suggest` is taken at most once every 2 seconds; extra ones are ignored. The other limits and timers are unchanged.
- When the host leaves, the pending suggestion goes to the new host. If the new host made it, it is dropped and they get the clear message.

## Decided by the agent
- One pending suggestion at a time; a new one replaces the old.
- A host's own track change leaves a pending suggestion in place, so the host can still accept it.
- An invalid suggestion is ignored with no reply, like other ignored messages.
- The suggestion `id` is a counter in the lobby, starting at 1.
- A guest who replaces their own suggestion gets only `pending`, not `replaced`.
- `suggest`, `decline` and ignored messages do not reset the 30-minute room timer; `accept` does, as `track` does.
- "The race starts" means the host's accepted `start`: a cancelled countdown does not bring the suggestion back, and a refused `start` leaves it.
- When the lobby closes, only `closed` is sent, with no separate clear message.
- A suggestion that matches the current map is allowed, and accepting it still clears Ready.
- `suggestion` carries no track name: a guest's own track shows as "Shared track", as in the room.
- Spectators may suggest, as any member who is not the host.
- [[multiplayer]] in `docs/current/` gets the new messages in the same pull request.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | A suggestion is replaced as the host taps Accept. What is answered? | Each suggestion has an `id`; an answer to an old one is ignored. |
| 2 | The host leaves with a suggestion waiting. What happens to it? | It goes to the new host; it is dropped if they made it. |
| 3 | Is there a limit on how often a guest suggests? | Yes: one per 2 seconds. |

## Acceptance scenarios
- **A guest suggests.** Given Ana hosts and Ben is a guest, when Ben sends `suggest` with Nasty Donut v2 and 2 laps, then Ana gets `suggestion` from Ben and Ben gets `suggested` pending.
- **Accept.** Given Ben's suggestion is pending, when Ana sends `accept`, then `state` shows Nasty Donut v2 and 2 laps, ready is cleared for everyone, Ben gets `accepted` and Ana gets the clear message.
- **Decline.** Given Ben's suggestion is pending, when Ana sends `decline`, then Ben gets `declined` and the lobby track is unchanged.
- **Replace.** Given Ben's suggestion is pending, when Cleo sends `suggest`, then Ben gets `replaced`, Cleo gets `pending`, and Ana gets Cleo's suggestion.
- **Guests cannot accept.** Given Ben's suggestion is pending, when Ben sends `accept`, then nothing changes and no reply is sent.
- **The host cannot suggest.** Given Ana is host, when she sends `suggest`, then nothing changes.
- **A bad track is ignored.** Given a `suggest` with a track code that fails the track check, then nothing changes.
- **A leaving suggester clears it.** Given Ben's suggestion is pending, when Ben leaves, then Ana gets the clear message.
- **The race clears it.** Given Ben's suggestion is pending, when the host starts the race, then Ana gets the clear message.
- **A stale answer.** Given Ben's suggestion was replaced by Cleo's, when Ana sends `accept` with the `id` of Ben's, then nothing changes and Cleo's is still pending.
- **The host leaves.** Given Ben's suggestion is pending and Cleo is next in line to host, when Ana leaves, then Cleo gets the `suggestion`; if Ben is next, it is dropped and Ben gets the clear message.
- **Too soon.** Given Ben's `suggest` was just taken, when he sends another within 2 seconds, then nothing changes.

## Definition of done
- [ ] Each scenario passes as a test, written first (`tests/unit/lobby.test.js`, `tests/server/live.test.js`).
- [ ] `make check` passes.
