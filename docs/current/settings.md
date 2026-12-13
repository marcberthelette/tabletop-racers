---
type: current
updated: 2026-12-13
---
# Settings

What the player can change today. The rules: [[spec-03-02-settings]].

- **Where:** a gear (⚙) at the top right of the menu, and a Settings button beside Restart on the pause menu (the builder's test drive included). Settings replaces the screen that opened it (the menu or pause menu is hidden while it shows, and the race may still show behind it); Back returns to that screen; from the pause menu the race stays paused. Esc means Back.
- **Look:** the title and the rows sit in the world's panel over the dimmed screen that opened it (the menu's view or the paused race); Back is the main button, low between the two preview pads, which stay outside the panel and undimmed. On a short phone (such as 640 by 320 with Extra large buttons) the rows scroll inside the panel above the preview, and a row's name takes the full width below 700 pixels.
- **What's new:** a "?" (48 pixels, at the top right of the panel, named "What's new" for screen readers, reached with Tab) opens a panel with the running build's ref and time ("Version a1b2c3d · built 2026-12-13 14:05 UTC"), the live answer and the changelog (see [[hosting]]). The check is one GET of `version.json` on the game's own address, never from a cache, abandoned after 3 seconds; it sends nothing about the player and fills in when it answers, with nothing extra when it fails. A live ref counts only as 7 to 40 hex characters. On a PC, resting the pointer on the "?" shows the ref and the answer as a tooltip. Back and Esc return to Settings.
- **Button size:** Small (52 pixels across), Normal (64, the default), Large (80) or Extra large (96). It applies to the four driving buttons only (the pedals scale with it: gas is 1.25 times wider and 1.55 times taller than the chosen size), set as a CSS custom property on the two pads, so the pause button and the menus never change. A change shows at once, in a preview of the four buttons at the bottom of the screen, and in the race when it resumes.
- **On-screen controls:** Auto (the default: the buttons show on a touch screen, not on a PC, as in [[driving]]), Always, or Never. Whenever the buttons are hidden, for any reason, the countdown shows the keyboard hint. Auto is checked again on resume.
- **Next tile:** Off (the default), 20%, 40% or 60%: how strongly the tile the race is waiting for is tinted yellow ([[racing]]). A change shows at once, from the pause menu too. An entry without it, or with any other value, reads as Off.
- **Kept:** one entry, `tabletop-racers:settings`, `{ v: 1, size, controls, nextTile }`, written through `src/storage.js` on each change from what is saved at that moment, so two open tabs do not undo each other's other setting. An unknown value falls back to its default on its own. When storage is off, full or broken the defaults are used, nothing shows an error, and a choice still applies until the game closes.
- **The preview** at the bottom shows the real button look (see [[driving]]) at the chosen size, lights up under a finger and drives nothing; the room kept for it follows the height of gas.
- **Touch rules:** every size is at least 44 by 44 pixels and the left and right pads never overlap on a phone in landscape. Saved sizes can only be one of the four steps.
- **Held controls** are let go when Settings opens and when it closes, so gas never stays on after resuming. Taps on Settings, the menu and the pause menu are ignored for 300 ms after Settings opens or closes (the driving and pause buttons stay exempt), and Esc and P are ignored for the same time after it closes.
- **Keyboard:** Tab and Enter work its buttons; Enter alone and P do nothing there.
