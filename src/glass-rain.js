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

  struct Water {
    vec2 local;
    float radius;
    float edge;
    float coverage;
    float film;
  };

  vec2 randomCell(vec2 id) {
    vec2 key = id + uSeed * vec2(17.0, -39.0);
    return fract(sin(vec2(dot(key, vec2(41.7, 183.3)), dot(key, vec2(127.5, 62.1)))) * 24147.38);
  }

  Water lens(vec2 position, vec2 center, vec2 radii, float opacity) {
    vec2 local = (position - center) / radii;
    float edge = length(local);
    return Water(local, radii.x, edge, opacity * (1.0 - smoothstep(.90, 1.04, edge)), 0.0);
  }

  Water pinnedBead(vec2 pane) {
    const float tile = .19;
    vec2 id = floor(pane / tile);
    vec2 seed = randomCell(id);
    vec2 detail = randomCell(id + vec2(49.0, 67.0));
    vec2 center = (id + mix(vec2(.25), vec2(.75), seed)) * tile;
    float age = fract(uTime * .08 + detail.y);
    float wet = smoothstep(0.0, .12, age) * (1.0 - smoothstep(.84, 1.0, age));
    float radius = mix(.014, .049, detail.x * detail.x) * mix(.68, 1.0, wet);
    return lens(pane, center, radius * vec2(1.0, .92 + .23 * seed.y),
      (.42 + .38 * wet) * step(.25, seed.x));
  }

  Water runoff(vec2 pane) {
    const vec2 tile = vec2(.63, 1.95);
    float column = floor(pane.x / tile.x);
    vec2 lane = randomCell(vec2(column, 39.0));
    float distance = uTime * uRunoff * mix(.68, 1.31, lane.x);
    vec2 flow = pane + vec2(0.0, distance + lane.y * tile.y);
    vec2 id = floor(flow / tile);
    vec2 seed = randomCell(id + vec2(103.0, 31.0));
    float sideToSide = .047 * sin(pane.y * 7.1 + 18.0 * lane.y);
    vec2 center = (id + vec2(.29 + lane.x * .40, .35)) * tile + vec2(sideToSide, 0.0);
    float radius = mix(.066, .132, seed.y);
    float present = step(.19, seed.x);
    vec2 offset = flow - center;

    // Round at the leading tip and drawn narrow where the head joins the trail.
    float neck = smoothstep(.0, radius * 1.23, offset.y);
    Water head = lens(flow, center, radius * vec2(.89 - neck * .30, 1.27), present);
    float trailLength = mix(.43, .94, seed.y);
    float along = clamp(offset.y / trailLength, 0.0, 1.0);
    float width = radius * mix(.42, .105, along);
    width *= .81 + .19 * sin(39.0 * offset.y + lane.x * 9.0);
    float bank = abs(offset.x) / width;
    float tail = smoothstep(radius * .36, radius * .94, offset.y) *
      (1.0 - smoothstep(.68, 1.0, along)) * (1.0 - smoothstep(.72, 1.07, bank));
    Water wake = Water(vec2(offset.x / width, 0.0), width, bank, .72 * present * tail, 1.0);

    if (head.coverage > wake.coverage) return head;
    return wake;
  }

  void main() {
    vec2 pane = vPaneUV * uPaneSize;
    vec2 px = dFdx(pane);
    vec2 py = dFdy(pane);
    Water drop = pinnedBead(pane);
    Water running = runoff(pane);
    if (running.coverage > drop.coverage) drop = running;
    if (drop.coverage < .012) discard;

    vec2 direction = vec2(dot(drop.local, normalize(px)), dot(drop.local, normalize(py)));
    float radiusPx = clamp(drop.radius / max(length(px), length(py)), .85, 26.0);
    vec2 screen = gl_FragCoord.xy - uCaptureOrigin;

    // Cross the lens center as the dome steepens, yielding a small inverted
    // view inside a full bead. The film bends mostly across its width.
    float prism = mix(2.4 + drop.edge * 1.45, 1.7, drop.film);
    vec2 bent = (screen - direction * radiusPx * prism) / uCaptureSize;
    vec3 color = texture2D(uPlaza, bent).rgb;

    float rim = smoothstep(.58, .84, drop.edge) * (1.0 - smoothstep(.96, 1.04, drop.edge));
    float shaded = smoothstep(.32, .97, drop.edge);
    float upper = pow(max(0.0, dot(direction, vec2(-.44, .9))), 3.0);
    float lower = pow(max(0.0, dot(direction, vec2(.48, -.87))), 2.0);
    color *= 1.0 - .42 * shaded;
    color = mix(color, vec3(.99, .98, .92), rim * upper * .79);
    color = mix(color, vec3(.65, .83, .98), rim * lower * .56);
    gl_FragColor = vec4(color, drop.coverage);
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
