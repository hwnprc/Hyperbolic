import { connectWipe } from './wipe.js';
import { createWindowSequence } from './window-sequence.js';
import { createSqueak } from './squeak.js';

// The phone side of "Wipe the glass": a direct live circular mirror of what is
// currently showing on the circular window screen. When a screen is online in
// the room, its live frames (scene, fog, wipes, writing traces, frost, snow)
// stream right into this circle; when opened alone, it runs the same circular
// window locally so wiping still works identically.

const BRUSH = .085;
const SEND_EVERY = 40;

export function startRemote(surfaces) {
  const root = document.createElement('main');
  root.className = 'wipe-remote';
  root.innerHTML = `
    <header class="wipe-head">
      <p class="eyebrow">RAINY CHRISTMAS · NODE</p>
      <h1>Wipe the glass</h1>
      <p class="wipe-lede">Rub the window below to clear the fog together. Keep wiping to turn the rain to snow.</p>
    </header>
    <div class="wipe-stage" data-shape="circle" style="--aspect: 1920 / 1904">
      <img class="wipe-mirror" alt="Live view of the circular window" hidden />
      <div class="wipe-local feed" data-shape="circle" style="--aspect: 1920 / 1904"></div>
      <div class="wipe-touch" role="img" aria-label="Fogged circular window. Rub to wipe the screen clear."></div>
    </div>
    <p class="wipe-status" role="status"></p>`;
  document.querySelector('.shell').append(root);

  const stage = root.querySelector('.wipe-stage');
  const mirror = root.querySelector('.wipe-mirror');
  const localHost = root.querySelector('.wipe-local');
  const touchLayer = root.querySelector('.wipe-touch');
  const status = root.querySelector('.wipe-status');

  const circleSurface = surfaces.find(({ shape }) => shape === 'circle') ?? surfaces[0];
  let connectionLabel = '';
  let sceneLabel = '';
  let mirroring = false;
  let localSequence = null;

  function renderStatus() {
    status.textContent = [sceneLabel, connectionLabel].filter(Boolean).join(' · ');
  }

  function stopLocalFallback() {
    if (!localSequence) return;
    localSequence.setViews([]);
    localSequence = null;
    localHost.hidden = true;
  }

  function startLocalFallback() {
    if (mirroring || localSequence) return;
    localHost.hidden = false;
    localSequence = createWindowSequence(
      (msg) => { status.textContent = msg; },
      () => {},
      { standalone: true }
    );
    localSequence.setViews([{ viewport: localHost, surface: circleSurface }]);
  }

  const transport = connectWipe(
    (message) => {
      if (message?.type === 'frame' && typeof message.dataUrl === 'string' && message.screen !== 'roof') {
        if (!mirroring) {
          mirroring = true;
          stopLocalFallback();
          mirror.hidden = false;
        }
        mirror.src = message.dataUrl;
        if (message.name) {
          sceneLabel = message.name;
          renderStatus();
        }
      } else if (message?.type === 'scene' && message.name) {
        sceneLabel = message.name;
        renderStatus();
      }
    },
    (state) => {
      connectionLabel = {
        online: 'Connected to the room',
        connecting: 'Connecting to the room…',
        offline: 'Lost the room — reconnecting…',
        local: 'Connected to local screen'
      }[state] ?? '';
      renderStatus();
    },
    'remote'
  );

  // Announce presence to same-browser screens over BroadcastChannel so they stream frames.
  const ping = () => transport.send({ type: 'hello', role: 'remote' });
  ping();
  const pingTimer = setInterval(ping, 3500);
  window.addEventListener('pagehide', () => clearInterval(pingTimer));

  // If no big screen streams a live frame within 900ms, run the exact same circular window locally.
  setTimeout(startLocalFallback, 900);

  // Touch / pointer wiping on the circular glass sends strokes straight to the room (and local copy if active).
  let pending = [], flushTimer = 0;
  // The phone answers your finger with a soft glass squeak (started on the first touch,
  // since browsers only allow sound after a gesture).
  let squeakAudio = null, lastPoint = null, lastAt = 0;
  function startSqueak() {
    if (squeakAudio) { if (squeakAudio.context.state !== 'running') squeakAudio.context.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    const context = new Audio();
    const out = context.createGain();
    out.gain.value = 1.4;
    out.connect(context.destination);
    squeakAudio = { context, squeak: createSqueak(context, out) };
  }

  function flush() {
    flushTimer = 0;
    if (!pending.length) return;
    const message = { type: 'wipe', screen: 'plaza', points: pending, radius: BRUSH };
    transport.send(message);
    if (!mirroring && localSequence) localSequence.stroke(message);
    pending = pending.slice(-1);
  }

  function onMove(event) {
    if (!touchLayer.hasPointerCapture(event.pointerId)) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const events = event.getCoalescedEvents?.() ?? [event];
    for (const e of events) {
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) continue;
      pending.push([+nx.toFixed(4), +ny.toFixed(4)]);
      const at = e.timeStamp || performance.now();
      if (lastPoint && squeakAudio) {
        const dt = Math.max(.008, (at - lastAt) / 1000);
        squeakAudio.squeak.rub(Math.hypot(nx - lastPoint[0], ny - lastPoint[1]) / dt);
      }
      lastPoint = [nx, ny];
      lastAt = at;
    }
    if (!flushTimer && pending.length) flushTimer = setTimeout(flush, SEND_EVERY);
  }

  touchLayer.addEventListener('pointerdown', (e) => {
    touchLayer.setPointerCapture(e.pointerId);
    pending = [];
    lastPoint = null;
    startSqueak();
    navigator.vibrate?.(8);
    onMove(e);
  });
  touchLayer.addEventListener('pointermove', onMove);
  const end = (e) => {
    if (touchLayer.hasPointerCapture(e.pointerId)) touchLayer.releasePointerCapture(e.pointerId);
    flush();
    pending = [];
    lastPoint = null;
    squeakAudio?.squeak.rest();
  };
  touchLayer.addEventListener('pointerup', end);
  touchLayer.addEventListener('pointercancel', end);
}
