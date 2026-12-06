// A light snowfall over the homepage: soft flakes of a few sizes drifting down and swaying,
// nearer ones bigger, brighter and faster. Drawn on one fixed canvas behind nothing clickable
// (pointer-events: none). Stops while the page is hidden; a still scatter for reduced motion.

export function createHomeSnow() {
  const canvas = document.createElement('canvas');
  canvas.className = 'home-snow';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let w = 0, h = 0, dpr = 1, flakes = [], raf = 0, last = 0, on = false;

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(140, w * h / 11000));
    while (flakes.length < count) flakes.push(make(true));
    flakes.length = count;
  }
  function make(anywhere) {
    const z = Math.random();                       // 0 far .. 1 near
    return {
      x: Math.random() * w, y: anywhere ? Math.random() * h : -10,
      r: .8 + z * z * 2.6, v: 12 + z * 38, a: .25 + z * .55,
      sway: 8 + z * 22, ph: Math.random() * 6.28, f: .3 + Math.random() * .5
    };
  }
  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    for (const s of flakes) {
      const x = s.x + Math.sin(t * s.f + s.ph) * s.sway;
      const g = ctx.createRadialGradient(x, s.y, 0, x, s.y, s.r * 2.2);
      g.addColorStop(0, `rgba(255,252,245,${s.a})`);
      g.addColorStop(.45, `rgba(255,248,235,${s.a * .55})`);
      g.addColorStop(1, 'rgba(255,245,230,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, s.y, s.r * 2.2, 0, 6.283); ctx.fill();
    }
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    for (let i = 0; i < flakes.length; i++) {
      const s = flakes[i];
      s.y += s.v * dt;
      if (s.y > h + 10) flakes[i] = make(false);
    }
    draw(now / 1000);
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (raf || !on || document.hidden) return;
    if (reduced.matches) { draw(0); return; }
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
