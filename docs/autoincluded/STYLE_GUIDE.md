---
type: standard
updated: 2026-12-29
---
# Screen and Touch Guide

> Rules for how the game looks and feels on a phone. Auto-included when working on `src/render/` and `src/input/`.

## Status: Starting point. Edit as the game grows.

## 1. Screen
- Landscape only, locked (owner answer #2 in `docs/epic-02/epic-02.md`). In portrait the game pauses and shows "Turn your phone". Turning back, or coming back to a hidden tab, never resumes by itself: the game stays paused until the player taps to go on.
- While driving, the view fills the whole screen with no letterbox: about three and a half tiles high, and the width follows the phone (owner answer #1 in `docs/epic-02/spec-02-02-drive.md`, four tiles until #482). Nothing is ever stretched.
- Respect the notch and home bar: keep controls inside `env(safe-area-inset-*)`.
- Page never scrolls, zooms or pull-to-refreshes during play.

## 2. Touch
- Touch targets are at least 44 by 44 CSS pixels. One exception: the builder's grid cells may shrink to about 40 on small phones, and smaller on very short screens, so the whole grid stays visible ([[spec-02-04-builder]]); on a Large table they are at least 20 on a 568 by 320 screen ([[spec-34-05-manual-builder]]).
- The game reacts on `pointerdown`, not after the finger lifts. One exception: in the builder a tap turns a tile on release, so a drag never turns it; the tile still lights up on `pointerdown` ([[spec-02-04-builder]]).
- No feature needs hover, a keyboard or a right click.

## 3. Feel
- 60 frames per second on a mid-range phone; the game pauses when the tab is hidden.
- Feedback within one frame of a touch.

## 4. Colour
- Define colours once, in `src/render/`. Keep enough contrast to read outdoors.
