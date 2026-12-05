import * as T from 'three';

// Camera-space lens used by the three outputs. The outer screen radius stays
// anchored while increasing depth raises the magnification near the view axis.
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

export function studioCameras() {
  const view = (fov, aspect, position, target, upward = [0, 1, 0]) => {
    const camera = new T.PerspectiveCamera(fov, aspect, 0.08, 150);
    camera.position.set(...position);
    camera.up.set(...upward);
    camera.lookAt(...target);
    return camera;
  };
  const list = [
    { id: 'plaza', label: 'Plaza window', width: 1920, height: 1904, shape: 'circle',
      camera: view(62, 1920 / 1904, [0, 1.66, 0.64], [-0.15, 1.77, 20]) },
    { id: 'arcade', label: 'Arcade window', width: 1920, height: 1904, shape: 'circle',
      camera: view(65, 1920 / 1904, [0.28, 1.66, -0.62], [0.8, 1.77, -20]) },
    { id: 'roof', label: 'Glass roof', width: 3840, height: 1560, shape: 'rectangle',
      camera: view(72, 3840 / 1560, [0, 1.92, 0], [0, 15, 0], [0, 0, -1]) }
  ];
  list.forEach(({ id, camera }) => { camera.name = 'camera_' + id; });
  return list;
}
