import * as T from 'three';
import { box, instances, paintedTexture, seededRandom } from './architecture.js';
import { evergreenGarland, getFoliageAssets } from './foliage.js';

const surface = (color, metalness = 0, roughness = .48) => new T.MeshStandardMaterial({ color, roughness, metalness });
const light = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
const gold = surface(0xd9a85c, .68, .26);
const ivory = surface(0xecd8b6, .04, .46);
const red = surface(0x8f343c, .08, .44);
const velvetRed = surface(0x9a2832, .05, .62);
const teal = surface(0x216562, .08, .44);
const dark = surface(0x273040, .25, .42);
const teak = surface(0x523626, .06, .34);
const amber = light(0xffcf82);
const candle = light(0xfff0c8);
const berry = light(0xef6a5d);
const aqua = light(0x8deadc);
const bulb = new T.SphereGeometry(1, 8, 6);
const bodyShape = new T.SphereGeometry(1, 16, 11);
const ribbon = new T.BoxGeometry(1, 1, 1);
const bowLoopGeo = new T.TorusGeometry(.055, .016, 6, 14);

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.frustumCulled = false;
  parent.add(object);
  return object;
}

function drum(parent, material, radius, height, y) {
  return mesh(parent, new T.CylinderGeometry(radius, radius, height, 64), material, 0, y);
}

function ring(parent, material, radius, thickness, y) {
  const rim = mesh(parent, new T.TorusGeometry(radius, thickness, 8, 72), material, 0, y);
  rim.rotation.x = Math.PI / 2;
  return rim;
}

function handrail(parent, material, radius, y) {
  ring(parent, material, radius, .038, y);
  ring(parent, material, radius, .020, y * .52);
  const bars = [];
  const finials = [];
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24;
    const px = radius * Math.cos(a), pz = radius * Math.sin(a);
    bars.push([px, y / 2 + .07, pz, .032, y - .12, .032]);
    if (i % 4 === 0) finials.push([px, y + .055, pz, .052, .058, .052]);
  }
  instances(parent, ribbon, material, bars);
  instances(parent, bulb, material, finials);
}

// Ornate Victorian crimson & gold mirror-paneled center column texture for the carousel
const carouselColumnMat = new T.MeshStandardMaterial({
  map: paintedTexture(512, (c, w, h) => {
    c.fillStyle = '#6c222a';
    c.fillRect(0, 0, w, h);
    const panels = 8;
    const pw = w / panels;
    for (let i = 0; i < panels; i++) {
      const px = i * pw;
      // Gold molding frame
      c.strokeStyle = '#d9ab5b';
      c.lineWidth = 4;
      c.strokeRect(px + 6, 16, pw - 12, h - 32);
      // Warm arched mirror inset
      const mg = c.createLinearGradient(px + 12, 34, px + pw - 12, h - 34);
      mg.addColorStop(0, '#a88358');
      mg.addColorStop(.35, '#f2cf96');
      mg.addColorStop(.68, '#b88b5a');
      mg.addColorStop(1, '#5d3e34');
      c.fillStyle = mg;
      c.beginPath();
      c.roundRect(px + 12, 36, pw - 24, h - 72, [20, 20, 4, 4]);
      c.fill();
      c.strokeStyle = '#f2ce85';
      c.lineWidth = 2;
      c.stroke();
      // Subtle filigree star medallion
      c.fillStyle = '#ffeab8';
      c.beginPath();
      c.arc(px + pw / 2, 24, 3.5, 0, Math.PI * 2);
      c.arc(px + pw / 2, h - 24, 3.5, 0, Math.PI * 2);
      c.fill();
    }
  }, 256),
  roughness: .34,
  metalness: .28
});

// Turned brass finial spire for the carousel roof crown
const finialProfile = [
  [0, 0], [.28, 0], [.22, .12], [.11, .22], [.17, .34], [.07, .48],
  [.12, .62], [.045, .82], [.02, 1.05], [0, 1.12]
].map(([r, y]) => new T.Vector2(r, y));
const finialGeo = new T.LatheGeometry(finialProfile, 16);

function carouselAnimal(parent, material, mane) {
  const parts = new Map();
  const pose = new T.Object3D();
  const part = (x, y, z, width, height, depth, tilt = 0, color = material, roll = 0) => {
    pose.position.set(x, y, z);
    pose.scale.set(width, height, depth);
    pose.rotation.set(tilt, 0, roll);
    pose.updateMatrix();
    if (!parts.has(color)) parts.set(color, []);
    parts.get(color).push(pose.matrix.clone());
  };
  // Sculpted torso, chest, hindquarters
  part(0, .05, -.02, .195, .235, .48);
  part(0, .09, .24, .185, .215, .22, -.15);
  part(0, .07, -.26, .19, .215, .24, .12);
  // Gracefully arched neck, head & muzzle
  part(0, .30, .33, .135, .31, .165, .26);
  part(0, .50, .43, .13, .135, .21, .36);
  part(0, .43, .55, .092, .088, .125, .34);
  // Sculpted flowing mane + arched tail
  part(0, .31, .21, .092, .30, .095, .38, mane);
  part(0, .48, .28, .080, .14, .095, .52, mane);
  part(0, .02, -.47, .085, .28, .095, .74, mane);
  part(0, -.18, -.55, .072, .25, .082, .32, mane);
  // Ornate velvet saddle blanket, gold trim & brass bridle
  part(0, .17, -.03, .214, .13, .27, 0, velvetRed);
  part(0, .255, -.02, .185, .072, .19, 0, gold);
  part(0, .45, .50, .106, .035, .032, .34, gold);
  part(0, .14, .31, .185, .055, .055, .22, gold);
  for (const side of [-1, 1]) {
    part(side * .076, .63, .35, .036, .13, .048, -.35);
    part(side * .108, .53, .48, .024, .024, .022, 0, dark);
    // Hind legs + hooves
    part(side * .13, -.18, -.28, .068, .24, .076, -.36);
    part(side * .13, -.40, -.37, .056, .14, .060, .44, mane);
    part(side * .13, -.51, -.35, .048, .048, .058, 0, gold);
    // Prancing forelegs + hooves
    part(side * .128, -.11, .31, .066, .24, .068, -.56 - side * .14);
    part(side * .128, -.31, .43, .055, .14, .058, .66, mane);
    part(side * .128, -.41, .47, .048, .048, .056, 0, gold);
  }
  for (const [color, matrices] of parts) {
    const batch = new T.InstancedMesh(bodyShape, color, matrices.length);
    matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
    batch.frustumCulled = false;
    parent.add(batch);
  }
}

export function carousel(parent, x, z, halo, reflect) {
  const ride = new T.Group();
  ride.position.set(x, .02, z);
  parent.add(ride);

  // Beveled teak & dark iron platform base
  drum(ride, dark, 3.86, .14, .07);
  drum(ride, teak, 3.69, .18, .21);
  drum(ride, velvetRed, 3.54, .18, .35);
  drum(ride, ivory, 3.49, .08, .46);
  ring(ride, gold, 3.57, .056, .36);
  ring(ride, gold, 3.72, .036, .14);
  handrail(ride, gold, 3.82, .94);

  // Ornate Victorian mirror-paneled center column
  drum(ride, carouselColumnMat, .73, 3.50, 2.18);
  for (const y of [.51, .67, 1.06, 3.14, 3.58]) ring(ride, gold, .755, .042, y);

  // Striped teal & ivory domed canopy + illuminated warm underside soffit
  const profile = [[3.55,3.64], [3.50,3.94], [3.16,4.04], [2.62,4.16], [2.10,4.34],
    [1.62,4.59], [1.16,4.92], [.75,5.36], [.46,5.85], [.28,6.15], [0,6.50]];
  const wedge = new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 10, 0, Math.PI / 6);
  for (let i = 0; i < 12; i++) mesh(ride, wedge, i % 2 === 0 ? teal : ivory).rotation.y = i * Math.PI / 6;

  // Warm illuminated ceiling soffit under canopy so horses glow beautifully
  const soffit = mesh(ride, new T.CircleGeometry(3.52, 48), new T.MeshBasicMaterial({
    color: 0xffdfa8, side: T.DoubleSide
  }), 0, 3.63, 0);
  soffit.rotation.x = Math.PI / 2;

  // Scalloped crimson & gold valance fascia + holiday evergreen swags around the canopy rim
  ring(ride, velvetRed, 3.54, .145, 3.70);
  for (const y of [3.56, 3.84, 3.93]) ring(ride, gold, 3.56, .038, y);

  // Draped evergreen swags along the 12 carousel fascia bays
  const { firMaterial, firCardGeo } = getFoliageAssets();
  const swagFronds = [];
  const pose = new T.Object3D();
  for (let bay = 0; bay < 12; bay++) {
    const a0 = bay * Math.PI / 6;
    const a1 = (bay + 1) * Math.PI / 6;
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      const a = a0 + (a1 - a0) * t;
      const sag = Math.sin(t * Math.PI) * .13;
      const r = 3.59;
      pose.position.set(Math.cos(a) * r, 3.63 - sag, Math.sin(a) * r);
      pose.rotation.set(.32, Math.atan2(Math.cos(a), Math.sin(a)) + (s % 2 ? .55 : -.55), 0);
      pose.scale.set(.19, 1, .24);
      pose.updateMatrix();
      swagFronds.push(pose.matrix.clone());
    }
    // Red velvet bow medallion at each bay junction
    const bx = Math.cos(a0) * 3.64, bz = Math.sin(a0) * 3.64;
    const bow = mesh(ride, bulb, velvetRed, bx, 3.66, bz);
    bow.scale.set(.09, .07, .09);
  }
  const swagBatch = new T.InstancedMesh(firCardGeo, firMaterial, swagFronds.length);
  swagFronds.forEach((m, i) => swagBatch.setMatrixAt(i, m));
  swagBatch.frustumCulled = false;
  ride.add(swagBatch);

  // Warm scalloped crown bulbs
  const lamps = [];
  for (let i = 0; i < 156; i++) {
    const a = i * Math.PI / 78;
    const px = Math.sin(a) * 3.66, pz = Math.cos(a) * 3.66;
    const py = 3.83 - .21 * Math.abs(Math.sin(a * 6));
    lamps.push([px, py, pz, .044, .044, .044]);
    if (i % 4 === 0) halo.add(x + px, py, z + pz, 0xffd592, i % 16 === 0);
  }
  instances(ride, bulb, candle, lamps);

  // Sculpted turned brass spire + warm glowing crystal crown orb
  mesh(ride, finialGeo, gold, 0, 6.46);
  mesh(ride, bulb, candle, 0, 7.62).scale.setScalar(.16);
  halo.add(x, 7.62, z, 0xffe4a0, true);

  // Rotating horses on brass poles with warm pole accent bulbs
  const rotation = new T.Group();
  ride.add(rotation);
  const horses = [];
  const horsePaint = [ivory, surface(0xa86b54, .05, .40), surface(0x96c5c2, .05, .40), surface(0xdcc29e, .05, .42)];
  for (let i = 0; i < 8; i++) {
    const station = new T.Group();
    const angle = i * Math.PI / 4;
    const radius = i % 2 === 0 ? 2.76 : 2.00;
    station.position.set(radius * Math.cos(angle), 0, radius * Math.sin(angle));
    station.rotation.y = -angle;
    rotation.add(station);
    mesh(station, new T.CylinderGeometry(.028, .028, 3.17, 10), gold, 0, 2.03);
    for (const y of [.49, .65, 3.43, 3.59]) mesh(station, bulb, amber, 0, y).scale.set(.064, .10, .064);
    const horse = new T.Group();
    station.add(horse);
    carouselAnimal(horse, horsePaint[i % horsePaint.length], i % 2 === 0 ? velvetRed : dark);
    horses.push(horse);
  }

  reflect(x, z - 2.8, 4.4, 7.6, 0xf3b775, .36);
  reflect(x + 1.6, z - 3.3, .66, 5.8, 0xde8580, .38);
  reflect(x - 1.7, z - 3.5, .91, 6.4, 0xffd59d, .40);
  return (time) => {
    rotation.rotation.y = time % 24 * (Math.PI / 12);
    horses.forEach((horse, i) => { horse.position.y = 1.36 + .27 * Math.sin(time % 6 * (Math.PI / 3) + i * .90); });
  };
}

// 4 rich festive wrapping-paper materials for gift boxes under the tree
function makeWrapMaterials() {
  const plaid = new T.MeshStandardMaterial({
    map: paintedTexture(128, (c, w, h) => {
      c.fillStyle = '#8b242e'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1f4d36';
      for (let i = 0; i < w; i += 32) { c.fillRect(i, 0, 10, h); c.fillRect(0, i, w, 10); }
      c.fillStyle = '#e4b75b';
      for (let i = 4; i < w; i += 32) { c.fillRect(i, 0, 2, h); c.fillRect(0, i, w, 2); }
    }), roughness: .42, metalness: .08
  });
  const stars = new T.MeshStandardMaterial({
    map: paintedTexture(128, (c, w, h) => {
      c.fillStyle = '#19544e'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f2cc78';
      for (let y = 16; y < h; y += 32) {
        for (let x = 16; x < w; x += 32) {
          const ox = x + ((y / 32) % 2 ? 12 : 0);
          c.beginPath(); c.arc(ox % w, y, 4.2, 0, Math.PI * 2); c.fill();
        }
      }
    }), roughness: .38, metalness: .16
  });
  const stripes = new T.MeshStandardMaterial({
    map: paintedTexture(128, (c, w, h) => {
      c.fillStyle = '#efe0c2'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#c89548';
      for (let x = 0; x < w; x += 24) c.fillRect(x, 0, 8, h);
      c.fillStyle = '#99343e';
      for (let x = 12; x < w; x += 24) c.fillRect(x, 0, 3, h);
    }), roughness: .35, metalness: .22
  });
  const royal = new T.MeshStandardMaterial({
    map: paintedTexture(128, (c, w, h) => {
      c.fillStyle = '#c68f42'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#fff0c255'; c.lineWidth = 2;
      for (let i = -h; i < w + h; i += 18) {
        c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke();
      }
    }), roughness: .28, metalness: .48
  });
  return [plaid, stars, stripes, royal];
}
const wrapMaterials = makeWrapMaterials();

export function giftCircle(parent, x, z, radius, seed) {
  const random = seededRandom(seed);
  const ribbons = [gold, velvetRed, ivory, teal];
  for (let i = 0; i < 24; i++) {
    const angle = (i + random() * .55) * (Math.PI / 12), distance = radius * (.48 + .54 * random());
    const w = .22 + random() * .50, h = .24 + random() * .50, d = w * (.82 + random() * .24);
    const present = new T.Group();
    present.position.set(x + Math.cos(angle) * distance, 0, z + Math.sin(angle) * distance);
    present.rotation.y = angle + random() * 1.4;
    parent.add(present);
    const wrap = wrapMaterials[i % wrapMaterials.length];
    const band = ribbons[(i + 1) % ribbons.length];
    // Gift body + slightly wider overhanging lid
    box(present, wrap, 0, h * .46, 0, w, h * .92, d);
    box(present, wrap, 0, h * .93, 0, w * 1.055, h * .14, d * 1.055);
    // Satin crossed ribbons
    box(present, band, 0, h * .50, 0, w * .17, h + .018, d * 1.065);
    box(present, band, 0, h * .50, 0, w * 1.065, h + .018, d * .15);
    // Sculpted 4-loop ribbon bow on top
    for (let k = 0; k < 4; k++) {
      const loop = mesh(present, bowLoopGeo, band, 0, h + .048, 0);
      loop.rotation.y = k * (Math.PI / 2) + .4;
      loop.rotation.x = .55;
      loop.scale.setScalar(.85 + w * .65);
    }
    mesh(present, bulb, band, 0, h + .032, 0).scale.setScalar(.032);
  }
}

function sign(parent, text, y, z, width) {
  const map = paintedTexture(512, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#103437');
    bg.addColorStop(1, '#0b2225');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d9a75c';
    c.lineWidth = 4;
    c.strokeRect(7, 7, w - 14, h - 14);
    c.strokeStyle = '#9a713a';
    c.lineWidth = 1.5;
    c.strokeRect(13, 13, w - 26, h - 26);
    c.fillStyle = '#ffe5b2';
    c.font = 'bold 45px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + 2, w - 52);
  }, 96);
  const material = new T.MeshBasicMaterial({ map, toneMapped: false });
  // Carved mahogany plaque backing
  box(parent, dark, 0, y, z - .025, width + .10, width * .1875 + .08, .05);
  mesh(parent, new T.PlaneGeometry(width, width * .1875), material, 0, y, z + .005);
}

// Cozy glowing holiday shop window display (mini Christmas tree, pendant lamps, gifts, frosted corners)
const shopWindow = new T.MeshBasicMaterial({ map: paintedTexture(256, (c, w, h) => {
  const glow = c.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, '#443242');
  glow.addColorStop(.28, '#9d5e48');
  glow.addColorStop(.66, '#f6bf7c');
  glow.addColorStop(1, '#7a4a44');
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);

  // Warm interior pendant lamps glowing near the ceiling
  for (const lx of [w * .26, w * .74]) {
    c.strokeStyle = '#3c2520'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, 36); c.stroke();
    const lg = c.createRadialGradient(lx, 42, 2, lx, 42, 46);
    lg.addColorStop(0, 'rgba(255, 248, 220, 0.95)');
    lg.addColorStop(.35, 'rgba(255, 196, 118, 0.45)');
    lg.addColorStop(1, 'rgba(255, 180, 96, 0)');
    c.fillStyle = lg; c.fillRect(lx - 48, 0, 96, 92);
    c.fillStyle = '#fff5d4'; c.beginPath(); c.arc(lx, 40, 5.5, 0, Math.PI * 2); c.fill();
  }

  // Shelves with holiday goods
  for (let i = 0; i < 3; i++) {
    const y = 78 + i * 38;
    c.fillStyle = '#f8bd73'; c.fillRect(0, y, w, 2);
    c.fillStyle = '#482223'; c.fillRect(0, y + 2, w, 5);
    for (let j = 0; j < 9; j++) {
      const x = j * 28 + (i % 2) * 8, height = 10 + (i + j) % 3 * 6;
      c.fillStyle = ['#a83f38', '#23594a', '#c99756', '#7b3a44'][(i + j) % 4];
      c.fillRect(x, y - height, 14, height);
    }
  }

  // Miniature lit Christmas tree silhouette in center foreground of the shop window
  c.fillStyle = '#183d2c';
  c.beginPath();
  c.moveTo(w * .50, 74); c.lineTo(w * .34, 178); c.lineTo(w * .66, 178); c.closePath();
  c.fill();
  for (const [tx, ty] of [[.50,82],[.45,104],[.55,108],[.41,130],[.52,134],[.59,144],[.44,158],[.55,164]]) {
    c.fillStyle = '#ffefb8'; c.beginPath(); c.arc(w * tx, ty, 3, 0, Math.PI * 2); c.fill();
  }

  // Soft icy frosted window corners & diagonal rain-glass specular
  for (const [fx, fy] of [[0,0],[w,0],[0,h],[w,h]]) {
    const fg = c.createRadialGradient(fx, fy, 4, fx, fy, 48);
    fg.addColorStop(0, 'rgba(210, 232, 248, 0.28)');
    fg.addColorStop(1, 'rgba(210, 232, 248, 0)');
    c.fillStyle = fg; c.fillRect(0, 0, w, h);
  }
  const reflection = c.createLinearGradient(0, 0, w, h);
  reflection.addColorStop(0, '#99c9ec00');
  reflection.addColorStop(.27, '#99c9ec38');
  reflection.addColorStop(.36, '#99c9ec00');
  reflection.addColorStop(.52, '#99c9ec1e');
  reflection.addColorStop(.60, '#99c9ec00');
  c.fillStyle = reflection;
  c.fillRect(0, 0, w, h);
}, 190), toneMapped: false });

const sidingCache = new Map();
function shopCladdingMaterial(sidingHex) {
  if (sidingCache.has(sidingHex)) return sidingCache.get(sidingHex);
  const base = new T.Color(sidingHex);
  const r0 = Math.round(base.r * 255), g0 = Math.round(base.g * 255), b0 = Math.round(base.b * 255);
  const map = paintedTexture(128, (c, w, h) => {
    c.fillStyle = `rgb(${r0},${g0},${b0})`;
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) {
      c.fillStyle = 'rgba(12, 18, 24, 0.25)';
      c.fillRect(0, y + 10, w, 2);
      c.fillStyle = 'rgba(255, 246, 230, 0.08)';
      c.fillRect(0, y, w, 1.5);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(3, 2);
  const mat = new T.MeshStandardMaterial({ map, roughness: .54, metalness: .04 });
  sidingCache.set(sidingHex, mat);
  return mat;
}

export function harborShop(parent, x, z, width, name, siding, halo, reflect) {
  const shop = new T.Group();
  shop.position.set(x, 0, z);
  shop.rotation.y = Math.atan2(-x * .72, -z);
  parent.add(shop);
  const cladding = shopCladdingMaterial(siding);
  const roofMaterial = siding === 0x536f7b ? red : teal;
  const depth = 2.6, height = 2.88;
  box(shop, dark, 0, .15, 0, width + .30, .30, depth + .58);
  box(shop, cladding, 0, height / 2 + .20, 0, width, height, depth);
  for (const side of [-1, 1]) {
    const roof = box(shop, roofMaterial, 0, 3.46, side * .84, width + .56, .135, 1.88);
    roof.rotation.x = side * .46;
    box(shop, gold, 0, 3.03, side * 1.70, width + .60, .086, .082);
  }
  box(shop, dark, 0, 3.88, 0, width + .50, .12, .135);
  const front = depth / 2;
  const windowWidth = (width - .85) / 3;
  const pane = new T.PlaneGeometry(windowWidth, 1.49);
  for (let i = -1; i <= 1; i++) {
    const center = i * (windowWidth + .188);
    box(shop, dark, center, 1.27, front + .035, windowWidth + .16, 1.63, .096);
    mesh(shop, pane, shopWindow, center, 1.27, front + .091);
    box(shop, cladding, center, 1.28, front + .109, .046, 1.54, .036);
    box(shop, ivory, center, .49, front + .105, windowWidth + .12, .062, .18);
  }
  for (const px of [-width * .48, width * .48]) box(shop, ivory, px, 1.54, front + .022, .11, 2.65, .115);
  sign(shop, name, 2.66, front + .09, width * .72);

  // Striped awning
  const slats = Math.ceil(width / .23);
  const panels = [[], []];
  for (let i = 0; i < slats; i++) panels[i % 2].push([(i + .5) * width / slats - width / 2, .38, 0, width / slats, .77, .053]);
  const tilt = new T.Group();
  tilt.position.set(0, 2.26, front);
  tilt.rotation.x = 1.80;
  shop.add(tilt);
  panels.forEach((stripe, i) => instances(tilt, ribbon, i === 0 ? ivory : roofMaterial, stripe));

  // Warm fairy-light trim along awning edge + lush evergreen holiday garland along the roof eave!
  const cosY = Math.cos(shop.rotation.y), sinY = Math.sin(shop.rotation.y);
  const toWorld = (v) => {
    const lx = v.x, lz = v.z;
    v.x = x + lx * cosY + lz * sinY;
    v.z = z - lx * sinY + lz * cosY;
  };
  const edge = [];
  for (let i = 0; i < slats; i++) {
    const px = (i + .5) * width / slats - width / 2;
    edge.push([px, 2.08, front + .73, .034, .034, .034]);
    if (i % 4 === 0) halo.add(
      x + px * cosY + (front + .73) * sinY, 2.08,
      z - px * sinY + (front + .73) * cosY, 0xffcd85, false
    );
  }
  instances(shop, bulb, amber, edge);

  // Draped festive pine garland along the shop front roof eave
  evergreenGarland(
    shop,
    [-width * .50, 2.98, front + .44],
    [width * .50, 2.98, front + .44],
    .18, Math.floor(Math.abs(x * 37 + z * 19)), halo, toWorld
  );

  reflect(x * .89, z * .86, width * .70, 6.2, 0xffc08c, .34);
}

// Lush evergreen wreath with textured fir sprigs, glossy ornaments, warm fairy lights & crimson bow
export function wreath(parent, x, y, z, face, radius = .53) {
  const { firMaterial, firCardGeo } = getFoliageAssets();
  const decoration = new T.Group();
  decoration.position.set(x, y, z);
  decoration.rotation.y = face;
  parent.add(decoration);

  mesh(decoration, new T.TorusGeometry(radius, .11, 8, 28), surface(0x163826, 0, .85));

  const random = seededRandom(Math.floor(x * 12 + z * 13 + 62));
  const pose = new T.Object3D();
  const sprigs = [];
  const ornaments = [[], [], []];
  for (let i = 0; i < 54; i++) {
    const a = (i / 54) * Math.PI * 2;
    const r = radius + (random() - .5) * .12;
    pose.position.set(Math.cos(a) * r, Math.sin(a) * r, .02 + random() * .07);
    pose.rotation.set(.35 + (random() - .5) * .5, (random() - .5) * .9, a + Math.PI / 2);
    const sc = .25 + random() * .13;
    pose.scale.set(sc, 1, sc * 1.15);
    pose.updateMatrix();
    sprigs.push(pose.matrix.clone());
    if (i % 5 === 0) ornaments[(i / 5) % 3].push([Math.cos(a) * r, Math.sin(a) * r, .135, .048, .048, .048]);
  }
  const sprigBatch = new T.InstancedMesh(firCardGeo, firMaterial, sprigs.length);
  sprigs.forEach((m, i) => sprigBatch.setMatrixAt(i, m));
  sprigBatch.frustumCulled = false;
  decoration.add(sprigBatch);

  ornaments.forEach((beads, i) => instances(decoration, bulb, [berry, candle, aqua][i], beads));

  // Sculpted double-loop crimson velvet bow + trailing tails
  for (const side of [-1, 1]) {
    const bow = mesh(decoration, bowLoopGeo, velvetRed, side * .095, -radius, .155);
    bow.scale.set(1.65, 1.35, 1.1);
    bow.rotation.z = side * .35;
    const tail = box(decoration, velvetRed, side * .058, -radius - .15, .155, .072, .27, .028);
    tail.rotation.z = side * .42;
  }
  mesh(decoration, bulb, velvetRed, 0, -radius, .165).scale.setScalar(.052);
}
