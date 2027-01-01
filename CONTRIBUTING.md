# Contributing to Loaf and Ledger

Thank you for helping. Loaf and Ledger is free, libre and open-source software under the [MIT licence](LICENSE): you may use it, study it, change it and share it, also in games of your own.

## Ways to help

You don't need to write code.

- **Play it and say what happened.** [Open an issue](https://github.com/lantern-row-games/omarchy-loaf-and-ledger-game/issues/new) with what you did, what you expected and what you saw. Add your browser and system. The options have a log that you can save and attach; read it first, and leave out what you don't want to share.
- **Check the translations.** Portuguese, Spanish, French, German and Simplified Chinese were written by an AI, and no native speaker has checked them. The texts are in `src/words.js`.
- **Try it with assistive technology** (screen reader, one hand, gamepad, large text). The [accessibility issue](https://github.com/lantern-row-games/omarchy-loaf-and-ledger-game/issues/1) lists what a person should try.
- **Suggest an idea.** Open an issue before you start on something large, so that no work is wasted.

## Changing the code

You need [Node.js](https://nodejs.org) 24 or later. The unit tests and the build need nothing else.

```bash
git clone https://github.com/lantern-row-games/omarchy-loaf-and-ledger-game.git loaf-and-ledger
cd loaf-and-ledger
npm test
```

To play your copy, put [three.min.js](https://lantern-row-games.github.io/three.min.js) in the folder above it and open `index.html` in a browser. On [Omarchy](https://omarchy.org), a copy in `~/Games/vibes/loaf-and-ledger` also shows up in Game Vibes, and the file is there already.

1. Make a fork and a branch.
2. Change the files in `src/`. Never edit `index.html`: `npm run build` makes it.
3. Add or change a test for what you did.
4. Run the checks below and open a pull request that says what changes for the player. Small ones are easier to review.

| Command | What it does |
| --- | --- |
| `npm run build` | Puts `src/` together into `index.html` |
| `npm test` | Unit tests, and whether `index.html` is up to date |
| `npm run coverage` | The rules must stay at 100% |
| `npm run browser` | Plays the game in a headless browser. Needs `playwright-cli` |
| `npm run mutation` | Changes the rules in small ways to see whether the tests notice. Slow, and it downloads its tools the first time |
| `npm run tidy` | Lays out the code. It also downloads its tools the first time |
| `npm run levels` | Writes the level files from their descriptions in `scripts/` |

GitHub runs the tests, coverage, browser checks and mutation tests on every pull request, so it's fine if you can't run the slow ones yourself.

## Versions

What a player notices goes under "Next" in `CHANGELOG.md`, in the same change. A maintainer then runs `npm run release -- minor` (or `major`, or `patch`), which tests everything, raises the number in `package.json`, and makes the tag. Game Vibes always installs the newest state of `main`.

## What a change must keep

- **Playable by everyone:** by keyboard alone and with a gamepad. Nothing important is told only by colour or only by sound.
- **Six languages:** a new text needs all six. If you don't speak one, say so in the pull request.
- **No network, no tracking, no accounts.** The game must work from a file, offline.
- **Your own work, or work with a licence that fits MIT.** No pictures, sounds, names or code copied from other games. Say so if an AI helped you.

[AGENTS.md](AGENTS.md) has the short rules for the code, and [docs/TECHNICAL.md](docs/TECHNICAL.md) says where things are. `src/shared/` is the same in all our games, so a change there has to fit every one of them.

By sending a change you agree that it is published under the same MIT licence. Be kind to each other: talk about the work, not the person.
