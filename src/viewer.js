import * as T from 'three';
import { studioCameras } from './cameras.js';
import { createGlassRain } from './glass-rain.js';
import { createPlaza } from './plaza.js';

export function createViewer(canvas, surfaces, onReady, wipeMasks = null) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.autoClear = false;

  const rain = createGlassRain(wipeMasks);
  const { scene, lens, halo, update } = createPlaza(rain);
  const cameras = studioCameras(surfaces);
  lens.strength.value = .88;
  let views = [];
  let width = 0, height = 0, density = 0;
  let ready = false;
  let lastSeconds = 0;

  function draw(frameTime) {
    if (document.hidden) return;
    const pixelRatio = Math.min(devicePixelRatio, views.length === 1 ? 2 : 1.5);
    if (width !== canvas.clientWidth || height !== canvas.clientHeight || pixelRatio !== density) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      density = pixelRatio;
      renderer.setPixelRatio(density);
      renderer.setSize(width, height, false);
    }

    const seconds = (performance.timeOrigin + frameTime) / 1000;
    update(seconds);
    if (wipeMasks) wipeMasks.update(lastSeconds ? Math.min(.1, seconds - lastSeconds) : 0);
    lastSeconds = seconds;
    renderer.setScissorTest(false);
    renderer.setClearColor(views.length === 1 ? 0x000000 : 0x0a1217);
    renderer.clear();
    renderer.setScissorTest(true);

    for (const { viewport, surface } of views) {
      const rect = viewport.getBoundingClientRect();
      const x = Math.max(0, rect.left);
      const y = Math.max(0, height - rect.bottom);
      const right = Math.min(width, rect.right);
      const top = Math.min(height, height - rect.top);
      if (right <= x || top <= y) continue;

      const camera = cameras.get(surface.id);
      const isRoof = surface.id === 'roof';
      lens.strength.value = isRoof ? .24 : .88;
      lens.groundHeight.value = isRoof ? 0 : camera.position.y;
      halo.setViewportScale(height > 0 ? rect.height / height : 1);
      renderer.setViewport(rect.left, height - rect.bottom, rect.width, rect.height);
      renderer.setScissor(x, y, right - x, top - y);
      renderer.clearDepth();
      renderer.render(scene, camera);
      rain.composite(renderer, scene, camera, x, y, right - x, top - y, seconds, surface.id);
    }
    renderer.setScissorTest(false);
    if (!ready) {
      ready = true;
      canvas.dataset.view = views.length === 1 ? 'projection' : 'screens';
      onReady();
    }
  }

  return {
    setViews(nextViews) {
      const wasActive = views.length > 0;
      views = nextViews;
      ready = false;
      delete canvas.dataset.view;
      if (Boolean(views.length) !== wasActive) renderer.setAnimationLoop(views.length ? draw : null);
    }
  };
}
