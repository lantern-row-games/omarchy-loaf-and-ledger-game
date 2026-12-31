# Walkthrough

## The rules

The full rules of chess: castling both ways, en passant, promotion to queen, rook, bishop or knight. A game is drawn by stalemate, by the same position three times, by fifty moves without a capture or pawn move, or when too few pieces are left to mate. With a clock, running out of time loses, unless the other side has only a king.

Fights never change a result. Whoever moves, wins.

## Playing

Move the cursor with the arrows or WASD, or point with the mouse. Space picks a piece and then its square. A dot shows where it may go; four corners show whom it may take. `X` puts a piece back or skips a fight. `H` suggests a move. `U` takes back your last move. `G`, pressed twice while paused, gives up. `I` reads out where things stand.

## Options

On the title choose one or two players, the level, your side (`C`) and the clock (`B`: none, 5, 10 or 30 minutes each). `N` starts a new game; Space continues a saved one. In the options, fights can be full, short or none, and you can show chess signs over heads and hide the coordinates.

## The levels

| Level | Looks ahead | Thinking time, at most | Misjudges a move by up to | Opening book |
| --- | --- | --- | --- | --- |
| Gentle | 1 half-move | 0.3 s | 1.6 pawns | no |
| Even | 2 half-moves | 0.5 s | 0.9 pawns | yes |
| Hard | 4 half-moves | 0.9 s | 0.12 pawns | yes |
| Master | as far as time allows | 1.5 s | nothing | yes |

Captures and checks are followed further at every level. The game keeps your wins, losses and draws for each level. A hint is the Master's choice with less time.

In test matches, Even beat Gentle in 39 games of 40, Hard beat Even in all 40, and Master beat Hard in 19 of 20 and drew the other.

## Advice

- Against Gentle, leave nothing hanging and take what it leaves. That is enough.
- Against Even, look one move further than your own: it sees simple threats only.
- Against Hard and Master, castle early and do not open the position round your king.
- Bring knights and bishops out before the queen. A queen out early is chased.
- Ahead in pieces, exchange and push a passed pawn. Behind, keep pieces on and watch for stalemate and repetition.
- The computer knows a few common openings. An odd first move takes it out of them.
- `U` costs nothing. Use it to learn what a move ran into.
