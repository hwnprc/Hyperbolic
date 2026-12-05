import * as T from 'three';

// Higher depth raises the magnification near the camera axis while the
// outer radius of each screen stays anchored.
export function reversePerspective() {
  const strength = { value: 0 };
  const materials = new Set();
  return {
    strength,
    apply(root) {
      root.traverse(({ material }) => {
        if (!material || materials.has(material)) return;
        materials.add(material);
        material.onBeforeCompile = (shader) => {
          shader.uniforms.uDepthLens = strength;
          shader.vertexShader = 'uniform float uDepthLens;\n' + shader.vertexShader.replace(
            '#include <project_vertex>',
            `#include <project_vertex>
              float lensDepth = max(0.0, -mvPosition.z);
              float lensGain = mix(1.0, min(6.4, 0.76 + 0.0073 * lensDepth * lensDepth), uDepthLens);
              vec2 lensPoint = gl_Position.xy / max(gl_Position.w, 0.001);
              float lensRadius = min(1.0, dot(lensPoint, lensPoint));
              float lensDenom = sqrt(1.0 + max(0.0, lensGain * lensGain - 1.0) * lensRadius);
              gl_Position.xy *= lensGain / lensDenom;
            `
          );
        };
        material.customProgramCacheKey = () => 'hyperbolic-camera-v1';
      });
    }
  };
}

export function studioCameras(surfaces) {
  const poses = {
    plaza: { fov: 62, position: [0, 1.66, 1.72], target: [-.15, 1.77, 20] },
    arcade: { fov: 65, position: [.28, 1.66, -1.78], target: [.8, 1.77, -20] },
    roof: { fov: 72, position: [0, 1.92, 0], target: [0, 15, 0], up: [0, 0, -1] }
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
