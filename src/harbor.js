import * as T from 'three';
import { box, instances, paintedTexture, seededRandom } from './architecture.js';

const surface = (color, metalness = 0) => new T.MeshStandardMaterial({ color, roughness: .51, metalness });
const light = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
const gold = surface(0xd59a44, .46);
const ivory = surface(0xe7c998);
const red = surface(0x973136);
const teal = surface(0x1c5857);
const dark = surface(0x2d3545);
const evergreen = surface(0x244b34);
const amber = light(0xffcd81);
const candle = light(0xffebc1);
const berry = light(0xea695d);
const aqua = light(0x8deadc);
const bulb = new T.SphereGeometry(1, 7, 5);
const bodyShape = new T.SphereGeometry(1, 14, 9);
const ribbon = new T.BoxGeometry(1, 1, 1);

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function drum(parent, material, radius, height, y) {
  return mesh(parent, new T.CylinderGeometry(radius, radius, height, 64), material, 0, y);
}

function ring(parent, material, radius, thickness, y) {
  const rim = mesh(parent, new T.TorusGeometry(radius, thickness, 6, 72), material, 0, y);
  rim.rotation.x = Math.PI / 2;
  return rim;
}

function handrail(parent, material, radius, y) {
  ring(parent, material, radius, .037, y);
  const bars = Array.from({ length: 48 }, (_, i) => {
    const a = i * Math.PI / 24;
    return [radius * Math.cos(a), y / 2 + .07, radius * Math.sin(a), .037, y - .12, .037];
  });
  instances(parent, ribbon, material, bars);
}

function carouselAnimal(parent, material, mane) {
  const parts = new Map();
  const pose = new T.Object3D();
  const part = (x, y, z, width, height, depth, tilt = 0, color = material) => {
    pose.position.set(x, y, z);
    pose.scale.set(width, height, depth);
    pose.rotation.x = tilt;
    pose.updateMatrix();
    if (!parts.has(color)) parts.set(color, []);
    parts.get(color).push(pose.matrix.clone());
  };
  part(0, .04, 0, .19, .24, .47);
  part(0, .28, .31, .15, .30, .18, .30);
  part(0, .49, .42, .14, .14, .22, .32);
  part(0, .43, .53, .105, .098, .12, .32);
  part(0, .27, .18, .108, .29, .089, .47, mane);
  part(0, -.07, -.49, .086, .36, .088, .59, mane);
  part(0, .19, -.04, .202, .11, .25, 0, red);
  part(0, .265, -.02, .177, .069, .17, 0, gold);
  for (const side of [-1, 1]) {
    part(side * .083, .64, .32, .042, .14, .055, -.43);
    part(side * .112, .53, .47, .026, .025, .022, 0, dark);
    part(side * .133, -.19, -.27, .071, .23, .079, -.39);
    part(side * .133, -.41, -.36, .062, .13, .066, .48, mane);
    part(side * .13, -.12, .30, .07, .24, .069, -.51 - side * .13);
    part(side * .13, -.32, .41, .061, .13, .064, .65, mane);
  }
  for (const [color, matrices] of parts) {
    const batch = new T.InstancedMesh(bodyShape, color, matrices.length);
    matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
    parent.add(batch);
  }
}

export function carousel(parent, x, z, halo, reflect) {
  const ride = new T.Group();
  ride.position.set(x, .02, z);
  parent.add(ride);
  drum(ride, dark, 3.67, .24, .12);
  drum(ride, red, 3.52, .18, .32);
  drum(ride, ivory, 3.49, .08, .44);
  ring(ride, gold, 3.55, .056, .34);
  handrail(ride, gold, 3.82, .94);
  drum(ride, red, .72, 3.50, 2.18);
  for (const y of [.51, .67, 1.06, 3.14, 3.58]) ring(ride, gold, .74, .037, y);

  const profile = [[3.53,3.65], [3.48,3.94], [3.14,4.04], [2.62,4.16], [2.10,4.34],
    [1.62,4.59], [1.16,4.92], [.75,5.36], [.46,5.85], [.28,6.15], [0,6.52]];
  const wedge = new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 9, 0, Math.PI / 6);
  for (let i = 0; i < 12; i++) mesh(ride, wedge, i % 2 === 0 ? teal : ivory).rotation.y = i * Math.PI / 6;
  ring(ride, red, 3.52, .13, 3.70);
  for (const y of [3.60, 3.85, 3.92]) ring(ride, gold, 3.54, .035, y);
  const lamps = [];
  for (let i = 0; i < 156; i++) {
    const a = i * Math.PI / 78;
    const px = Math.sin(a) * 3.62, pz = Math.cos(a) * 3.62;
    const py = 3.83 - .20 * Math.abs(Math.sin(a * 6));
    lamps.push([px, py, pz, .042, .042, .042]);
    if (i % 4 === 0) halo.add(x + px, py, z + pz);
  }
  instances(ride, bulb, candle, lamps);
  mesh(ride, bulb, berry, 0, 6.51).scale.setScalar(.19);
  halo.add(x, 6.56, z);

  const rotation = new T.Group();
  ride.add(rotation);
  const horses = [];
  const horsePaint = [ivory, surface(0xa66b58), surface(0x99c3c0)];
  for (let i = 0; i < 8; i++) {
    const station = new T.Group();
    const angle = i * Math.PI / 4;
    const radius = i % 2 === 0 ? 2.76 : 2.00;
    station.position.set(radius * Math.cos(angle), 0, radius * Math.sin(angle));
    station.rotation.y = -angle;
    rotation.add(station);
    mesh(station, new T.CylinderGeometry(.026, .026, 3.17, 8), gold, 0, 2.03);
    for (const y of [.49, .65, 3.43, 3.60]) mesh(station, bulb, amber, 0, y).scale.set(.066, .105, .066);
    const horse = new T.Group();
    station.add(horse);
    carouselAnimal(horse, horsePaint[i % horsePaint.length], i % 2 === 0 ? red : dark);
    horses.push(horse);
  }
  reflect(x, z - 2.8, 5.8, 8.1, 0xffb450, .58);
  reflect(x + 1.6, z - 3.3, .85, 6.0, 0xd16859, .50);
  reflect(x - 1.7, z - 3.5, 1.15, 6.8, 0xffdd9a, .56);
  return (time) => {
    rotation.rotation.y = time % 24 * (Math.PI / 12);
    horses.forEach((horse, i) => { horse.position.y = 1.36 + .27 * Math.sin(time % 6 * (Math.PI / 3) + i * .90); });
  };
}

export function giftCircle(parent, x, z, radius, seed) {
  const random = seededRandom(seed);
  const colors = [red, gold, teal, ivory];
  for (let i = 0; i < 20; i++) {
    const angle = (i + random() * .5) * (Math.PI / 10), distance = radius * (.52 + .48 * random());
    const w = .20 + random() * .53, h = .25 + random() * .52;
    const present = new T.Group();
    present.position.set(x + Math.cos(angle) * distance, 0, z + Math.sin(angle) * distance);
    present.rotation.y = angle + random();
    parent.add(present);
    const band = colors[(i + 1) % colors.length];
    box(present, colors[i % colors.length], 0, h * .5, 0, w, h, w * .88);
    box(present, band, 0, h * .5, 0, w * .19, h + .009, w * .89);
    box(present, band, 0, h * .5, 0, w * 1.014, h + .012, w * .15);
    for (const side of [-1, 1]) {
      const bow = mesh(present, bulb, band, side * .07, h + .044);
      bow.scale.set(.09, .036, .035);
      bow.rotation.z = side * .62;
    }
  }
}

function sign(parent, text, y, z, width) {
  const map = paintedTexture(512, (c, w, h) => {
    c.fillStyle = '#123b3d';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c99350';
    c.lineWidth = 3;
    c.strokeRect(9, 8, w - 18, h - 16);
    c.fillStyle = '#ffe0aa';
    c.font = 'bold 47px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + 2, w - 48);
  }, 96);
  const material = new T.MeshBasicMaterial({ map, toneMapped: false });
  mesh(parent, new T.PlaneGeometry(width, width * .1875), material, 0, y, z);
}

const shopWindow = new T.MeshBasicMaterial({ map: paintedTexture(256, (c, w, h) => {
  const glow = c.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, '#56324a');
  glow.addColorStop(.34, '#a26040');
  glow.addColorStop(.68, '#f2ad60');
  glow.addColorStop(1, '#684244');
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 3; i++) {
    const y = 47 + i * 49;
    c.fillStyle = '#f8bd73';
    c.fillRect(0, y, w, 2);
    c.fillStyle = '#491f23';
    c.fillRect(0, y + 2, w, 5);
    for (let j = 0; j < 10; j++) {
      const x = j * 26 + (i % 2) * 6, height = 8 + (i + j) % 3 * 5;
      c.fillStyle = ['#a34f40', '#552c32', '#c19662'][(i + j) % 3];
      c.fillRect(x, y - height, 12, height);
    }
  }
  const reflection = c.createLinearGradient(0, 0, w, h);
  reflection.addColorStop(0, '#99c9ec00');
  reflection.addColorStop(.27, '#99c9ec43');
  reflection.addColorStop(.36, '#99c9ec00');
  reflection.addColorStop(.52, '#99c9ec23');
  reflection.addColorStop(.60, '#99c9ec00');
  c.fillStyle = reflection;
  c.fillRect(0, 0, w, h);
}, 190), toneMapped: false });

export function harborShop(parent, x, z, width, name, siding, halo, reflect) {
  const shop = new T.Group();
  shop.position.set(x, 0, z);
  shop.rotation.y = Math.atan2(-x * .72, -z);
  parent.add(shop);
  const cladding = surface(siding);
  const roofMaterial = siding === 0x536f7b ? red : teal;
  const depth = 2.6, height = 2.88;
  box(shop, dark, 0, .15, 0, width + .28, .30, depth + .56);
  box(shop, cladding, 0, height / 2 + .20, 0, width, height, depth);
  for (const side of [-1, 1]) {
    const roof = box(shop, roofMaterial, 0, 3.46, side * .84, width + .55, .135, 1.88);
    roof.rotation.x = side * .46;
    box(shop, gold, 0, 3.03, side * 1.70, width + .58, .086, .082);
  }
  box(shop, dark, 0, 3.88, 0, width + .49, .12, .135);
  const front = depth / 2;
  const windowWidth = (width - .85) / 3;
  const pane = new T.PlaneGeometry(windowWidth, 1.49);
  for (let i = -1; i <= 1; i++) {
    const center = i * (windowWidth + .188);
    box(shop, dark, center, 1.27, front + .035, windowWidth + .16, 1.63, .096);
    mesh(shop, pane, shopWindow, center, 1.27, front + .091);
    box(shop, cladding, center, 1.28, front + .109, .046, 1.54, .036);
    box(shop, ivory, center, .49, front + .105, windowWidth + .11, .054, .16);
  }
  for (const px of [-width * .48, width * .48]) box(shop, ivory, px, 1.54, front + .022, .105, 2.65, .11);
  sign(shop, name, 2.64, front + .083, width * .70);
  const slats = Math.ceil(width / .23);
  const panels = [[], []];
  for (let i = 0; i < slats; i++) panels[i % 2].push([(i + .5) * width / slats - width / 2, .38, 0, width / slats, .77, .053]);
  const tilt = new T.Group();
  tilt.position.set(0, 2.26, front);
  tilt.rotation.x = 1.80;
  shop.add(tilt);
  panels.forEach((stripe, i) => instances(tilt, ribbon, i === 0 ? ivory : roofMaterial, stripe));
  const edge = [];
  for (let i = 0; i < slats; i++) {
    const px = (i + .5) * width / slats - width / 2;
    edge.push([px, 2.08, front + .73, .033, .033, .033]);
    if (i % 5 === 0) halo.add(x + px * Math.cos(shop.rotation.y) + (front + .73) * Math.sin(shop.rotation.y),
      2.08, z - px * Math.sin(shop.rotation.y) + (front + .73) * Math.cos(shop.rotation.y));
  }
  instances(shop, bulb, amber, edge);
  reflect(x * .89, z * .86, width * .82, 6.6, 0xffae61, .48);
}

export function wreath(parent, x, y, z, face, radius = .53) {
  const decoration = new T.Group();
  decoration.position.set(x, y, z);
  decoration.rotation.y = face;
  parent.add(decoration);
  mesh(decoration, new T.TorusGeometry(radius, .135, 8, 28), evergreen);
  const leaves = [], ornaments = [[], [], []];
  const random = seededRandom(Math.floor(x * 12 + z * 13 + 62));
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24, r = radius + (random() - .5) * .22;
    leaves.push([Math.cos(a) * r, Math.sin(a) * r, .015 + random() * .10, .14, .125, .11]);
    if (i % 4 === 0) ornaments[(i / 4) % 3].push([Math.cos(a) * r, Math.sin(a) * r, .148, .054, .054, .054]);
  }
  instances(decoration, bulb, evergreen, leaves);
  ornaments.forEach((beads, i) => instances(decoration, bulb, [berry, amber, aqua][i], beads));
  for (const side of [-1, 1]) {
    const bow = mesh(decoration, bulb, red, side * .102, -radius, .167);
    bow.scale.set(.145, .075, .045);
    bow.rotation.z = side * .37;
    const tail = box(decoration, red, side * .057, -radius - .14, .167, .075, .26, .036);
    tail.rotation.z = side * .44;
  }
}
