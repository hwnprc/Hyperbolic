// Wipe relay: one room per installation. Phones send wipe strokes; every other
// socket in the room (the three screens, other phones) receives them.
// Uses Durable Object WebSocket hibernation, so an idle room costs nothing.

const MAX_MESSAGE = 4096;       // bytes; a batch of ~64 points fits easily
const MAX_PER_SECOND = 40;      // per socket, generous for a fast rub

export class WipeRoom {
  constructor(state) {
    this.state = state;
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket upgrade.', { status: 426 });
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ windowStart: Date.now(), count: 0 });
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket, message) {
    if (typeof message !== 'string' || message.length > MAX_MESSAGE) return;

    const meter = socket.deserializeAttachment() ?? { windowStart: 0, count: 0 };
    const now = Date.now();
    if (now - meter.windowStart > 1000) { meter.windowStart = now; meter.count = 0; }
    if (++meter.count > MAX_PER_SECOND) return;
    socket.serializeAttachment(meter);

    let data;
    try { data = JSON.parse(message); } catch { return; }
    if (data?.type !== 'wipe') return;

    // Re-serialize only the fields screens use, so nothing else is relayed.
    const clean = JSON.stringify({
      type: 'wipe',
      screen: String(data.screen).slice(0, 16),
      radius: Number(data.radius) || .07,
      points: Array.isArray(data.points)
        ? data.points.slice(0, 64).map((p) => [Number(p?.[0]) || 0, Number(p?.[1]) || 0])
        : []
    });
    for (const peer of this.state.getWebSockets()) {
      if (peer !== socket) {
        try { peer.send(clean); } catch { /* peer is closing */ }
      }
    }
  }

  webSocketClose(socket, code) {
    try { socket.close(code, 'closing'); } catch { /* already closed */ }
  }
}

// Deployed alone (relay/wrangler.jsonc) this serves only /ws. Deployed with the
// site (wrangler.worker.jsonc) every other path falls through to the built site.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/ws') {
      if (env.ASSETS) return env.ASSETS.fetch(request);
      if (url.pathname === '/') return new Response('Hyperbolic wipe relay. Connect to /ws?room=node');
      return new Response('Not found', { status: 404 });
    }
    const room = (url.searchParams.get('room') || 'node').slice(0, 32);
    const id = env.WIPE_ROOM.idFromName(room);
    return env.WIPE_ROOM.get(id).fetch(request);
  }
};
