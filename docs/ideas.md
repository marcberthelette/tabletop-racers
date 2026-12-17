---
type: ideas
updated: 2026-12-17
---
# Ideas

Future features, not yet designed. One line each: the idea, and why it might matter. `/design-spec` with nothing left to design offers these as topics, and at the end of a design asks whether the ideas it touched are fully covered (the line goes) or partially (the line keeps what is left).

- Sound: engine, countdown beeps and the finish, for feel; phones need a tap before sound can play.
- More worlds and cars: boats in a bath, a pool table, a sandpit; worlds are already data, but saved tracks would need to remember their world; each world brings its own menu panel (a bar of soap, a sandcastle mould: epic 07).
- Computer opponents: cars that drive themselves and race you; the biggest of these, since they must steer, pass and stay fair. First version: basic AI only (one level), no collisions at first, and the player chooses how many opponents to race against.
- Sharing tracks and ghosts: through the server (epic 09); also a backup against the browser clearing saved tracks (spec 02-04, owner answer #10). A player builds a track, sets a good time and shares it with a friend; opening the link imports the track if the friend does not have it, and imports the ghost too, as an extra ghost beside the friend's own. Each imported ghost gets its own colour, so no two ghosts share one. A ghost section in Settings sets each ghost's colour and visibility and deletes imported ghosts; your own ghost can be hidden but never deleted. Shared through the server, the middle man for everything between players (epic 09, owner answer #1).
- New tile kinds: crossings, junctions, wide or chicane pieces, for more varied tracks; the track check must learn paths that cross.
- Surfaces and objects on the track, in a second editing layer: first the tile layer as today, then a layer of "crap" placed on top of the base tiles. Surfaces: honey slows you down, milk or juice makes the car stickier or more slippery, crumbs slow it. Objects: an orange juice cup that cannot be moved, cereal pieces that are pushed away when touched and slow you down a bit. For tracks that need more than steering. The layer gets its own code; a race is on the track code and the layer code together, so the track keeps its code (spec 10-03, owner answer #16).
- Mirrored and reversed tracks: race any track mirrored or the other way round, for more tracks from the same tiles; one layout gives four tracks (forward, backward, mirrored forward, mirrored backward), each its own code, best times and later leaderboard (spec 10-03); the menu offers Backward and Mirrored for the chosen track, nothing is created at Save.
- Leaderboards for saved tracks, once tracks are shared; and the warning at the first flag and the block after 3 for flagged runs (spec 09-02 only logs them).
- Drift boost: a short burst of speed after a long drift, so drifting becomes a skill (epic 06 has no reward).
- Track pictures in the menu: a small drawing of each track's layout beside its name, so choosing is easier.
- F1 start lights: replace the 3, 2, 1 countdown with five red lights at the top centre that light up one by one and go out for "Go"; when designed, the look is approved as a picture in the spec, so the build is not `guarded` (as spec 07-04).
- Finish celebration: confetti or similar when a race ends, and a bigger, nicer one when a best time is beaten; the owner is open to suggestions for the look (approve it as a picture in the spec).
- Gap to the ghost at each lap: in a multi-lap race, when a lap is completed, show for a moment how many seconds (to a tenth or hundredth) the player is ahead of or behind the ghost, like an F1 timing checkpoint; needs a ghost, so it follows spec 04-01.
- Table edge and floor art: the kitchen table has no visible edge, so the car just falls; draw a table edge and richer kitchen-floor art below it (today the floor is a plain dark tile pattern); approve the look as a picture in the spec.
- Level-up choices, like Vampire Survivors: you level up and are offered 3 choices that give an ability or level up one you have; maybe tournament style, picking after every race, or after a lap in single player; the what and where need more thought, to explore once the game has more stuff.
- Short share links and shared ghosts kept on the server, so a ghost never has to fit in a link (epic 09, sharing spec).
- Daily race challenge: a race to beat each day, which could have a limit of tries.
- Multiplayer: players compete on the same track; peer to peer, updating each other's location, or centralized with the servers is to be researched and determined; comes after collision is in the game.
- Collision between racers: an option the player can turn on and off; if collision is on with no other car, no impact will be seen.
- Which name a merged track keeps: when spec 10-03 merges saved tracks of the same layout, the one saved first keeps its name; revisit (the one with the best time, or asking the player).
- Track names from lists (spec 10-04, after 10-03; owner answers 2026-12-15): like racer names (spec 09-01), a name is picked with drop-down boxes, never typed: a noun from the world's list (the "ruleset" is the world: kitchen things on the breakfast table) plus 1 to 3 words from prefix and postfix lists, such as "Sticky Toast Run"; no rude name can reach the server. Saved tracks with a typed name become drafts: they cannot be raced until the player edits them and picks a name.
- Weapons on cars: the owner plans guns; when designed, revisit the privacy page's line that the game is not aimed at children under 13 (spec 09-01, owner answer #39).
- Waypoint layer: right now every track tile is a waypoint, so players must pass every tile; make waypoints their own layer, on by default for every tile, so the builder can remove some, e.g. the 4 corner waypoints of the 2 loops track, letting players cut a corner to save time; needed anyway for Y tiles and similar.
- Centralized logging, light weight: Prometheus, Loki and Grafana, added beside the Dockerized server (spec 09-03) to see player count, peak players and server errors; unique IPs and client errors still to decide (the no-IP rule in epic 09; a new endpoint).
- Racer line and login on the main menu: a "Racer - Guest" line with a Login button beside the title, so login is not buried in Settings; the owner is not sure about the layout and the flow, to rethink before designing.
- Random track on the menu, back after the menu rework (spec 07-07 removed its stop): one stop that races one of the built-in loops with chance, never the one picked last; the rule `pickTrack` is kept.
- Rename a logged-in player: change the racer name from the Account screen (spec 07-07 has none), asking the server first and leaving the old name when the new one is taken.
- A to B tracks back: switched off in spec 07-07 (not on the menu, hidden in the builder); the code, saved tracks and best times were kept, so it is showing the stop and the builder's choice again and switching their tests back on.
- Best times per player on a shared phone: today the phone keeps one best per track and laps, so a second player who does not beat it sets nothing (spec 07-07 answer #69); keep a best, and a ghost, per account, send each login's own, and decide what a guest's bests are; a spec of its own.
