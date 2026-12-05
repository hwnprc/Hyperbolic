import * as T from 'three';
import heartfeltDrops from './shaders/heartfelt-drops.glsl?raw';
import ornamentReflections from './shaders/ornament-reflections.glsl?raw';
import rainRefraction from './shaders/rain-refraction.glsl?raw';

const rainLayer = 1;

const fragmentShader = [heartfeltDrops, ornamentReflections, rainRefraction].join('\n');

function fogLevel() {
  const value = Number(new URLSearchParams(location.search).get('fog'));
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

export function createGlassRain(wipeMasks = null) {
  const textures = new WeakMap();
  const shared = {
    uPlaza: { value: null },
    uCaptureOrigin: { value: new T.Vector2() },
    uCaptureSize: { value: new T.Vector2() },
    uTime: { value: 0 },
    // Fogged glass is off unless the page asks for it (?fog=0.8), so the
    // acceptance renders keep their dry, clear glass.
    uFog: { value: fogLevel() },
    uWipe: { value: null }
  };
  const bufferSize = new T.Vector2();

  return {
    attach(pane, width, height, seed, profile) {
      const material = new T.ShaderMaterial({
        name: pane.name + '_rain',
        uniforms: {
          ...shared,
          uPaneSize: { value: new T.Vector2(width, height) },
          uSeed: { value: seed },
          uFieldUnit: { value: profile.fieldUnit },
          uDropSize: { value: new T.Vector2(...profile.dropSize) },
          uRunoff: { value: profile.runoff },
          uBend: { value: profile.bend },
          uDispersion: { value: profile.dispersion },
          uGlint: { value: profile.glint },
          uSmallDrops: { value: profile.smallDrops ?? false }
        },
        vertexShader: `
          varying vec2 vPaneUV;
          varying vec3 vPanePosition;
          varying vec3 vPaneU;
          varying vec3 vPaneV;
          void main() {
            vPaneUV = uv;
            vPanePosition = (modelMatrix * vec4(position, 1.0)).xyz;
            vPaneU = normalize(modelMatrix[0].xyz);
            vPaneV = normalize(modelMatrix[1].xyz);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        forceSinglePass: true,
        side: T.DoubleSide,
        toneMapped: false
      });
      const overlay = new T.Mesh(pane.geometry, material);
      overlay.name = material.name;
      overlay.layers.set(rainLayer);
      overlay.renderOrder = pane.renderOrder;
      pane.add(overlay);
    },

    composite(renderer, scene, camera, x, y, w, h, seconds, surfaceId) {
      const ratio = renderer.getPixelRatio();
      const left = Math.round(x * ratio);
      const bottom = Math.round(y * ratio);
      renderer.getDrawingBufferSize(bufferSize);
      const width = Math.min(Math.round(w * ratio), bufferSize.x - left);
      const height = Math.min(Math.round(h * ratio), bufferSize.y - bottom);
      if (width < 1 || height < 1) return;

      let texture = textures.get(camera);
      if (!texture || texture.image.width !== width || texture.image.height !== height) {
        texture?.dispose();
        texture = new T.FramebufferTexture(width, height);
        texture.minFilter = texture.magFilter = T.LinearFilter;
        textures.set(camera, texture);
      }

      shared.uCaptureOrigin.value.set(left, bottom);
      shared.uCaptureSize.value.set(width, height);
      shared.uPlaza.value = texture;
      shared.uTime.value = seconds % 4096;
      shared.uWipe.value = wipeMasks?.texture(surfaceId) ?? null;
      renderer.copyFramebufferToTexture(texture, shared.uCaptureOrigin.value);

      // Reuse the opaque depth so foreground geometry correctly occludes rain.
      // The capture is read only in this pass.
      const background = scene.background;
      const originalMask = camera.layers.mask;
      try {
        scene.background = null;
        camera.layers.set(rainLayer);
        renderer.render(scene, camera);
      } finally {
        camera.layers.mask = originalMask;
        scene.background = background;
      }
    }
  };
}
