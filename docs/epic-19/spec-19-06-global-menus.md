---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-06: Account and Settings

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the global menus and the screens under them

## Outcome
Account, Settings, Car, Log in, New account and What's new are full screens that fit a small phone.

## Out of scope
New settings, portrait layouts, a new visual style.

## Contract
Needs: the frame of [[spec-19-01-track-picker]]. Takes over nothing new from the server.

## Business rules
- Sync is an on/off switch (on is today's Sync, off is Pause); Opt out is its own button and still asks first.
- Settings keeps Button size, On-screen controls, Other racers' names and Next tile, and its button preview is visible.
- What's new opens from Settings; Account opens from Settings and the main menu, as today.

## Decided by the agent
- Next tile is three choices, Off, Dim and Tint, at one strength of 30% (the 13-stop slider goes, as in the approved mockup). A saved value below zero reads as Dim, above zero as Tint.
- "New" is renamed "Create account".
- Changelog entries keep today's text; rewriting them for players is not part of this.

## Acceptance scenarios
- **Sync switch.** Given Sync on, when switched off, then the state is Pause and nothing is deleted.
- **Opt out.** Given a member, when Opt out is confirmed, then it behaves as today.
- **Fits.** Given 568x320, then Account shows without scrolling and the button preview is visible.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [ ] `docs/current/` says how these screens work now
- [ ] `make check` passes
- [x] The owner has approved a mockup of each screen (2026-12-22)