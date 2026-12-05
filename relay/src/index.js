// Wipe relay: one room per installation. Phones send wipe strokes; every other
// socket in the room (the screens and other phones) receives them. Screens also
// push lightweight live frames while at least one phone remote is connected so
// the wiping page shows the exact live frame behind the fog.

const MAX_WIPE = 4096;          // bytes; a batch of ~64 points fits easily
const MAX_FRAME = 140 * 1024;   // bytes; compact JPEG/WebP live preview frame
const MAX_PER_SECOND = 40;      // per socket, generous for fast rubs + frames

export class WipeRoom {
  constructor(state) {
    this.state = state;
    this.latestFrames = new Map();
    this.latestScene = null;
  }

  remoteCount() {
    let count = 0;
    for (const ws of this.state.getWebSockets()) {
      if (ws.deserializeAttachment()?.role === 'remote') count++;
    }
    return count;
  }

  broadcastPeers() {
    const payload = JSON.stringify({ type: 'peers', remotes: this.remoteCount() });
    for (const ws of this.state.getWebSockets()) {
      if (ws.deserializeAttachment()?.role !== 'remote') {
        try { ws.send(payload); } catch { /* closing */ }
      }
    }
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket upgrade.', { status: 426 });
    }
    const url = new URL(request.url);
    const role = url.searchParams.get('role') === 'remote' ? 'remote' : 'screen';
    const [client, server] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ role, windowStart: Date.now(), count: 0 });

    if (role === 'remote') {
      // Immediately hydrate a newly joined phone with the exact latest frames & scene.
      if (this.latestScene) {
        try { server.send(this.latestScene); } catch {}
      }
      for (const frame of this.latestFrames.values()) {
        try { server.send(frame); } catch {}
      }
      this.broadcastPeers();
    } else {
      try { server.send(JSON.stringify({ type: 'peers', remotes: this.remoteCount() })); } catch {}
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket, message) {
    if (typeof message !== 'string' || message.length > MAX_FRAME) return;

    const meta = socket.deserializeAttachment() ?? { role: 'screen', windowStart: 0, count: 0 };
    const now = Date.now();
    if (now - meta.windowStart > 1000) { meta.windowStart = now; meta.count = 0; }
    if (++meta.count > MAX_PER_SECOND) return;
    socket.serializeAttachment(meta);

    let data;
    try { data = JSON.parse(message); } catch { return; }

    if (data?.type === 'wipe' && message.length <= MAX_WIPE) {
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
      return;
    }

    if (data?.type === 'scene' && meta.role === 'screen') {
      const clean = JSON.stringify({
        type: 'scene',
        index: Number(data.index) || 0,
        name: String(data.name || '').slice(0, 48)
      });
      this.latestScene = clean;
      for (const peer of this.state.getWebSockets()) {
        if (peer !== socket && peer.deserializeAttachment()?.role === 'remote') {
          try { peer.send(clean); } catch {}
        }
      }
      return;
    }

    if (data?.type === 'frame' && meta.role === 'screen' && typeof data.dataUrl === 'string' && /^data:image\/(jpeg|webp|png);base64,/.test(data.dataUrl)) {
      const screen = String(data.screen || '').slice(0, 16);
      if (!screen) return;
      const clean = JSON.stringify({
        type: 'frame',
        screen,
        name: String(data.name || '').slice(0, 48),
        dataUrl: data.dataUrl
      });
      this.latestFrames.set(screen, clean);
      for (const peer of this.state.getWebSockets()) {
        if (peer !== socket && peer.deserializeAttachment()?.role === 'remote') {
          try { peer.send(clean); } catch {}
        }
      }
    }
  }

  webSocketClose(socket, code) {
    const wasRemote = socket.deserializeAttachment()?.role === 'remote';
    try { socket.close(code, 'closing'); } catch { /* already closed */ }
    if (wasRemote) this.broadcastPeers();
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
