// A finger rubbing wet glass: soft breathy friction that follows the speed of the stroke,
// with a faint squeak riding on top when the rub is quick. Quiet by design.
//
// createSqueak(context, destination) -> { rub(speed), rest() }
//   speed: screen-widths per second (0 = still, ~1 = a brisk wipe, 3+ = scrubbing).

export function createSqueak(context, destination) {
  // Friction: looped noise through a narrow band that rises with speed.
  const length = context.sampleRate * 2;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const noise = context.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const band = context.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1600;
  band.Q.value = 4.5;
  const rubGain = context.createGain();
  rubGain.gain.value = 0;
  noise.connect(band).connect(rubGain).connect(destination);
  noise.start();

  // Squeak: a thin sine that glides with speed and wobbles a little, like skin on glass.
  const tone = context.createOscillator();
  tone.type = 'sine';
  tone.frequency.value = 1300;
  const wobble = context.createOscillator();
  wobble.frequency.value = 23;
  const wobbleDepth = context.createGain();
  wobbleDepth.gain.value = 18;
  wobble.connect(wobbleDepth).connect(tone.frequency);
  const toneGain = context.createGain();
  toneGain.gain.value = 0;
  tone.connect(toneGain).connect(destination);
  tone.start();
  wobble.start();

  let restTimer = 0;
  return {
    rub(speed) {
      const now = context.currentTime;
      const s = Math.max(0, Math.min(4, speed || 0));
      band.frequency.setTargetAtTime(1300 + s * 900, now, .04);
      rubGain.gain.setTargetAtTime(Math.min(.16, .025 + s * .05), now, .03);
      const squeak = s > .7 ? Math.min(.035, (s - .7) * .02) : 0;
      tone.frequency.setTargetAtTime(1150 + s * 380 + Math.random() * 60, now, .05);
      toneGain.gain.setTargetAtTime(squeak, now, .03);
      clearTimeout(restTimer);
      restTimer = setTimeout(() => this.rest(), 140);
    },
    rest() {
      const now = context.currentTime;
      rubGain.gain.setTargetAtTime(0, now, .08);
      toneGain.gain.setTargetAtTime(0, now, .05);
    }
  };
}

// Path length of a batch of normalized points, for turning a stroke into a speed.
export function strokeLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (a && b) total += Math.hypot((+b[0] || 0) - (+a[0] || 0), (+b[1] || 0) - (+a[1] || 0));
  }
  return total;
}
