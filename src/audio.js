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

// Silent Night (Franz Xaver Gruber, 1818) in C major, eighth-note durations
const NOTES = {
  C: 261.63, D: 293.66, E: 329.63, F: 349.23, G: 392.00, A: 440.00, B: 493.88,
  c: 523.25, d: 587.33, e: 659.25, f: 698.46, g: 783.99
};
const CAROL = (
  'G3A1G2E6G3A1G2E6' +
  'd4d2B6c4c2G6' +
  'A4A2c3B1A2G3A1G2E6' +
  'A4A2c3B1A2G3A1G2E6' +
  'd4d2f3d1B2c6e6' +
  'c2G2E2G3F1D2C6'
).match(/[A-Ga-g]\d+/g).map((tok) => [NOTES[tok[0]], Number(tok.slice(1))]);

const CHORDS = [
  [0, [130.81, 196.00, 261.63, 329.63]],   // C
  [12, [130.81, 196.00, 261.63, 329.63]],  // C
  [24, [146.83, 196.00, 246.94, 349.23]],  // G7
  [36, [130.81, 196.00, 261.63, 329.63]],  // C
  [48, [174.61, 220.00, 261.63, 349.23]],  // F
  [60, [130.81, 196.00, 261.63, 329.63]],  // C
  [72, [174.61, 220.00, 261.63, 349.23]],  // F
  [84, [130.81, 196.00, 261.63, 329.63]],  // C
  [96, [146.83, 196.00, 246.94, 349.23]],  // G7
  [108, [130.81, 196.00, 261.63, 329.63]], // C
  [120, [146.83, 196.00, 246.94, 349.23]], // G7
  [126, [130.81, 196.00, 261.63, 329.63]]  // C
];

import { createSqueak, strokeLength } from './squeak.js';

export function createSceneAudio(onState) {
  let context, master, musicBus, padBus, bells;
  let jingleTimer, musicTimer, hornTimer, suspendTimer;
  let playing = false;
  let startedLoops = false;
  let revision = 0;
  let lastRing = 0;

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

  function playPadChord(freqs, startAt, duration) {
    for (const freq of freqs) {
      const osc = context.createOscillator();
      const env = context.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      env.gain.setValueAtTime(0, startAt);
      env.gain.linearRampToValueAtTime(.022, startAt + 1.1);
      env.gain.setValueAtTime(.022, Math.max(startAt + 1.15, startAt + duration - 1.2));
      env.gain.linearRampToValueAtTime(1e-4, startAt + duration);
      osc.connect(env).connect(padBus);
      osc.start(startAt);
      osc.stop(startAt + duration + .08);
    }
  }

  function scheduleCarol() {
    if (!playing || !context || context.state !== 'running') return;
    const eighth = .36;
    const t0 = context.currentTime + .15;
    let cursor = t0;
    for (const [freq, units] of CAROL) {
      playCelestaNote(freq * 2, cursor, .11, Math.min(2.6, .8 + units * .32));
      cursor += units * eighth;
    }
    for (let i = 0; i < CHORDS.length; i++) {
      const [beat, freqs] = CHORDS[i];
      const nextBeat = i + 1 < CHORDS.length ? CHORDS[i + 1][0] : 138;
      playPadChord(freqs, t0 + beat * eighth, (nextBeat - beat) * eighth + .4);
    }
    const phraseMs = Math.round((cursor - t0) * 1000);
    musicTimer = window.setTimeout(scheduleCarol, phraseMs + 8500 + Math.random() * 5000);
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
    playBells(.75);
    jingleTimer = window.setTimeout(jingle, 15000 + Math.random() * 12000);
  }

  function clearSchedulers() {
    window.clearTimeout(jingleTimer);
    window.clearTimeout(musicTimer);
    window.clearTimeout(hornTimer);
    startedLoops = false;
  }

  function startSchedulers() {
    if (!playing || startedLoops || !context || context.state !== 'running') return;
    startedLoops = true;
    master.gain.setTargetAtTime(.68, context.currentTime, .25);
    musicTimer = window.setTimeout(scheduleCarol, 1100);
    jingleTimer = window.setTimeout(jingle, 4500);
    hornTimer = window.setTimeout(scheduleHorn, 16000);
    onState(true);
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
    musicBus.frequency.value = 1850;
    const dry = context.createGain();
    dry.gain.value = .78;
    musicBus.connect(dry).connect(master);

    const wetFilter = context.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 1450;
    for (const [delaySec, panVal] of [[.29, -.45], [.37, .45]]) {
      const delay = context.createDelay(1);
      delay.delayTime.value = delaySec;
      const fb = context.createGain();
      fb.gain.value = .32;
      const wet = context.createGain();
      wet.gain.value = .28;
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
    padBus.frequency.value = 680;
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
      // Strokes arrive in ~45 ms batches, so length per batch is a fair speed.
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
