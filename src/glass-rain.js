import * as T from 'three';

const rainLayer = 1;

const fragmentShader = `
  uniform sampler2D uPlaza;
  uniform vec2 uCaptureOrigin;
  uniform vec2 uCaptureSize;
  uniform vec2 uPaneSize;
  uniform float uTime;
  uniform float uSeed;
  uniform float uRunoff;
  varying vec2 vPaneUV;

  vec2 randomCell(vec2 id) {
    vec2 key = id + uSeed * vec2(17.0, -39.0);
    return fract(sin(vec2(dot(key, vec2(41.7, 183.3)), dot(key, vec2(127.5, 62.1)))) * 24147.38);
  }

  vec4 ellipse(vec2 point, vec2 center, vec2 radii, float opacity) {
    vec2 local = (point - center) / radii;
    float edge = length(local);
    return vec4(local, edge, opacity * (1.0 - smoothstep(.83, 1.02, edge)));
  }

  vec4 beads(vec2 pane) {
    const float tile = .215;
    vec2 id = floor(pane / tile);
    vec2 seed = randomCell(id);
    vec2 detail = randomCell(id + vec2(49.0, 67.0));
    vec2 center = (id + mix(vec2(.28), vec2(.72), seed)) * tile;
    float phase = fract(uTime * .065 + detail.y);
    float arrival = smoothstep(0.0, .15, phase) * (1.0 - smoothstep(.82, 1.0, phase));
    float radius = mix(.012, .054, pow(detail.x, 1.9)) * mix(.62, 1.0, arrival);
    return ellipse(pane, center, radius * vec2(1.0, .84 + .32 * seed.y),
      (.54 + .46 * arrival) * step(.19, seed.x));
  }

  vec4 runningDrops(vec2 pane) {
    const vec2 tile = vec2(.48, 1.53);
    float column = floor(pane.x / tile.x);
    vec2 lane = randomCell(vec2(column, 39.0));
    float travel = uTime * uRunoff * mix(.66, 1.37, lane.x);
    vec2 moving = pane + vec2(0.0, travel + lane.y * tile.y);
    vec2 id = floor(moving / tile);
    vec2 strength = randomCell(id + vec2(103.0, 31.0));
    float wiggle = .027 * sin(pane.y * 5.0 + 18.0 * lane.y);
    vec2 center = (id + vec2(.26 + lane.x * .48, .39)) * tile + vec2(wiggle, 0.0);
    float radius = mix(.031, .073, strength.y);
    float present = .94 * step(.40, strength.x);
    vec4 drop = ellipse(moving, center, radius * vec2(.81, 1.24), present);
    vec4 follower = ellipse(moving, center + vec2(.004, radius * 2.42), radius * vec2(.29, .52), present * .55);
    return drop.w > follower.w ? drop : follower;
  }

  void main() {
    vec2 pane = vPaneUV * uPaneSize;
    vec2 px = dFdx(pane);
    vec2 py = dFdy(pane);
    vec4 bead = beads(pane);
    vec4 runner = runningDrops(pane);
    if (runner.w > bead.w) bead = runner;
    if (bead.w < .015) discard;

    vec2 direction = vec2(dot(bead.xy, normalize(px)), dot(bead.xy, normalize(py)));
    float sizePx = clamp(.065 / max(length(px), length(py)), 1.3, 22.0);
    vec2 screen = gl_FragCoord.xy - uCaptureOrigin;
    vec2 bend = direction * sizePx * (.64 + .40 * bead.z);
    vec2 refracted = (screen - bend) / uCaptureSize;
    vec3 color = texture2D(uPlaza, refracted).rgb;

    float outline = smoothstep(.48, .89, bead.z);
    float upper = pow(max(0.0, dot(direction, vec2(-.43, .90))), 3.2);
    float lower = pow(max(0.0, dot(direction, vec2(.50, -.86))), 2.0);
    float gleam = smoothstep(.56, .86, bead.z) * (1.0 - smoothstep(.89, 1.01, bead.z));
    color *= 1.0 - .24 * outline;
    color = mix(color, vec3(.96, .97, .91), gleam * upper * .63);
    color = mix(color, vec3(.56, .77, .95), gleam * lower * .39);
    gl_FragColor = vec4(color, bead.w * .97);
  }
`;

export function createGlassRain() {
  const textures = new WeakMap();
  const shared = {
    uPlaza: { value: null },
    uCaptureOrigin: { value: new T.Vector2() },
    uCaptureSize: { value: new T.Vector2() },
    uTime: { value: 0 }
  };
  const bufferSize = new T.Vector2();

  return {
    attach(pane, width, height, seed, runoff) {
      const material = new T.ShaderMaterial({
        name: pane.name + '_rain',
        uniforms: {
          ...shared,
          uPaneSize: { value: new T.Vector2(width, height) },
          uSeed: { value: seed },
          uRunoff: { value: runoff }
        },
        vertexShader: `
          varying vec2 vPaneUV;
          void main() {
            vPaneUV = uv;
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

    composite(renderer, scene, camera, x, y, w, h, seconds) {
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
      renderer.copyFramebufferToTexture(texture, shared.uCaptureOrigin.value);

      // Reuse the opaque depth from the beauty pass so the window frames
      // continue to occlude drops. The capture is read only in this pass.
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
