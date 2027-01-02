# How it is built

`npm run build` puts the parts named in `src/page.html` together into one `index.html`, without `import` lines and the word `export`. The page loads three.js from the folder above. All names share one scope, and the build fails if two parts use the same one.

## The parts

| File | What it does |
| --- | --- |
| `src/rules.js` | The rules of chess, from Omarchy's game Checkmate (MIT) |
| `src/match.js` | A game: moves, undo, clock, saving, how it ends |
| `src/mind.js` | The computer player, with its own faster board, search, levels and opening book |
| `src/walk.js` | The way from square to square round the other pieces |
| `src/poses.js`, `pose-tables.js` | How a body gets from one pose to the next, and the poses |
| `src/scenes.js` | The thirty fights, as data and functions of time |
| `src/cast.js` | Builds every person from simple shapes |
| `src/stage.js` | The board, walking, fighting and the camera |
| `src/table.js` | The table, the worker that thinks, and the screens, shared by the board games |
| `src/game.js` | Choosing moves, the computer's turn and what the page says |
| `src/words.js`, `src/page.html` | The texts, and the page |

`rules.js`, `match.js`, `mind.js`, `walk.js`, `poses.js` and `scenes.js` do not touch the page. The computer thinks in a Web Worker built from the text of the rules and the mind, so both must stay self-contained.

## The shared frame

`src/shared/` holds what the Game Vibes games by this author have in common.

| File | What it does |
| --- | --- |
| `kit.js` | What can be tested without a page: picking the language, joining sentences, colour contrast, the log book, lowering sharpness on a slow computer, lines for a screen reader, the gamepad |
| `binds.js` | Changing keys and gamepad buttons |
| `base.js` | The 3D renderer and camera, theme colours, saves, language, keys, gamepad, pointer and sound |
| `aid.js` | Options, the controls screen, screen readers, and what happens when something breaks |
| `effects.js` | Glow, music and slow motion |
| `loop.js` | Screens, rounds and the loop: keys, then the game's steps, then the picture |
| `log.js`, `words.js` | The log, and the texts every game shares |

## State and saves

A game is one object: position, moves, clock times and captured pieces. A move is a number.

Saves are in the browser's storage under `omarchy-game:loaf-and-ledger:`. `state` holds the settings of the game and its list of moves. It is played through again when read, and dropped if a move is not legal. `options` holds players, level, side, clock, signs, coordinates and fights. `tally` holds results per level. The shared frame keeps language, comfort, sound, keys and a log.

## The camera

Before a fight `setTheScene` in `src/stage.js` takes every spot the scene will lead the two to, tries 48 places for the camera, and goes to the one with the freest view (`inTheWay` counts the lines of sight that others cut). Who is still in the way sinks into the board. The fight waits for the camera. `finale` shows the end of a game the same way; the page with the result follows after `lastMoment()` seconds.

## Changing a fight

A fight is one `staged(...)` entry in `src/scenes.js`: frames for attacker and victim, things, sound cues, the moment that matters and when the attacker takes the square. Its name needs a caption `f_<name>` in six languages. `src/pose-tables.js` has the poses.

## Tests

- `npm test`: checks that `index.html` is up to date, then unit tests. The rules and the mind's board are held to published counts of positions.
- `npm run coverage`: 100% of lines, branches and functions of the files listed in `package.json`.
- `npm run mutation`: fails if a change goes unnoticed. It leaves out `scenes.js` and `pose-tables.js`. Needs Node 24 or newer.
- `npm run levels 2 3 10`: plays level 2 against level 3, ten pairs of games.
- `npm run browser`: plays in a headless browser, all fights of both armies included. Needs `playwright-cli`.

## Known limits

- The translations were made by an AI and no native speaker has checked them.
- Screen reader support has been checked only by automated tests.
- The levels were measured against each other, not against people.
