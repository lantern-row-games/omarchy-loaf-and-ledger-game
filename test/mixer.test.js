import { test, assert } from '../testlib/soft.js';
import {
  BODIES,
  CURVE_REACH,
  VOLUME_STEPS,
  bakeKnock,
  bakeLoop,
  createMixer,
  createPlaces,
  keepVolumes,
  safeCurve,
  volumeGain,
} from '../src/shared/mixer.js';

// Numbers between 0 and 1 in a fixed order, as a game's own dice would give.
const dice = (seed = 1) => {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
};

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const peakOf = data => data.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
const rmsOf = data => Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length);

// An audio context that only writes down what is asked of it.
function pretend() {
  const nodes = [];
  const param = () => ({
    value: null,
    turns: [],
    setTargetAtTime(value, at, pace) {
      this.turns.push([value, at, pace]);
    },
  });
  const node = (sort, params = []) => {
    const one = { sort, to: [], started: 0, stopped: [], connect: next => (one.to.push(next), next) };
    for (const name of params) one[name] = param();
    nodes.push(one);
    return one;
  };
  return {
    nodes,
    currentTime: 10,
    destination: { sort: 'end' },
    createGain: () => node('gain', ['gain']),
    createDynamicsCompressor: () => node('compressor', ['threshold', 'ratio', 'attack', 'release']),
    createWaveShaper: () => node('curve'),
    createBufferSource: () =>
      Object.assign(node('source'), {
        start() {
          this.started++;
        },
        stop(at) {
          this.stopped.push(at);
        },
      }),
    createBuffer: (channels, length, rate) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { rate, data, getChannelData: n => data[n] };
    },
  };
}

test('a step of the volume is off at 0, and unchanged at the highest', () => {
  assert.equal(VOLUME_STEPS, 5);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map(step => Number(volumeGain(step).toFixed(4))),
    [0, 0.04, 0.16, 0.36, 0.64, 1],
  );
});

test('kept volumes: what was saved counts, if it is a step and the game has the kind', () => {
  const first = { effects: 5, music: 2 };
  assert.deepEqual(keepVolumes(null, first), { all: 5, effects: 5, music: 2 });
  assert.deepEqual(keepVolumes({ all: 0, effects: 5, music: 3, voices: 1 }, first), { all: 0, effects: 5, music: 3 });
  assert.deepEqual(keepVolumes({ all: 6, effects: -1, music: 2.5 }, first), { all: 5, effects: 5, music: 2 });
  assert.deepEqual(keepVolumes({ all: '3', effects: null, music: NaN }, first), { all: 5, effects: 5, music: 2 });
  assert.deepEqual(keepVolumes({ music: 5, effects: 0 }, first), { all: 5, effects: 0, music: 5 });
  assert.deepEqual(keepVolumes('junk', {}), { all: 5 });
});

test('the curve changes nothing that is not too loud, and never passes 1', () => {
  const curve = safeCurve();
  assert.equal(CURVE_REACH, 4);
  assert.equal(curve.length, 4097);
  const at = x => curve[2048 + (x / CURVE_REACH) * 2048];
  for (const x of [0, 0.125, 0.5, 0.75, -0.25, -0.75]) assert.equal(at(x), x);
  near(at(1), 0.8 + 0.2 * Math.tanh(1));
  near(at(-1), -0.8 - 0.2 * Math.tanh(1));
  assert.deepEqual([at(4), at(-4)], [1, -1]);
  assert.ok(curve.every((v, i) => i === 0 || v >= curve[i - 1]));
  assert.deepEqual(
    [...safeCurve(9)].map(v => Number(v.toFixed(3))),
    [-1, -1, -1, -0.952, 0, 0.952, 1, 1, 1],
  );
});

test('the mixer: each kind has one input, then a compressor, the curve and the volume of everything', () => {
  const context = pretend();
  const mixer = createMixer(context, { all: 4, effects: 5, music: 2 });
  const [all, before, curve, press] = context.nodes;
  assert.deepEqual(
    context.nodes.map(n => n.sort),
    ['gain', 'gain', 'curve', 'compressor'],
  );
  near(all.gain.value, 0.64);
  assert.equal(before.gain.value, 0.25);
  assert.deepEqual([...curve.curve], [...safeCurve()]);
  assert.deepEqual([press.threshold.value, press.ratio.value, press.attack.value, press.release.value], [-14, 8, 0.003, 0.2]);
  assert.ok(press.to[0] === before && before.to[0] === curve && curve.to[0] === all && all.to[0] === context.destination);
  const music = mixer.input('music');
  near(music.gain.value, 0.16);
  assert.ok(music.to[0] === press && music.to.length === 1);
  assert.ok(mixer.input('music') === music);
  assert.ok(mixer.input('effects') !== music);
  assert.equal(mixer.input('voices').gain.value, 1); // a kind that the game did not name
  assert.equal(context.nodes.length, 7);
});

test('the mixer: a change turns everything to its new step, and silence only the whole', () => {
  const context = pretend();
  const mixer = createMixer(context, { all: 5, music: 5 });
  const music = mixer.input('music');
  const other = mixer.input('effects');
  const [all] = context.nodes;
  context.currentTime = 12;
  mixer.set({ all: 0, music: 0 }, false);
  assert.deepEqual([all.gain.turns, music.gain.turns, other.gain.turns], [[[0, 12, 0.02]], [[0, 12, 0.02]], [[1, 12, 0.02]]]);
  mixer.set({ all: 5, music: 5 }, true);
  assert.deepEqual(
    [all.gain.turns[1], music.gain.turns[1]],
    [
      [0, 12, 0.02],
      [1, 12, 0.02],
    ],
  );
  mixer.set({ all: 5, effects: 0 }, false);
  assert.deepEqual(
    [all.gain.turns[2], other.gain.turns[2]],
    [
      [1, 12, 0.02],
      [0, 12, 0.02],
    ],
  );
  assert.equal(mixer.input('effects').gain.value, 1);
  mixer.set({ all: 5, voices: 0 }, false);
  assert.equal(mixer.input('voices').gain.value, 0); // made later, it has the newest step
});

test('the mixer: one that begins silent, and one without a compressor', () => {
  const quiet = pretend();
  createMixer(quiet, { all: 5 }, true);
  assert.equal(quiet.nodes[0].gain.value, 0);
  const bare = pretend();
  const mixer = createMixer(bare, { all: 5 }, false, true);
  assert.deepEqual(
    bare.nodes.map(n => n.sort),
    ['gain', 'gain', 'curve'],
  );
  assert.equal(bare.nodes[0].gain.value, 1);
  assert.ok(mixer.input('music').to[0] === bare.nodes[1]);
});

const RATE = 2000;
test('a place: noise is as loud as its volume says, and keeps to its pitch', () => {
  const data = bakeLoop([{ kind: 'hiss', low: 200, high: 20, volume: 0.05 }], RATE, 4, dice());
  assert.equal(data.length, 8000);
  near(rmsOf(data), 0.05);
  const rough = list => rmsOf(list.slice(1).map((v, i) => v - list[i])) / rmsOf(list);
  const sharp = bakeLoop([{ kind: 'hiss', low: 900, high: 300, volume: 0.05 }], RATE, 4, dice());
  assert.ok(rough(sharp) > 1.5 * rough(data), `${rough(sharp)} ${rough(data)}`);
  const sum = data.reduce((a, b) => a + b, 0) / data.length;
  assert.ok(Math.abs(sum) < 0.001, `${sum}`); // what is below `high` is gone
  assert.deepEqual(
    [...data.slice(0, 5)].map(v => Number(v.toFixed(5))),
    [-0.10385, -0.10407, -0.00749, -0.00349, 0.00974], // as it was when this was written
  );
});

test('a place: it ends where it began', () => {
  const data = bakeLoop(
    [
      { kind: 'hiss', low: 30, high: 2, volume: 0.1, sway: [2, 0.8] },
      { kind: 'hum', tones: [[7.3, 1]], volume: 0.1 },
    ],
    RATE,
    4,
    dice(5),
  );
  const steps = [...data].map((v, i) => Math.abs(v - data[(i + 1) % data.length]));
  const usual = steps.reduce((a, b) => a + b, 0) / steps.length;
  assert.ok(steps.at(-1) < 4 * usual, `${steps.at(-1)} ${usual}`);
});

test('a place: swelling goes from loud to quiet a whole number of times', () => {
  const data = bakeLoop([{ kind: 'hum', tones: [[500, 1]], volume: 1, sway: [2.2, 0.5] }], RATE, 1, dice());
  near(data[1], 0.5, 1e-4); // at 500 Hz every second sample is a top
  near(data[501], 1, 1e-4);
  near(data[1001], 0.5, 1e-4);
  near(data[249], 0.75, 0.01);
  const steady = bakeLoop([{ kind: 'hum', tones: [[500, 1]], volume: 1 }], RATE, 1, dice());
  near(steady[1], 1);
  near(steady[501], 1);
  const swaying = bakeLoop([{ kind: 'hiss', low: 200, high: 20, volume: 0.05, sway: [1, 1] }], RATE, 4, dice());
  const plain = bakeLoop([{ kind: 'hiss', low: 200, high: 20, volume: 0.05 }], RATE, 4, dice());
  near(swaying[0], 0);
  near(swaying[4000], plain[4000]);
});

test('a place: a hum has its tones, moved to an even number of turns', () => {
  const data = bakeLoop([{ kind: 'hum', tones: [[50.3, 1], [100, 0.5]], volume: 0.2 }], RATE, 1, dice()); // prettier-ignore
  const wanted = i => 0.2 * (Math.sin((Math.PI * 2 * 50 * i) / RATE) + 0.5 * Math.sin((Math.PI * 2 * 100 * i) / RATE));
  for (const i of [0, 3, 17, 444, 1999]) near(data[i], wanted(i));
  const odd = bakeLoop([{ kind: 'hum', tones: [[51, 1]], volume: 1 }], RATE, 1, dice());
  for (const i of [1, 400]) near(odd[i], Math.sin((Math.PI * 2 * 52 * i) / RATE));
});

test('a place: drops fall where the dice say, fade, and go on past the end at the beginning', () => {
  const rolls = [0.5, 0.25, 0, 0.9995, 1, 1];
  const data = bakeLoop([{ kind: 'drops', times: 2, tone: [100, 300], decay: 70, volume: 0.4 }], RATE, 1, () => rolls.shift());
  const one = i => Math.sin((Math.PI * 2 * 150 * i) / RATE) * Math.exp((-i * 70) / RATE) * 0.4 * 0.3;
  const two = i => Math.sin((Math.PI * 2 * 300 * i) / RATE) * Math.exp((-i * 70) / RATE) * 0.4;
  assert.equal(data[999], 0);
  for (const i of [0, 1, 7, 199]) near(data[1000 + i], one(i));
  assert.equal(data[1200], 0); // a tenth of a second is seven times its decay
  near(data[1999], two(0));
  for (const i of [1, 2, 50, 199]) near(data[i - 1], two(i));
  assert.equal(data[199], 0);
  assert.equal(rolls.length, 0);
  // A drop longer than the whole round is cut at its length.
  const long = bakeLoop([{ kind: 'drops', times: 1, tone: [100, 100], decay: 7, volume: 1 }], RATE, 0.5, () => 0);
  near(long[999], Math.sin((Math.PI * 2 * 100 * 999) / RATE) * Math.exp((-999 * 7) / RATE) * 0.3);
  near(long[1], Math.sin((Math.PI * 2 * 100) / RATE) * Math.exp(-7 / RATE) * 0.3);
});

test('places: one at a time, made once, and silent when told', () => {
  const context = pretend();
  const out = { sort: 'out' };
  const layers = [{ kind: 'hum', tones: [[50, 1]], volume: 0.5 }];
  const places = createPlaces(context, out, { seconds: 1, random: dice() });
  places.hush(); // nothing plays yet
  places.play('inn', layers, 0);
  places.play(null, null, 1);
  assert.equal(context.nodes.length, 0);
  places.play('inn', layers, 1);
  const [source, gain] = context.nodes;
  assert.ok(source.to[0] === gain && gain.to[0] === out);
  assert.deepEqual([source.loop, source.started, source.stopped, source.buffer.rate], [true, 1, [], 24000]);
  assert.deepEqual([gain.gain.value, gain.gain.turns], [0, [[1, 10, 0.5]]]);
  places.play('inn', layers, 1);
  assert.equal(gain.gain.turns.length, 1); // asked again for every picture, it starts no new fade
  places.play('inn', layers, 0);
  places.play('inn', layers, 0.5);
  places.hush();
  assert.deepEqual(
    gain.gain.turns.map(([loud]) => loud),
    [1, 0, 0.5, 0],
  );
  places.play('inn', layers, 0.5);
  assert.equal(context.nodes.length, 2);
  // Another place: the first fades and ends.
  context.currentTime = 20;
  places.play('quay', layers, 1);
  assert.deepEqual([gain.gain.turns.at(-1), source.stopped], [[0, 20, 0.5], [24]]);
  assert.equal(context.nodes.length, 4);
  places.play('inn', layers, 1);
  assert.equal(context.nodes.length, 6);
  assert.ok(context.nodes[4].buffer === source.buffer);
  assert.ok(context.nodes[2].buffer !== source.buffer);
  places.play(null, null, 1);
  assert.deepEqual(context.nodes[4].stopped, [24]);
  places.play(null, null, 1);
  assert.equal(context.nodes.length, 6);
});

test('places: the right ear is half a round ahead of the left', () => {
  const context = pretend();
  createPlaces(context, {}, { seconds: 1, random: dice() }).play('rain', [{ kind: 'hiss', low: 900, high: 90, volume: 0.1 }], 1);
  const [left, right] = context.nodes[0].buffer.data;
  const same = bakeLoop([{ kind: 'hiss', low: 900, high: 90, volume: 0.1 }], 24000, 1, dice());
  assert.deepEqual([left.length, right.length], [24000, 24000]);
  for (const i of [0, 1, 11999, 12000, 23999]) assert.deepEqual([left[i], right[i]], [same[i], same[(i + 12000) % 24000]]);
});

test('places: sixteen seconds unless told otherwise, with the usual dice', () => {
  const context = pretend();
  createPlaces(context, {}).play('hum', [{ kind: 'drops', times: 1, tone: [99, 99], decay: 999, volume: 0.5 }], 1);
  const [left] = context.nodes[0].buffer.data;
  assert.equal(left.length, 16 * 24000);
  assert.ok(peakOf(left) > 0);
});

test('a knock is its touch, its tones and what it lies on, and as loud as can be', () => {
  const only = body => bakeKnock({ hit: [0, 70, 900], rings: [], thump: [90, 90, 0, 70], ...body }, RATE, dice());
  const tone = only({ rings: [[250, 0.5, 70]] });
  assert.equal(tone.length, 200);
  const first = Math.sin(Math.PI / 4) * Math.exp(-70 / RATE);
  const top = Math.exp(-140 / RATE);
  near(tone[1] / tone[2], first / top, 1e-5);
  assert.equal(peakOf(tone), 1);
  const two = only({ rings: [[250, 0.5, 70], [500, 0.25, 35]] }); // prettier-ignore
  assert.equal(two.length, 400); // as long as what lasts longest
  const both = two.map((_, i) => {
    const t = i / RATE;
    return Math.sin(Math.PI * 500 * t) * 0.5 * Math.exp(-t * 70) + Math.sin(Math.PI * 1000 * t) * 0.25 * Math.exp(-t * 35);
  });
  for (const i of [0, 1, 3, 77]) near(two[i], both[i] / peakOf(both), 1e-5);
  const thump = only({ thump: [500, 500, 0.5, 35] });
  assert.equal(thump.length, 400);
  near(thump[0], 1, 1e-6); // a quarter of a turn in the first sample
  near(thump[2], -Math.exp(-70 / RATE), 1e-5);
  const falling = only({ thump: [400, 100, 1, 70] });
  let turned = 0;
  const wanted = Array.from({ length: 200 }, (_, i) => {
    turned += (Math.PI * 2 * (100 + 300 * Math.exp((-i * 60) / RATE))) / RATE;
    return Math.sin(turned) * Math.exp((-i * 70) / RATE);
  });
  const most = peakOf(wanted);
  for (const i of [0, 1, 9, 80]) near(falling[i], wanted[i] / most, 1e-5);
  const dull = only({ hit: [1, 70, 30] });
  const sharp = only({ hit: [1, 70, 900] });
  const rough = list => rmsOf(list.slice(1).map((v, i) => v - list[i])) / rmsOf(list);
  assert.ok(rough(sharp) > 2 * rough(dull));
  assert.deepEqual(
    [...sharp.slice(0, 5)].map(v => Number(v.toFixed(5))),
    [-1, -0.76872, 0.43274, -0.04974, 0.05413],
  );
});

test('everything a game can knock on is short, never clips, and is over at its end', () => {
  assert.deepEqual(Object.keys(BODIES), ['bone', 'wood', 'stone', 'knuckle', 'brass', 'cloth']);
  for (const [name, body] of Object.entries(BODIES)) {
    const data = bakeKnock(body, 48000, dice());
    assert.ok(data.length > 4800 && data.length < 16000, `${name} ${data.length}`);
    near(peakOf(data), 1);
    assert.ok(name === 'cloth' ? !body.rings.length : body.rings.length > 1, `${name} rings`);
    assert.ok(peakOf(data.slice(-200)) < 0.003, `${name} ${peakOf(data.slice(-200))}`);
  }
});
