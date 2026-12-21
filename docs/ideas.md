---
type: ideas
updated: 2026-12-21
---
# Ideas

Future features, not yet designed. One line each: the idea, and why it might matter. `/design-epic` with nothing left to design offers these as topics, and at the end of a design asks whether the ideas it touched are fully covered (the line goes) or partially (the line keeps what is left).

- Sound: engine, countdown beeps and the finish, for feel; phones need a tap before sound can play.
- More worlds and cars (car colours and patterns are epic 13): boats in a bath, a pool table, a sandpit; worlds are already data, but saved tracks would need to remember their world; each world brings its own menu panel (a bar of soap, a sandcastle mould: epic 07).
- Computer opponents: cars that drive themselves and race you; the biggest of these, since they must steer, pass and stay fair. First version: basic AI only (one level), no collisions at first, and the player chooses how many opponents to race against.
- Sharing ghosts and multiple ghosts: a player sets a good time and shares it with a friend; opening the link imports the ghost beside the friend's own. Today a race draws one ghost at most (the leaderboard ghost picked on the pause menu, else your own best); this lets several ghosts run at once, so each needs its own colour and visibility, and no two ghosts share one. A ghost section in Settings sets each ghost's colour and visibility and deletes imported ghosts; your own ghost can be hidden but never deleted. Picking one leaderboard ghost already ships (spec 09-04). Through the server (epic 09, owner answer #1).
- A UX pass on racing other players' ghosts: today it happens only through the leaderboard (a ghost picked on the pause menu), and it is not easy to find or follow; it needs its own design.
- New tile kinds: crossings, junctions, wide or chicane pieces, for more varied tracks; the track check must learn paths that cross.
- Surfaces and objects on the track, in a second editing layer: first the tile layer as today, then a layer of "crap" placed on top of the base tiles. Surfaces: honey slows you down, milk or juice makes the car stickier or more slippery, crumbs slow it. Objects: an orange juice cup that cannot be moved, cereal pieces that are pushed away when touched and slow you down a bit. For tracks that need more than steering. The layer gets its own code; a race is on the track code and the layer code together, so the track keeps its code (spec 10-03, owner answer #16).
- Mirrored and reversed tracks as options of one track: race any track forward or backward, and mirrored or not, from the menu; one saved track gives four races (forward, backward, mirrored forward, mirrored backward), with best times and later leaderboard kept per option, so a single update to a track is four races for players and no extra work in the editor. Owner's preference (2026-12-17), which replaces answers #12 and #15 of spec 10-03 (one code and one track per variant) once that spec is changed; until then the spec stands. Good: one entry in search and the menu. Bad: the menu needs a choice of option, and the best-time list shows up to four bests per track.
- Track pictures in the menu: a small drawing of each track's layout beside its name, so choosing is easier.
- Gap to the ghost at each lap: in a multi-lap race, when a lap is completed, show for a moment how many seconds (to a tenth or hundredth) the player is ahead of or behind the ghost, like an F1 timing checkpoint; needs a ghost, so it follows spec 04-01.
- Level-up choices, like Vampire Survivors: you level up and are offered 3 choices that give an ability or level up one you have; maybe tournament style, picking after every race, or after a lap in single player; the what and where need more thought, to explore once the game has more stuff.
- Daily race challenge: a race to beat each day, which could have a limit of tries.
- Collision between racers: an option the player can turn on and off; if collision is on with no other car, no impact will be seen.
- Weapons on cars: the owner plans guns; when designed, revisit the privacy page's line that the game is not aimed at children under 13 (spec 09-01, owner answer #39).
- Waypoint layer: right now every track tile is a waypoint, so players must pass every tile; make waypoints their own layer, on by default for every tile, so the builder can remove some, e.g. the 4 corner waypoints of the 2 loops track, letting players cut a corner to save time; needed anyway for Y tiles and similar.
- Centralized logging, light weight: Prometheus, Loki and Grafana, added beside the Dockerized server (spec 09-03) to see player count, peak players and server errors; unique IPs and client errors still to decide (the no-IP rule in epic 09; a new endpoint).
- Racer line and login on the main menu: a "Racer - Guest" line with a Login button beside the title, so login is not buried in Settings; the owner is not sure about the layout and the flow, to rethink before designing.
- Random track on the menu, back after the menu rework (spec 07-07 removed its stop): one stop that races one of the built-in loops with chance, never the one picked last; the rule `pickTrack` is kept.
- A to B tracks back: switched off in spec 07-07 (not on the menu, hidden in the builder); the code, saved tracks and best times were kept, so it is showing the stop and the builder's choice again and switching their tests back on.
- Best times per player on a shared phone: today the phone keeps one best per track and laps, so a second player who does not beat it sets nothing (spec 07-07 answer #69); keep a best, and a ghost, per account, send each login's own, and decide what a guest's bests are; a spec of its own.
- Clean up old published tracks: a maintenance script the owner runs by hand on the server, with a window to set (such as 12 months with no race), that deletes published tracks nobody races; once deleted, the next player to publish one becomes its author (spec 09-06, owner answer #13).
- Track search: a lens button opens a search screen to find published tracks, by track name (once names are in), by author, by best time, by most played (number of tries), by most played (number of unique players) and by time published; it lists only the newest version of each track (needs the server, epic 09).
- Track versions list: opening a track shows all its versions (for example Nasty Donut and its v2), each with its own best time and counts; older versions are not listed in search (epic 12 keeps them stored).
- Stats per version: each version keeps its own tries, unique players and best time; search sorts by the newest version's numbers; decide whether a track's totals across versions are shown too (needs the server, epic 09).
- Old-version popup: opening a shared link to an older version of a track asks "a newer version of this track is available, race that one instead?"; the race of the old version still records its stats to that version (needs the server and the version in the link, epic 09).
- Renamed tracks stay separate: a track saved under a new name (Big Nasty Donut, from Nasty Donut) is a separate track with no link to the old one; only the name and author tie versions together (epic 12 rule).
- Browsing published tracks: sort by popularity (how many players raced them) by default, and filter by the track's author; needs the server (epic 09); the phone's own saved list stays sorted by name (spec 10-04, owner answer #11).
- Weather, two big kinds: one that affects driving (for example raining) and one that affects the visuals (for example fog and night).
- Snowstorm: weather that is both, affecting driving and the visuals at once.
- Car editor: allow the player to design their own car; a review process would be required before a design can be published.
- A new game name: "Tabletop Racers" fits less well as the game grows toward bath and outdoor racing. Candidates: Splash Racers, Anywhere Racers, Curbside Racers, Ramp Rally, Dash & Splash, Hot Lap Club. "Pocket Racers" is already on Google Play (com.hitica.pocketracers) and has a close US trademark (POCKET RACING, class 28), so avoid it. Before choosing, check each name on Google Play and in the trademark databases, then decide on a trademark filing (about $350 per class in the US). A rename touches the domain, the package and env names, the storage prefix (needs a migration), and the repo name, so it is an owner decision.

## Flaky tests to watch

Not bugs yet: the browser tests run on phone emulators on cloud machines we do not control, so a test that fails once and passes on retry or the next run is noted here. Open a bug only if one comes back often. Seen 2026-12-18:

- `e2e/menu-panel.spec.js`: "the fade still plays when a slow frame holds the page up before the panel is drawn" (Android, failed once, passed on the next run).
- `e2e/start-lights.spec.js`: "lights: a pause freezes them, and Restart starts over from none lit" (iPhone, flaky on retry).
- `e2e/pause.spec.js`: "Restart asks: Cancel changes nothing and counts no try, Restart starts the race and counts one" (iPhone, failed twice, then fixed: it read the paused timer before the screen refreshed).

## Priority scores

Scored by the owner's son, 2026-12-18 (out of 10). Highest first; ties keep the order they were given.

| # | Idea | Score |
|---|------|-------|
| 1 | Multiplayer | 10 |
| 2 | Drift boost | 9 |
| 3 | All the online tracks & search | 8 |
| 4 | New tile kinds | 8 |
| 5 | CPU (computer opponents) | 7 |
| 6 | Tile surface stuff | 7 |
| 7 | Collision | 6 |
| 8 | Gap to the ghost at each lap | 6 |
| 9 | Weather | 6 |
| 10 | Waypoint layer | 6 |
| 11 | Rank track menu | 5 |
| 12 | Sound stuff | 4 |
| 13 | More worlds | 4 |
| 14 | Menu | 3 |
| 15 | Car editor | 3 |
| 16 | Mirror/reverse | 3 |
- Overwrite only your own tracks: once saved tracks follow an account across devices, only the track's author may replace it, and another player's copy offers Save as new track only (spec 12-01, replaced by 10-04, did not build it).
- Merged tracks keep the name of the one saved first (spec 10-03): let the player choose which name a merge keeps, or keep both.
