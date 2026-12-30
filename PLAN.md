# Loaf and Ledger: the plan

Chess in which the pieces are people. They walk to their squares and settle every capture in person.
The name was looked up on 2026-12-30: no chess product, board game or video game was found under it.

**The quarrel.** The town of Upper Crust bakes. The Office of Everything counts. The Office has put a tax on crumbs. Everyone in it is a grown-up, though it doesn't always show.

| | The Loaf (light, moves first) | The Ledger (dark) |
| --- | --- | --- |
| Shape | Round, puffy, wide: domes, buns, balls | Narrow, square, pointed: folded paper, boxes, spikes |
| Brightness | Pale, on a pale round stand | Dark, on a dark square stand |
| Pawn | Kneader: chef's puff hat, rolling pin. Keen, tired | Junior clerk: flat visor cap, long ruler. Keen, bitter |
| Knight | Delivery rider on a bread hobby-horse, toasting fork | Messenger on a folded-paper hobby-horse, giant pencil |
| Bishop | Taster: split bun mitre, pepper mill. Preaches seasoning | Auditor: split paper mitre, candle-snuffer staff. Preaches receipts |
| Rook | The Oven: a brick oven with arms, legs and a temper | The Cabinet: a filing cabinet with arms, legs and no temper at all |
| Queen | Madame Levain: tiered cake gown, ball crown, whisk | The Comptroller: pleated gown, spiked crown, fountain-pen lance |
| King | King Batard: stout, crown with a cross, baguette. Would rather sit | The Registrar: tall, crown with a cross, rubber stamp. Would rather not sign |

**Captures.** One scene for each pairing, 3 to 6 seconds, with a caption like a silent film card. Victims go out in a puff of flour or a burst of ink and paper. Cartoon harm only.

| Attacker | Pawn | Knight | Bishop | Rook | Queen |
| --- | --- | --- | --- | --- | --- |
| **Pawn** | hammered into the floor like a nail | led by a carrot over a trapdoor | swallowed by his own hat | one brick pulled out, and down it comes | a banana skin; she never looks down |
| **Knight** | trampled, then eaten flat by the horse | a proper joust, and a slow fall | ridden round until he screws himself into the floor | the back-kick, over the horizon | a flower that ticks |
| **Bishop** | snuffed out under a cloche | pepper, and three sneezes | out-preached, asleep on his feet | one long note, and the walls shake to rubble | folded up in her own mirror |
| **Rook** | in at the door, out of the chimney | a sudden fall of masonry | left, right, left, and out | belly to belly | she strikes it, and rings like a bell |
| **Queen** | made into something small and flicked away | jumps through the hoop, and isn't on the other side | a kiss goes to his head; it swells, he floats, pop | something heavy from above | hair-pull hammer throw |
| **King** | "Look over there", and the boot | climbs on; nobody can carry him | squeezed flat, and sprung | wound up with a key and sent home | a waltz, without the last step |

**Other staging.** Castling: king and rook pass and slap hands. En passant: the scene is played on the pawn's own square, then the winner steps on. Promotion: a spin and a change of clothes. Mate: the king drops his weapon and kneels; the winners jump. Stalemate and draws: both sides sit down or nod off.

**How it is built.** `rules.js` is Omarchy's own chess rules (from its game Checkmate, MIT). `match.js` keeps the game, undo, saving, clock and endings. `mind.js` is the computer player, in a worker. `poses.js` and `scenes.js` are data and pure functions of time, so tests can play every scene. `walk.js` finds the way round other pieces. `cast.js` builds the people, `stage.js` moves them, `game.js` is input and screen.
