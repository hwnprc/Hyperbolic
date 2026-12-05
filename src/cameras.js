import * as T from 'three';

// True hyperbolic reverse-perspective lens:
// Apparent size grows super-linearly with depth so distant buildings, arches,
// and lampposts measure visibly larger in pixels than matching nearby features,
// while anchoring vertical expansion to the ground plane (uGroundHeight) so
// building bases, pedestrian feet, and wet reflections stay firmly grounded.
export function reversePerspective() {
  const strength = { value: 0 };
  const groundHeight = { value: 0 };
  const materials = new Set();
  return {
    strength,
    groundHeight,
    apply(root) {
      root.traverse(({ material }) => {
        if (!material || materials.has(material)) return;
        materials.add(material);
        const prevCompile = material.onBeforeCompile;
        material.onBeforeCompile = (shader, renderer) => {
          if (prevCompile) prevCompile(shader, renderer);
          shader.uniforms.uDepthLens = strength;
          shader.uniforms.uGroundHeight = groundHeight;
          shader.vertexShader = 'uniform float uDepthLens;\nuniform float uGroundHeight;\n' + shader.vertexShader.replace(
            '#include <project_vertex>',
            `vec4 mvPosition = vec4( transformed, 1.0 );
              #ifdef USE_BATCHING
                mvPosition = batchingMatrix * mvPosition;
              #endif
              #ifdef USE_INSTANCING
                mvPosition = instanceMatrix * mvPosition;
              #endif
              mvPosition = modelViewMatrix * mvPosition;
              vec4 warpedMV = mvPosition;
              if (uDepthLens > 0.001) {
                float lensDepth = max(0.25, -mvPosition.z);
                // Hyperbolic super-linear magnification: apparent pixel scale ~ (d / 11)^0.44
                float rawGain = 0.80 * pow(max(lensDepth, 2.8) / 11.0, 1.44);
                float lensGain = mix(1.0, clamp(rawGain, 0.30, 4.8), uDepthLens);
                float groundY = -uGroundHeight;
                warpedMV.x *= lensGain;
                warpedMV.y = groundY + (warpedMV.y - groundY) * lensGain;
              }
              gl_Position = projectionMatrix * warpedMV;
            `
          );
        };
        material.customProgramCacheKey = () => 'hyperbolic-camera-v2';
      });
    }
  };
}

export function studioCameras(surfaces) {
  const poses = {
    plaza: { fov: 62, position: [0, 1.66, 1.72], target: [-.15, 1.77, 20] },
    arcade: { fov: 65, position: [.28, 1.66, -1.78], target: [.8, 1.77, -20] },
    // Wide panoramic flat window looking straight out onto the rainy Christmas street
    roof: { fov: 50, position: [0, 1.72, 1.65], target: [0, 1.92, 20] }
  };
  return new Map(surfaces.map(({ id, width, height }) => {
    const { fov, position, target, up = [0, 1, 0] } = poses[id];
    const camera = new T.PerspectiveCamera(fov, width / height, .08, 150);
    camera.name = 'camera_' + id;
    camera.position.set(...position);
    camera.up.set(...up);
    camera.lookAt(...target);
    return [id, camera];
  }));
}
