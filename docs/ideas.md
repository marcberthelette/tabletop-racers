---
type: ideas
updated: 2026-12-31
---
# Ideas

Future features, not yet designed. One line each: the idea, and why it might matter. `/design-epic` with nothing left to design offers these as topics, and at the end of a design asks whether the ideas it touched are fully covered (the line goes) or partially (the line keeps what is left).

- Sound: engine, countdown beeps and the finish, for feel; phones need a tap before sound can play.
- More worlds and cars (car colours and patterns are epic 13): boats in a bath, a pool table, a sandpit. Worlds are data and, since [[epic-35]], their art is a folder of files; left are the new worlds and cars themselves, saved tracks remembering their world, and each world's own menu panel (a bar of soap, a sandcastle mould: epic 07).
- Sharing ghosts and multiple ghosts: a player sets a good time and shares it with a friend; opening the link imports the ghost beside the friend's own. Today a race draws one ghost at most (the leaderboard ghost picked on the pause menu, else your own best); this lets several ghosts run at once, so each needs its own colour and visibility, and no two ghosts share one. A ghost section in Settings sets each ghost's colour and visibility and deletes imported ghosts; your own ghost can be hidden but never deleted. Picking one leaderboard ghost already ships (spec 09-04). Through the server (epic 09, owner answer #1).
- A UX pass on racing other players' ghosts: today it happens only through the leaderboard (a Race ghost button on each row, named in Race against since epic 19), and it may still not be easy to find or follow; it needs its own design.
- New tile kinds: ramp up and ramp down, chicanes and more wide pieces (owner, 2026-12-23; the jump, cross and junctions are designed in [[epic-32]], wide pieces shipped in [[epic-22]] and [[epic-25]]); see Levels, ramps and bridges.
- Mirrored and reversed tracks as options of one track: race any track forward or backward, and mirrored or not, from the menu; one saved track gives four races (forward, backward, mirrored forward, mirrored backward), with best times and later leaderboard kept per option, so a single update to a track is four races for players and no extra work in the editor. Owner's preference (2026-12-17), which replaces answers #12 and #15 of spec 10-03 (one code and one track per variant) once that spec is changed; until then the spec stands. Good: one entry in search and the menu. Bad: the menu needs a choice of option, and the best-time list shows up to four bests per track.
- Gap to the ghost at each lap: in a multi-lap race, when a lap is completed, show for a moment how many seconds (to a tenth or hundredth) the player is ahead of or behind the ghost, like an F1 timing checkpoint; needs a ghost, so it follows spec 04-01.
- Level-up choices, like Vampire Survivors: you level up and are offered 3 choices that give an ability or level up one you have; maybe tournament style, picking after every race, or after a lap in single player; the what and where need more thought, to explore once the game has more stuff.
- Held items: pick up an item and use it when you choose, after the first power up that acts at once ([[epic-28]]).
- Very fast start: a boost off the line as a power up (owner, 2026-12-24).
- White reversing lights: the back lights turn white while the car reverses; too much for now (owner, 2026-12-24, [[epic-29]]).
- Daily race challenge: a race to beat each day, which could have a limit of tries.
- Weapons on cars: the owner plans guns; when designed, revisit the privacy page's line that the game is not aimed at children under 13 (spec 09-01, owner answer #39).
- Centralized logging, light weight: Prometheus, Loki and Grafana, added beside the Dockerized server (spec 09-03) to see player count, peak players and server errors; unique IPs and client errors still to decide (the no-IP rule in epic 09; a new endpoint).
- Racer line on the main menu: a "Racer - Guest" line beside the title, to see at a glance who is logged in; the login itself is behind the Account button in the header (epic 19). The owner was not sure about the layout and the flow.
- Random track on the menu, back after the menu rework (spec 07-07 removed its stop): one stop that races one of the built-in loops with chance, never the one picked last; the rule `pickTrack` is kept.
- A to B tracks back: switched off in spec 07-07 (not on the menu, hidden in the builder); the code, saved tracks and best times were kept, so it is showing the stop and the builder's choice again and switching their tests back on; its start and finish pieces also left the palette ([[epic-25]]), so they would return.
- Best times per player on a shared phone: today the phone keeps one best per track and laps, so a second player who does not beat it sets nothing (spec 07-07 answer #69); keep a best, and a ghost, per account, send each login's own, and decide what a guest's bests are; a spec of its own.
- Clean up old published tracks: a maintenance script the owner runs by hand on the server, with a window to set (such as 12 months with no race), that deletes published tracks nobody races; once deleted, the next player to publish one becomes its author (spec 09-06, owner answer #13).
- More ways to search tracks: the picker's Online tab (epic 19) lists published loops, newest version only (epic 20), most tried first, filtered by laps and author; left are search by track name, by best time, by number of unique players and by time published.
- Track versions list: opening a track shows all its versions (for example Nasty Donut and its v2), each with its own best time and counts; older versions are not listed in search (epic 12 keeps them stored).
- Stats across versions: decide whether a published track's totals across all its versions are shown; each version already has its own (epic 20).
- Old-version popup: opening a shared link to an older version of a track asks "a newer version of this track is available, race that one instead?"; the race of the old version still records its stats to that version (needs the server and the version in the link, epic 09).
- Version numbers: show players which version of a published track they race, such as v2 (epic 20, left for later).
- Weather, two big kinds: one that affects driving (for example raining) and one that affects the visuals (for example fog and night).
- Snowstorm: weather that is both, affecting driving and the visuals at once.
- Car editor: allow the player to design their own car; a review process would be required before a design can be published.
- A new game name: "Tabletop Racers" fits less well as the game grows toward bath and outdoor racing. Web first, on the owner's own DNS; a final name is picked before any app is published. Candidates and the names ruled out are in [[naming]].
- Other platforms: Google Play (wrap the web game, small gap, $25 once), iPhone App Store (native wrapper, $99 a year to publish and to keep it up), Godot (a rebuild in another engine), Nintendo Switch (closed developer program, a full port); Roblox ruled out by the owner. Gaps and costs in [[ports]].
- Qualifying lap for a tournament ([[epic-31]]): what it sets and how often it runs; left out of the first pass (owner, 2026-12-25).
- Notifications in the main menu's Race area: tell player A that player B beat their record on a track; a tap opens that track set up with the new leader's ghost; small arrows step through all the records lost. The daily race challenge could show there too.
- Friends: add and remove friends, and see who has the best time on a track among them (needs the server and holds personal data).
- Challenge someone: a button under More in the Track Builder that publishes the track, creates a multiplayer lobby on it and gives a link that joins that lobby; today publishing needs Sync on and a best time on the track.
- Multiplayer room options: the room will need options of its own (dropped from the room mockup of epic 19 for now). The first, the collision choice, shipped ([[epic-23]]); others are not designed.
- Levels, ramps and bridges (owner, 2026-12-22): a few basic new tiles with height on them while the game stays 2D, ramps up and down and racing under the raised track, as a level system built on the layers of [[epic-21]]; needs more design (see New tile kinds, and the surface layer of [[epic-27]]; the track code, track check, computer cars and ghosts all feel it).
- Overwrite only your own tracks: once saved tracks follow an account across devices, only the track's author may replace it, and another player's copy offers Save as new track only (spec 12-01, replaced by 10-04, did not build it).
- Merged tracks keep the name of the one saved first (spec 10-03): let the player choose which name a merge keeps, or keep both.

- Better art: upgrade the whole asset library of [[epic-35]] with better art, its own epic (owner, 2026-12-30).
- UI assets: driving buttons, icons, start lights, menus and the builder's grid from asset files, its own epic after [[epic-35]] (owner, 2026-12-30).
- The new honey and milk art, and track colours that match, for the other 10 themes, once the owner likes Classic ([[epic-38]]).
- Seasonal leaderboard (owner, 2026-12-31): times are ranked per season and each season starts fresh; [[epic-40]] gives a by-hand reset of everything, which keeps no past season.

## Flaky tests to watch

Not bugs yet: the browser tests run on phone emulators on cloud machines we do not control, so a test that fails once and passes on retry or the next run is noted here. Open a bug only if one comes back often. Seen 2026-12-18:

- `e2e/sync.spec.js`: "New claims the name, turns Sync on, sends the guest's bests…" (Android, seen 2026-12-30 in a cloud container, 2 of 8 runs alone on 613d28b: a late `GET players` and `GET boards` join the calls it expects).
- `e2e/menu-panel.spec.js`: "the fade still plays when a slow frame holds the page up before the panel is drawn" (Android, failed once, passed on the next run).
- `e2e/start-lights.spec.js`: "lights: a pause freezes them, and Restart starts over from none lit" (iPhone, flaky on retry).
- `e2e/pause.spec.js`: "Restart asks: Cancel changes nothing and counts no try, Restart starts the race and counts one" (iPhone, failed twice, then fixed: it read the paused timer before the screen refreshed).
- `e2e/menu-rework.spec.js:276` (Android, seen 2026-12-23, failed once, passed 3 of 3 on rerun): a random free track name, "Stale Salt Route", held the word "Route".
- `e2e/tournament.spec.js`: "on a 568 by 320 phone every choice and button can be reached" (iPhone, seen 2026-12-31, twice passed on retry).
- `e2e/version.spec.js`: "a PC pointer resting on the main menu's ? shows the ref" (Android, seen 2026-12-31, passed on retry).
- `e2e/gate-drawing.spec.js`: "a gate on every seam of a Large track costs at most 5% of the frames" (the owner's box, failed both tries once on 2026-12-31, passed on the next two runs).

## Priority scores

Scored by the owner's son, 2026-12-18 (out of 10). Highest first; ties keep the order they were given. Ideas built since are removed.

| # | Idea | Score |
|---|------|-------|
| 1 | New tile kinds | 8 |
| 2 | Gap to the ghost at each lap | 6 |
| 3 | Weather | 6 |
| 4 | Rank track menu | 5 |
| 5 | Sound stuff | 4 |
| 6 | More worlds | 4 |
| 7 | Menu | 3 |
| 8 | Car editor | 3 |
| 9 | Mirror/reverse | 3 |

Scored by the agent for the ideas the son had not scored, accepted by the owner, 2026-12-24.

| Idea | Score |
|------|-------|
| Tournament | 8 |
| Weapons on cars | 7 |
| Sharing ghosts and multiple ghosts | 7 |
| Levels, ramps and bridges | 7 |
| Level-up choices | 6 |
| Daily race challenge | 6 |
| Challenge someone | 6 |
| A UX pass on racing other players' ghosts | 5 |
| Friends | 5 |
| Notifications | 5 |
| Best times per player on a shared phone | 5 |
| Random track on the menu | 4 |
| A to B tracks back | 4 |
| Multiplayer room options | 4 |
| A new game name | 4 |
| Other platforms | 4 |
| More ways to search tracks | 3 |
| Centralized logging | 3 |
| Overwrite only your own tracks | 3 |
| Track versions list | 2 |
| Old-version popup | 2 |
| Racer line on the main menu | 2 |
| Version numbers | 2 |
| Stats across versions | 1 |
| Merged tracks keep the name of the one saved first | 1 |
| Clean up old published tracks | 1 |
