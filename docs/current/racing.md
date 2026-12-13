---
type: current
updated: 2026-12-13
---
# Racing

What the game does today. The rules: [[spec-02-03-race]].

- The game opens on a menu: three built-in tracks ("Short loop", "Long loop", "A to B"), then the player's saved tracks ([[builder]]), and, for a lap track, 1 to 5 laps (3 at first). Race is one big red "▶ Race" button at the bottom right, the only coloured button on the menu; its second line names what it will start: "Short loop · 3 laps", "A to B", or "Unfinished track" (the button is then disabled and cannot be raced). A long name is cut with "…" on one line, the laps never. Edit, Copy, Delete track and New track are smaller, plain buttons. Taps and Enter are ignored for 300 ms after the menu appears, so a double tap on Menu never starts a race.
- A countdown of 3, 2, 1, Go; the car does not move before Go. The timer counts game steps from Go and shows m:ss.hh at the top centre, with "Lap 2/3" beside it in a lap race.
- A lap, or an A to B run, counts only once every tile of the track has been passed in order. Crossing the line with a tile missed shows "Missed a tile" for 2 seconds and the race goes on.
- On the keyboard: Esc or P pauses a race (during the countdown too) and, on the pause menu, resumes it; Enter on the menu starts the chosen race. Tab reaches the buttons of the menu, the pause menu, the finish screen and the delete question, with a yellow focus ring, and Enter or Space runs the one reached; a button only clicked or tapped does not stop Enter from starting the race, and Enter alone does nothing on the pause and finish screens. The delete question opens with nothing focused, Esc means Cancel, and the menu behind it cannot be reached with Tab. The builder takes no keys yet. Safari on a Mac skips buttons on Tab unless "Press Tab to highlight each item" is on in its settings (unconfirmed for current Safari).
- The pause button, top right, stops the race and offers Resume, Restart, Settings ([[settings]]) and Menu. Turning to portrait or hiding the tab pauses too, and the race waits on the pause menu.
- The finish screen shows the time, the best lap of a lap race, the best so far and "New best!", with Race again and Menu.
- Best times are kept per track (built-in or saved), mode and laps in this browser's storage only, through `src/storage.js`; every key starts with `tabletop-racers:`. A quit or restarted race saves nothing. Storage that is off or broken means no best time.
- The rules are `src/game/race.js` and `src/game/tracks.js`: pure and step by step, so the same controls always give the same time.
- With `?test` in the address, `window.__game` also gives the browser tests the live race and which screen shows.
