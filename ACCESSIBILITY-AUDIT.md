# Accessibility audit: Loaf and Ledger

This is a job for a person. You do not need to know the game, chess beyond the basic moves, or the code. Work through the steps, tick the list at the end, and write what you find into this file.

## The game

Chess, where the pieces are little people. The bakers (**The Loaf**, pale and round, moving first) play the bookkeepers (**The Ledger**, dark and square). Pieces walk to their squares, and every capture is a short cartoon fight with a caption. The full rules of chess apply, including castling, en passant, promotion and draws. You play the computer on one of four levels (Gentle, Even, Hard, Master), or two people share the computer. A clock of 5, 10 or 30 minutes is optional.

## Install and start

You already have the game in Game Vibes. Start it from the app launcher (Game Vibes) or with `omarchy games vibes launch loaf-and-ledger`. It saves your match as you play.

- **Options:** press **O** on the title, pause or end screen. **Language**, **Movement** (As the system says, Less, Full), **Glow** (On, Off; dark themes only), **Sound**, **Fights** (Full, Short, None), **Signs over heads** (Off, On: the usual chess signs), **Coordinates** (Off, On), **Log**. **Esc** goes back. Changing the language reloads the game.
- **Log:** Options, then **Log**, then **Show** or **Save as a file** (saves `loaf-and-ledger-log.txt`, normally in Downloads).
- If a letter key opens something belonging to Game Vibes itself, the keyboard is not inside the game. Note it, then click once in the game.

| Key | Does |
| --- | --- |
| 1, 2 (title) | Against the computer; two players |
| ← → , C, B (title) | Level; your side; the clock |
| Space / Enter | Begin or continue; pick a piece, then where it goes |
| N | Title: new game as chosen instead of the saved one |
| Arrows / WASD | Move the cursor; in promotion, ← → choose |
| X / Backspace | Put the piece back |
| Space or X | Skip a fight |
| H, U, I | Suggest a move; take back; read out where things stand |
| Esc / P | Pause |
| G | Give up, while paused. Asks for a second press |
| M, ?, Q | Sound; help; back to Game Vibes while paused |

Gamepad (Xbox names): stick or cross = cursor, A = pick and move, B = put back, X = hint, Y = take back, left trigger = read out, Back/Select = help, Start = pause. On the title, pause, end and options screens the stick or cross goes from button to button, A presses and B goes back.

## What to test with

- **Screen reader:** Orca. Install with `omarchy pkg add orca`. Close all Chromium windows, then `chromium --force-renderer-accessibility --app="$(omarchy games vibes launch --url loaf-and-ledger)"` and run `orca`. **Orca+A** (Orca key: Insert, or Caps Lock in the laptop layout) switches browse and focus mode.
- **Keyboard only.**
- **A physical gamepad.** Write down its model.
- **200% zoom:** Ctrl and +.
- **Reduced motion:** Options, Movement, Less; also "As the system says" with Chromium started with `--force-prefers-reduced-motion`.
- **Themes:** dark (`omarchy theme set "Tokyo Night"`), light (`"Catppuccin Latte"`), near-monochrome (`"Vantablack"`, `"White"`). Close and reopen the game after each change. Set your own theme back afterwards.

## Steps

**1. Screen reader: title, help, options**
- **Do:** Open with Orca. Tab through. Press 2, 1, ← →, C, B. Press ?, read it, press a key. Press O, visit every button, press Esc.
- **Expect:** A dialog "Loaf and Ledger" is announced and the goal can be read. Players, level, side and clock buttons say their label and whether pressed. A choice made with a key is spoken, with what the level means ("Takes what is offered and misjudges the rest"). Both rules in help can be read.

**2. Screen reader: the board**
- **Do:** Start a game. Tab to the group named "Board". Use the arrows.
- **Expect:** "Your move, The Loaf" is spoken. Each square says its name and what stands on it ("e2, pawn, The Loaf, can move", "e4, empty"). Focus follows the arrows. Note how far Orca can browse the 64 squares without the arrows.

**3. Screen reader: moving**
- **Do:** Pick the pawn on e2 and move it to e4. Then pick a piece that cannot move (the rook on a1). Press H, then I.
- **Expect:** Picking says the piece and how many places it can go; squares then say "chosen", "can go here" or "can be taken". Each move is spoken ("The Loaf: pawn e2 to e4"), then the computer's. The rook says "That piece can’t move". H speaks a suggested move. I speaks whose turn, check, the last move and where every piece stands. Say whether I is too long to be useful.

**4. Screen reader: captures, check, promotion**
- **Do:** Two players. Make these moves in turn, from square to square: h2-h4, g7-g5, h4-g5, g8-f6, g5-f6, f8-g7, f6-g7, a7-a6, g7-h8.
- **Expect:** Each capture speaks the move and the fight's caption (the first is "Hammered home"). At the last move you are asked "What does the pawn become?"; ← → speak each choice, Space takes it, X cancels.

**5. Screen reader: mate, pause, end**
- **Do:** Two players, new game. Move f2-f3, e7-e5, g2-g4, d8-h4. Then press Space and start again; pause; press G.
- **Expect:** "Checkmate" and the end screen ("THE LEDGER WINS", "The king has nowhere left to go, after 2 moves") are spoken. "PAUSED" is announced, only its buttons reachable. G ends at once with who resigned.

**6. Keyboard only: whole games**
- **Do:** Without the mouse, play a game against Gentle and one with two players: castle, take back with U, skip a fight with X, promote, pause, leave with Esc then Q, come back and press Space.
- **Expect:** Everything works. Cursor, chosen piece and possible squares (dots, and four corners for a capture) are always visible. The saved game is where you left it.

**7. Gamepad only**
- **Do:** As step 6, with only the gamepad, including choosing level, side and clock, opening Options and changing Fights, and giving up from the pause screen.
- **Expect:** All of it works. No physical gamepad has been tried.

**8. Contrast**
- **Do:** In each theme check title, the labels at the top, the tip and buttons at the bottom, the fight caption, coordinates on the board, dots and corners, cursor, last-move marks, check mark, pause and end.
- **Expect:** Text 4.5:1 (large 3:1); pieces, stands, squares and marks needed to play 3:1. Check especially dark pieces on dark squares and pale on pale.

**9. Information by colour alone**
- **Do:** Play in Vantablack and White, from the start and as The Ledger too.
- **Expect:** The two armies are told apart by shape (round or square stand), piece kinds by figure; cursor, chosen, last move and check by shape or place. Try Signs over heads On and say if you needed it.

**10. Flashing, shake and motion**
- **Do:** With Fights Full and Movement Full, watch several captures, including one by a queen or rook. Repeat with Movement Less.
- **Expect:** Nothing flashes more than three times a second. Full: the camera moves in for a fight and may shake. Less: camera stays, no shake, candles and dust still, and fights are short unless you chose otherwise. Note what still moves.

**11. Sound-only cues and time limits**
- **Do:** Mute with M. Try an impossible move. Play with a 5 minute clock; during your turn click another window so both stay on screen, wait, and come back. Let a clock run out.
- **Expect:** Every event is also shown. The fight caption stays long enough to read. Without a clock there is no time limit. **Recently fixed, please check:** with a clock, the game pauses by itself when you turn to another window. Giving up (G, when paused) asks for a second press and says so aloud. Running out ends the game with "... ran out of time".

**12. 200% zoom and small windows**
- **Do:** At 200% zoom, and in a window about 640 × 360, go through all screens, a fight, and a promotion.
- **Expect:** Nothing cut off, overlapped or off screen; the board is whole and squares can be told apart; labels do not cover pieces you need.

**13. Languages**
- **Do:** In Options choose English, Português, Español, Français, Deutsch and 简体中文 in turn; check title, help, a move, a capture, pause and end. Also "Automatic" with Chinese: `LANG=zh_CN.UTF-8 LANGUAGE=zh_CN chromium --lang=zh-CN --app="$(omarchy games vibes launch --url loaf-and-ledger)"`.
- **Expect:** No English left (the title stays), no `{ }`, `undefined` or `NaN`, correct singular and plural, nothing cut off, Chinese characters not boxes, Orca in a fitting voice. A native speaker should judge the chess words and the captions.

## Checklist

- [ ] 1. Title, help, options with screen reader
- [ ] 2. The board with screen reader
- [ ] 3. Moving with screen reader
- [ ] 4. Captures and promotion with screen reader
- [ ] 5. Mate, pause, end with screen reader
- [ ] 6. Whole games, keyboard only
- [ ] 7. Gamepad only
- [ ] 8. Contrast in all themes
- [ ] 9. No information by colour alone
- [ ] 10. Flashing, shake and motion
- [ ] 11. Sound-only cues and time limits
- [ ] 12. 200% zoom and small windows
- [ ] 13. All six languages

## What is already covered, and what is not

**Automated checks** (`npm test`, `npm run browser`): the chess rules are held to published counts; the computer player, saving, clock, walking and fight scenes have unit tests; every language has every text. A headless browser plays and resumes games, plays all 30 fights for both armies, checks spoken choices, that the board exists as buttons and focus follows the arrows, focus on title, options and pause, that Movement Less takes effect, that the log holds no file paths, fit at a small window in six languages, and a pretend gamepad.

**Never tested by a person:** no real screen reader, no physical gamepad, no measurement of contrast or flashing on the drawn board, no native-speaker review (translations were made by AI).

**Known gaps:**
- Fights are described only by their short caption.

## How to report a finding

Write each finding at the end of this file, under "## Findings":

- **Step:** number from above
- **Steps to reproduce:** what you did, starting from opening the game
- **Expected:**
- **Actual:** (name of a screenshot or short recording if it helps)
- **Severity:** *blocker*: someone using that method or setting cannot start, play or finish a game, or flashing could harm someone. *major*: they can play, but miss information needed to play well or need help or a workaround. *minor*: awkward or cosmetic.
- **Setup:** theme, language, zoom, Orca or gamepad model
- **Log:** Options, Log, Save as a file, and keep it with this file. Read it first; it should hold no personal details.

## Findings
