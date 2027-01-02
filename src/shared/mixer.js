// ---- Mixer: volumes, places that can be heard, and things that are knocked on ------------------------
// Everything here is arithmetic, or works with any audio context it is given, so it can be tested without a page.
// A volume is a step from 0 (off) to VOLUME_STEPS (as loud as the game was made). Ears hear steps of this square as even.
export const VOLUME_STEPS = 5;
export const volumeGain = step => (step / VOLUME_STEPS) ** 2;

// kept: what an earlier visit saved, perhaps junk. first: the kinds of sound a game has, and the step each starts at.
// The answer has `all`, for everything together, and the game's kinds. Steps of kinds it doesn't have are left out.
export function keepVolumes(kept, first) {
  return Object.fromEntries(
    Object.entries({ all: VOLUME_STEPS, ...first }).map(([kind, step]) => {
      const was = kept?.[kind];
      return [kind, Number.isInteger(was) && was >= 0 && was <= VOLUME_STEPS ? was : step];
    }),
  );
}

// The last thing before the loudspeakers: leaves everything below 0.8 as it is, and bends what is louder, so that it comes
// near 1 and never passes it. For a WaveShaper, which reads the curve from -1 to 1: the sound is divided by CURVE_REACH first.
export const CURVE_REACH = 4;
export function safeCurve(points = 4097) {
  const half = (points - 1) / 2;
  return Float32Array.from({ length: points }, (_, i) => {
    const x = ((i - half) / half) * CURVE_REACH;
    const size = Math.abs(x);
    return Math.sign(x) * (Math.min(size, 0.8) + 0.2 * Math.tanh(Math.max(0, size - 0.8) / 0.2));
  });
}

// Each kind has an input of its own. They meet in a compressor, which keeps many sounds at once together, then in the curve
// above, then in the volume of everything. bare: no compressor, for a context that has one of its own.
export function createMixer(context, volumes, silent = false, bare = false) {
  const node = (make, set = {}) => {
    const made = context[`create${make}`]();
    for (const [name, value] of Object.entries(set)) made[name].value = value;
    return made;
  };
  const inputs = {};
  let steps = volumes;
  const all = node('Gain', { gain: silent ? 0 : volumeGain(steps.all) });
  const near = node('Gain', { gain: 1 / CURVE_REACH });
  const curve = context.createWaveShaper();
  curve.curve = safeCurve();
  near.connect(curve).connect(all).connect(context.destination);
  let meet = near;
  if (!bare) {
    meet = node('DynamicsCompressor', { threshold: -14, ratio: 8, attack: 0.003, release: 0.2 });
    meet.connect(near);
  }
  const loudness = kind => volumeGain(steps[kind] ?? VOLUME_STEPS);
  const turn = (one, gain) => one.gain.setTargetAtTime(gain, context.currentTime, 0.02);
  return {
    // Where a sound of this kind goes in.
    input(kind) {
      if (!inputs[kind]) {
        inputs[kind] = node('Gain', { gain: loudness(kind) });
        inputs[kind].connect(meet);
      }
      return inputs[kind];
    },
    set(next, quiet) {
      steps = next;
      turn(all, quiet ? 0 : volumeGain(steps.all));
      for (const kind of Object.keys(inputs)) turn(inputs[kind], loudness(kind));
    },
  };
}

// ---- Surroundings ------------------------------------------------------------------------------------
// A place is a list of layers, and becomes a few seconds of sound that end where they began, so nobody hears them repeat.
//   { kind: 'hiss', low: 400, high: 60, volume: 0.02, sway: [3, 0.5] }   air, wind, water, a crowd far off
//   { kind: 'hum', tones: [[50, 1], [100, 0.4]], volume: 0.01 }          lamps, engines, a ship
//   { kind: 'drops', times: 30, tone: [900, 2400], decay: 90, volume: 0.05 }   fire, rain on a roof, a clock far off
// low and high: how much of the noise is left, in Hz. sway: how many times a round it swells, and how deep, from 0 to 1.
const FULL_TURN = Math.PI * 2;
const swell = ([times, depth], share) => 1 - depth * (0.5 + 0.5 * Math.cos(FULL_TURN * Math.round(times) * share));

// A soft filter that goes round twice: the second time it begins as it ended, so there is no seam.
function lowpassRound(data, hz, rate) {
  const k = 1 - Math.exp((-FULL_TURN * hz) / rate);
  const out = new Float32Array(data.length);
  let y = 0;
  for (const from of [data, data])
    from.forEach((v, i) => {
      y += k * (v - y);
      out[i] = y;
    });
  return out;
}

const layerOf = {
  hiss(data, { low, high, volume, sway = [0, 0] }, rate, random) {
    const white = Float32Array.from(data, () => random()); // from 0 to 1 will do: the second filter takes away what never changes
    const dull = lowpassRound(white, low, rate);
    const deep = lowpassRound(dull, high, rate);
    const loud = Math.sqrt(dull.reduce((sum, v, i) => sum + (v - deep[i]) ** 2, 0) / data.length); // so that volume is how loud it is, whatever is left of it
    dull.forEach((v, i) => {
      data[i] += ((v - deep[i]) / loud) * volume * swell(sway, i / data.length);
    });
  },
  hum(data, { tones, volume, sway = [0, 0] }, rate) {
    for (const [hz, share] of tones) {
      const rounds = 2 * Math.round((hz * data.length) / rate / 2); // even, so that both ears hear the same: see createPlaces
      data.forEach((v, i) => {
        data[i] = v + Math.sin((FULL_TURN * rounds * i) / data.length) * share * volume * swell(sway, i / data.length);
      });
    }
  },
  drops(data, { times, tone: [from, to], decay, volume }, rate, random) {
    const length = Math.min(data.length, Math.ceil((7 / decay) * rate));
    for (let n = 0; n < times; n++) {
      const start = Math.floor(random() * data.length);
      const hz = from + random() * (to - from);
      const loud = volume * (0.3 + 0.7 * random());
      for (let i = 0; i < length; i++)
        data[(start + i) % data.length] += Math.sin((FULL_TURN * hz * i) / rate) * Math.exp((-i * decay) / rate) * loud;
    }
  },
};

export function bakeLoop(layers, rate, seconds, random) {
  const data = new Float32Array(Math.round(rate * seconds));
  for (const layer of layers) layerOf[layer.kind](data, layer, rate, random);
  return data;
}

// Plays one place at a time, and goes over from one to the next. Each is made when it is first heard, and kept.
export function createPlaces(context, out, { seconds = 16, random = Math.random } = {}) {
  const made = new Map();
  let now = null;
  const fade = loud => {
    now.loud = loud;
    now.gain.gain.setTargetAtTime(loud, context.currentTime, 0.5);
  };
  const bake = layers => {
    const rate = 24000; // nothing in a quiet room needs more
    const buffer = context.createBuffer(2, rate * seconds, rate);
    const left = bakeLoop(layers, rate, seconds, random);
    const half = left.length / 2;
    buffer.getChannelData(0).set(left);
    buffer.getChannelData(1).set(left.subarray(half)); // the other ear is half a round ahead, which sounds wide
    buffer.getChannelData(1).set(left.subarray(0, half), half);
    return buffer;
  };
  return {
    // name: the place, or null for none. loud: 0 to 1. Cheap to call for every picture.
    play(name, layers, loud) {
      if (now && now.name !== name) {
        fade(0);
        now.source.stop(context.currentTime + 4);
        now = null;
      }
      if (!now) {
        if (!loud || name === null) return;
        if (!made.has(name)) made.set(name, bake(layers));
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = made.get(name);
        source.loop = true;
        gain.gain.value = 0;
        source.connect(gain).connect(out);
        source.start();
        now = { name, source, gain, loud: 0 };
      }
      if (now.loud !== loud) fade(loud);
    },
    hush() {
      if (now) fade(0);
    },
  };
}

// ---- Things that are knocked on ----------------------------------------------------------------------
// hit: the touch itself, as [how loud, how soon it is over, how dull in Hz]. rings: the tones of the thing, as [Hz, how loud,
// how soon over]. thump: what it lies on, as [from Hz, to Hz, how loud, how soon over]. "Soon over" is 1 / seconds.
export const BODIES = {
  bone: {
    hit: [0.9, 700, 7000],
    rings: [
      [1480, 0.45, 95],
      [2530, 0.5, 120],
      [4120, 0.3, 170],
    ],
    thump: [230, 130, 0.55, 48],
  },
  wood: {
    hit: [0.6, 520, 3800],
    rings: [
      [620, 0.55, 60],
      [1130, 0.4, 85],
      [1890, 0.22, 120],
    ],
    thump: [190, 105, 0.7, 40],
  },
  stone: {
    hit: [1, 900, 9000],
    rings: [
      [1950, 0.5, 130],
      [3370, 0.4, 170],
      [5240, 0.25, 230],
    ],
    thump: [410, 290, 0.6, 42],
  },
  knuckle: {
    hit: [0.35, 380, 1500],
    rings: [
      [265, 0.6, 42],
      [470, 0.35, 60],
    ],
    thump: [150, 88, 0.8, 34],
  },
  brass: {
    hit: [0.5, 1200, 9000],
    rings: [
      [2140, 0.5, 26],
      [3460, 0.4, 34],
      [5230, 0.3, 48],
      [7350, 0.15, 70],
    ],
    thump: [300, 190, 0.2, 60],
  },
  cloth: { hit: [1, 60, 900], rings: [], thump: [120, 75, 0.35, 40] },
};

// One knock, as loud as it can be: the loudest sample is 1. It lasts until nothing is left to hear.
export function bakeKnock({ hit, rings, thump }, rate, random) {
  const last = Math.min(hit[1], thump[3], ...rings.map(([, , over]) => over));
  const data = new Float32Array(Math.ceil((7 / last) * rate));
  const k = 1 - Math.exp((-FULL_TURN * hit[2]) / rate);
  let dull = 0;
  let turned = 0;
  data.forEach((_, i) => {
    const t = i / rate;
    dull += k * (random() * 2 - 1 - dull);
    turned += (FULL_TURN * (thump[1] + (thump[0] - thump[1]) * Math.exp(-t * 60))) / rate;
    data[i] = dull * hit[0] * Math.exp(-t * hit[1]) + Math.sin(turned) * thump[2] * Math.exp(-t * thump[3]);
    for (const [hz, loud, over] of rings) data[i] += Math.sin(FULL_TURN * hz * t) * loud * Math.exp(-t * over);
  });
  const peak = data.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  return data.map(v => v / peak);
}
