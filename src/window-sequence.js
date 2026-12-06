import { createRoofBand } from './roof-band.js';

export const windowScenes = [
  // Warm (01) and Circle Limit Rain (02) are out of the rotation; their files stay in /variants.
  ['11-golden-gate', 'Golden Gate Bridge'],
  ['12-dolores-park', 'Dolores Park'],
  ['03-snowfall', 'Snowfall'],
  ['04-puddle-mirror', 'Puddle Mirror'],
  ['05-powell-street', 'Powell Street'],
  ['06-embarcadero', 'Embarcadero'],
  ['07-chinatown', 'Chinatown Lanterns'],
  ['08-painted-ladies', 'Painted Ladies'],
  ['09-ice-rink', 'Union Square Ice Rink'],
  ['10-train-window', 'BART Station']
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

function readPinnedIndex() {
  const pinned = new URLSearchParams(location.search).get('scene');
  return pinned ? windowScenes.findIndex(([id]) => id.startsWith(pinned)) : -1;
}

const pinnedIndex = readPinnedIndex();

// The ceiling's rain falls at this fraction of the circles' speed (?roofspeed=0.2..1).
const ROOF_FALL = Math.min(1, Math.max(.2, Number(new URLSearchParams(location.search).get('roofspeed')) || .45));
// ?roofstyle=1..6 picks how the ceiling continues the circles (see roof-band.js).
const roofStyle = Math.min(6, Math.max(1, Math.round(Number(new URLSearchParams(location.search).get('roofstyle')) || 1)));
// Scenes that paint their own flat view for the ceiling (?roofview).
const FLAT_ROOF_SCENES = new Set(['03-snowfall', '10-train-window', '11-golden-gate', '12-dolores-park']);
// Scenes whose roof view paints its own rain, so the roof shader adds no drops over it.
const OWN_RAIN_ROOF_SCENES = new Set(['12-dolores-park']);
// Top-down / bird's-eye scenes where roof raindrops fall straight down to the ground & ripple.
const TOP_DOWN_ROOF_SCENES = new Set(['03-snowfall', '04-puddle-mirror', '09-ice-rink', '10-train-window', '11-golden-gate']);
// Gentler dome curvature factors for roof views that read best less bowed (still curved, never flat).
const ROOF_BEND = { '03-snowfall': 0.56, '05-powell-street': 0.48, '06-embarcadero': 0.45, '07-chinatown': 0.67, '08-painted-ladies': 0.67 };

export const sceneDuration = readSceneDuration();

// All three screens run on the same UTC world clock (Date.now()) with distinct,
// never-colliding scene orders so visitors see 3 different themes at every moment:
//   arcade : 1 → 10  (k)
//   plaza  : 10 → 1  (9 - k)
//   roof   : 5 → 10 → 1 → 4  ((k + 4) % 10; even offset never collides with 9 - k)
export function sceneIndexForTrack(step, track = 'plaza') {
  if (pinnedIndex >= 0) return pinnedIndex;
  const n = windowScenes.length;
  const k = ((step % n) + n) % n;
  if (track === 'arcade') return k;
  if (track === 'roof') return (k + 4) % n;
  return n - 1 - k; // plaza: 10 → 1
}

export function createWindowSequence(onError, onLocalStroke = () => {}, { standalone = false, track = 'plaza' } = {}) {
  const isRoofTrack = track === 'roof';
  const lockName = 'hyperbolic-window-renderer-' + track;
  const channel = standalone || typeof BroadcastChannel === 'undefined'
    ? null
    : new BroadcastChannel('hyperbolic-window-sequence-' + track);
  const composite = document.createElement('canvas');
  composite.width = composite.height = SIZE;
  const context = composite.getContext('2d');
  const fogLayer = document.createElement('canvas');
  fogLayer.width = fogLayer.height = SIZE;
  const fogContext = fogLayer.getContext('2d');
  const lastFrame = document.createElement('canvas');
  lastFrame.width = lastFrame.height = SIZE;
  const lastContext = lastFrame.getContext('2d');
  const preview = document.createElement('canvas');
  preview.width = preview.height = 480;
  const previewContext = preview.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let views = [], current = null, incoming = null;
  let controller = null, release = null, rafId = 0, lastFrameAt = 0;
  let leading = false, fallbackRendering = false, bcFramesSupported = true;
  let followersUntil = 0, lastRemoteFrameAt = 0, watchdogTimer = 0, helloTimer = 0;
  let publishing = false, frameStep = null, lastName = '', lastFlat = false, lastTopDown = false, lastBend = 1, lastStreamAt = 0;
  let streamHandler = null, streamActive = false, streamDirty = false;

  const isRendering = () => leading || fallbackRendering;
  const isFlatEntry = (entry) => isRoofTrack && Boolean(entry?.ready && FLAT_ROOF_SCENES.has(windowScenes[entry.index][0]));
  // true: drops fall to the ground and ripple; 'own': the scene paints its own rain, so no drops are added.
  const isTopDownEntry = (entry) => {
    if (!isRoofTrack || !entry?.ready) return false;
    const id = windowScenes[entry.index][0];
    return TOP_DOWN_ROOF_SCENES.has(id) ? true : OWN_RAIN_ROOF_SCENES.has(id) ? 'own' : false;
  };

  const bendForEntry = (entry) => (isRoofTrack && entry?.ready ? (ROOF_BEND[windowScenes[entry.index][0]] ?? 1) : 1);

  function stepState(now) {
    const step = Math.floor(now / sceneDuration);
    const elapsed = now % sceneDuration;
    const index = sceneIndexForTrack(step, track);
    return { step, index, elapsed };
  }

  function present(source, step, name, flat = false, topDown = false, bend = 1) {
    lastFlat = flat;
    lastTopDown = topDown;
    lastBend = bend;
    lastContext.drawImage(source, 0, 0, SIZE, SIZE);
    frameStep = step;
    lastName = name;
    for (const { canvas, viewport, band } of views) {
      if (band) band.draw(source, flat, topDown, bend);
      else canvas.getContext('2d')?.drawImage(source, 0, 0, SIZE, SIZE);
      viewport.dataset.scene = name;
      viewport.dataset.slot = String(step);
    }
  }

  if (channel) {
    channel.onmessage = ({ data }) => {
      if (!data) return;
      if (data.type === 'hello-follower') {
        followersUntil = Date.now() + 12_000;
        return;
      }
      if (data.type !== 'frame') return;
      lastRemoteFrameAt = performance.now();
      if (fallbackRendering && !leading) stopRenderLoop();
      if (views.length && !leading) present(data.image, data.slot, data.name, Boolean(data.flat), data.topDown === 'own' ? 'own' : Boolean(data.topDown), Number(data.bend) || 1);
      data.image?.close?.();
    };
  }

  function removeEntry(entry) {
    if (!entry?.iframe) return;
    // Explicitly release the iframe's WebGL context so rotating scenes never exhaust browser GPU limits
    // or evict the roof's persistent WebGL context.
    try {
      const c = entry.iframe.contentDocument?.querySelector('#c');
      c?.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {}
    try { entry.iframe.src = 'about:blank'; } catch {}
    entry.iframe.remove();
  }

  function loadScene(step) {
    const index = sceneIndexForTrack(step, track);
    const iframe = document.createElement('iframe');
    iframe.className = 'variant-source';
    iframe.title = windowScenes[index][1] + ' (' + track + ') render source';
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
    const extra = isRoofTrack ? '&nodrops&roofview&fallscale=' + ROOF_FALL : '';
    iframe.src = '/variants/' + windowScenes[index][0] + '.html?screen=' + encodeURIComponent(track) + '&embedded' + extra;
    document.body.append(iframe);
    return entry;
  }

  function drawScene(entry, opacity, scale) {
    if (!entry?.ready || opacity <= 0) return;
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
    // Roof stays completely clear of fog; circular windows apply the fog mask.
    if (!isRoofTrack && glass && !glass.fog.classList.contains('off')) {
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
    // The glass overlay holds the snow story's flakes and frost: the circles only, never the roof.
    if (!isRoofTrack && glass?.overlay?.width) context.drawImage(glass.overlay, 0, 0, SIZE, SIZE);
    context.restore();
  }

  async function draw() {
    if (!isRendering()) return;
    const now = Date.now();
    const { step, elapsed } = stepState(now);
    if (!current) current = loadScene(step);
    const nextStep = current.step === step ? step + 1 : step;
    if (pinnedIndex < 0 && (current.step !== step || elapsed > sceneDuration - Math.min(PRELOAD_DURATION_MS, sceneDuration * 0.45))) {
      if (incoming?.step !== nextStep) {
        removeEntry(incoming);
        incoming = loadScene(nextStep);
      }
    }
    if (current.ready) {
      context.fillStyle = '#000';
      context.fillRect(0, 0, SIZE, SIZE);
      let flat = false, topDown = false, bend = 1;
      if (incoming?.ready && incoming.step === step) {
        const scheduledAt = step * sceneDuration;
        const started = Math.max(scheduledAt, incoming.readyAt);
        const progress = Math.min(1, Math.max(0, (now - started) / TRANSITION_DURATION_MS));
        const blend = progress * progress * (3 - 2 * progress);
        const sameKind = isFlatEntry(current) === isFlatEntry(incoming) && bendForEntry(current) === bendForEntry(incoming);
        const activeEntry = blend > .5 ? incoming : current;
        flat = isFlatEntry(activeEntry);
        topDown = isTopDownEntry(activeEntry);
        bend = bendForEntry(activeEntry);
        // Cinematic hyperbolic zoom transition (cut at midpoint if flat roof <-> band roof).
        drawScene(current, sameKind ? 1 - blend * 0.85 : (blend > .5 ? 0 : 1), reducedMotion.matches ? 1 : 1 + .42 * blend);
        drawScene(incoming, sameKind ? blend : (blend > .5 ? 1 : 0), reducedMotion.matches ? 1 : .74 + .26 * blend);
        if (progress >= 1) {
          removeEntry(current);
          current = incoming;
          incoming = null;
        }
      } else {
        flat = isFlatEntry(current);
        topDown = isTopDownEntry(current);
        bend = bendForEntry(current);
        drawScene(current, 1, 1);
      }
      const name = windowScenes[current.index][1];
      present(composite, current.step, name, flat, topDown, bend);
      if (streamActive && streamHandler && (streamDirty || now - lastStreamAt >= 180)) {
        lastStreamAt = now;
        streamDirty = false;
        previewContext.drawImage(composite, 0, 0, preview.width, preview.height);
        streamHandler({
          screen: track,
          index: current.index,
          name,
          dataUrl: preview.toDataURL('image/jpeg', 0.72)
        });
      }
      if (leading && channel && bcFramesSupported && !publishing && now < followersUntil) {
        publishing = true;
        let image = null;
        try {
          image = await createImageBitmap(composite);
          if (leading) channel.postMessage({ type: 'frame', image, flat, topDown, bend, slot: current.step, name });
        } catch {
          bcFramesSupported = false;
        } finally {
          image?.close?.();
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

    navigator.locks.request(lockName, { ifAvailable: true }, async (lock) => {
      if (lockResolved) return;
      if (lock) return holdLock(lock);
      clearTimeout(lockTimer);
      lockResolved = true;
      startFollowerWatchdog();
      navigator.locks.request(lockName, { signal: controller.signal }, async () => {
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
      if (frameStep !== null) present(lastFrame, frameStep, lastName, lastFlat, lastTopDown, lastBend);
      coordinate();
    },
    stroke(stroke) {
      if (!isRendering()) return;
      for (const entry of [current, incoming]) {
        entry?.iframe.contentWindow.wipeVariant?.({ ...stroke, type: 'wipe' });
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
