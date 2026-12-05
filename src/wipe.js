import * as T from 'three';

// "Wipe the glass": visitors rub a phone screen and the matching patch of a
// window clears. Strokes travel as normalized feed coordinates (0–1, y down)
// so a phone never needs to know the render size of the screen it wipes.

export const WIPE_CHANNEL = 'hyperbolic-wipe';
const REFOG_DELAY = 2.2;   // seconds a wiped patch stays clear before fog returns
const REFOG_TIME = 9;      // seconds for a fully wiped patch to fog over again
const MASK_LONG_SIDE = 256;

export function createWipeMasks(surfaces) {
  const masks = new Map();
  for (const { id, width, height } of surfaces) {
    const w = width >= height ? MASK_LONG_SIDE : Math.round(MASK_LONG_SIDE * width / height);
    const h = height > width ? MASK_LONG_SIDE : Math.round(MASK_LONG_SIDE * height / width);
    const clear = new Float32Array(w * h);
    const age = new Float32Array(w * h).fill(1e3);
    const bytes = new Uint8Array(w * h);
    const texture = new T.DataTexture(bytes, w, h, T.RedFormat, T.UnsignedByteType);
    texture.minFilter = texture.magFilter = T.LinearFilter;
    texture.needsUpdate = true;
    masks.set(id, { w, h, clear, age, bytes, texture, dirty: false, active: false });
  }
  const empty = masks.values().next().value?.texture ?? null;

  function stamp(mask, x, y, radius) {
    const { w, h, clear, age } = mask;
    const cx = x * w, cy = (1 - y) * h;   // texture rows run bottom to top
    const r = Math.max(1.5, radius * Math.min(w, h));
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.ceil(cy + r));
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const d = Math.hypot(i + .5 - cx, j + .5 - cy) / r;
        if (d >= 1) continue;
        const k = j * w + i;
        const soft = 1 - d * d;
        clear[k] = Math.min(1, clear[k] + soft * .85);
        age[k] = 0;
      }
    }
    mask.dirty = mask.active = true;
  }

  return {
    texture(id) {
      return masks.get(id)?.texture ?? empty;
    },

    // points: [[x, y], ...] in 0–1 feed space, y down. radius: fraction of the short side.
    stroke(id, points, radius = .07) {
      const mask = masks.get(id);
      if (!mask || !Array.isArray(points)) return;
      let previous = null;
      for (const point of points.slice(0, 64)) {
        const [x, y] = point.map(Number);
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        if (previous) {
          // Fill the gap between samples so a fast swipe leaves a continuous path.
          const steps = Math.ceil(Math.hypot(x - previous[0], y - previous[1]) / (radius * .35));
          for (let s = 1; s < steps; s++) {
            const t = s / steps;
            stamp(mask, previous[0] + (x - previous[0]) * t, previous[1] + (y - previous[1]) * t, radius);
          }
        }
        stamp(mask, x, y, radius);
        previous = [x, y];
      }
    },

    update(dt) {
      for (const mask of masks.values()) {
        if (!mask.active) continue;
        const { clear, age, bytes } = mask;
        let any = false;
        for (let k = 0; k < clear.length; k++) {
          if (clear[k] <= 0) continue;
          age[k] += dt;
          if (age[k] > REFOG_DELAY) clear[k] = Math.max(0, clear[k] - dt / REFOG_TIME);
          any = true;
        }
        if (any || mask.dirty) {
          for (let k = 0; k < clear.length; k++) bytes[k] = clear[k] * 255;
          mask.texture.needsUpdate = true;
        }
        mask.dirty = false;
        mask.active = any;
      }
    },

    // Share of the screen currently clear, 0–1. Drives the sound.
    clarity(id) {
      const mask = masks.get(id);
      if (!mask) return 0;
      let sum = 0;
      for (const v of mask.clear) sum += v;
      return sum / mask.clear.length;
    }
  };
}

const DEFAULT_PAGES_RELAY = 'wss://hyperbolic-node.dalrae-jin-work.workers.dev/ws?room=node';

// Relay address: ?relay=wss://… overrides the build-time VITE_WIPE_RELAY.
// "same-origin" means the site and relay are one Worker (npm run deploy:worker).
// When deployed on Cloudflare Pages (hyperbolic-node.pages.dev), automatically
// connect to our shared Durable Object relay so phones and screens share one room.
export function relayUrl(role = 'screen') {
  const fromQuery = new URLSearchParams(location.search).get('relay');
  let url = fromQuery || import.meta.env.VITE_WIPE_RELAY || '';
  if (url === 'same-origin') {
    url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?room=node';
  } else if (!url && location.hostname.endsWith('.pages.dev')) {
    url = DEFAULT_PAGES_RELAY;
  }
  if (!/^wss?:\/\//.test(url)) return '';
  const joiner = url.includes('?') ? '&' : '?';
  return url + joiner + 'role=' + encodeURIComponent(role);
}

// One transport for both sides. Same-browser tabs talk over BroadcastChannel,
// which needs no server; other devices go through the WebSocket relay.
export function connectWipe(onMessage, onStatus = () => {}, role = 'screen') {
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(WIPE_CHANNEL) : null;
  if (channel) channel.onmessage = ({ data }) => onMessage(data);
  let socket = null, retry = 0, closed = false;
  const url = relayUrl(role);

  function open() {
    if (!url || closed) return;
    socket = new WebSocket(url);
    socket.onopen = () => { retry = 0; onStatus('online'); };
    socket.onmessage = ({ data }) => {
      try { onMessage(JSON.parse(data)); } catch { /* ignore malformed frames */ }
    };
    socket.onclose = () => {
      onStatus('offline');
      if (!closed) setTimeout(open, Math.min(8000, 500 * 2 ** retry++));
    };
  }
  open();
  onStatus(url ? 'connecting' : 'local');

  return {
    send(message) {
      channel?.postMessage(message);
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
    close() {
      closed = true;
      channel?.close();
      socket?.close();
    }
  };
}

// Validates a message from the outside world before it touches a mask.
export function readStroke(message, surfaceIds) {
  if (!message || message.type !== 'wipe' || !surfaceIds.includes(message.screen)) return null;
  const radius = Math.min(.2, Math.max(.02, Number(message.radius) || .07));
  return { screen: message.screen, points: message.points, radius };
}
