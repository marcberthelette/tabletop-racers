# Art themes

The art themes of epic 37.

- `src/assets/worlds/<style>/`: the breakfast table in an art style, loaded by the game when picked. The same files as `src/assets/worlds/breakfast/`; its name and colours are in `src/game/worlds.js`.
- `themes/worlds/<style>/layout.json`: a track of the theme's own. The game does not load these yet.
- `src/assets/cars/<style>/`: the same car in an art style, loaded by the game when picked. The files of `src/assets/cars/toy/`, except that one `livery.svg`, tinted with the second colour, replaces the three pattern files.

`tests/unit/themes.test.js` holds what a theme must be to replace today's art.
