import * as T from 'three';
import {
  box, building, createHalo, evergreen, glassHouse, lantern,
  seededRandom, stringLights, wetPaving
} from './architecture.js';
import { reversePerspective } from './cameras.js';

function blueHourSky(scene) {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      darkness: { value: new T.Color(0x477fae) },
      horizon: { value: new T.Color(0xacc9e5) },
      blue: { value: new T.Color(0x819fce) },
      cloudLight: { value: new T.Color(0xedadab) }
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
      void main() {
        vec3 direction = normalize(vSky);
        float height = max(direction.y, 0.0);
        vec3 color = mix(horizon, darkness, smoothstep(0.0, .75, height));
        float clouds = sin(direction.x * 8.0 + sin(direction.z * 9.0)) *
          sin(direction.z * 8.3 - direction.y * 4.4) * .5 + .5;
        float wisps = sin(direction.z * 24.0 + direction.x * 10.0 - height * 14.0) * .5 + .5;
        color = mix(color, blue, clouds * .30 + .10 * wisps);
        float sunset = (1.0 - smoothstep(.04, .48, height)) * smoothstep(.53, .96, clouds * wisps);
        color = mix(color, cloudLight, sunset * .52);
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
    color: 0x94b4ca, transparent: true, opacity: .27, depthWrite: false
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
    path([[-14, 7.5], [-4, 6.5], [7, 7.6], [12, 12], [2, 17], [-10, 14]]),
    path([[-13, 10], [-5, 8], [4, 8.9], [13, 11], [11, 17], [-5, 18]]),
    path([[15, -9.3], [7, -6.5], [-5, -6.3], [-12, -9.4], [-9, -16], [7, -15]]),
    path([[-16, -13.6], [-4, -11.8], [8, -10.7], [14, -12], [13, -18], [-12, -19]])
  ];
  const walkers = Array.from({ length: 10 }, (_, i) =>
    pedestrian(root, i, paths[i % 4], (i * .285 + .12) % 1, [56, 63, 52, 62][i % 4]));
  return (time) => walkers.forEach((walk) => walk(time));
}

function setupLights(scene) {
  scene.add(new T.HemisphereLight(0xb9d5fc, 0x9ba3aa, 2.35));
  const twilight = new T.DirectionalLight(0xc4d8f9, 1.85);
  twilight.position.set(-9, 14, 6);
  scene.add(twilight);
  for (const [x, z, energy] of [[-7, 7, 80], [4.9, 6.1, 88], [5.3, -6.8, 94], [-5.8, -9, 80]]) {
    const light = new T.PointLight(0xffbf7a, energy * 1.20, 21, 2);
    light.position.set(x, 3.4, z);
    scene.add(light);
  }
}

function plazaBuildings(outdoor, reflect) {
  const design = [
    { x: -19.5, z: 19, w: 12, h: 11, d: 4, color: 0x778ca2, floors: 4 },
    { x: 0.8, z: 27, w: 14, h: 16.5, d: 5.2, color: 0x718aa1, trim: 0x9aadb7, floors: 5 },
    { x: 19, z: 18, w: 11, h: 9.7, d: 3.8, color: 0x866b64, floors: 4 },
    { x: 24, z: 1, w: 15, h: 7.6, d: 4, color: 0x525153, floors: 3 },
    { x: 16, z: -19, w: 12, h: 12, d: 4.2, color: 0x8d8291, floors: 4 },
    { x: 6.8, z: -27, w: 13, h: 12.9, d: 4.5, color: 0x7690a6, trim: 0x9baeb5, floors: 5 },
    { x: -15, z: -23, w: 13, h: 10.2, d: 5, color: 0x958274, floors: 4 },
    { x: -22, z: -4.4, w: 14, h: 8.6, d: 4, color: 0x7892a1, floors: 3 },
    { x: -9.4, z: 9, w: 5.5, h: 2.95, d: 2.9, color: 0x795442, trim: 0xa88760, floors: 1 },
    { x: 10.8, z: 8.2, w: 5.9, h: 3.15, d: 3.1, color: 0x5d493f, floors: 1 },
    { x: -10.8, z: -7.3, w: 5.9, h: 3.12, d: 2.8, color: 0x67534c, floors: 1 },
    { x: 10, z: -10.1, w: 6.0, h: 3.08, d: 2.8, color: 0x605843, floors: 1 }
  ];
  design.forEach((buildingDesign) => {
    const { x, z, w, d } = buildingDesign;
    building(outdoor, buildingDesign);
    reflect(x * .84, z * .83, w * .71, d * 3.3, 0xffae59, .52);
  });
}

export function createPlaza(rain) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x0a1217);
  scene.fog = new T.FogExp2(0x89abc7, .013);
  blueHourSky(scene);
  setupLights(scene);
  const outdoor = new T.Group();
  outdoor.name = 'christmas_plaza';
  scene.add(outdoor);
  const mirror = wetPaving(outdoor);
  const halo = createHalo(outdoor);
  plazaBuildings(outdoor, mirror);
  glassHouse(scene, rain);
  evergreen(outdoor, -2.8, 12.6, 5.1, true, halo, mirror);
  evergreen(outdoor, -5.8, -13.1, 4.7, true, halo, mirror);
  // Low copper awnings frame the arcade corridor at ground level.
  const copper = new T.MeshStandardMaterial({ color: 0x82544e, roughness: .86 });
  const edging = new T.MeshStandardMaterial({ color: 0xab8755, roughness: .58 });
  for (const x of [-7.4, -4.95, -2.5]) {
    const canopy = box(outdoor, copper, x, 2.76, -10.4, 2.37, .13, 1.32);
    canopy.rotation.x = -.18;
    box(outdoor, edging, x, 2.64, -9.76, 2.36, .085, .075);
    box(outdoor, edging, x - 1.13, 1.31, -9.8, .08, 2.62, .08);
    box(outdoor, edging, x + 1.13, 1.31, -9.8, .08, 2.62, .08);
    mirror(x, -8.2, 1.9, 2.7, 0xa97247, .35);
  }
  for (const [x, z, h] of [[-12.6, 10.8, 4.7], [-16, -6, 5.4], [15.4, 2, 4.1], [11, -13, 5.9], [-10, -14.8, 5.1]]) {
    evergreen(outdoor, x, z, h, false, halo, mirror);
  }
  for (const [x, z] of [[-7.6, 5.8], [7.2, 6.85], [-8.3, -7.1], [7.4, -7.5], [-9, 15.6],
    [8.4, 15.2], [-8, -16.2], [9, -17], [15.5, .6], [-16, 0.9]]) {
    lantern(outdoor, x, z, halo, mirror);
  }
  for (const z of [-15, -10, 9.7, 14.5]) stringLights(outdoor, [-12, 5.0, z], [12, 5.1, z + 1.6], .81, halo);
  stringLights(outdoor, [-11, 7.7, -5.9], [11, 7.5, 1.8], 1.15, halo);
  stringLights(outdoor, [-12, 7.3, 5.1], [11, 7.65, -1.3], 1.02, halo);
  mirror(-4.9, 4.7, 3.1, 6.1, 0xeead63, .30);
  mirror(4.5, -4.95, 2.7, 5.8, 0x78a9df, .40);
  mirror(-3.0, 9.2, 2.0, 9.2, 0x72a2e7, .32);
  mirror(4.1, -10.8, 2.2, 9.3, 0x72a2e7, .35);
  halo.finish();

  const movePeople = walkingPaths(outdoor);
  const moveRain = rainOutside(outdoor);
  const lens = reversePerspective();
  lens.apply(outdoor);
  return {
    scene, lens,
    update(time) {
      movePeople(time);
      moveRain(time % 100);
    }
  };
}
