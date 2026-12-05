import * as T from 'three';
import {
  box, building, createHalo, glassHouse, lantern,
  seededRandom, stringLights, wetPaving
} from './architecture.js';
import { reversePerspective } from './cameras.js';
import { lushEvergreen } from './foliage.js';
import { carousel, giftCircle, harborShop, wreath } from './harbor.js';

function blueHourSky(scene) {
  const uTime = { value: 0 };
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      uTime,
      zenithGlow: { value: new T.Color(0x6e9ae8) },
      zenithDeep: { value: new T.Color(0x2e4a82) },
      horizon: { value: new T.Color(0x889cb8) },
      cloudMist: { value: new T.Color(0xb0cbf7) },
      cloudShadow: { value: new T.Color(0x2b4478) },
      cloudLight: { value: new T.Color(0xdca29d) }
    },
    vertexShader: `
      varying vec3 vSky;
      void main() {
        vSky = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 zenithGlow;
      uniform vec3 zenithDeep;
      uniform vec3 horizon;
      uniform vec3 cloudMist;
      uniform vec3 cloudShadow;
      uniform vec3 cloudLight;
      varying vec3 vSky;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float value = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          value += amp * noise2(p);
          p = rot * p * 2.04 + vec2(7.3, 4.1);
          amp *= 0.50;
        }
        return value;
      }

      void main() {
        vec3 dir = normalize(vSky);
        float height = max(dir.y, 0.0);

        // Luminous stormy blue-hour gradient: misty twilight horizon to glowing rainy periwinkle zenith
        vec3 baseSky = mix(horizon, zenithDeep, smoothstep(0.0, 0.52, sqrt(height)));
        baseSky = mix(baseSky, zenithGlow, smoothstep(0.32, 0.96, height) * 0.82);

        // Pole-free planar cloud projection for natural overhead billowing rain clouds
        vec2 skyUV = dir.xz / (height + 0.34);
        vec2 drift = vec2(uTime * 0.014, -uTime * 0.009);
        vec2 warp = vec2(
          fbm(skyUV * 1.15 + drift * 0.8),
          fbm(skyUV * 1.15 - drift * 0.6 + vec2(3.7, 8.2))
        );
        float clouds = fbm(skyUV * 1.55 + warp * 0.95 + drift);
        float wispy = fbm(skyUV * 3.1 - warp * 0.6 + drift * 1.35);

        // Fade fine cloud detail softly at extreme horizon to avoid aliasing
        float skyMask = smoothstep(0.01, 0.22, height);
        float density = smoothstep(0.34, 0.78, clouds) * skyMask;
        float silverEdge = smoothstep(0.46, 0.74, wispy) * (1.0 - density * 0.55) * skyMask;

        vec3 color = mix(baseSky, cloudShadow, density * 0.64);
        color = mix(color, cloudMist, silverEdge * (0.28 + 0.44 * smoothstep(0.45, 0.95, height)));

        // Subtle luminous break right near the zenith (like twilight breaking through rain clouds)
        float zenithBreak = smoothstep(0.58, 0.98, height) * (1.0 - smoothstep(0.42, 0.72, clouds));
        color += vec3(0.11, 0.17, 0.28) * zenithBreak;

        // Warm dusk rose-amber afterglow along the low plaza horizon
        float sunset = (1.0 - smoothstep(0.02, 0.36, height)) * smoothstep(0.28, 0.72, clouds + 0.14);
        float afterglow = mix(0.28, 0.74, smoothstep(-0.62, 0.72, dir.x));
        color = mix(color, cloudLight, sunset * afterglow * 0.85);

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new T.Mesh(new T.SphereGeometry(108, 32, 20), material);
  sky.frustumCulled = false;
  scene.add(sky);
  return (time) => { uTime.value = time % 4096; };
}

function rainOutside(root) {
  const random = seededRandom(21);
  // Plaza-wide falling rain streaks + extra glistening canopy shower above the glass roof
  const streaks = [];
  for (let i = 0; i < 1680; i++) {
    const x = (random() - .5) * 80, z = (random() - .5) * 71;
    streaks.push({
      x: Math.abs(x) < 6.4 && Math.abs(z) < 5.0 ? x + Math.sign(x || 1) * 7.2 : x,
      z, y: random() * 23, minY: 0, maxY: 23,
      speed: 13 + 7 * random(), length: .24 + .46 * random()
    });
  }
  // Dedicated illuminated rain falling past the overhanging roof branches (strictly above roof y >= 5.7)
  for (let i = 0; i < 520; i++) {
    streaks.push({
      x: (random() - .5) * 20, z: (random() - .5) * 11,
      y: random() * 14, minY: 5.8, maxY: 19.8,
      speed: 11.5 + 6.5 * random(), length: .28 + .42 * random()
    });
  }

  const positions = new Float32Array(streaks.length * 6);
  const geometry = new T.BufferGeometry();
  const attribute = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  const drops = new T.LineSegments(geometry, new T.LineBasicMaterial({
    color: 0xc2daf4, transparent: true, opacity: .30, depthWrite: false
  }));
  drops.frustumCulled = false;
  root.add(drops);
  return (time) => {
    streaks.forEach(({ x, z, y, minY, maxY, speed, length }, i) => {
      const span = maxY - minY;
      const descend = maxY - ((time * speed + y) % span);
      const drift = .048 * descend;
      const at = i * 6;
      positions[at] = x + drift;
      positions[at + 1] = descend;
      positions[at + 2] = z;
      positions[at + 3] = x + drift - length * .10;
      positions[at + 4] = descend - length;
      positions[at + 5] = z + length * .03;
    });
    attribute.needsUpdate = true;
  };
}

// Graceful stylized rainy-evening pedestrians (tailored winter coats, scarves, curved glossy umbrellas)
const coatColors = [0x5d4d44, 0x862c36, 0x2f475c, 0x244038, 0x56465f, 0x94734d, 0x6b4744, 0x3b4e5f];
const scarfColors = [0xd4a96a, 0xa83842, 0xe8dcc8, 0x326e68, 0xc28a4b, 0x7b3b4e];
const umbrellaColors = [0x8c2f3b, 0x264b47, 0xd4c6b2, 0x3a4d66, 0xa3783e, 0x5c3e58];
const skinColors = [0xb9876c, 0xa67452, 0x8d523a, 0xbe907b, 0x6e4534];
const metalHandle = new T.MeshStandardMaterial({ color: 0x352c2a, roughness: .4, metalness: .5 });
const trouser = new T.MeshStandardMaterial({ color: 0x232d36, roughness: .88 });
const boot = new T.MeshStandardMaterial({ color: 0x1d181e, roughness: .38, metalness: .12 });

// Flared wool overcoat silhouette (LatheGeometry from hem y=0.64 up to shoulder/collar y=1.45)
const coatProfile = [
  [.265, .62], [.25, .74], [.215, .94], [.188, 1.12], [.208, 1.31], [.185, 1.40], [.115, 1.45], [.095, 1.42]
].map(([r, y]) => new T.Vector2(r, y));
const coatGeo = new T.LatheGeometry(coatProfile, 14);
const scarfRingGeo = new T.TorusGeometry(.112, .036, 7, 16);
const headGeo = new T.SphereGeometry(.124, 12, 9);
const hatGeo = new T.SphereGeometry(.136, 12, 8, 0, Math.PI * 2, 0, Math.PI * .58);
const hatBrimGeo = new T.CylinderGeometry(.155, .165, .022, 14);
const sleeveGeo = new T.CapsuleGeometry(.058, .30, 4, 8);
const legGeo = new T.CapsuleGeometry(.058, .28, 4, 8);
const bootGeo = new T.BoxGeometry(.115, .11, .235);
const shaftGeo = new T.CylinderGeometry(.011, .011, .56, 6);

// Curved scalloped 8-panel rain umbrella canopy
const umbrellaProfile = [
  [0, .28], [.12, .272], [.26, .244], [.40, .195], [.52, .122], [.61, .035], [.64, -.01]
].map(([r, y]) => new T.Vector2(r, y));
const umbrellaGeo = new T.LatheGeometry(umbrellaProfile, 10);

function pedestrian(root, index, path, phase, seconds) {
  const figure = new T.Group();
  root.add(figure);
  const fabric = new T.MeshStandardMaterial({ color: coatColors[index % coatColors.length], roughness: .86 });
  const scarfMat = new T.MeshStandardMaterial({ color: scarfColors[(index * 2 + 1) % scarfColors.length], roughness: .92 });
  const features = new T.MeshStandardMaterial({ color: skinColors[index % skinColors.length], roughness: .82 });
  const body = new T.Group();
  figure.add(body);
  const size = .90 + (index % 4) * .048;
  figure.scale.setScalar(size);

  const mesh = (geometry, material, parent, x, y, z) => {
    const part = new T.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.frustumCulled = false;
    parent.add(part);
    return part;
  };

  // Sculpted flared winter coat + cozy scarf + head & hat
  mesh(coatGeo, fabric, body, 0, 0, 0);
  const scarf = mesh(scarfRingGeo, scarfMat, body, 0, 1.43, 0);
  scarf.rotation.x = Math.PI / 2;
  const scarfTail = box(body, scarfMat, .065, 1.24, .185, .072, .30, .034);
  scarfTail.rotation.x = -.12;
  scarfTail.rotation.z = -.10;

  mesh(headGeo, features, body, 0, 1.56, 0);
  mesh(hatGeo, fabric, body, 0, 1.61, -.012);
  if (index % 2 === 0) mesh(hatBrimGeo, fabric, body, 0, 1.61, .005);

  const arms = [], strides = [];
  for (const side of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(side * .218, 1.33, 0);
    body.add(arm);
    mesh(sleeveGeo, fabric, arm, 0, -.20, 0);
    mesh(headGeo, scarfMat, arm, 0, -.39, 0).scale.setScalar(.39);
    arms.push(arm);

    const leg = new T.Group();
    leg.position.set(side * .098, .80, 0);
    body.add(leg);
    mesh(legGeo, trouser, leg, 0, -.18, 0);
    const shin = new T.Group();
    shin.position.y = -.37;
    leg.add(shin);
    mesh(legGeo, trouser, shin, 0, -.19, 0);
    mesh(bootGeo, boot, shin, 0, -.37, .048);
    strides.push({ leg, shin });
  }

  const umbrella = index % 2 === 0 || index % 5 === 1;
  if (umbrella) {
    const umbMat = new T.MeshStandardMaterial({
      color: umbrellaColors[index % umbrellaColors.length],
      roughness: .24, metalness: .10, side: T.DoubleSide
    });
    const umb = new T.Group();
    umb.position.set(.215, 1.72, .22);
    umb.rotation.x = .08;
    umb.rotation.z = -.06;
    body.add(umb);
    mesh(umbrellaGeo, umbMat, umb, 0, 0, 0);
    mesh(shaftGeo, metalHandle, umb, 0, -.26, 0);
    // Spire tip on top of umbrella
    mesh(shaftGeo, metalHandle, umb, 0, .33, 0).scale.set(.8, .18, .8);
  }

  const indexShift = index * .95;
  return (time) => {
    const position = ((time / seconds) + phase) % 1;
    path.getPointAt(position, figure.position);
    const course = path.getTangentAt(position);
    figure.rotation.y = Math.atan2(course.x, course.z);
    const step = time * 6.8 + indexShift;
    body.position.y = .021 * Math.cos(step * 2);
    strides.forEach(({ leg, shin }, j) => {
      const swing = Math.sin(step + j * Math.PI);
      leg.rotation.x = swing * .46;
      shin.rotation.x = Math.max(0, swing) * .52;
      arms[j].rotation.x = umbrella && j === 1 ? -.76 : -swing * .32;
    });
  };
}

function walkingPaths(root) {
  const path = (points) => new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, .045, z)), true);
  const paths = [
    path([[-10, 6.9], [-4, 6.5], [7, 7.2], [9.7, 8.2], [5.3, 9.6], [-4.5, 9.7]]),
    path([[-12.5, 18.3], [-5, 19.1], [4.2, 19.2], [10.8, 16.4], [9.2, 20.4], [-8.4, 21.2]]),
    path([[10.6, -8.35], [6, -6.5], [-5, -6.3], [-11.2, -7.4], [-5, -9.3], [3.8, -9.95]]),
    path([[-4.3, -13.5], [-0.9, -11.15], [3.35, -12.1], [4.02, -16.2], [.88, -18.5], [-3.22, -17.1]])
  ];
  const walkers = Array.from({ length: 18 }, (_, i) =>
    pedestrian(root, i, paths[i % 4], (i * .287 + .12) % 1, [56, 63, 52, 62][i % 4]));
  return (time) => walkers.forEach((walk) => walk(time));
}

function setupLights(scene) {
  scene.add(new T.HemisphereLight(0xb8d4ff, 0x7e6d78, 1.82));
  const twilight = new T.DirectionalLight(0xc2d6f4, 1.15);
  twilight.position.set(-9, 15, 6);
  scene.add(twilight);
  for (const [x, y, z, color, energy] of [
    [-7.2, 4.4, 8.2, 0xffd09c, 82], [5.4, 4.5, 12.2, 0xffbe7c, 108],
    [6.9, 4.4, -10.0, 0xa8e0dd, 74], [-5.8, 4.4, -9.2, 0xffc688, 86], [-2.6, 4.8, -11.8, 0xffd9a0, 76]
  ]) {
    const light = new T.PointLight(color, energy, 24, 2);
    light.position.set(x, y, z);
    scene.add(light);
  }
}

function plazaBuildings(outdoor, reflect, halo) {
  const design = [
    { x: -11.4, z: 20, w: 8.6, h: 5.8, d: 4, color: 0x62706b, trim: 0xb8a484, floors: 2 },
    { x: 11.4, z: 20, w: 8.6, h: 6.3, d: 4, color: 0x72585c, trim: 0xbaa292, floors: 2 },
    { x: -11.6, z: -21, w: 9.2, h: 5.5, d: 4.5, color: 0x645062, trim: 0xa99592, floors: 2 },
    { x: 11.5, z: -21, w: 9.0, h: 6.2, d: 4.2, color: 0x415c74, trim: 0x9aa9a6, floors: 2 },
    { x: -4.2, z: 28, w: 7.4, h: 5.4, d: 4.5, color: 0x4c5f74, trim: 0xb0a390, floors: 2 },
    { x: 4.4, z: 30, w: 7.2, h: 6.4, d: 4, color: 0x4e5570, trim: 0xb4a498, floors: 3 },
    { x: 0.2, z: -29, w: 10.2, h: 5.2, d: 4, color: 0x555868, trim: 0xa89b94, floors: 2 },
    { x: -6.4, z: -33, w: 4.8, h: 7.4, d: 4, color: 0x33415a, trim: 0x97a4ab, floors: 3 },
    { x: 5.4, z: -34, w: 5.0, h: 6.8, d: 4, color: 0x485168, trim: 0xa69d95, floors: 3 }
  ];
  design.forEach((buildingDesign) => {
    const { x, z, w, d } = buildingDesign;
    building(outdoor, buildingDesign, halo);
    reflect(x * .84, z * .83, w * .68, d * 3.1, 0xe8b882, .34);
  });
}

export function createPlaza(rain) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x0a1217);
  scene.fog = new T.FogExp2(0x6e809d, .0135);
  const moveSky = blueHourSky(scene);
  setupLights(scene);
  const outdoor = new T.Group();
  outdoor.name = 'christmas_plaza';
  scene.add(outdoor);
  const mirror = wetPaving(outdoor);
  const halo = createHalo(outdoor);
  plazaBuildings(outdoor, mirror, halo);
  glassHouse(scene, rain);

  // Hero carousel, Christmas trees, gifts, storefronts, and surrounding evergreens
  const moveCarousel = carousel(outdoor, 1.55, 14.0, halo, mirror);
  lushEvergreen(outdoor, -5.6, 15.5, 6.4, true, halo, mirror);
  lushEvergreen(outdoor, 8.8, 16.5, 6.2, true, halo, mirror);
  lushEvergreen(outdoor, .55, -14.9, 6.8, true, halo, mirror);
  giftCircle(outdoor, -5.6, 15.5, 1.9, 517);
  giftCircle(outdoor, .55, -14.9, 2.25, 723);
  for (const [x, z, width, name, paint] of [
    [-7.4, 11.8, 4.6, 'LANTERN PIER', 0x4d6b78], [8.2, 11.6, 4.65, 'WINTER ARCADE', 0x8e5656],
    [-12.6, 12.8, 4.4, 'BAY BAKERY', 0x8e5656], [13.4, 12.6, 4.4, 'PINE & CO', 0x4d6b78],
    [-6.1, -12.3, 4.3, 'COCOA', 0x8e5656], [7.1, -11.8, 4.45, 'HARBOR LIGHTS', 0x4d6b78]
  ]) harborShop(outdoor, x, z, width, name, paint, halo, mirror);

  for (const [x, z, h] of [
    [-10.7, 16.6, 7.2], [11.2, 15.4, 8.5], [-9.6, -15.6, 7.5],
    [11, -14, 8.4], [-13.5, -2.5, 9.2], [13.5, -2.0, 9.4]
  ]) {
    lushEvergreen(outdoor, x, z, h, false, halo, mirror);
  }

  for (const [x, z] of [
    [-3.35, 7.7], [4.0, 7.8], [-3.9, -7.8], [4.6, -7.9],
    [-9, 16.6], [8.4, 16.2], [-8, -16.2], [9, -17]
  ]) {
    lantern(outdoor, x, z, halo, mirror);
    wreath(outdoor, x, 3.04, z - Math.sign(z) * .16, z < 0 ? 0 : Math.PI);
  }

  // Plaza festive string lights across the boardwalk (clear of the open roof canopy sky)
  for (const z of [-15, -9.5, 10.3, 16]) stringLights(outdoor, [-11, 4.6, z], [11, 5.1, z + 1.6], .81, halo);
  stringLights(outdoor, [-10.8, 6.2, -7.2], [10.4, 6.6, -6.5], .68, halo, 0xffe2a8);
  stringLights(outdoor, [-10.5, 6.3, 7.2], [10.6, 6.7, 6.6], .72, halo, 0xffd28e);

  // Subtle elongated puddle reflections across the wet plaza
  mirror(-4.9, 4.7, 2.2, 6.2, 0xe9b582, .26);
  mirror(4.5, -4.95, 2.0, 5.8, 0x95b3ea, .28);
  mirror(-3.0, 9.2, 1.4, 8.8, 0x84b2d4, .30);
  mirror(4.1, -10.8, 1.45, 8.9, 0x72cfc5, .34);
  halo.finish();

  const movePeople = walkingPaths(outdoor);
  const moveRain = rainOutside(outdoor);
  const lens = reversePerspective();
  lens.apply(outdoor);
  return {
    scene, lens, halo,
    update(time) {
      moveSky(time);
      movePeople(time);
      moveCarousel(time);
      moveRain(time % 100);
    }
  };
}
