// The installation controls these frames so both LEDs receive the same pixels.
if (new URLSearchParams(location.search).has('embedded')) {
  // Mute individual embedded scene iframes so only the parent ceiling soundtrack plays (never overlapping carols).
  window.AudioContext = undefined;
  window.webkitAudioContext = undefined;
  Object.defineProperty(window, 'devicePixelRatio', { value: 1 });
  let nextId = 0;
  const callbacks = new Map();
  window.requestAnimationFrame = callback => {
    callbacks.set(++nextId, callback);
    return nextId;
  };
  window.cancelAnimationFrame = id => callbacks.delete(id);
  window.stepVariant = () => {
    const frame = [...callbacks.values()];
    callbacks.clear();
    const now = performance.now();
    for (const callback of frame) callback(now);
  };
}
