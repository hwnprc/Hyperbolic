import * as T from 'three';
import {
  box, building, createHalo, evergreen, glassHouse, lantern,
  seededRandom, stringLights, wetPaving
} from './architecture.js';
import { reversePerspective } from './cameras.js';
import { carousel, giftCircle, harborShop, wreath } from './harbor.js';

function blueHourSky(scene) {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      darkness: { value: new T.Color(0x293b5d) },
      horizon: { value: new T.Color(0x9babc2) },
      blue: { value: new T.Color(0x475d80) },
      cloudLight: { value: new T.Color(0xe0a8a6) }
    },
    vertexShader: `
      varying vec3 vSky;
      void main() {
        vSky = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 darkness;
      uniform vec3 horizon;
      uniform vec3 blue;
      uniform vec3 cloudLight;
      varying vec3 vSky;
      float noise(vec3 p) {
        vec3 cell = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n = dot(cell, vec3(1.0, 57.0, 113.0));
        vec4 a = fract(sin(n + vec4(0.0, 1.0, 57.0, 58.0)) * 43758.5453);
        vec4 b = fract(sin(n + vec4(113.0, 114.0, 170.0, 171.0)) * 43758.5453);
        vec4 v = mix(a, b, f.z);
        return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
      }
      void main() {
        vec3 direction = normalize(vSky);
        float height = max(direction.y, 0.0);
        vec3 color = mix(horizon, darkness, smoothstep(0.0, .74, sqrt(height)));
        vec3 cloudSpace = direction * vec3(10.0, 19.0, 8.0);
        float clouds = .60 * noise(cloudSpace) + .27 * noise(cloudSpace * 2.12) + .13 * noise(cloudSpace * 4.3);
        color = mix(color, blue, smoothstep(.37, .76, clouds) * .66);
        float sunset = (1.0 - smoothstep(.035, .34, height)) * smoothstep(.35, .69, clouds);
        float afterglow = mix(.27, .72, smoothstep(-.62, .72, direction.x));
        color = mix(color, cloudLight, sunset * afterglow);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new T.Mesh(new T.SphereGeometry(104, 28, 18), material);
  sky.frustumCulled = false;
  scene.add(sky);
}

function rainOutside(root) {
  const random = seededRandom(21);
  const streaks = Array.from({ length: 1620 }, () => {
    const x = (random() - .5) * 80, z = (random() - .5) * 71;
    return { x: Math.abs(x) < 7 && Math.abs(z) < 6 ? x + Math.sign(x) * 8 : x,
      z, y: random() * 23, speed: 13 + 7 * random(), length: .22 + .48 * random() };
  });
  const positions = new Float32Array(streaks.length * 6);
  const geometry = new T.BufferGeometry();
  const attribute = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  const drops = new T.LineSegments(geometry, new T.LineBasicMaterial({
    color: 0xadc7e4, transparent: true, opacity: .25, depthWrite: false
  }));
  drops.frustumCulled = false;
  root.add(drops);
  return (time) => {
    streaks.forEach(({ x, z, y, speed, length }, i) => {
      const descend = 23 - (time * speed + y) % 23, drift = .047 * descend;
      const at = i * 6;
      positions[at] = x + drift;
      positions[at + 1] = descend;
      positions[at + 2] = z;
      positions[at + 3] = x + drift - length * .09;
      positions[at + 4] = descend - length;
      positions[at + 5] = z + length * .027;
    });
    attribute.needsUpdate = true;
  };
}

const coat = [0x6a5b50, 0x8c343e, 0x364d60, 0x29413b, 0x5d5168, 0x977b58, 0x70534d, 0x465562];
const skin = [0xb58368, 0xa67551, 0x8d4f37, 0xb58875, 0x6b4332];
const button = new T.MeshStandardMaterial({ color: 0x372e2c });
const trouser = new T.MeshStandardMaterial({ color: 0x27333a });
const shoe = new T.MeshStandardMaterial({ color: 0x211b22 });
const headGeo = new T.SphereGeometry(.13, 9, 7);
const torsoGeo = new T.CylinderGeometry(.19, .204, .61, 8, 2);
const capGeo = new T.SphereGeometry(.145, 9, 7, 0, Math.PI * 2, 0, Math.PI * .56);
const umbrellaGeo = new T.SphereGeometry(.62, 12, 5, 0, Math.PI * 2, 0, Math.PI * .48);
const shaftGeo = new T.CylinderGeometry(.012, .012, .47, 6);
const limb = new T.CapsuleGeometry(.069, .28, 3, 7);

function pedestrian(root, index, path, phase, seconds) {
  const figure = new T.Group();
  root.add(figure);
  const fabric = new T.MeshStandardMaterial({ color: coat[index % coat.length], roughness: .95 });
  const features = new T.MeshStandardMaterial({ color: skin[index % skin.length], roughness: .95 });
  const body = new T.Group();
  figure.add(body);
  const size = .91 + (index % 4) * .046;
  figure.scale.setScalar(size);
  const mesh = (geometry, material, parent, x, y, z) => {
    const part = new T.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.frustumCulled = false;
    parent.add(part);
    return part;
  };
  mesh(torsoGeo, fabric, body, 0, 1.10, 0);
  mesh(headGeo, features, body, 0, 1.57, 0);
  mesh(capGeo, fabric, body, 0, 1.66, -.016);
  const arms = [], strides = [];
  for (const side of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(side * .227, 1.32, 0);
    body.add(arm);
    mesh(limb, fabric, arm, 0, -.20, 0);
    mesh(headGeo, features, arm, 0, -.398, 0).scale.setScalar(.41);
    arms.push(arm);

    const leg = new T.Group();
    leg.position.set(side * .106, .84, 0);
    body.add(leg);
    mesh(limb, trouser, leg, 0, -.19, 0);
    const shin = new T.Group();
    shin.position.y = -.39;
    leg.add(shin);
    mesh(limb, trouser, shin, 0, -.195, 0);
    box(shin, shoe, 0, -.39, .055, .146, .10, .252);
    strides.push({ leg, shin });
  }
  const umbrella = index % 3 === 0 || index === 4;
  if (umbrella) {
    mesh(umbrellaGeo, fabric, body, .06, 1.88, .085).scale.y = .52;
    mesh(shaftGeo, button, body, .06, 1.63, .085);
  }
  const indexShift = index * .95;
  return (time) => {
    const position = ((time / seconds) + phase) % 1;
    path.getPointAt(position, figure.position);
    const course = path.getTangentAt(position);
    figure.rotation.y = Math.atan2(course.x, course.z);
    const step = time * 7.0 + indexShift;
    body.position.y = .023 * Math.cos(step * 2);
    strides.forEach(({ leg, shin }, j) => {
      const swing = Math.sin(step + j * Math.PI);
      leg.rotation.x = swing * .51;
      shin.rotation.x = Math.max(0, swing) * .56;
      arms[j].rotation.x = umbrella && j === 1 ? -.68 : -swing * .35;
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
  scene.add(new T.HemisphereLight(0xb2ceff, 0x92808d, 1.87));
  const twilight = new T.DirectionalLight(0xc3d5f1, 1.20);
  twilight.position.set(-9, 14, 6);
  scene.add(twilight);
  for (const [x, z, color, energy] of [
    [-7, 8, 0xffd1a5, 118], [5.1, 12, 0xffbd80, 172],
    [6.9, -10, 0xa9dfdc, 94], [-5.8, -9, 0xffc68d, 121], [-1.5, -16, 0xffdfaa, 115]
  ]) {
    const light = new T.PointLight(color, energy, 21, 2);
    light.position.set(x, 3.4, z);
    scene.add(light);
  }
}

function plazaBuildings(outdoor, reflect) {
  const design = [
    { x: -14.1, z: 20, w: 9, h: 5.7, d: 4, color: 0x6c776f, trim: 0xb3a181, floors: 2 },
    { x: 14.1, z: 20, w: 9, h: 6.45, d: 4, color: 0x775e61, trim: 0xb6a092, floors: 2 },
    { x: -14.4, z: -22, w: 10.5, h: 5.08, d: 5, color: 0x685464, trim: 0xa59290, floors: 2 },
    { x: 14.2, z: -22, w: 10, h: 6.40, d: 4.2, color: 0x456077, trim: 0x96a6a3, floors: 2 },
    { x: -3.6, z: 29, w: 7.6, h: 3.55, d: 5, color: 0x526477, floors: 1 },
    { x: 5.3, z: 32, w: 7, h: 4.55, d: 4, color: 0x535873, floors: 2 },
    { x: 0.2, z: -30, w: 12, h: 3.05, d: 4, color: 0x5b5c6b, floors: 1 },
    { x: -7.4, z: -34, w: 4.45, h: 7.6, d: 4, color: 0x344057, floors: 4 },
    { x: 5.0, z: -35, w: 4.7, h: 6.3, d: 4, color: 0x4b5266, floors: 3 }
  ];
  design.forEach((buildingDesign) => {
    const { x, z, w, d } = buildingDesign;
    building(outdoor, buildingDesign);
    reflect(x * .84, z * .83, w * .71, d * 3.3, 0xe8ba87, .39);
  });
}

export function createPlaza(rain) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x0a1217);
  scene.fog = new T.FogExp2(0x77859e, .014);
  blueHourSky(scene);
  setupLights(scene);
  const outdoor = new T.Group();
  outdoor.name = 'christmas_plaza';
  scene.add(outdoor);
  const mirror = wetPaving(outdoor);
  const halo = createHalo(outdoor);
  plazaBuildings(outdoor, mirror);
  glassHouse(scene, rain);
  const moveCarousel = carousel(outdoor, 1.55, 14.0, halo, mirror);
  evergreen(outdoor, -5.6, 15.5, 5.8, true, halo, mirror);
  evergreen(outdoor, .55, -14.9, 6.6, true, halo, mirror);
  giftCircle(outdoor, .55, -14.9, 2.22, 723);
  for (const [x, z, width, name, paint] of [
    [-7.2, 11.8, 4.6, 'LANTERN PIER', 0x536f7b], [8.1, 11.4, 4.65, 'WINTER ARCADE', 0x925d5b],
    [-6.1, -12.3, 4.3, 'COCOA', 0x925d5b], [7.1, -11.8, 4.45, 'HARBOR LIGHTS', 0x536f7b]
  ]) harborShop(outdoor, x, z, width, name, paint, halo, mirror);
  for (const [x, z, h] of [[-10.7, 16.6, 6.9], [11.2, 15.4, 8.3], [-9.6, -15.6, 7.3],
    [11, -14, 8.2], [-9.3, -1.08, 8.5], [9.6, 1.6, 9.0]]) {
    evergreen(outdoor, x, z, h, false, halo, mirror);
  }
  for (const [x, z] of [[-3.35, 7.7], [4.0, 7.8], [-3.9, -7.8], [4.6, -7.9], [-9, 16.6],
    [8.4, 16.2], [-8, -16.2], [9, -17]]) {
    lantern(outdoor, x, z, halo, mirror);
    wreath(outdoor, x, 3.24, z - Math.sign(z) * .185, z < 0 ? 0 : Math.PI);
  }
  for (const z of [-15, -9.5, 10.3, 16]) stringLights(outdoor, [-11, 4.6, z], [11, 5.1, z + 1.6], .81, halo);
  stringLights(outdoor, [-10.8, 7.4, -4], [10.4, 7.9, -1.5], .84, halo, 0xffe7c8);
  stringLights(outdoor, [-10.5, 7.6, 3.0], [10.6, 8.4, 1.25], 1.12, halo);
  stringLights(outdoor, [-9.8, 8.1, -6.6], [9, 8.5, 4.9], .94, halo, 0xc5d8ff);
  mirror(-4.9, 4.7, 2.4, 6.1, 0xe9b582, .29);
  mirror(4.5, -4.95, 2.2, 5.8, 0x95b3ea, .33);
  mirror(-3.0, 9.2, 1.5, 9.2, 0x84b2d4, .38);
  mirror(4.1, -10.8, 1.55, 9.3, 0x72cfc5, .48);
  halo.finish();

  const movePeople = walkingPaths(outdoor);
  const moveRain = rainOutside(outdoor);
  const lens = reversePerspective();
  lens.apply(outdoor);
  return {
    scene, lens,
    update(time) {
      movePeople(time);
      moveCarousel(time);
      moveRain(time % 100);
    }
  };
}
