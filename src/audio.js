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

export function createSceneAudio(onState) {
  let context, master, bells, jingleTimer, suspendTimer;
  let playing = false;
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

  function jingle() {
    if (!playing || context.state !== 'running') return;
    playBells();
    jingleTimer = window.setTimeout(jingle, 13000 + Math.random() * 12000);
  }

  function initialize() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    context = new Audio();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    const noise = context.createBufferSource();
    noise.buffer = rainBuffer(context);
    bells = sleighBellsBuffer(context);
    noise.loop = true;
    noise.connect(master);
    noise.start();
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

    setPlaying(next) {
      if (playing === next) return;
      playing = next;
      const request = ++revision;
      window.clearTimeout(jingleTimer);
      window.clearTimeout(suspendTimer);
      if (next) {
        try {
          if (!context && !initialize()) throw new Error('Web Audio unavailable');
          context.resume().then(() => {
            if (request !== revision) return;
            master.gain.setTargetAtTime(.65, context.currentTime, .16);
            jingleTimer = window.setTimeout(jingle, 3400);
            onState(true);
          }).catch(() => {
            if (request !== revision) return;
            playing = false;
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
