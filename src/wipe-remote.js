import { connectWipe } from './wipe.js';
import { createSqueak } from './squeak.js';

// Ultra-lightweight frosted gray-circle wipe screens (no heavy background scene or video stream).
//   ?wipe=plaza  -> single gray circle synced to Window 1 (plaza)
//   ?wipe=arcade -> single gray circle synced to Window 2 (arcade)
//   ?wipe        -> both gray circles side-by-side (plaza + arcade)

const BRUSH = .085;
const SEND_EVERY = 35;
const GRID = 160;
const DELAY = 2.2;
const REFOG = 9;

function createGrayPad(surface, onStroke) {
  const wrap = document.createElement('section');
  wrap.className = 'wipe-pad';

  const heading = document.createElement('h2');
  heading.className = 'wipe-pad-label';
  heading.textContent = surface.label;

  const stage = document.createElement('div');
  stage.className = 'wipe-stage wipe-stage-gray';
  stage.dataset.shape = 'circle';
  stage.style.setProperty('--aspect', '1');

  const canvas = document.createElement('canvas');
  canvas.className = 'wipe-gray-canvas';
  canvas.width = canvas.height = 512;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', surface.label + ' frosted gray wipe circle. Rub to clear the fog.');
  stage.append(canvas);
  wrap.append(heading, stage);

  const ctx = canvas.getContext('2d');
  const clear = new Float32Array(GRID * GRID);
  const age = new Float32Array(GRID * GRID).fill(1e3);
  const trace = new Float32Array(GRID * GRID);

  // Offscreen fog mask at GRID x GRID for silky 60fps painting
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = maskCanvas.height = GRID;
  const maskCtx = maskCanvas.getContext('2d');
  const maskImg = maskCtx.createImageData(GRID, GRID);

  // Pre-rendered frosted gray disc so every frame is a cheap 2D composite
  const grayCanvas = document.createElement('canvas');
  grayCanvas.width = grayCanvas.height = 512;
  const gctx = grayCanvas.getContext('2d');
  const grad = gctx.createRadialGradient(220, 195, 24, 256, 256, 260);
  grad.addColorStop(0, '#9aa2a8');
  grad.addColorStop(.55, '#7e878f');
  grad.addColorStop(1, '#5e6770');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 512, 512);
  // Subtle frosted sheen
  const sheen = gctx.createLinearGradient(0, 0, 512, 512);
  sheen.addColorStop(0, 'rgba(255,255,255,.12)');
  sheen.addColorStop(.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,.12)');
  gctx.fillStyle = sheen;
  gctx.fillRect(0, 0, 512, 512);

  let dirty = true;
  let lastPt = null;

  function stamp(nx, ny, rr = BRUSH) {
    const r = GRID * rr;
    const cx = nx * GRID;
    const cy = ny * GRID;
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(GRID - 1, Math.ceil(cy + r));
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(GRID - 1, Math.ceil(cx + r));
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const d = Math.hypot(i + .5 - cx, j + .5 - cy) / r;
        if (d >= 1) continue;
        const k = j * GRID + i;
        clear[k] = Math.min(1, clear[k] + (1 - d * d) * .92);
        age[k] = 0;
        trace[k] = Math.max(trace[k], 1 - d * d * d);
      }
    }
    dirty = true;
  }

  function strokeTo(nx, ny, rr = BRUSH) {
    if (lastPt) {
      const steps = Math.ceil(Math.hypot(nx - lastPt[0], ny - lastPt[1]) / (rr * .27));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        stamp(lastPt[0] + (nx - lastPt[0]) * t, lastPt[1] + (ny - lastPt[1]) * t, rr);
      }
    }
    stamp(nx, ny, rr);
    lastPt = [nx, ny];
  }

  function applyRemote(points, radius = BRUSH) {
    const rr = Math.min(.2, Math.max(.02, Number(radius) || BRUSH));
    const keep = lastPt;
    lastPt = null;
    for (const p of points.slice(0, 64)) {
      const x = Number(p?.[0]);
      const y = Number(p?.[1]);
      if (Number.isFinite(x) && Number.isFinite(y)) strokeTo(x, y, rr);
    }
    lastPt = keep;
  }

  function render() {
    const d = maskImg.data;
    for (let k = 0; k < clear.length; k++) {
      const fogAlpha = (1 - clear[k]) * (1 - .32 * trace[k]);
      d[k * 4] = 255;
      d[k * 4 + 1] = 255;
      d[k * 4 + 2] = 255;
      d[k * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, fogAlpha)));
    }
    maskCtx.putImageData(maskImg, 0, 0);

    // Clear dark glass backing (revealed where wiped)
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#141a1f';
    ctx.fillRect(0, 0, 512, 512);

    // Frosted gray layer masked by wipe map
    ctx.save();
    ctx.drawImage(grayCanvas, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(maskCanvas, 0, 0, 512, 512);
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#141a1f';
    ctx.fillRect(0, 0, 512, 512);
    ctx.restore();
  }

  let prev = performance.now();
  function tick(now) {
    const dt = Math.min(.1, (now - prev) / 1000);
    prev = now;
    for (let k = 0; k < clear.length; k++) {
      if (trace[k] > 0) {
        trace[k] = Math.max(0, trace[k] - dt / 45);
        dirty = true;
      }
      if (clear[k] <= 0) continue;
      age[k] += dt;
      if (age[k] > DELAY) {
        clear[k] = Math.max(0, clear[k] - dt / REFOG);
        dirty = true;
      }
    }
    if (dirty) {
      dirty = false;
      render();
    }
    requestAnimationFrame(tick);
  }
  render();
  requestAnimationFrame(tick);

  // Pointer handling
  let pending = [];
  let flushTimer = 0;
  let lastSpeedPt = null;
  let lastSpeedT = 0;

  const pointFrom = (event) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    return [+x.toFixed(4), +y.toFixed(4)];
  };

  const flush = () => {
    flushTimer = 0;
    if (!pending.length) return;
    onStroke(surface.id, pending, BRUSH, 0, false);
    pending = pending.slice(-1);
  };

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    lastPt = null;
    pending = [];
    const p = pointFrom(e);
    if (!p) return;
    strokeTo(p[0], p[1], BRUSH);
    pending.push(p);
    lastSpeedPt = p;
    lastSpeedT = performance.now();
    onStroke(surface.id, [], BRUSH, 0, true);
    if (!flushTimer) flushTimer = window.setTimeout(flush, SEND_EVERY);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    const events = e.getCoalescedEvents?.() ?? [e];
    let lastP = null;
    for (const ev of events) {
      const p = pointFrom(ev);
      if (!p) continue;
      strokeTo(p[0], p[1], BRUSH);
      pending.push(p);
      lastP = p;
    }
    if (lastP && lastSpeedPt) {
      const now = performance.now();
      const dt = Math.max(.008, (now - lastSpeedT) / 1000);
      const speed = Math.hypot(lastP[0] - lastSpeedPt[0], lastP[1] - lastSpeedPt[1]) / dt;
      onStroke(surface.id, [], BRUSH, speed, false);
      lastSpeedPt = lastP;
      lastSpeedT = now;
    }
    if (!flushTimer && pending.length) flushTimer = window.setTimeout(flush, SEND_EVERY);
  });

  const end = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    lastPt = null;
    lastSpeedPt = null;
    flush();
    pending = [];
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  return { el: wrap, id: surface.id, applyRemote };
}

export function startRemote(surfaces) {
  const params = new URLSearchParams(location.search);
  const raw = (params.get('wipe') || '').trim().toLowerCase();
  const circleSurfaces = surfaces.filter(({ shape }) => shape === 'circle');
  const selected = raw === 'plaza' || raw === 'arcade'
    ? circleSurfaces.filter(({ id }) => id === raw)
    : circleSurfaces;

  const isPair = selected.length > 1;
  const root = document.createElement('main');
  root.className = 'wipe-remote' + (isPair ? ' wipe-remote-pair' : '');
  root.innerHTML = `
    <header class="wipe-head">
      <p class="eyebrow">RAINY CHRISTMAS · NODE</p>
      <h1>${isPair ? 'Wipe the glass' : 'Wipe ' + selected[0].label}</h1>
      <p class="wipe-lede">${isPair
        ? 'Rub either frosted circle to clear its window on the wall.'
        : 'Rub the circle below to clear the fog on ' + selected[0].label + '.'}</p>
    </header>
    <div class="wipe-pads"></div>
    <p class="wipe-status" role="status"></p>`;
  document.querySelector('.shell').append(root);

  const padsHost = root.querySelector('.wipe-pads');
  const status = root.querySelector('.wipe-status');
  const pads = new Map();

  let squeakCtx = null;
  let squeak = null;
  function rubSound(speed, starting) {
    try {
      if (!squeakCtx) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return;
        squeakCtx = new AudioCtor();
        squeak = createSqueak(squeakCtx, squeakCtx.destination);
      }
      if (starting && squeakCtx.state !== 'running') void squeakCtx.resume();
      if (squeakCtx.state === 'running') squeak?.rub(speed);
    } catch {}
  }

  let transport;
  for (const surface of selected) {
    const pad = createGrayPad(surface, (screenId, points, radius, speed, starting) => {
      if (speed > 0 || starting) rubSound(speed, starting);
      if (points.length) {
        transport?.send({ type: 'wipe', screen: screenId, points, radius });
      }
    });
    pads.set(surface.id, pad);
    padsHost.append(pad.el);
  }

  transport = connectWipe(
    (message) => {
      if (message?.type === 'wipe' && Array.isArray(message.points)) {
        pads.get(message.screen)?.applyRemote(message.points, message.radius);
      }
    },
    (state) => {
      status.textContent =
        state === 'live' ? 'Connected to live wall' :
        state === 'reconnecting' ? 'Reconnecting…' :
        'Connected to local screen';
    },
    'remote'
  );
}
