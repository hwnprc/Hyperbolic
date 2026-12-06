import { createSqueak, strokeLength } from './squeak.js';

function rainBuffer(context) {
  const sampleRate = context.sampleRate;
  const length = Math.round(sampleRate * 9);
  const buffer = context.createBuffer(2, length, sampleRate);
  let seed = 34167;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    let smooth = 0, wash = 0;
    for (let i = 0; i < length; i++) {
      smooth += .23 * (random() * 2 - 1 - smooth);
      wash += .017 * (smooth - wash);
      samples[i] = .18 * (smooth - wash);
    }
    for (let hit = 0; hit < 980; hit++) {
      const start = Math.floor(random() * length);
      const amplitude = .014 + .15 * random() ** 3;
      const ring = 950 + random() * 3900;
      const decay = .0013 + random() * .004;
      const span = Math.floor(sampleRate * decay * 5);
      for (let j = 0; j < span; j++) {
        const time = j / sampleRate;
        const contact = .57 * Math.sin(time * ring * Math.PI * 2) + .43 * (2 * random() - 1);
        samples[(start + j) % length] += contact * amplitude * Math.exp(-time / decay);
      }
    }
  }
  return buffer;
}

function sleighBellsBuffer(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * 1.55), rate);
  const samples = buffer.getChannelData(0);
  const modes = [[1, .47, .14], [1.49, .26, .083], [2.18, .18, .052], [2.82, .09, .029]];
  const strikes = [
    [0, 1640, .035], [.034, 2110, .024], [.089, 1815, .031], [.146, 2400, .022],
    [.38, 1720, .031], [.418, 2020, .025], [.49, 2230, .020], [.572, 1575, .025], [.659, 2060, .012]
  ];
  for (const [offset, pitch, amplitude] of strikes) {
    const start = Math.round(offset * rate);
    for (const [ratio, gain, decay] of modes) {
      const step = 2 * Math.PI * pitch * ratio / rate;
      const span = Math.min(samples.length - start, Math.ceil(rate * decay * 6));
      for (let i = 0; i < span; i++) {
        const t = i / rate;
        samples[start + i] += amplitude * gain * Math.min(1, t / .002) * Math.exp(-t / decay) * Math.sin(i * step);
      }
    }
  }
  return buffer;
}

// Chromatic equal-temperament note name -> Hz (e.g. "C4", "F#5", "Bb4", "R" for rest)
const SEMITONES = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4,
  F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11
};

function noteHz(name) {
  if (!name || name === 'R') return 0;
  const match = /^([A-G][#b]?)(\d)$/.exec(name);
  if (!match) return 0;
  const midi = (Number(match[2]) + 1) * 12 + SEMITONES[match[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function parseMelody(score) {
  return score.trim().split(/\s+/).map((tok) => {
    const match = /^(R|[A-G][#b]?\d):(\d+(?:\.\d+)?)$/.exec(tok);
    if (!match) throw new Error('Invalid melody token: ' + tok);
    return [noteHz(match[1]), Number(match[2])];
  });
}

function parseChords(list) {
  return list.map(([beat, names]) => [beat, names.map(noteHz)]);
}

// 7 Public-Domain (pre-1925) Christmas pieces with distinct warm acoustic timbres
const SONGS = [
  {
    title: 'Silent Night', // Franz Xaver Gruber, 1818 (C major, 6/8)
    voice: 'celesta',
    unit: .36,
    octaveShift: 2,
    melody: parseMelody(`
      G4:3 A4:1 G4:2 E4:6  G4:3 A4:1 G4:2 E4:6
      D5:4 D5:2 B4:6  C5:4 C5:2 G4:6
      A4:4 A4:2 C5:3 B4:1 A4:2  G4:3 A4:1 G4:2 E4:6
      A4:4 A4:2 C5:3 B4:1 A4:2  G4:3 A4:1 G4:2 E4:6
      D5:4 D5:2 F5:3 D5:1 B4:2  C5:6 E5:6
      C5:2 G4:2 E4:2 G4:3 F4:1 D4:2  C4:10
    `),
    chords: parseChords([
      [0, ['C3', 'G3', 'C4', 'E4']],
      [12, ['C3', 'G3', 'C4', 'E4']],
      [24, ['G2', 'D3', 'G3', 'B3', 'F4']],
      [36, ['C3', 'G3', 'C4', 'E4']],
      [48, ['F3', 'A3', 'C4', 'F4']],
      [60, ['C3', 'G3', 'C4', 'E4']],
      [72, ['F3', 'A3', 'C4', 'F4']],
      [84, ['C3', 'G3', 'C4', 'E4']],
      [96, ['G2', 'D3', 'G3', 'B3', 'F4']],
      [108, ['C3', 'G3', 'C4', 'E4']],
      [120, ['G2', 'D3', 'G3', 'B3', 'F4']],
      [126, ['C3', 'G3', 'C4', 'E4']]
    ])
  },
  {
    title: 'Dance of the Sugar Plum Fairy', // P. I. Tchaikovsky, 1892 (E minor, 2/4)
    voice: 'chime',
    unit: .24,
    octaveShift: 1,
    pizzicato: true,
    melody: parseMelody(`
      R:2 G5:1 E5:1 G5:2 F#5:2  D#5:2 E5:2 D5:1 D5:1 D5:2
      C#5:1 C#5:1 C#5:2 C5:1 C5:1 C5:2  B4:1 E5:1 C5:1 E5:1 B4:4
      R:2 G5:1 E5:1 G5:2 F#5:2  B5:2 G5:2 F#5:1 F#5:1 F#5:2
      E5:1 E5:1 E5:2 D#5:1 D#5:1 D#5:2  E5:1 G5:1 F#5:1 D#5:1 E5:6
      R:2 G5:1 E5:1 G5:2 F#5:2  D#5:2 E5:2 D5:1 D5:1 D5:2
      C#5:1 C#5:1 C#5:2 C5:1 C5:1 C5:2  B4:1 E5:1 C5:1 E5:1 B4:6
    `),
    chords: parseChords([
      [0, ['E3', 'G3', 'B3']],
      [8, ['B2', 'F#3', 'B3']],
      [16, ['A2', 'E3', 'A3', 'C4']],
      [24, ['B2', 'F#3', 'A3', 'D#4']],
      [32, ['E3', 'G3', 'B3']],
      [40, ['C3', 'G3', 'B3', 'E4']],
      [48, ['B2', 'F#3', 'A3', 'D#4']],
      [56, ['E3', 'G3', 'B3']],
      [66, ['E3', 'G3', 'B3']],
      [74, ['B2', 'F#3', 'B3']],
      [82, ['A2', 'E3', 'A3', 'C4']],
      [90, ['B2', 'F#3', 'A3', 'D#4']]
    ])
  },
  {
    title: 'Greensleeves (What Child Is This)', // Traditional English, 1580 (A minor, 6/8)
    voice: 'harp',
    unit: .30,
    octaveShift: 1,
    melody: parseMelody(`
      A4:2  C5:4 D5:2 E5:3 F5:1 E5:2  D5:4 B4:2 G4:3 A4:1 B4:2
      C5:4 A4:2 A4:3 G#4:1 A4:2  B4:4 G#4:2 E4:4 A4:2
      C5:4 D5:2 E5:3 F5:1 E5:2  D5:4 B4:2 G4:3 A4:1 B4:2
      C5:3 B4:1 A4:2 G#4:3 F#4:1 G#4:2  A4:6 A4:4 R:2
      G5:6 G5:3 F#5:1 E5:2  D5:4 B4:2 G4:3 A4:1 B4:2
      C5:4 A4:2 A4:3 G#4:1 A4:2  B4:4 G#4:2 E4:6
      G5:6 G5:3 F#5:1 E5:2  D5:4 B4:2 G4:3 A4:1 B4:2
      C5:3 B4:1 A4:2 G#4:3 F#4:1 G#4:2  A4:10
    `),
    chords: parseChords([
      [2, ['A2', 'E3', 'A3', 'C4']],
      [14, ['G2', 'D3', 'G3', 'B3']],
      [26, ['F2', 'C3', 'F3', 'A3']],
      [38, ['E2', 'B2', 'E3', 'G#3']],
      [50, ['A2', 'E3', 'A3', 'C4']],
      [62, ['G2', 'D3', 'G3', 'B3']],
      [74, ['E2', 'B2', 'E3', 'G#3']],
      [86, ['A2', 'E3', 'A3', 'C4']],
      [98, ['C3', 'G3', 'C4', 'E4']],
      [110, ['G2', 'D3', 'G3', 'B3']],
      [122, ['A2', 'E3', 'A3', 'C4']],
      [134, ['E2', 'B2', 'E3', 'G#3']],
      [146, ['C3', 'G3', 'C4', 'E4']],
      [158, ['G2', 'D3', 'G3', 'B3']],
      [170, ['E2', 'B2', 'E3', 'G#3']],
      [182, ['A2', 'E3', 'A3', 'C4']]
    ])
  },
  {
    title: 'O Tannenbaum', // Traditional German, 1824 (F major, 3/4)
    voice: 'rhodes',
    unit: .33,
    octaveShift: 1,
    melody: parseMelody(`
      C4:2  F4:3 F4:1 F4:4 G4:2  A4:3 A4:1 A4:4 R:1 A4:1
      G4:2 A4:2 Bb4:4 E4:2  G4:4 F4:4 R:2
      C4:2  F4:3 F4:1 F4:4 G4:2  A4:3 A4:1 A4:4 R:1 A4:1
      G4:2 A4:2 Bb4:4 E4:2  G4:4 F4:4 R:2
      C5:2 C5:2 A4:2 D5:4 C5:2  C5:2 Bb4:2 Bb4:4 R:2
      Bb4:2 Bb4:2 G4:2 C5:4 Bb4:2  Bb4:2 A4:2 A4:4 C4:2
      F4:3 F4:1 F4:4 G4:2  A4:3 A4:1 A4:4 R:1 A4:1
      G4:2 A4:2 Bb4:4 E4:2  G4:4 F4:8
    `),
    chords: parseChords([
      [2, ['F2', 'C3', 'F3', 'A3']],
      [12, ['F2', 'C3', 'F3', 'A3']],
      [22, ['G2', 'D3', 'F3', 'Bb3']],
      [28, ['C3', 'G3', 'Bb3', 'E4']],
      [34, ['F2', 'C3', 'F3', 'A3']],
      [44, ['F2', 'C3', 'F3', 'A3']],
      [54, ['F2', 'C3', 'F3', 'A3']],
      [64, ['G2', 'D3', 'F3', 'Bb3']],
      [70, ['C3', 'G3', 'Bb3', 'E4']],
      [76, ['F2', 'C3', 'F3', 'A3']],
      [84, ['F2', 'C3', 'A3', 'C4']],
      [96, ['Bb2', 'F3', 'Bb3', 'D4']],
      [108, ['C3', 'G3', 'Bb3', 'E4']],
      [120, ['F2', 'C3', 'F3', 'A3']],
      [130, ['F2', 'C3', 'F3', 'A3']],
      [140, ['F2', 'C3', 'F3', 'A3']],
      [150, ['G2', 'D3', 'F3', 'Bb3']],
      [156, ['C3', 'G3', 'Bb3', 'E4']],
      [162, ['F2', 'C3', 'F3', 'A3']]
    ])
  },
  {
    title: 'Carol of the Bells', // Mykola Leontovych, 1916 (G minor, 3/4)
    voice: 'chime',
    unit: .24,
    octaveShift: 1,
    pizzicato: true,
    melody: parseMelody(`
      Bb4:2 A4:1 Bb4:1 G4:2  Bb4:2 A4:1 Bb4:1 G4:2
      Bb4:2 A4:1 Bb4:1 G4:2  Bb4:2 A4:1 Bb4:1 G4:2
      D5:2 C5:1 D5:1 Bb4:2  D5:2 C5:1 D5:1 Bb4:2
      G5:2 G5:1 G5:1 F5:1 Eb5:1  D5:2 D5:1 D5:1 C5:1 Bb4:1
      C5:2 C5:1 C5:1 D5:1 C5:1  Bb4:2 A4:1 Bb4:1 G4:2
      Bb4:2 A4:1 Bb4:1 G4:2  D4:1 E4:1 F#4:1 G4:1 A4:1 Bb4:1
      C5:1 D5:1 C5:2 Bb4:2  D4:1 E4:1 F#4:1 G4:1 A4:1 Bb4:1
      C5:1 D5:1 C5:2 Bb4:2  Bb4:2 A4:1 Bb4:1 G4:2
      Bb4:2 A4:1 Bb4:1 G4:2  G4:8
    `),
    chords: parseChords([
      [0, ['G2', 'D3', 'G3', 'Bb3']],
      [6, ['F2', 'C3', 'F3', 'A3']],
      [12, ['Eb2', 'Bb2', 'Eb3', 'G3']],
      [18, ['D2', 'A2', 'D3', 'F#3']],
      [24, ['G2', 'D3', 'G3', 'Bb3']],
      [30, ['Bb2', 'F3', 'Bb3', 'D4']],
      [36, ['Eb2', 'Bb2', 'Eb3', 'G3']],
      [42, ['G2', 'D3', 'G3', 'Bb3']],
      [48, ['C3', 'G3', 'C4', 'Eb4']],
      [54, ['G2', 'D3', 'G3', 'Bb3']],
      [60, ['G2', 'D3', 'G3', 'Bb3']],
      [66, ['D2', 'A2', 'D3', 'F#3']],
      [78, ['D2', 'A2', 'D3', 'F#3']],
      [90, ['G2', 'D3', 'G3', 'Bb3']],
      [96, ['G2', 'D3', 'G3', 'Bb3']]
    ])
  },
  {
    title: 'Jingle Bells', // James Lord Pierpont, 1857 (G major, cozy lounge arrangement)
    voice: 'rhodes',
    unit: .27,
    octaveShift: 1,
    bellsOnStart: true,
    melody: parseMelody(`
      B4:2 B4:2 B4:4  B4:2 B4:2 B4:4  B4:2 D5:2 G4:3 A4:1  B4:8
      C5:2 C5:2 C5:3 C5:1  C5:2 B4:2 B4:2 B4:1 B4:1  B4:2 A4:2 A4:2 B4:2  A4:4 D5:4
      B4:2 B4:2 B4:4  B4:2 B4:2 B4:4  B4:2 D5:2 G4:3 A4:1  B4:8
      C5:2 C5:2 C5:3 C5:1  C5:2 B4:2 B4:2 B4:1 B4:1  D5:2 D5:2 C5:2 A4:2  G4:10
    `),
    chords: parseChords([
      [0, ['G2', 'D3', 'G3', 'B3', 'F#4']],
      [16, ['G2', 'D3', 'G3', 'B3']],
      [32, ['C3', 'G3', 'B3', 'E4']],
      [40, ['G2', 'D3', 'G3', 'B3']],
      [48, ['A2', 'E3', 'G3', 'C#4']],
      [56, ['D2', 'A2', 'C3', 'F#3']],
      [64, ['G2', 'D3', 'G3', 'B3', 'F#4']],
      [80, ['G2', 'D3', 'G3', 'B3']],
      [96, ['C3', 'G3', 'B3', 'E4']],
      [104, ['G2', 'D3', 'G3', 'B3']],
      [112, ['D2', 'A2', 'C3', 'F#3']],
      [120, ['G2', 'D3', 'G3', 'B3', 'F#4']]
    ])
  },
  {
    title: 'We Wish You a Merry Christmas', // Traditional English, 16th c. (G major, 3/4)
    voice: 'celesta',
    unit: .29,
    octaveShift: 2,
    melody: parseMelody(`
      D4:2  G4:2 G4:1 A4:1 G4:1 F#4:1  E4:2 E4:2 E4:2
      A4:2 A4:1 B4:1 A4:1 G4:1  F#4:2 D4:2 D4:2
      B4:2 B4:1 C5:1 B4:1 A4:1  G4:2 E4:2 D4:1 D4:1
      E4:2 A4:2 F#4:2  G4:4 D4:2
      G4:2 G4:2 G4:2  F#4:4 F#4:2  G4:2 F#4:2 E4:2  D4:4 A4:2
      B4:2 A4:2 G4:2  D5:2 D4:2 D4:1 D4:1  E4:2 A4:2 F#4:2  G4:8
    `),
    chords: parseChords([
      [2, ['G2', 'D3', 'G3', 'B3']],
      [8, ['C3', 'G3', 'C4', 'E4']],
      [14, ['A2', 'E3', 'A3', 'C#4']],
      [20, ['D2', 'A2', 'D3', 'F#3']],
      [26, ['B2', 'F#3', 'B3', 'D#4']],
      [32, ['E2', 'B2', 'E3', 'G3']],
      [38, ['C3', 'G3', 'C4', 'E4']],
      [40, ['D2', 'A2', 'D3', 'F#3']],
      [44, ['G2', 'D3', 'G3', 'B3']],
      [50, ['G2', 'D3', 'G3', 'B3']],
      [56, ['D2', 'A2', 'D3', 'F#3']],
      [62, ['E2', 'B2', 'E3', 'G3']],
      [68, ['D2', 'A2', 'D3', 'F#3']],
      [74, ['G2', 'D3', 'G3', 'B3']],
      [80, ['D2', 'A2', 'D3', 'F#3']],
      [86, ['C3', 'G3', 'C4', 'E4']],
      [88, ['D2', 'A2', 'D3', 'F#3']],
      [92, ['G2', 'D3', 'G3', 'B3']]
    ])
  }
];

export function createSceneAudio(onState) {
  let context, master, musicBus, padBus, bells;
  let jingleTimer, musicTimer, hornTimer, suspendTimer;
  let playing = false;
  let startedLoops = false;
  let songEndsAt = 0;
  let releaseAudioLock = null;
  let audioLockActive = false;
  let audioLockPending = false;
  let revision = 0;
  let lastRing = 0;
  let songIndex = Math.floor(Date.now() / 180_000) % SONGS.length;

  function playBells(level = 1) {
    const source = context.createBufferSource();
    source.buffer = bells;
    source.playbackRate.value = .89 + Math.random() * .22;
    const pan = context.createStereoPanner();
    pan.pan.value = (Math.random() - .5) * .8;
    const gain = context.createGain();
    gain.gain.value = level;
    source.connect(gain).connect(pan).connect(master);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      pan.disconnect();
    };
    source.start();
  }

  function playCelestaNote(freq, startAt, gainLevel, decay) {
    for (const [mult, amp] of [[1, 1], [2, .42], [2.76, .2], [4, .08]]) {
      if (freq * mult > 12000) continue;
      const osc = context.createOscillator();
      const env = context.createGain();
      osc.type = mult === 1 ? 'sine' : 'triangle';
      osc.frequency.value = freq * mult;
      env.gain.setValueAtTime(0, startAt);
      env.gain.linearRampToValueAtTime(gainLevel * amp, startAt + .012);
      env.gain.exponentialRampToValueAtTime(1e-4, startAt + decay / (mult * .55 + .45));
      osc.connect(env).connect(musicBus);
      osc.start(startAt);
      osc.stop(startAt + decay + .1);
    }
  }

  function playChimeNote(freq, startAt, gainLevel, decay) {
    for (const [mult, amp] of [[1, 1], [2, .5], [3.01, .24], [5.4, .09]]) {
      if (freq * mult > 13500) continue;
      const osc = context.createOscillator();
      const env = context.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq * mult;
      env.gain.setValueAtTime(0, startAt);
      env.gain.linearRampToValueAtTime(gainLevel * amp, startAt + .006);
      env.gain.exponentialRampToValueAtTime(1e-4, startAt + decay / (mult * .65 + .35));
      osc.connect(env).connect(musicBus);
      osc.start(startAt);
      osc.stop(startAt + decay + .1);
    }
  }

  function playHarpNote(freq, startAt, gainLevel, decay) {
    for (const [mult, amp, type] of [[1, 1, 'triangle'], [2, .35, 'sine'], [3, .14, 'sine']]) {
      if (freq * mult > 10000) continue;
      const osc = context.createOscillator();
      const env = context.createGain();
      osc.type = type;
      osc.frequency.value = freq * mult;
      env.gain.setValueAtTime(0, startAt);
      env.gain.linearRampToValueAtTime(gainLevel * amp, startAt + .008);
      env.gain.exponentialRampToValueAtTime(1e-4, startAt + decay / (mult * .7 + .3));
      osc.connect(env).connect(musicBus);
      osc.start(startAt);
      osc.stop(startAt + decay + .1);
    }
  }

  function playRhodesNote(freq, startAt, gainLevel, decay) {
    // Warm fundamental + bell-like tine attack
    const body = context.createOscillator();
    const bodyEnv = context.createGain();
    body.type = 'sine';
    body.frequency.value = freq;
    bodyEnv.gain.setValueAtTime(0, startAt);
    bodyEnv.gain.linearRampToValueAtTime(gainLevel * 1.15, startAt + .018);
    bodyEnv.gain.exponentialRampToValueAtTime(1e-4, startAt + decay * 1.15);
    body.connect(bodyEnv).connect(musicBus);
    body.start(startAt);
    body.stop(startAt + decay * 1.2 + .1);

    for (const [mult, amp, tDec] of [[2, .28, .45], [4, .11, .14]]) {
      if (freq * mult > 10000) continue;
      const tine = context.createOscillator();
      const tEnv = context.createGain();
      tine.type = 'triangle';
      tine.frequency.value = freq * mult;
      tEnv.gain.setValueAtTime(0, startAt);
      tEnv.gain.linearRampToValueAtTime(gainLevel * amp, startAt + .007);
      tEnv.gain.exponentialRampToValueAtTime(1e-4, startAt + Math.min(decay, tDec));
      tine.connect(tEnv).connect(musicBus);
      tine.start(startAt);
      tine.stop(startAt + Math.min(decay, tDec) + .08);
    }
  }

  function playNote(voice, freq, startAt, gainLevel, decay) {
    if (voice === 'chime') playChimeNote(freq, startAt, gainLevel * .88, decay);
    else if (voice === 'harp') playHarpNote(freq, startAt, gainLevel * 1.05, decay * 1.15);
    else if (voice === 'rhodes') playRhodesNote(freq, startAt, gainLevel * 1.05, decay * 1.1);
    else playCelestaNote(freq, startAt, gainLevel, decay);
  }

  function playPadChord(freqs, startAt, duration, pizzicato = false) {
    if (pizzicato) {
      // Gentle plucked string accompaniment
      freqs.forEach((freq, idx) => {
        const at = startAt + idx * .025;
        const osc = context.createOscillator();
        const env = context.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        env.gain.setValueAtTime(0, at);
        env.gain.linearRampToValueAtTime(.034, at + .012);
        env.gain.exponentialRampToValueAtTime(1e-4, at + Math.min(1.1, duration * .75));
        osc.connect(env).connect(padBus);
        osc.start(at);
        osc.stop(at + Math.min(1.2, duration * .8));
      });
      return;
    }
    for (const freq of freqs) {
      const osc = context.createOscillator();
      const env = context.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      env.gain.setValueAtTime(0, startAt);
      env.gain.linearRampToValueAtTime(.020, startAt + Math.min(1.0, duration * .35));
      env.gain.setValueAtTime(.020, Math.max(startAt + .4, startAt + duration - Math.min(1.1, duration * .35)));
      env.gain.linearRampToValueAtTime(1e-4, startAt + duration);
      osc.connect(env).connect(padBus);
      osc.start(startAt);
      osc.stop(startAt + duration + .08);
    }
  }

  function scheduleNextSong() {
    if (!playing || !context || context.state !== 'running') return;
    // Never schedule a new song while the previous song is still playing or ringing out.
    if (context.currentTime + .1 < songEndsAt) {
      musicTimer = window.setTimeout(scheduleNextSong, Math.ceil((songEndsAt - context.currentTime) * 1000) + 400);
      return;
    }
    const song = SONGS[songIndex % SONGS.length];
    songIndex = (songIndex + 1) % SONGS.length;

    const u = song.unit;
    const t0 = context.currentTime + .2;
    if (song.bellsOnStart) playBells(.45);

    let cursor = t0;
    let totalBeats = 0;
    for (const [freq, units] of song.melody) {
      if (freq > 0) {
        const decay = Math.min(2.7, .65 + units * u * .95);
        playNote(song.voice, freq * song.octaveShift, cursor, .11, decay);
      }
      cursor += units * u;
      totalBeats += units;
    }

    for (let i = 0; i < song.chords.length; i++) {
      const [beat, freqs] = song.chords[i];
      const nextBeat = i + 1 < song.chords.length ? song.chords[i + 1][0] : totalBeats + 2;
      const dur = Math.max(.4, (nextBeat - beat) * u + .35);
      playPadChord(freqs, t0 + beat * u, dur, Boolean(song.pizzicato));
    }

    const gapSec = 6.5 + Math.random() * 3.5;
    songEndsAt = cursor + gapSec;
    const phraseMs = Math.round((songEndsAt - context.currentTime) * 1000);
    // Leave 6.5-10 s of gentle rain breathing room before the next Christmas piece
    musicTimer = window.setTimeout(scheduleNextSong, Math.max(1000, phraseMs));
  }

  function scheduleHorn() {
    if (!playing || !context || context.state !== 'running') return;
    const now = context.currentTime + .1;
    for (const [freq, offset, dur] of [[146, 0, 2.2], [110, 2.3, 2.6]]) {
      const osc = context.createOscillator();
      const lp = context.createBiquadFilter();
      const env = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      lp.type = 'lowpass';
      lp.frequency.value = 300;
      env.gain.setValueAtTime(0, now + offset);
      env.gain.linearRampToValueAtTime(.032, now + offset + .35);
      env.gain.setValueAtTime(.032, now + offset + dur - .45);
      env.gain.linearRampToValueAtTime(1e-4, now + offset + dur);
      osc.connect(lp).connect(env).connect(master);
      osc.start(now + offset);
      osc.stop(now + offset + dur + .1);
    }
    hornTimer = window.setTimeout(scheduleHorn, 34000 + Math.random() * 18000);
  }

  function jingle() {
    if (!playing || !context || context.state !== 'running') return;
    playBells(.7);
    jingleTimer = window.setTimeout(jingle, 16000 + Math.random() * 12000);
  }

  function clearSchedulers() {
    window.clearTimeout(jingleTimer);
    window.clearTimeout(musicTimer);
    window.clearTimeout(hornTimer);
    startedLoops = false;
    if (releaseAudioLock) {
      releaseAudioLock();
      releaseAudioLock = null;
      audioLockActive = false;
    }
  }

  function beginLoops() {
    if (!playing || startedLoops || !context || context.state !== 'running') return;
    startedLoops = true;
    master.gain.setTargetAtTime(.68, context.currentTime, .25);
    const delayMs = context.currentTime < songEndsAt ? Math.ceil((songEndsAt - context.currentTime) * 1000) + 400 : 900;
    musicTimer = window.setTimeout(scheduleNextSong, delayMs);
    jingleTimer = window.setTimeout(jingle, 5500);
    hornTimer = window.setTimeout(scheduleHorn, 18000);
    onState(true);
  }

  function startSchedulers() {
    if (!playing || startedLoops || !context || context.state !== 'running') return;
    // Only one tab in the browser may play the soundtrack at once (prevents overlapping music
    // when multiple screen tabs such as ?view=screens and /live?surface=node-ceiling are open).
    if (!navigator.locks || audioLockActive) {
      beginLoops();
      return;
    }
    if (audioLockPending) return;
    audioLockPending = true;
    navigator.locks.request('hyperbolic-audio-leader', { ifAvailable: true }, (lock) => {
      audioLockPending = false;
      if (!lock || !playing) return;
      audioLockActive = true;
      beginLoops();
      return new Promise((resolve) => { releaseAudioLock = resolve; });
    }).catch(() => {
      audioLockPending = false;
      beginLoops();
    });
  }

  let squeak = null;

  function initialize() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    context = new Audio();
    context.addEventListener('statechange', () => {
      if (playing && context.state === 'running') startSchedulers();
    });
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);

    // Rain loop
    const noise = context.createBufferSource();
    noise.buffer = rainBuffer(context);
    bells = sleighBellsBuffer(context);
    const rainGain = context.createGain();
    rainGain.gain.value = .62;
    noise.loop = true;
    noise.connect(rainGain).connect(master);
    noise.start();

    // Warm music bus with subtle stereo delay reverb
    musicBus = context.createBiquadFilter();
    musicBus.type = 'lowpass';
    musicBus.frequency.value = 2100;
    const dry = context.createGain();
    dry.gain.value = .78;
    musicBus.connect(dry).connect(master);

    const wetFilter = context.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 1550;
    for (const [delaySec, panVal] of [[.29, -.45], [.37, .45]]) {
      const delay = context.createDelay(1);
      delay.delayTime.value = delaySec;
      const fb = context.createGain();
      fb.gain.value = .34;
      const wet = context.createGain();
      wet.gain.value = .30;
      const pan = context.createStereoPanner();
      pan.pan.value = panVal;
      musicBus.connect(delay);
      delay.connect(wetFilter);
      wetFilter.connect(fb).connect(delay);
      delay.connect(wet).connect(pan).connect(master);
    }

    // Soft warm accompanying chord pad bus
    padBus = context.createBiquadFilter();
    padBus.type = 'lowpass';
    padBus.frequency.value = 720;
    padBus.connect(master);
    return true;
  }

  return {
    // A visitor wiped the glass: answer with a soft bell, at most every few seconds.
    ring() {
      if (!playing || !context || context.state !== 'running') return;
      const now = performance.now();
      if (now - lastRing < 3800) return;
      lastRing = now;
      playBells(.55);
    },

    // Someone is rubbing the glass (here or from a phone): a soft squeak that follows the stroke.
    wipe(points) {
      if (!playing || !context || context.state !== 'running' || !Array.isArray(points)) return;
      squeak ??= createSqueak(context, master);
      squeak.rub(strokeLength(points) / .045);
    },

    // Call from a pointer/key gesture when autoplay was blocked on direct page load.
    unlock() {
      if (!playing || !context || context.state === 'running') return;
      context.resume().then(() => {
        if (playing && context.state === 'running') startSchedulers();
      }).catch(() => {});
    },

    setPlaying(next) {
      if (playing === next) return;
      playing = next;
      const request = ++revision;
      clearSchedulers();
      window.clearTimeout(suspendTimer);
      if (next) {
        try {
          if (!context && !initialize()) throw new Error('Web Audio unavailable');
          context.resume().then(() => {
            if (request !== revision) return;
            if (context.state === 'running') startSchedulers();
          }).catch(() => {
            if (request !== revision) return;
            onState(false);
          });
        } catch {
          playing = false;
          onState(false);
        }
      } else {
        if (context) {
          master.gain.setTargetAtTime(0, context.currentTime, .025);
          suspendTimer = window.setTimeout(() => {
            if (!playing) void context.suspend();
          }, 180);
        }
        onState(false);
      }
    }
  };
}
