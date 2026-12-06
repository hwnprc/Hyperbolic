import { createRoofBand } from './roof-band.js';

export const windowScenes = [
  ['01-warm', 'Warm'],
  ['02-circle-limit', 'Circle Limit Rain'],
  ['03-snowfall', 'Snowfall'],
  ['04-puddle-mirror', 'Puddle Mirror'],
  ['05-powell-street', 'Powell Street'],
  ['06-embarcadero', 'Embarcadero'],
  ['07-chinatown', 'Chinatown Lanterns'],
  ['08-painted-ladies', 'Painted Ladies'],
  ['09-ice-rink', 'Ice Rink'],
  ['10-train-window', 'Train Window']
];

const DEFAULT_DURATION_MS = 180_000; // 3 minutes per scene
const TRANSITION_DURATION_MS = 2600;
const PRELOAD_DURATION_MS = 8000;
const SIZE = 1920;

function readSceneDuration() {
  const sec = Number(new URLSearchParams(location.search).get('every'));
  if (Number.isFinite(sec) && sec >= 5 && sec <= 3600) return Math.round(sec * 1000);
  return DEFAULT_DURATION_MS;
}

function readSyncedClock() {
  const params = new URLSearchParams(location.search);
  const rawStart = params.get('start');
  const rawT0 = params.get('t0');
  if (rawStart === null) return null;
  const idx = Number(rawStart);
  if (!Number.isInteger(idx) || idx < 0 || idx >= windowScenes.length) return null;
  const t0 = Number(rawT0);
  return {
    startIndex: idx,
    sessionStart: Number.isFinite(t0) && t0 > 0 ? t0 : Date.now()
  };
}

function pickRandomStartIndex() {
  const count = windowScenes.length;
  // ?scene=01-warm (or a name prefix) pins the starting scene, e.g. to compare roof styles.
  const pinned = new URLSearchParams(location.search).get('scene');
  const pinIndex = pinned ? windowScenes.findIndex(([id]) => id.startsWith(pinned)) : -1;
  if (pinIndex >= 0) return pinIndex;
  let last = -1;
  try { last = Number(sessionStorage.getItem('hyperbolic-last-start') ?? -1); } catch {}
  let next = Math.floor(Math.random() * count);
  if (count > 1 && next === last) next = (next + 1 + Math.floor(Math.random() * (count - 1))) % count;
  try { sessionStorage.setItem('hyperbolic-last-start', String(next)); } catch {}
  return next;
}

// The ceiling's rain falls at this fraction of the circles' speed (?roofspeed=0.2..1).
const ROOF_FALL = Math.min(1, Math.max(.2, Number(new URLSearchParams(location.search).get('roofspeed')) || .45));
// ?roofstyle=1..6 picks how the ceiling continues the circles (see roof-band.js).
const roofStyle = Math.min(6, Math.max(1, Math.round(Number(new URLSearchParams(location.search).get('roofstyle')) || 1)));

export const sceneDuration = readSceneDuration();

export function createWindowSequence(onError, onLocalStroke = () => {}, { standalone = false } = {}) {
  const channel = standalone || typeof BroadcastChannel === 'undefined'
    ? null
    : new BroadcastChannel('hyperbolic-window-sequence');
  const composite = document.createElement('canvas');
  composite.width = composite.height = SIZE;
  const context = composite.getContext('2d');
  const fogLayer = document.createElement('canvas');
  fogLayer.width = fogLayer.height = SIZE;
  const fogContext = fogLayer.getContext('2d');
  const lastFrame = document.createElement('canvas');
  lastFrame.width = lastFrame.height = SIZE;
  const lastContext = lastFrame.getContext('2d');
  // The roof gets the same frame without the windows' fog: nobody can reach the ceiling to wipe it.
  const clean = document.createElement('canvas');
  clean.width = clean.height = SIZE;
  const cleanContext = clean.getContext('2d');
  const lastClean = document.createElement('canvas');
  lastClean.width = lastClean.height = SIZE;
  const lastCleanContext = lastClean.getContext('2d');
  const preview = document.createElement('canvas');
  preview.width = preview.height = 480;
  const previewContext = preview.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Fresh random starting scene on every load/refresh, unless launched with a synced clock (?start=&t0=).
  const initialClock = readSyncedClock();
  let startIndex = initialClock ? initialClock.startIndex : pickRandomStartIndex();
  let sessionStart = initialClock ? initialClock.sessionStart : Date.now();
  let views = [], current = null, incoming = null;
  let controller = null, release = null, rafId = 0, lastFrameAt = 0;
  let leading = false, fallbackRendering = false, bcFramesSupported = true;
  let followersUntil = 0, lastRemoteFrameAt = 0, watchdogTimer = 0, helloTimer = 0;
  let publishing = false, frameStep = null, lastName = '', lastStreamAt = 0;
  // Any open roof, in this tab or another projector tab, asks the renderer for the fog-free frame.
  let roofWanted = true;
  let streamHandler = null, streamActive = false, streamDirty = false;

  const isRendering = () => leading || fallbackRendering;

  function stepState(now) {
    const sinceStart = Math.max(0, now - sessionStart);
    const step = Math.floor(sinceStart / sceneDuration);
    const elapsed = sinceStart % sceneDuration;
    const index = (startIndex + step) % windowScenes.length;
    return { step, index, elapsed };
  }

  function present(source, step, name, roofSource = source) {
    lastContext.drawImage(source, 0, 0, SIZE, SIZE);
    if (roofSource !== lastClean) lastCleanContext.drawImage(roofSource, 0, 0, SIZE, SIZE);
    frameStep = step;
    lastName = name;
    for (const { canvas, viewport, band } of views) {
      if (band) band.draw(roofSource);
      else canvas.getContext('2d')?.drawImage(source, 0, 0, SIZE, SIZE);
      viewport.dataset.scene = name;
      viewport.dataset.slot = String(step);
    }
  }

  function broadcastClock() {
    if (!channel || !leading) return;
    try { channel.postMessage({ type: 'clock', startIndex, sessionStart }); } catch {}
  }

  if (channel) {
    channel.onmessage = ({ data }) => {
      if (!data) return;
      if (data.type === 'hello-follower') {
        followersUntil = Date.now() + 12_000;
        if (leading) broadcastClock();
        return;
      }
      if (data.type === 'clock' && !leading) {
        if (Number.isInteger(data.startIndex) && Number.isFinite(data.sessionStart)) {
          const changed = data.startIndex !== startIndex || Math.abs(data.sessionStart - sessionStart) > 500;
          startIndex = data.startIndex;
          sessionStart = data.sessionStart;
          if (changed && fallbackRendering) {
            removeEntry(current);
            removeEntry(incoming);
            current = incoming = null;
          }
        }
        return;
      }
      if (data.type !== 'frame') return;
      lastRemoteFrameAt = performance.now();
      // If the leader resumed pushing frames, yield our local fallback to avoid duplicate GPU work.
      if (fallbackRendering && !leading) stopRenderLoop();
      if (views.length && !leading) present(data.image, data.slot, data.name, data.clean || data.image);
      data.image?.close?.();
      data.clean?.close?.();
    };
  }

  function removeEntry(entry) {
    entry?.iframe.remove();
    entry?.roof?.iframe.remove();
  }

  function loadScene(step) {
    const index = (startIndex + step) % windowScenes.length;
    const iframe = document.createElement('iframe');
    iframe.className = 'variant-source';
    iframe.title = windowScenes[index][1] + ' render source';
    iframe.tabIndex = -1;
    iframe.setAttribute('aria-hidden', 'true');
    const entry = { iframe, step, index, ready: false, readyAt: 0 };
    iframe.onload = () => {
      entry.ready = Boolean(iframe.contentWindow.stepVariant && iframe.contentDocument.querySelector('#c'));
      entry.readyAt = Date.now();
      if (!entry.ready) onError('Unable to load the next window scene. Reload to try again.');
      else if (isRendering() && !rafId) {
        void draw().catch(error => { onError(error.message); stop(); });
      }
    };
    iframe.src = '/variants/' + windowScenes[index][0] + '.html?screen=plaza&embedded';
    document.body.append(iframe);
    if (roofWanted) {
      // The ceiling renders its own copy of the same scene with the rain at a calmer pace:
      // the circles' speed reads as too fast on a 3840-pixel surface overhead.
      const roofFrame = document.createElement('iframe');
      roofFrame.className = 'variant-source variant-roof';
      roofFrame.title = windowScenes[index][1] + ' roof render source';
      roofFrame.tabIndex = -1;
      roofFrame.setAttribute('aria-hidden', 'true');
      entry.roof = { iframe: roofFrame, ready: false };
      roofFrame.onload = () => {
        entry.roof.ready = Boolean(roofFrame.contentWindow.stepVariant && roofFrame.contentDocument.querySelector('#c'));
      };
      roofFrame.src = '/variants/' + windowScenes[index][0] + '.html?screen=plaza&embedded&nodrops&roofview&fallscale=' + ROOF_FALL;
      document.body.append(roofFrame);
    }
    return entry;
  }

  function drawScene(entry, opacity, scale) {
    if (!entry?.ready) return;
    const win = entry.iframe.contentWindow;
    win.stepVariant();
    const canvas = entry.iframe.contentDocument.querySelector('#c');
    // Read the live WebGL canvas immediately after its draw, before buffer clearing.
    context.save();
    context.globalAlpha = opacity;
    context.translate(SIZE / 2, SIZE / 2);
    context.scale(scale, scale);
    context.translate(-SIZE / 2, -SIZE / 2);
    context.drawImage(canvas, 0, 0, SIZE, SIZE);
    const glass = win.variantGlass;
    if (glass?.behind?.width) context.drawImage(glass.behind, 0, 0, SIZE, SIZE);
    if (roofWanted) {
      let src = canvas, srcGlass = glass;
      if (entry.roof?.ready) {
        const rw = entry.roof.iframe.contentWindow;
        rw.stepVariant();
        src = entry.roof.iframe.contentDocument.querySelector('#c');
        srcGlass = rw.variantGlass;
      }
      cleanContext.save();
      cleanContext.globalAlpha = opacity;
      cleanContext.translate(SIZE / 2, SIZE / 2);
      cleanContext.scale(scale, scale);
      cleanContext.translate(-SIZE / 2, -SIZE / 2);
      cleanContext.drawImage(src, 0, 0, SIZE, SIZE);
      if (srcGlass?.behind?.width) cleanContext.drawImage(srcGlass.behind, 0, 0, SIZE, SIZE);
      if (srcGlass?.overlay?.width) cleanContext.drawImage(srcGlass.overlay, 0, 0, SIZE, SIZE);
      cleanContext.restore();
    }
    if (glass && !glass.fog.classList.contains('off')) {
      fogContext.clearRect(0, 0, SIZE, SIZE);
      fogContext.filter = 'blur(10px) brightness(1.07) saturate(.7)';
      fogContext.drawImage(canvas, 0, 0, SIZE, SIZE);
      fogContext.filter = 'none';
      fogContext.fillStyle = 'rgba(166,186,200,.27)';
      fogContext.fillRect(0, 0, SIZE, SIZE);
      fogContext.globalCompositeOperation = 'destination-in';
      fogContext.drawImage(glass.mask, 0, 0, SIZE, SIZE);
      fogContext.globalCompositeOperation = 'source-over';
      context.drawImage(fogLayer, 0, 0);
    }
    if (glass?.overlay?.width) context.drawImage(glass.overlay, 0, 0, SIZE, SIZE);
    context.restore();
  }

  async function draw() {
    if (!isRendering()) return;
    const now = Date.now();
    const { step, elapsed } = stepState(now);
    if (!current) current = loadScene(step);
    const nextStep = current.step === step ? step + 1 : step;
    if (current.step !== step || elapsed > sceneDuration - Math.min(PRELOAD_DURATION_MS, sceneDuration * 0.45)) {
      if (incoming?.step !== nextStep) {
        removeEntry(incoming);
        incoming = loadScene(nextStep);
      }
    }
    if (current.ready) {
      context.fillStyle = '#000';
      context.fillRect(0, 0, SIZE, SIZE);
      if (roofWanted) { cleanContext.fillStyle = '#000'; cleanContext.fillRect(0, 0, SIZE, SIZE); }
      if (incoming?.ready && incoming.step === step) {
        const scheduledAt = sessionStart + step * sceneDuration;
        const started = Math.max(scheduledAt, incoming.readyAt);
        const progress = Math.min(1, Math.max(0, (now - started) / TRANSITION_DURATION_MS));
        const blend = progress * progress * (3 - 2 * progress);
        // Cinematic hyperbolic zoom transition: current zooms past viewer while next zooms smoothly in
        drawScene(current, 1 - blend * 0.85, reducedMotion.matches ? 1 : 1 + .42 * blend);
        drawScene(incoming, blend, reducedMotion.matches ? 1 : .74 + .26 * blend);
        if (progress >= 1) {
          removeEntry(current);
          current = incoming;
          incoming = null;
        }
      } else {
        drawScene(current, 1, 1);
      }
      const name = windowScenes[current.index][1];
      present(composite, current.step, name, clean);
      if (streamActive && streamHandler && (streamDirty || now - lastStreamAt >= 180)) {
        lastStreamAt = now;
        streamDirty = false;
        previewContext.drawImage(composite, 0, 0, preview.width, preview.height);
        streamHandler({
          screen: 'plaza',
          index: current.index,
          name,
          dataUrl: preview.toDataURL('image/jpeg', 0.72)
        });
      }
      if (leading && channel && bcFramesSupported && !publishing && now < followersUntil) {
        publishing = true;
        let image = null, roofImage = null;
        try {
          image = await createImageBitmap(composite);
          roofImage = roofWanted ? await createImageBitmap(clean) : null;
          if (leading) channel.postMessage({ type: 'frame', image, clean: roofImage, slot: current.step, name });
        } catch {
          // Safari and some embedded contexts cannot clone ImageBitmap over BroadcastChannel;
          // followers automatically switch to synced local rendering via their watchdog.
          bcFramesSupported = false;
        } finally {
          image?.close?.();
          roofImage?.close?.();
          publishing = false;
        }
      }
    }
    if (!current.ready) return;
    if (isRendering()) {
      rafId = requestAnimationFrame((ts) => {
        if (!isRendering()) return;
        if (ts - lastFrameAt < 30) {
          rafId = requestAnimationFrame(() => {
            lastFrameAt = performance.now();
            void draw().catch(error => { onError(error.message); stop(); });
          });
          return;
        }
        lastFrameAt = ts;
        void draw().catch(error => { onError(error.message); stop(); });
      });
    }
  }

  function stopRenderLoop() {
    fallbackRendering = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
    removeEntry(current);
    removeEntry(incoming);
    current = incoming = null;
  }

  function stopFollowerTimers() {
    clearInterval(watchdogTimer);
    clearInterval(helloTimer);
    watchdogTimer = 0;
    helloTimer = 0;
  }

  function stop() {
    leading = false;
    stopFollowerTimers();
    stopRenderLoop();
    controller?.abort();
    controller = null;
    release?.();
    release = null;
  }

  function startRenderLoop() {
    if (rafId) return;
    lastFrameAt = 0;
    void draw().catch(error => { onError(error.message); stop(); });
  }

  function startLeading() {
    stopFollowerTimers();
    leading = true;
    fallbackRendering = false;
    broadcastClock();
    startRenderLoop();
  }

  function startFollowerWatchdog() {
    if (watchdogTimer) return;
    const ping = () => {
      if (!leading && channel && !document.hidden) {
        try { channel.postMessage({ type: 'hello-follower' }); } catch {}
      }
    };
    ping();
    helloTimer = setInterval(ping, 4000);
    const joinedAt = performance.now();
    watchdogTimer = setInterval(() => {
      if (leading || !views.length || document.hidden) return;
      const now = performance.now();
      const sinceFrame = lastRemoteFrameAt ? now - lastRemoteFrameAt : now - joinedAt;
      // If the leader tab is throttled behind popups or cannot clone bitmaps, render locally in sync.
      if (!fallbackRendering && sinceFrame > 900) {
        fallbackRendering = true;
        startRenderLoop();
      }
    }, 350);
  }

  function coordinate() {
    if (!views.length || document.hidden) { stop(); return; }
    if (controller || leading) return;
    if (standalone || !navigator.locks) {
      startLeading();
      return;
    }
    controller = new AbortController();
    let lockResolved = false;
    // If Web Locks IPC is unavailable or stalled in a sandboxed/embedded frame, start rendering anyway.
    const lockTimer = setTimeout(() => {
      if (lockResolved || !controller) return;
      lockResolved = true;
      controller = null;
      startLeading();
    }, 150);

    const holdLock = async (lock) => {
      clearTimeout(lockTimer);
      lockResolved = true;
      if (!lock) return false;
      await new Promise(resolve => {
        release = resolve;
        startLeading();
      });
      return true;
    };

    // Fast path: grab leadership immediately if no other tab holds the renderer lock.
    navigator.locks.request('hyperbolic-window-renderer', { ifAvailable: true }, async (lock) => {
      if (lockResolved) return;
      if (lock) return holdLock(lock);
      clearTimeout(lockTimer);
      lockResolved = true;
      // Another tab holds the lock: subscribe to its frames, with a 900ms synced local fallback,
      // and wait to take over leadership if that tab closes.
      startFollowerWatchdog();
      navigator.locks.request('hyperbolic-window-renderer', { signal: controller.signal }, async () => {
        await new Promise(resolve => {
          release = resolve;
          startLeading();
        });
      }).catch(error => {
        if (error.name === 'AbortError') return;
        controller = null;
        startLeading();
      });
    }).catch(error => {
      clearTimeout(lockTimer);
      if (lockResolved) return;
      lockResolved = true;
      if (error.name === 'AbortError') return;
      controller = null;
      startLeading();
    });
  }

  function attachDirectWipe(canvas, screenId) {
    let pending = [], flushTimer = 0;
    const flush = () => {
      flushTimer = 0;
      if (!pending.length) return;
      onLocalStroke(screenId, pending, .075);
      pending = pending.slice(-1);
    };
    const pushEvents = (event) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const list = event.getCoalescedEvents?.() ?? [event];
      for (const e of list) {
        const nx = (e.clientX - rect.left) / rect.width;
        const ny = (e.clientY - rect.top) / rect.height;
        if (nx < 0 || nx > 1 || ny < 0 || ny > 1) continue;
        pending.push([+nx.toFixed(4), +ny.toFixed(4)]);
      }
      if (!flushTimer && pending.length) flushTimer = setTimeout(flush, 45);
    };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      pending = [];
      pushEvents(e);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      pushEvents(e);
    });
    const end = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      flush();
      pending = [];
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  document.addEventListener('visibilitychange', coordinate);
  window.addEventListener('pagehide', stop);
  return {
    getClock() {
      return { startIndex, sessionStart };
    },
    setViews(next) {
      views = next.map(({ viewport, surface }) => {
        const roof = surface.shape === 'rectangle';
        let canvas = viewport.querySelector(roof ? '.roof-film' : '.window-film');
        if (!canvas) {
          canvas = document.createElement('canvas');
          canvas.className = roof ? 'roof-film' : 'window-film';
          canvas.width = roof ? 1920 : SIZE;
          canvas.height = roof ? Math.round(1920 * surface.height / surface.width) : SIZE;
          if (roof) canvas.band = createRoofBand(canvas, roofStyle);
          attachDirectWipe(canvas, surface.id);
          viewport.append(canvas);
        }
        return { viewport, canvas, band: canvas.band };
      });
      if (frameStep !== null) present(lastFrame, frameStep, lastName, lastClean);
      coordinate();
    },
    stroke(stroke) {
      if (!isRendering()) return;
      // Both circular windows display the same scene; roof wipes still feed the shared snow meter.
      const targetScreen = stroke.screen === 'roof' ? 'roof' : 'plaza';
      for (const entry of [current, incoming]) {
        entry?.iframe.contentWindow.wipeVariant?.({ ...stroke, type: 'wipe', screen: targetScreen });
        // The roof copy hears every wipe too, so its snow story keeps time with the circles.
        entry?.roof?.iframe.contentWindow?.wipeVariant?.({ ...stroke, type: 'wipe', screen: targetScreen });
      }
      if (streamActive) streamDirty = true;
    },
    setFrameStream(active, handler) {
      streamActive = Boolean(active);
      if (handler) streamHandler = handler;
      if (streamActive) streamDirty = true;
    }
  };
}
