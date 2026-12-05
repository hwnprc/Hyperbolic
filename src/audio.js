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

export function createSceneAudio(onState) {
  let context, master, jingleTimer, suspendTimer;
  let playing = false;
  let revision = 0;

  function jingle() {
    if (!playing || context.state !== 'running') return;
    for (const [offset, pitch] of [[0, 1318.5], [.092, 1760], [.24, 1568]]) {
      const start = context.currentTime + offset;
      const level = context.createGain();
      level.gain.setValueAtTime(.0001, start);
      level.gain.exponentialRampToValueAtTime(.016, start + .015);
      level.gain.exponentialRampToValueAtTime(.0001, start + .83);
      level.connect(master);

      for (const [multiple, gain] of [[1, 1], [2.39, .24]]) {
        const tone = context.createOscillator();
        const overtone = context.createGain();
        tone.frequency.value = pitch * multiple;
        overtone.gain.value = gain;
        tone.connect(overtone).connect(level);
        tone.start(start);
        tone.stop(start + .85);
        tone.onended = () => {
          tone.disconnect();
          overtone.disconnect();
          if (multiple === 2.39) level.disconnect();
        };
      }
    }
    jingleTimer = window.setTimeout(jingle, 23000 + Math.random() * 15000);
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
    noise.loop = true;
    noise.connect(master);
    noise.start();
    return true;
  }

  return {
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
