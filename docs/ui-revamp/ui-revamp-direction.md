---
type: notes
updated: 2026-12-22
---
# UI revamp: the owner's direction

What the owner said while looking at the mockups. It replaces [[ui-revamp-brief]] where they differ. Input for the epic 19 design.

## Words (use these in specs, talk and anything players read)
- **Main menu:** the first screen. It has three sections: **Race**, **Multiplayer**, **Track Builder**.
- **Race:** single player, also called offline play.
- **Multiplayer:** also called online play.
- **Track Builder:** also called the builder or the editor.
- **Global menus:** Account and Settings, reachable from the main menu. They belong to no section.
- **Sub menu:** the screens and options that belong to one section.
- **Notifications:** what the main menu's Race area tells the player.

## Structure
- Each section has its own screens and options.
- The Leaderboard belongs to Race only: not on the main menu, in Multiplayer or in the Track Builder.
- Edit and Share belong to the Track Builder, not to the Race screen.
- The Race screen keeps the track, both times and its options on the left and the drawing on the right. Track options (laps; later mirror, reverse, weather) are on that left side.
- Opponents and ghost are not track options: their own menu. "Rivals" is not the word for it.
- Changing track is a separate picker. Online tracks show no best times there, to avoid API calls.
- Multiplayer: the leader's track on top, players' suggestions below, each with its laps.
- The main menu's big Race button is good, and its area is used for notifications. The main menu needs more work.
