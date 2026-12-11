---
type: standard
updated: 2026-12-11
---
# Screen and Touch Guide

> Rules for how the game looks and feels on a phone. Auto-included when working on `src/render/` and `src/input/`.

## Status: Starting point. Edit as the game grows.

## 1. Screen
- Portrait first. The field keeps its proportions (letterboxed) on any screen and after a turn.
- Respect the notch and home bar: keep controls inside `env(safe-area-inset-*)`.
- Page never scrolls, zooms or pull-to-refreshes during play.

## 2. Touch
- Touch targets are at least 44 by 44 CSS pixels.
- The game reacts on `pointerdown`, not after the finger lifts.
- No feature needs hover, a keyboard or a right click.

## 3. Feel
- 60 frames per second on a mid-range phone; the game pauses when the tab is hidden.
- Feedback within one frame of a touch.

## 4. Colour
- Define colours once, in `src/render/`. Keep enough contrast to read outdoors.
