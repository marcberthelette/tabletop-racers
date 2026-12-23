---
type: notes
updated: 2026-12-22
---
# Tabletop Racers: UI review and redesign brief

Reviewed 2026-12-22 at commit `be6aad9`.

## How to use this file

Feed this to `/design-epic` as the input for the UI overhaul (already listed in `docs/ideas.md`), then `/design-review` as usual. The bugs in part 1 are small and independent, so they can go straight to issues without waiting for the redesign.

## How it was tested

- A local build and a local server with an in-memory database, in headless Chromium with touch emulation. Nothing was sent to the live game or its leaderboard.
- Three landscape sizes: **small** 568x320, **std** 750x340, **big** 863x360. The bugs in part 1 were measured on all three; most other screens were viewed on small and std only.
- Races were finished by driving with `tests/autopilot.js`.
- **Not tested:** Safari/WebKit (not installed in the test environment), a real phone, notches and safe areas, how driving feels, A to B, spectator screens, map suggestions, live race results, the 8th-race prompt, logging in to an existing account, Opt out, update notice, renamed and unreadable save notices.

---

## Part 1: Bugs (fix first)

### B1. Finish screen: Race again and Menu are pushed off screen (high)
- **Steps:** account with Sync on, finish a race on a track whose board has entries.
- **Seen:** the leaderboard is added inside the finish card and the buttons drop below the visible area. With 2 board rows: partly cut on std, fully hidden on small and big. The card scrolls, but nothing shows that it does.
- **Want:** actions always visible. Pin them to the bottom of the card (or a side column) and let only the results scroll.
- **Test:** with a full board (top 3 plus own row) on all three sizes, `#again` and the Menu button are entirely inside the viewport without scrolling.

### B2. Lobby room: Start and Leave are cut off (high)
- **Steps:** host a lobby and have one player join.
- **Seen:** `#lobby-start` and `#lobby-leave` are cut off at the bottom on small and std. On small, the guest's Ready button is also cut. A lobby holds up to 8, so it gets worse.
- **Want:** fixed action bar; only the member list scrolls. Shrink the big lobby code.
- **Test:** with 8 members on all three sizes, Start/Ready and Leave are fully visible.

### B3. Builder: side column overflows with a saved track (medium)
- **Steps:** save a track in the builder.
- **Seen:** Delete track appears, making 7 stacked 44 px buttons (358 px). On small and std, Menu is clipped at the top and Race at the bottom.
- **Want:** two columns, or move New, Delete and Share into an overflow menu. Keep Race and Menu always visible.
- **Test:** on all three sizes every `.build-side` button is fully inside the viewport, for unsaved and saved tracks.

### B4. Finish screen: race timer overlaps the card (medium)
- **Seen:** the HUD (`0:17.80 Lap 1/1`) stays up and prints over the "Finished" card, worst on small.
- **Want:** hide the HUD on the finish screen (the time is already on the card).

### B5. Account (guest) scrolls on small (low)
- **Seen:** `#account-card` is 302 px of content in 294 px, and the privacy sentence wraps oddly. Spec 07-07 says Account never scrolls on 568x320.

### B6. Settings: the button size preview is mostly hidden (medium)
- **Seen:** the panel covers the preview pads, so changing Button size shows very little of the result.
- **Want:** show the preview in space the panel does not cover, or give button size its own screen.

---

## Part 2: The main problem, space use

The menu is a small card floating over the game. On a 320 to 360 px tall screen:

- The card's margins take space while six things share one bottom row.
- The track, which is what you are choosing, is mostly hidden behind the card.
- Every new feature (Share, Publish, Find, Multiplayer) is another button in that row. With all of them on small, labels wrap to two lines.
- Secondary screens are cards too, so they scroll or clip (Settings, Car, Account, Map, Find).

**Direction: every menu screen is full screen**, with a fixed header (back, title, icons), a content area, and a fixed action bar. No floating cards except short confirmations.

### Proposed main menu (baseline 568x320)

```
+----------------------------------------------------------+
| Tabletop Racers                        [Board][Me][Gear] |  48
+-----------------+----------------------------------------+
| > Short loop    |                                        |
|   Long loop     |        [ track preview, whole          |
|   Egg cup       |          layout, tap to enlarge ]      |
|   Butter dish   |                                        |
|   My: Fizzy ... |  Short loop        Best 0:38.20        |
|   ...           |  Laps [-] 3 [+]   [Edit][Share]        |
+-----------------+----------------------------------------+
| [Find a track] [Multiplayer] [Builder]       [  RACE  ]  |  56
+----------------------------------------------------------+
```

- **Track list with thumbnails** replaces the Track name slider. The slider hides what the choices are; with about 30 tracks it has no ticks and picking one is guesswork.
- Group the list: built-in, mine, unfinished. Show best time on each row.
- **Preview:** the whole layout, drawn from the track's tiles. Tapping it opens a full-screen view with Race and Back, so a player can study a track first.
- **Laps** becomes a stepper (the lobby's Map window already has one).
- Publish, Share and Edit belong to the selected track, so they sit with it.
- Long generated names need two lines or a smaller size; today they cut to "Silly Cocoa ...".

Implementation hints: the builder already draws layouts from tile SVGs (`tileSvg` in `src/render/tiles.js`), which looks reusable for thumbnails without PixiJS. Check the 500 KB budget (333 KB today).

---

## Part 3: Screen by screen

| Screen | Works | Change |
|---|---|---|
| Main menu | Race is clearly the main action and names what it starts | Part 2. "Find a track" looks broken for guests; its reason shows only as tiny text after a tap. Say "Sign in to find tracks" and link to Account |
| Menu, unfinished track | Race is disabled and says why | Offer "Finish in builder" in place of the dead button |
| Countdown, racing | Large buttons, clear start lights, uncluttered | Keep. Check on a real phone whether the camera shows enough of the road ahead |
| Pause | All actions reachable | Three uneven rows. Make Resume large and first; group Restart and Menu |
| Finish | Big time, "New best!" badge, place among opponents | B1, B4. Two columns: result left, board right. Hide "Best lap" and "Best so far" when they equal the time |
| Settings | Segmented switches are clear | Full screen, two columns, no half-cut row. Group as Controls, Race aids, Opponents. Move Opponents and level next to Race, since they are per-race choices |
| Next tile (in Settings) | Live marking | 13 stops is a lot. Try Off / Dim / Tint with one strength |
| What's new | Shows version and whether it is latest | Full screen. Rewrite entries for players ("Lobby after the release" means nothing to them) |
| Leaderboard | Simple, own row highlighted | Full screen, track preview beside the list. Highlighted own row looks like a selection. "Race its ghost" sits disabled until a row is tapped: put a button on each row |
| Account, guest | Explains what an account does | "New" should be "Create account". Shorten the paragraph |
| Account, member | Compact | A three-stop slider for Sync / Pause / Opt out is risky: Opt out deletes server data (it does confirm). Make Sync an on/off switch and Opt out a separate button |
| Car | Best screen today: big preview, clear choices | Full screen so Pattern is not cut on small |
| Log in, New account | Name pickers avoid typing | Full screen, so the phone keyboard does not cover the PIN (check on a real phone) |
| Find a track | Useful row summary | Filters use an unstyled blue slider and a borderless input, unlike the rest of the game. Rows say "Best time" without showing the time: show it. Add thumbnails |
| Multiplayer entry | Simple | One line on how it works; large Create and Join |
| Join | Clear error for a wrong code | Code field has no border and sits off-centre; make it large and centred. Make the whole "Watch only" row the target |
| Lobby room | Code is very readable | B2. Two columns: code and map left, players right |
| Lobby map window | Laps stepper is good | Shows under 3 tracks at a time. Use the same list and preview as the new menu |
| Live race menu | Says the race is still live | Keep |
| Builder | Grid uses the space well; Generate is quick | B3. Icon buttons to widen the grid. Error text is cut with "..." : let it wrap. Label the palette pieces or add first-use hints |
| Save track | No typing, live name preview | Keep |
| Confirmations | Short and clear | Keep as small dialogs |
| Portrait | Says to turn the phone | Keep; hide the menu fully behind it |

---

## Part 4: Layout rules for the redesign

1. Design at **568x320 first**, then let larger screens breathe.
2. Primary actions are always visible without scrolling.
3. At most one scrolling region per screen, and it must look scrollable.
4. Back is top left on every screen. Today it is a red arrow top right, in a different place among the icons on Account.
5. Touch targets at least 44x44 px (existing rule).
6. One style for sliders, inputs and toggles.
7. Respect safe-area insets.

## Part 5: Test checklist to add

- [ ] A layout test visits **every** screen at 568x320, 750x340 and 863x360 and fails if any button, input or select is partly outside the viewport without being in a scroll region.
- [ ] Same test with worst-case data: 50 saved tracks, longest track name, full leaderboard, 8-player lobby, saved track open in the builder, "New version available" showing.
- [ ] Every action bar button is visible without scrolling.
- [ ] Track preview matches the layout that is then raced, for built-in, saved and shared tracks.
- [ ] Keyboard Tab and Enter still work on the new menu.
- [ ] `make check` passes, including `make budget`.
- [ ] Manual, on a real iPhone (Safari) and Android: notch, address bar, keyboard over PIN and code fields, thumb reach, scrolling the track list.

## Part 6: Things the redesign will change on purpose

- Spec 07-07 (sliders, card beside the car, approved picture) and spec 07-01 (menu panel) are superseded. Specs are frozen, so write new ones.
- 25 files in `e2e/` mention the menu. Expect many to need updates, and plan that into the epic's size.
- Update `docs/current/racing.md`, `settings.md`, `server.md` and `builder.md`.

## Decisions for the owner

| Question | Suggested default |
|---|---|
| Track list or swipeable carousel? | List with thumbnails |
| Keep the live table behind the menu? | No; the preview replaces it |
| Do opponents move to the main menu? | Yes, next to Laps |
| Portrait menus, landscape only for racing? | Not in this epic |
| New visual style, or layout only? | Layout first, keep the cream and red look |
