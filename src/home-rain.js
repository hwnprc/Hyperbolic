// Light rain over the homepage, as if the page were a window: thin slanted streaks falling past,
// and drops that land on the glass, bead there, and now and then run down leaving a faint trail.
// One fixed canvas that never takes a click. Paused while the tab is hidden; still for reduced motion.

export function createHomeRain() {
  const canvas = document.createElement('canvas');
  canvas.className = 'home-rain';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const SLANT = .16;
  let w = 0, h = 0, dpr = 1, streaks = [], beads = [], raf = 0, last = 0, on = false;

  const streak = (anywhere) => {
    const z = Math.random();
    return { x: Math.random() * (w + 200) - 100, y: anywhere ? Math.random() * h : -40 - Math.random() * 200,
      len: 10 + z * 26, v: 380 + z * 520, a: .05 + z * .13, lw: .6 + z * .8 };
  };
  const bead = () => ({ x: Math.random() * w, y: Math.random() * h * .95, r: 2.6 + Math.pow(Math.random(), 2) * 7.5,
    age: 0, life: 6 + Math.random() * 10, run: Math.random() < .35, vy: 0, trail: [] });

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(110, w * h / 14000));
    while (streaks.length < n) streaks.push(streak(true));
    streaks.length = n;
    const m = Math.round(Math.min(46, w * h / 30000));
    while (beads.length < m) { const b = bead(); b.age = Math.random() * b.life; beads.push(b); }
    beads.length = m;
  }

  function drawBead(b) {
    const fade = Math.min(1, b.age / .4, (b.life - b.age) / 1.2);
    if (fade <= 0) return;
    const { x, y, r } = b;
    /* faint trail left by a running drop */
    if (b.trail.length > 1) {
      ctx.strokeStyle = `rgba(200,220,235,${.12 * fade})`; ctx.lineWidth = r * .7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.trail[0][0], b.trail[0][1]);
      for (const p of b.trail) ctx.lineTo(p[0], p[1]);
      ctx.stroke();
    }
    /* the drop: darker body, a warm glint of window light on top, a bright rim below */
    const g = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r);
    g.addColorStop(0, `rgba(255,236,200,${.7 * fade})`);
    g.addColorStop(.35, `rgba(150,175,195,${.24 * fade})`);
    g.addColorStop(.8, `rgba(20,32,45,${.38 * fade})`);
    g.addColorStop(1, `rgba(225,238,248,${.5 * fade})`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, r * .92, r, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${.6 * fade})`;
    ctx.beginPath(); ctx.arc(x - r * .32, y - r * .38, r * .2, 0, 6.283); ctx.fill();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    for (const s of streaks) {
      ctx.strokeStyle = `rgba(205,220,235,${s.a})`; ctx.lineWidth = s.lw;
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.len * SLANT, s.y + s.len); ctx.stroke();
    }
    for (const b of beads) drawBead(b);
  }

  function step(dt) {
    for (let i = 0; i < streaks.length; i++) {
      const s = streaks[i];
      s.y += s.v * dt; s.x -= s.v * dt * SLANT;
      if (s.y > h + 40) streaks[i] = streak(false);
    }
    for (let i = 0; i < beads.length; i++) {
      const b = beads[i];
      b.age += dt;
      /* a heavy drop starts to run after a while, gathering speed, wobbling a little */
      if (b.run && b.age > 1.5 && b.r > 4.5) {
        b.vy = Math.min(140, b.vy + 40 * dt);
        b.y += b.vy * dt; b.x += Math.sin(b.age * 3) * .2;
        b.trail.push([b.x, b.y - b.r]); if (b.trail.length > 40) b.trail.shift();
      }
      if (b.age > b.life || b.y > h + 10) beads[i] = bead();
    }
  }

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    step(dt); draw();
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (raf || !on || document.hidden) return;
    if (reduced.matches) { streaks.length = 0; draw(); return; }
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  resize();
  return {
    setVisible(visible) {
      on = visible;
      canvas.hidden = !visible;
      if (visible) start(); else stop();
    }
  };
}
