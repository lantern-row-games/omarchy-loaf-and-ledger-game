# For agents (and people) who change this game

- `npm run tidy` after editing: one statement on each line. It proves that the program stays the same.
- `npm run build` after every change in `src/`. Never edit `index.html`.
- Before a push: `npm test` and `npm run coverage`. After a change to the rules or their tests also `npm run mutation -- --changed`, and commit `mutation-results.json` with it: GitHub refuses a push whose results don't belong to the code. After a change to the page also `npm run browser`. GitHub runs the tests, coverage and browser checks on every push, and the mutation tests on pull requests.
- Rules (everything under coverage in `package.json`) stay at 100% coverage. They touch no page.
- Every text exists in six languages (`src/words.js` and `src/shared/words.js`): en, pt, es, fr, de, zh. The tests compare keys and gaps.
- All parts share one scope in the built page, so a top-level name may be used only once. The build fails otherwise.
- `src/shared/` is the frame that the Game Vibes games by this author share. Don't change it for one game alone.
- `rules.js` and `mind.js` are sent to a worker as text: keep `chessRules` and `chessMind` self-contained.
- Fights never change a result. The harm in them is cartoon harm.
- Where things are: [docs/TECHNICAL.md](docs/TECHNICAL.md). The story: [docs/STORY.md](docs/STORY.md). How to play it through: [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md).
