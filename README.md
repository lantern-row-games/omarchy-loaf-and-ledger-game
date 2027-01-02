# Loaf and Ledger

Chess for [Omarchy](https://omarchy.org) Game Vibes in which the pieces settle every capture in person.

![A fight in the middle of a game](screenshot.png)

The town of Upper Crust bakes. The Office of Everything counts, and has put a tax on crumbs. The bakers (the Loaf) are pale and round, the bookkeepers (the Ledger) dark and square, and each stands on a stand of the same shape, so that they can be told apart without colour.

- Everyone walks to their square, round the others. Each of the 30 pairings of attacker and victim has a fight of its own, 3 to 6 seconds long. Skip one with Space or X, or choose short fights or none in the options.
- The full rules of chess, with castling, en passant, promotion, and draws by stalemate, repetition, fifty moves or too few pieces.
- Four levels. The computer thinks in the background. In matches, Even beat Gentle in 39 games of 40, Hard beat Even in all 40, and Master beat Hard in 19 of 20 and drew the other.
- Two players at one computer, hints, undo, a clock if you want one, and a saved game that waits for you.

The [story](docs/STORY.md) and the [walkthrough](docs/WALKTHROUGH.md) give everything away. [TECHNICAL.md](docs/TECHNICAL.md) says how it is built.

**[Play in the browser](https://lantern-row-games.github.io/loaf-and-ledger/)**, with nothing to install. It needs a keyboard, a mouse or a gamepad.

## Install

```bash
omarchy games vibes install https://github.com/lantern-row-games/omarchy-loaf-and-ledger-game.git
```

It then appears in Game Vibes as **Loaf and Ledger**. To remove it: `omarchy games vibes remove loaf-and-ledger`.

## Play

| Key | What it does |
| --- | --- |
| Arrows or WASD | Move the cursor |
| Space | Pick a piece, then where it goes; skip a fight |
| X | Put the piece back; skip a fight |
| H | Suggest a move |
| U | Take back your last move |
| C, B | On the title: your side, and the clock |
| N | Start a new game, on the title and at the end |
| G | Give up, when paused. Press it twice |
| I | Read out where things stand |
| O | Options, when paused or on the title |
| Esc or P | Pause, resume, or go back to the list |
| M | Sound on or off. The volumes are in the options |

Every key and every gamepad button can be changed, in the options (`O`) under Controls: two keys and one button for each action. If something else already had the key, the two swap. Button names follow the gamepad: PlayStation, Xbox, Nintendo, or numbers for any other. `Esc` always pauses.

With a gamepad, the stick or the cross stands for the arrows. A picks and moves, B lets go, X suggests, Y takes back, the left trigger reads out, Start pauses. On the title, pause, end and options screens the stick or the cross goes from button to button, A presses and B goes back.

One HTML file drawn with three.js, with nothing to download. It follows your Omarchy theme.

## For everyone

- English, Portuguese, Spanish, French, German and Simplified Chinese. It follows your system, or choose in the options. The translations were made by an AI and no native speaker has checked them yet, so corrections are welcome.
- Playable by keyboard alone, with a gamepad, or with a mouse. The board, the moves, the fights and the results are also there for screen readers, though this has been checked only by automated tests so far.
- With less movement, the camera never glides (only at the end it shows the beaten king from near), nothing shakes, and fights are short unless you choose otherwise. It is the default if your system asks for it.
- The options can put the usual chess signs over everyone's head, and hide the coordinates.
- If something goes wrong, the options have a log to look at or save. It stays on your computer, and leaves out file paths.

## Working on it

Change the parts in `src/`, then run `npm run build` to put them together into `index.html`. There is nothing to install.

- `npm test` runs the unit tests and checks that `index.html` is up to date. The rules are held to published counts of positions from six positions, and so is the faster board the computer player uses.
- `npm run coverage` holds the rules, the computer player, the game, the walking and the fights to 100% coverage.
- `npm run mutation` changes the code in small ways and expects a test to notice each one; it leaves out `src/scenes.js` and `src/pose-tables.js`, choreography and poses that only an eye can judge.
- `npm run levels 2 3 10` plays level 2 against level 3, ten pairs of games.
- `npm run browser` plays the game in a headless browser, all 30 fights for both armies included.
- The fights are data, in `src/scenes.js`: who stands how, when, with the poses in `src/pose-tables.js`. `src/cast.js` builds the people, `src/stage.js` moves them. All texts are in `src/words.js`.

## Notes

It makes no network requests. Built with Claude Code.

The rules of chess in `src/rules.js` come from Checkmate, the chess game that is part of Omarchy: Copyright (c) David Heinemeier Hansson, MIT licence.

Help is welcome, also without writing code: see [CONTRIBUTING.md](CONTRIBUTING.md).

Licensed under the [MIT licence](LICENSE). The rules of chess, and the frame around the game (menus, input, loop), which grew out of Omarchy's game template, are also under the MIT licence, with their own notice in `LICENSE-omarchy`.
