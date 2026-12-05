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

export const sceneDuration = 180_000;
const transitionDuration = 2400;
const preloadDuration = 8000;
const size = 1920;

export function sequencePosition(now) {
  const slot = Math.floor(now / sceneDuration);
  return { slot, index: slot % windowScenes.length, elapsed: now % sceneDuration };
}

export function createWindowSequence(onError) {
  const channel = new BroadcastChannel('hyperbolic-window-sequence');
  const composite = document.createElement('canvas');
  composite.width = composite.height = size;
  const context = composite.getContext('2d');
  const fogLayer = document.createElement('canvas');
  fogLayer.width = fogLayer.height = size;
  const fogContext = fogLayer.getContext('2d');
  const lastFrame = document.createElement('canvas');
  lastFrame.width = lastFrame.height = size;
  const lastContext = lastFrame.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let views = [], current = null, incoming = null;
  let controller = null, release = null, timer = null, leading = false;
  let publishing = false, frameSlot = null, lastName = '';

  function present(source, slot, name) {
    lastContext.drawImage(source, 0, 0, size, size);
    frameSlot = slot;
    lastName = name;
    for (const { canvas, viewport } of views) {
      canvas.getContext('2d').drawImage(source, 0, 0, size, size);
      viewport.dataset.scene = name;
      viewport.dataset.slot = String(slot);
    }
  }

  channel.onmessage = ({ data }) => {
    if (data.type !== 'frame') return;
    if (views.length && !leading) present(data.image, data.slot, data.name);
    data.image.close();
  };

  function loadScene(slot) {
    const index = slot % windowScenes.length;
    const iframe = document.createElement('iframe');
    iframe.className = 'variant-source';
    iframe.title = windowScenes[index][1] + ' render source';
    iframe.tabIndex = -1;
    iframe.setAttribute('aria-hidden', 'true');
    const entry = { iframe, slot, ready: false, readyAt: 0 };
    iframe.onload = () => {
      entry.ready = Boolean(iframe.contentWindow.stepVariant && iframe.contentDocument.querySelector('#c'));
      entry.readyAt = Date.now();
      if (!entry.ready) onError('Unable to load the next window scene. Reload to try again.');
    };
    iframe.src = '/variants/' + windowScenes[index][0] + '.html?screen=plaza&embedded';
    document.body.append(iframe);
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
    context.translate(size / 2, size / 2);
    context.scale(scale, scale);
    context.translate(-size / 2, -size / 2);
    context.drawImage(canvas, 0, 0, size, size);
    const glass = win.variantGlass;
    if (glass && !glass.fog.classList.contains('off')) {
      fogContext.clearRect(0, 0, size, size);
      fogContext.filter = 'blur(10px) brightness(1.07) saturate(.7)';
      fogContext.drawImage(canvas, 0, 0, size, size);
      fogContext.filter = 'none';
      fogContext.fillStyle = 'rgba(166,186,200,.27)';
      fogContext.fillRect(0, 0, size, size);
      fogContext.globalCompositeOperation = 'destination-in';
      fogContext.drawImage(glass.mask, 0, 0, size, size);
      fogContext.globalCompositeOperation = 'source-over';
      context.drawImage(fogLayer, 0, 0);
    }
    context.restore();
  }

  async function draw() {
    if (!leading) return;
    const { slot, elapsed } = sequencePosition(Date.now());
    if (!current) current = loadScene(slot);
    const nextSlot = current.slot === slot ? slot + 1 : slot;
    if (current.slot !== slot || elapsed > sceneDuration - preloadDuration) {
      if (incoming?.slot !== nextSlot) {
        incoming?.iframe.remove();
        incoming = loadScene(nextSlot);
      }
    }
    if (current.ready) {
      context.fillStyle = '#000';
      context.fillRect(0, 0, size, size);
      if (incoming?.ready && incoming.slot === slot) {
        const started = Math.max(slot * sceneDuration, incoming.readyAt);
        const progress = Math.min(1, (Date.now() - started) / transitionDuration);
        const blend = progress * progress * (3 - 2 * progress);
        drawScene(current, 1, reducedMotion.matches ? 1 : 1 + .32 * blend);
        drawScene(incoming, blend, reducedMotion.matches ? 1 : 1.32 - .32 * blend);
        if (progress === 1) {
          current.iframe.remove();
          current = incoming;
          incoming = null;
        }
      } else {
        drawScene(current, 1, 1);
      }
      const name = windowScenes[current.slot % windowScenes.length][1];
      present(composite, slot, name);
      if (!publishing) {
        publishing = true;
        try {
          const image = await createImageBitmap(composite);
          if (leading) channel.postMessage({ type: 'frame', image, slot, name });
          image.close();
        } finally { publishing = false; }
      }
    }
    if (leading) timer = setTimeout(() => {
      void draw().catch(error => { onError(error.message); stop(); });
    }, 1000 / 30);
  }

  function stop() {
    leading = false;
    clearTimeout(timer);
    current?.iframe.remove();
    incoming?.iframe.remove();
    current = incoming = null;
    controller?.abort();
    controller = null;
    release?.();
    release = null;
  }

  function coordinate() {
    if (!views.length || document.hidden) { stop(); return; }
    if (controller) return;
    controller = new AbortController();
    // One tab renders. The board and both projector tabs share its completed frames.
    navigator.locks.request('hyperbolic-window-renderer', { signal: controller.signal }, async () => {
      leading = true;
      await new Promise(resolve => {
        release = resolve;
        void draw().catch(error => { onError(error.message); stop(); });
      });
    }).catch(error => {
      if (error.name !== 'AbortError') onError(error.message);
    });
  }

  document.addEventListener('visibilitychange', coordinate);
  window.addEventListener('pagehide', stop);
  return {
    setViews(next) {
      views = next.map(({ viewport }) => {
        let canvas = viewport.querySelector('.window-film');
        if (!canvas) {
          canvas = document.createElement('canvas');
          canvas.className = 'window-film';
          canvas.width = canvas.height = size;
          viewport.append(canvas);
        }
        return { viewport, canvas };
      });
      if (frameSlot === sequencePosition(Date.now()).slot) present(lastFrame, frameSlot, lastName);
      coordinate();
    },
    stroke(stroke) {
      if (!leading || stroke.screen === 'roof') return;
      for (const entry of [current, incoming]) {
        entry?.iframe.contentWindow.wipeVariant?.({ ...stroke, type: 'wipe', screen: 'plaza' });
      }
    }
  };
}
