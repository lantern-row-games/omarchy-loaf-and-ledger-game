// Every sound of this game, for the page that page.mjs makes. Runs inside the game's page: see render.js.
let done_ = new Set();
const forgetSounds = () => {
  wards = null;
  done_ = new Set();
};

// For a sound that is left out of all at once: played through `each`, but only the first time.
const once = play => () => {
  if (done_.has(play)) return;
  done_.add(play);
  play();
};

const before = (noises, tones) => () => {
  for (const given of noises) noise(...given);
  for (const given of tones) sound(...given);
};

const man = (kind, side) => () => tread({ kind, side });
const four = step_ => () => [0, 240, 480, 720].forEach(ms => setTimeout(step_, ms));
const walkOf = (kind, side) => four(man(kind, side));

// The sounds of the fights, by what they are.
const FIGHT_CUES = Object.keys(CUES).filter(name => !['shopBell', 'oven', 'stamp', 'onNothing'].includes(name));
const SOUND_LIST = [
  { name: 'The Loaf walks', says: 'A pawn', play: walkOf(1, 0) },
  { name: 'The Ledger walks', says: 'A pawn', play: walkOf(1, 1) },
  { name: 'Before: a pawn walks', says: 'Version 1.1.0, both sides the same', play: four(() => noise(0.03, 0.06, 700)) },
  { name: 'A Loaf rook walks', play: walkOf(4, 0) },
  { name: 'A Ledger rook walks', play: walkOf(4, 1) },
  { name: 'Before: a rook walks', says: 'Version 1.1.0', play: four(() => noise(0.07, 0.16, 260)) },
  { name: 'Check', says: 'The shop bell', play: () => cue('shopBell') },
  { name: 'Before: check', says: 'Version 1.1.0', play: before([], [[660, 0.16, 'triangle', 880, 0.16]]) },
  { name: 'The Loaf promotes', says: "An oven's door, and it is done", play: () => cue('oven') },
  { name: 'The Ledger promotes', says: 'A stamp', play: () => cue('stamp') },
  {
    name: 'The last ten seconds',
    says: 'A clock',
    play: () => [10, 9, 8, 7].forEach((left, i) => setTimeout(() => tock(left), i * 500)),
    seconds: 3,
  },
  { name: 'Draw or stalemate', says: 'The stamp comes down on nothing', play: () => endSound(0) },
  { name: 'Won', play: () => endSound(1) },
  { name: 'Lost', play: () => endSound(-1) },
  { name: 'Before: lost or drawn', says: 'Version 1.1.0', play: before([], [[330, 0.5, 'triangle', 220, 0.14]]) },
  { name: 'Bakery and office, even', says: 'Surroundings, all the time', each: () => surroundings(1, 0.5), seconds: 14 },
  { name: 'The Loaf leads', says: 'More bakery', each: () => surroundings(1, 0.85), seconds: 14 },
  { name: 'The Ledger leads', says: 'More office', each: () => surroundings(1, 0.15), seconds: 14 },
  // All of them at once never happens in a fight, so only the three loudest take part in that last recording.
  ...FIGHT_CUES.map(name => ({
    name: `Fight: ${name}`,
    [['crash', 'boom', 'bell'].includes(name) ? 'play' : 'each']: once(() => cue(name)),
    seconds: 2,
  })),
  { name: 'Music', each: () => music(98, [0, 2, 4, 5, 7, 9, 10], false, true), seconds: 14 },
  { name: 'Music in check or a fight', each: () => music(98, [0, 2, 4, 5, 7, 9, 10], true, true), seconds: 14 },
];
