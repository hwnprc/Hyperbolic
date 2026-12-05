import { connectWipe } from './wipe.js';

// The phone side of "Wipe the glass". The visitor rubs a small fogged pane;
// each stroke is sent, batched, as normalized points for the chosen screen.

const BRUSH = .085;        // fraction of the pane's short side
const SEND_EVERY = 45;     // ms between batches
const REFOG_ALPHA = .010;  // how fast the little pane fogs over again, per frame

const labels = { plaza: 'Plaza window', arcade: 'Arcade window', roof: 'Glass roof' };

export function startRemote(surfaces) {
  const root = document.createElement('main');
  root.className = 'wipe-remote';
  root.innerHTML = `
    <header class="wipe-head">
      <p class="eyebrow">RAINY CHRISTMAS · NODE</p>
      <h1>Wipe the glass</h1>
      <p class="wipe-lede">It is raining on the glass house. Rub the pane below to clear the window and look outside. The fog comes back, so keep wiping.</p>
    </header>
    <div class="wipe-picker" role="radiogroup" aria-label="Choose a window"></div>
    <div class="wipe-stage"><canvas class="wipe-pane" aria-label="Fogged pane. Rub to wipe the big screen."></canvas></div>
    <p class="wipe-status" role="status"></p>`;
  document.querySelector('.shell').append(root);

  const picker = root.querySelector('.wipe-picker');
  const stage = root.querySelector('.wipe-stage');
  const pane = root.querySelector('.wipe-pane');
  const status = root.querySelector('.wipe-status');
  const ctx = pane.getContext('2d');

  let surface = surfaces[Math.floor(Math.random() * surfaces.length)];
  const buttons = surfaces.map((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wipe-choice';
    b.setAttribute('role', 'radio');
    b.textContent = labels[s.id] ?? s.label;
    b.addEventListener('click', () => choose(s));
    picker.append(b);
    return [s, b];
  });

  const transport = connectWipe(() => {}, (state) => {
    status.textContent = {
      online: 'Connected to the room.',
      connecting: 'Connecting to the room…',
      offline: 'Lost the room. Reconnecting…',
      local: 'Wiping screens open in this browser.'
    }[state] ?? '';
  });

  function choose(next) {
    surface = next;
    for (const [s, b] of buttons) b.setAttribute('aria-checked', String(s === surface));
    stage.dataset.shape = surface.shape;
    stage.style.setProperty('--aspect', surface.width + ' / ' + surface.height);
    requestAnimationFrame(() => { size(); fogAll(); });
  }

  let w = 0, h = 0;
  function size() {
    const rect = pane.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = Math.max(1, Math.round(rect.width * dpr));
    h = Math.max(1, Math.round(rect.height * dpr));
    pane.width = w;
    pane.height = h;
  }

  function fogLayer(alpha) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(176,196,206,${alpha})`);
    g.addColorStop(1, `rgba(138,160,174,${alpha})`);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  function fogAll() { ctx.clearRect(0, 0, w, h); fogLayer(.94); }

  // Pointer handling: draw locally at once, send in small batches.
  let pending = [], last = null, timer = 0;
  const brushPx = () => BRUSH * Math.min(w, h);

  function wipeAt(x, y) {
    ctx.globalCompositeOperation = 'destination-out';
    const r = brushPx();
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(.7, 'rgba(0,0,0,.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    if (last) {
      const steps = Math.ceil(Math.hypot(x - last[0], y - last[1]) / (r * .3));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        ctx.save();
        ctx.translate(last[0] + (x - last[0]) * t - x, last[1] + (y - last[1]) * t - y);
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    last = [x, y];
  }

  function flush() {
    timer = 0;
    if (!pending.length) return;
    transport.send({ type: 'wipe', screen: surface.id, points: pending, radius: BRUSH });
    pending = pending.slice(-1);   // keep the last point so the next batch connects
  }

  function onMove(event) {
    if (!pane.hasPointerCapture(event.pointerId)) return;
    const rect = pane.getBoundingClientRect();
    const events = event.getCoalescedEvents?.() ?? [event];
    for (const e of events) {
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) continue;
      wipeAt(nx * w, ny * h);
      pending.push([+nx.toFixed(4), +ny.toFixed(4)]);
    }
    if (!timer) timer = setTimeout(flush, SEND_EVERY);
  }

  pane.addEventListener('pointerdown', (e) => {
    pane.setPointerCapture(e.pointerId);
    last = null;
    pending = [];
    navigator.vibrate?.(8);
    onMove(e);
  });
  pane.addEventListener('pointermove', onMove);
  const end = (e) => {
    if (pane.hasPointerCapture(e.pointerId)) pane.releasePointerCapture(e.pointerId);
    flush();
    pending = [];
    last = null;
  };
  pane.addEventListener('pointerup', end);
  pane.addEventListener('pointercancel', end);

  // The little pane fogs over again, like the big one.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  (function refog() {
    if (w && !reduced) fogLayer(REFOG_ALPHA);
    requestAnimationFrame(refog);
  })();

  addEventListener('resize', () => { size(); fogAll(); });
  choose(surface);
}
