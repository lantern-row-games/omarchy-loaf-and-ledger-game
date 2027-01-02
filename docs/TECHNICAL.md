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
| `mixer.js` | Volumes, the sound of places and of things that are knocked on. Works without a page |
| `base.js` | The 3D renderer and camera, theme colours, saves, language, keys, gamepad, pointer and sound |
| `aid.js` | Options, the controls screen, screen readers, and what happens when something breaks |
| `effects.js` | Glow, music, surroundings, knocks and slow motion |
| `loop.js` | Screens, rounds and the loop: keys, then the game's steps, then the picture |
| `log.js`, `words.js` | The log, and the texts every game shares |

## Sound

Everything is made by code while it plays. Nothing that matters is told by sound alone.

**The way of a sound.** Each kind (`effects`, `surroundings`, `voices`, `music`) has an input with its own volume. They meet in a compressor, which keeps many sounds at once together. Then comes a curve that leaves everything below 0.8 as it is and bends what is louder, so that nothing passes 1 and crackles. Last comes the volume of everything. At full volume a sound is the same as before there were volumes; `test-browser/7-sound.js` compares the two sample by sample.

**Volumes** are steps from 0 (off) to 5. The gain is (step / 5)², since ears hear that as even. They are saved as `volumes`. `muted` is as it always was.

What a game writes:

| Name | What it does |
| --- | --- |
| `SOUND_KINDS` | The kinds this game has, and the step each starts at: `{ effects: 5, surroundings: 5, music: 5 }`. Only these show in the options. Left out, it is effects and music |
| `SOUND_SAMPLES` | What is played when a volume is changed, by kind. Left out, a sample of the frame's own |
| `sound(…, kind)`, `noise(…, kind)` | As before; the last argument is the kind, effects if left out |
| `speakers(kind, context)` | The node where a game's own audio nodes connect. A second audio context gets volumes and the curve, but no compressor |
| `ambience(name, layers, on)` | The sound of a place. Call it from `draw()`. It goes over when the name changes, and fades with pause, round end, `M` and a hidden window |
| `knockOn(body, { volume, pitch, pan, wait, kind })` | A knock on one of `BODIES` in `mixer.js`, or on a thing described the same way |
| `setMuted(on)`, `setVolume(kind, step)` | For a game with controls of its own |

Here `SOUND_KINDS`, the two places (`BAKERY`, `OFFICE`), the ticks and `endSound` stand in `src/game.js` under "Sound"; `table.js` calls `endSound(result)` when a game ends. The sounds of the fights are `CUES` in `src/stage.js`. Those of a person pass `voices` to `sound` and `noise`.

The surroundings are two places at once, each with its own `createPlaces`, since `ambience` plays one at a time. `loafShare` in `match.js` says how loud each is.

**To judge them:** `npm run build && node measure/page.mjs` makes `sounds.html`, a page with a play button for every sound, its picture and its numbers. `npm run sounds` also prints the numbers, and fails if a sound clips or is silent. The sounds are listed in `measure/list.js`. For another game, copy `measure/` and write its own list. The numbers can't say whether a sound is good: that takes ears.

## State and saves

A game is one object: position, moves, clock times and captured pieces. A move is a number.

Saves are in the browser's storage under `omarchy-game:loaf-and-ledger:`. `state` holds the settings of the game and its list of moves. It is played through again when read, and dropped if a move is not legal. `options` holds players, level, side, clock, signs, coordinates and fights. `tally` holds results per level. The shared frame keeps language, comfort, sound, volumes, keys and a log.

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
