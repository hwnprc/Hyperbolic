import * as T from 'three';

const cube = new T.BoxGeometry(1, 1, 1, 3, 4, 3);
const standard = (color, roughness = .72, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
const flat = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
const temp = new T.Object3D();

export function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function box(parent, material, x, y, z, w, h, d) {
  const mesh = new T.Mesh(cube, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

export function instances(parent, geometry, material, transforms) {
  const batch = new T.InstancedMesh(geometry, material, transforms.length);
  transforms.forEach(([x, y, z, w = 1, h = 1, d = 1, rotation = 0], i) => {
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    temp.rotation.set(0, rotation, 0);
    temp.updateMatrix();
    batch.setMatrixAt(i, temp.matrix);
  });
  batch.frustumCulled = false;
  parent.add(batch);
  return batch;
}

export function paintedTexture(size, draw, height = size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = height;
  draw(canvas.getContext('2d'), size, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function dataTexture(size, draw, height = size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = height;
  draw(canvas.getContext('2d'), size, height);
  const texture = new T.CanvasTexture(canvas);
  return texture;
}

function materialGlazing(name, color) {
  return new T.MeshPhysicalMaterial({
    name, color, transparent: true, opacity: .075, metalness: .12,
    roughness: .18, side: T.DoubleSide, depthWrite: false
  });
}

function glass(parent, name, width, height, position, rotation, color) {
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), materialGlazing(name + '_material', color));
  mesh.name = name;
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.renderOrder = 10;
  parent.add(mesh);
  return mesh;
}

const windowRain = {
  fieldUnit: 3.45, dropSize: [.72, .96], runoff: .32, bend: .42, dispersion: .22, glint: 1.25
};
const roofRain = {
  fieldUnit: 1.32, dropSize: [.54, 1.72], runoff: .23, bend: .135, dispersion: .28, glint: .95,
  smallDrops: true
};

export function glassHouse(scene, rain) {
  const house = new T.Group();
  house.name = 'glass_house';
  scene.add(house);
  const steel = standard(0x1f3033, .36, .45);
  const trim = standard(0x52453a, .42, .42);
  const concrete = standard(0x564747);
  const dark = standard(0x242628);
  const w = 11.2, d = 8.1, h = 3.95;
  const eave = 4.04, floorHeight = .16;
  box(house, concrete, 0, .025, 0, w + 1, .15, d + .75);
  box(house, dark, 0, .115, 0, w, .09, d);
  for (const s of [-1, 1]) {
    for (const z of [-2.65, 0, 2.65]) box(house, steel, s * w / 2, h / 2, z, .11, h, .095);
    box(house, steel, s * w / 2, .23, 0, .12, .11, d);
    box(house, steel, s * w / 2, h, 0, .12, .11, d);
    glass(house, s < 0 ? 'glass_end_west' : 'glass_end_east', d, 3.7, [s * w / 2, 2.08, 0], [0, s * Math.PI / 2, 0], 0x80bec9);
  }
  const glazingHeight = eave - floorHeight;
  const glazingCenter = floorHeight + glazingHeight / 2;
  // Wide frameless flat street window spanning beyond the ultra-wide 32:13 horizontal FOV
  const plazaPane = glass(house, 'glass_window_plaza', w + 4.4, glazingHeight + .6, [0, glazingCenter + .15, d / 2], [0, 0, 0], 0x8ac5c9);
  const arcadePane = glass(house, 'glass_window_arcade', w + 4.4, glazingHeight + .6, [0, glazingCenter + .15, -d / 2], [0, Math.PI, 0], 0x8ac5c9);
  rain.attach(plazaPane, w + 4.4, glazingHeight + .6, 2, windowRain);
  rain.attach(arcadePane, w + 4.4, glazingHeight + .6, 5, windowRain);

  const roof = new T.Group();
  roof.name = 'glass_roof';
  house.add(roof);
  const rise = 1.55;
  const run = d / 2 + .16;
  const slopeLength = Math.hypot(run, rise);
  const uphill = rise / slopeLength;
  const along = run / slopeLength;
  // Subtle translucent structural glass ridge joint so both slopes read seamlessly without a dark bar
  const ridgeJoint = new T.Mesh(
    new T.BoxGeometry(w + .28, .022, .026),
    new T.MeshPhysicalMaterial({ color: 0xa6c8dc, transparent: true, opacity: .16, roughness: .22, depthWrite: false })
  );
  ridgeJoint.position.set(0, eave + rise, 0);
  roof.add(ridgeJoint);
  for (const side of [-1, 1]) {
    const slope = new T.Group();
    slope.position.set(0, eave + rise / 2, side * run / 2);
    // Positive local V points toward the ridge on both sides of the gable.
    slope.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(
      new T.Vector3(side, 0, 0),
      new T.Vector3(0, uphill, -side * along),
      new T.Vector3(0, along, side * uphill)
    ));
    roof.add(slope);

    const paneName = side > 0 ? 'glass_roof_plaza_slope' : 'glass_roof_arcade_slope';
    const pane = glass(slope, paneName, w + .28, slopeLength, [0, 0, .014], [0, 0, 0], 0x9bd3db);
    rain.attach(pane, w + .28, slopeLength, side > 0 ? 11 : 17, roofRain);
    box(slope, trim, 0, -slopeLength / 2, 0, w + .30, .048, .060);
  }

  const gable = new T.Shape();
  gable.moveTo(-d / 2, eave);
  gable.lineTo(0, eave + rise);
  gable.lineTo(d / 2, eave);
  gable.closePath();
  const triangle = new T.ShapeGeometry(gable);
  for (const side of [-1, 1]) {
    const end = new T.Mesh(triangle, materialGlazing('gable_end_glass', 0x8dbbc9));
    end.rotation.y = side * Math.PI / 2;
    end.position.x = side * w / 2;
    roof.add(end);
  }
  return house;
}

function stoneMaps() {
  const random = seededRandom(62);
  const map = paintedTexture(512, (context) => {
    context.fillStyle = '#313d4c';
    context.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 16; row++) {
      for (let col = -1; col < 9; col++) {
        const x = col * 64 + (row % 2) * 32;
        const base = 54 + Math.floor(random() * 28);
        context.fillStyle = `rgb(${base},${base + 11},${base + 19})`;
        context.fillRect(x + 2, row * 32 + 2, 60, 28);
        context.fillStyle = '#c8d6e818';
        context.fillRect(x + 2, row * 32 + 2, 60, 2);
        context.fillStyle = '#141c2444';
        context.fillRect(x + 2, row * 32 + 28, 60, 2);
      }
    }
    for (let i = 0; i < 12000; i++) {
      context.fillStyle = random() > .5 ? '#e2d7c718' : '#0f182155';
      context.fillRect(random() * 512, random() * 512, 1 + random() * 4, 1);
    }
  });
  const bump = dataTexture(512, (c) => {
    c.fillStyle = '#181818';
    c.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 16; row++) {
      for (let col = -1; col < 9; col++) {
        const x = col * 64 + (row % 2) * 32;
        const v = 160 + Math.floor(((row * 7 + col * 13) & 15) * 4);
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(x + 2, row * 32 + 2, 60, 28);
      }
    }
  });
  for (const t of [map, bump]) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(14, 14);
    t.anisotropy = 6;
  }
  return { map, bump };
}

function boardwalkMaps() {
  const random = seededRandom(254);
  const map = paintedTexture(512, (c, w, h) => {
    c.fillStyle = '#25212a';
    c.fillRect(0, 0, w, h);
    for (let row = 0; row < 24; row++) {
      for (let bay = -1; bay < 4; bay++) {
        const x = bay * w / 4 + row % 4 * w / 16, y = row * h / 24;
        const tone = 58 + Math.floor(random() * 26);
        c.fillStyle = `rgb(${tone + 18},${tone + 5},${tone})`;
        c.fillRect(x + 1, y + 1, w / 4 - 2, h / 24 - 2);
        c.fillStyle = '#deb1803f';
        c.fillRect(x + 1, y + 2, w / 4 - 2, 1.5);
        c.fillStyle = '#1b161f96';
        c.fillRect(x + 5, y + 7, 2, 2);
        c.fillRect(x + 5, y + 14, 2, 2);
        for (let i = 0; i < 20; i++) {
          c.fillStyle = i % 2 ? '#c7956322' : '#2218213d';
          c.fillRect(x + 3 + random() * 95, y + 3 + random() * 14, 5 + random() * 26, 1);
        }
      }
    }
  });
  const bump = dataTexture(512, (c, w, h) => {
    c.fillStyle = '#1a1a1a';
    c.fillRect(0, 0, w, h);
    for (let row = 0; row < 24; row++) {
      for (let bay = -1; bay < 4; bay++) {
        const x = bay * w / 4 + row % 4 * w / 16, y = row * h / 24;
        const v = 165 + ((row * 11 + bay * 19) & 31);
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(x + 1, y + 1, w / 4 - 2, h / 24 - 2);
      }
    }
  });
  for (const t of [map, bump]) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(3.5, 3.5);
    t.anisotropy = 8;
  }
  return { map, bump };
}

export function wetPaving(root) {
  const stone = stoneMaps();
  const material = standard(0xdce5f2, .44, .16);
  material.map = stone.map;
  material.bumpMap = stone.bump;
  material.bumpScale = .028;
  const paving = new T.Mesh(new T.PlaneGeometry(120, 120, 75, 75), material);
  paving.rotation.x = -Math.PI / 2;
  paving.frustumCulled = false;
  root.add(paving);

  const wood = boardwalkMaps();
  const decking = standard(0xc7bbb9, .42, .12);
  decking.map = wood.map;
  decking.bumpMap = wood.bump;
  decking.bumpScale = .030;
  const deck = new T.PlaneGeometry(36, 22, 60, 36);
  for (const z of [-17, 17]) {
    const boards = new T.Mesh(deck, decking);
    boards.position.set(0, .006, z);
    boards.rotation.x = -Math.PI / 2;
    root.add(boards);
  }

  // Anisotropic rain-rippled puddle sheen texture (no harsh white circular hot-spot)
  const random = seededRandom(147);
  const reflection = paintedTexture(128, (c, w, h) => {
    const shape = c.createRadialGradient(w / 2, h * .48, 2, w / 2, h / 2, w / 2);
    shape.addColorStop(0, '#ffe8cca0');
    shape.addColorStop(.32, '#f5d8b86a');
    shape.addColorStop(.68, '#d9e3e81e');
    shape.addColorStop(1, '#d9e3e800');
    c.fillStyle = shape;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 110; i++) {
      c.fillStyle = `rgba(0,0,0,${.28 + random() * .56})`;
      c.fillRect(random() * w * .7, random() * h, 10 + 54 * random(), 1 + random() * 2.4);
    }
  });
  return (x, z, width, length, color = 0xffa758, opacity = .32) => {
    const mat = new T.MeshBasicMaterial({
      color, map: reflection, transparent: true, opacity: opacity * .74, depthWrite: false,
      blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1
    });
    const patch = new T.Mesh(new T.PlaneGeometry(width, length, 6, 9), mat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(x, .012, z);
    patch.frustumCulled = false;
    root.add(patch);
  };
}

function archGeometry(width, height, inset = 0) {
  const foot = inset * .35;
  const radius = width / 2 - inset;
  const shoulder = height - width / 2;
  const shape = new T.Shape();
  shape.moveTo(-radius, foot);
  shape.lineTo(radius, foot);
  shape.lineTo(radius, shoulder);
  shape.absarc(0, shoulder, radius, 0, Math.PI, false);
  shape.lineTo(-radius, foot);
  const geometry = new T.ShapeGeometry(shape, 12);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / width + .5, uv.getY(i) / height);
  return geometry;
}

function makeFacadeMap(baseHex, seed) {
  const random = seededRandom(seed);
  const base = new T.Color(baseHex);
  const r0 = Math.round(base.r * 255), g0 = Math.round(base.g * 255), b0 = Math.round(base.b * 255);
  const map = paintedTexture(256, (c, w, h) => {
    c.fillStyle = `rgb(${r0},${g0},${b0})`;
    c.fillRect(0, 0, w, h);
    // Horizontal clapboard / stone courses for architectural richness
    for (let y = 0; y < h; y += 16) {
      const delta = Math.round((random() - .5) * 14);
      c.fillStyle = `rgb(${Math.max(10, Math.min(240, r0 + delta))},${Math.max(10, Math.min(240, g0 + delta))},${Math.max(10, Math.min(240, b0 + delta))})`;
      c.fillRect(0, y, w, 15);
      c.fillStyle = 'rgba(10, 16, 24, 0.24)';
      c.fillRect(0, y + 14, w, 2);
      c.fillStyle = 'rgba(220, 232, 248, 0.08)';
      c.fillRect(0, y, w, 1.5);
    }
    for (let i = 0; i < 600; i++) {
      c.fillStyle = random() > .5 ? 'rgba(255,244,230,0.04)' : 'rgba(10,16,26,0.08)';
      c.fillRect(random() * w, random() * h, 2 + random() * 10, 2);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(2, 2);
  return map;
}

const brightWindowWarm = new T.MeshBasicMaterial({
  map: paintedTexture(96, (context, w, h) => {
    const glow = context.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, '#725651');
    glow.addColorStop(.32, '#d89b66');
    glow.addColorStop(.64, '#f8d094');
    glow.addColorStop(1, '#9d624d');
    context.fillStyle = glow;
    context.fillRect(0, 0, w, h);
    // Soft draped curtains framing the upper sides
    context.fillStyle = 'rgba(72, 34, 38, 0.42)';
    context.beginPath();
    context.moveTo(0, 0); context.lineTo(w * .34, 0); context.quadraticCurveTo(w * .14, h * .55, 0, h * .82);
    context.closePath(); context.fill();
    context.beginPath();
    context.moveTo(w, 0); context.lineTo(w * .66, 0); context.quadraticCurveTo(w * .86, h * .55, w, h * .82);
    context.closePath(); context.fill();
    // Warm pendant glow inside room
    const lamp = context.createRadialGradient(w * .5, h * .44, 2, w * .5, h * .44, w * .42);
    lamp.addColorStop(0, 'rgba(255, 244, 210, 0.85)');
    lamp.addColorStop(.5, 'rgba(255, 198, 122, 0.30)');
    lamp.addColorStop(1, 'rgba(255, 180, 100, 0)');
    context.fillStyle = lamp;
    context.fillRect(0, 0, w, h);
    // Crisp dark muntins
    context.fillStyle = '#3b2922';
    context.fillRect(w * .48, 0, w * .045, h);
    context.fillRect(0, h * .46, w, h * .026);
    context.fillRect(0, h * .72, w, h * .022);
  }, 160),
  color: 0xffe4c4,
  toneMapped: false
});

const brightWindowHoliday = new T.MeshBasicMaterial({
  map: paintedTexture(96, (context, w, h) => {
    const glow = context.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, '#5a4d5c');
    glow.addColorStop(.45, '#d6996b');
    glow.addColorStop(.82, '#efc088');
    glow.addColorStop(1, '#7c4c47');
    context.fillStyle = glow;
    context.fillRect(0, 0, w, h);
    // Warm backlit silhouette of a cozy indoor Christmas tree + twinkle dots
    context.fillStyle = 'rgba(24, 48, 36, 0.62)';
    context.beginPath();
    context.moveTo(w * .52, h * .28);
    context.lineTo(w * .24, h * .92);
    context.lineTo(w * .80, h * .92);
    context.closePath();
    context.fill();
    for (const [tx, ty] of [[.52,.32],[.45,.48],[.59,.52],[.39,.66],[.55,.68],[.65,.76],[.42,.80],[.56,.84]]) {
      context.fillStyle = '#fff0b8';
      context.beginPath();
      context.arc(w * tx, h * ty, 2.3, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#3b2922';
    context.fillRect(w * .48, 0, w * .045, h);
    context.fillRect(0, h * .46, w, h * .026);
    context.fillRect(0, h * .72, w, h * .022);
  }, 160),
  color: 0xffe5c8,
  toneMapped: false
});

const mutedWindow = flat(0x233645);
const portArch = archGeometry(.83, 1.20);
const archFill = archGeometry(.83, 1.20, .055);
const facadeMaterials = new Map();

export function building(root, { x, z, w, h, d, color, trim = 0x71625a, floors = 2, lit = true }, halo = null) {
  const group = new T.Group();
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(-x, -z);
  root.add(group);
  if (!facadeMaterials.has(color)) {
    const mat = standard(0xffffff, .68, .05);
    mat.map = makeFacadeMap(color, color & 0xffff);
    facadeMaterials.set(color, mat);
  }
  const wall = facadeMaterials.get(color);
  const detail = standard(trim, .54, .08);
  const roofDark = standard(0x273545, .45, .15);
  const front = d / 2;
  box(group, wall, 0, h / 2, 0, w, h, d);
  box(group, detail, 0, .21, front + .013, w + .16, .21, .16);
  // Stepped classical cornice & mansard parapet roof
  box(group, detail, 0, h, 0, w + .28, .22, d + .28);
  box(group, roofDark, 0, h + .22, 0, w * .94, .30, d * .94);
  box(group, detail, 0, h + .38, 0, w * .97, .07, d * .97);

  // Decorative central triangular pediment on taller Pier 39 harbor facades
  if (w >= 7) {
    const pedShape = new T.Shape();
    pedShape.moveTo(-w * .24, 0);
    pedShape.lineTo(0, .72);
    pedShape.lineTo(w * .24, 0);
    pedShape.closePath();
    const ped = new T.Mesh(new T.ExtrudeGeometry(pedShape, { depth: .22, bevelEnabled: false }), detail);
    ped.position.set(0, h + .11, front - .04);
    ped.frustumCulled = false;
    group.add(ped);
  }

  const rows = [], illuminated = [], holidayWindows = [], darkWindows = [], ledges = [], pillars = [];
  const random = seededRandom(Math.floor(x * 312 + z * 29));
  const bays = Math.max(2, Math.floor(w / 1.13));
  const margin = w / bays;
  for (let floor = 0; floor < floors; floor++) {
    const y = .37 + floor * (h - .45) / floors;
    for (let i = 0; i < bays; i++) {
      const offset = (i + .5) * margin - w / 2;
      const height = Math.min((h - .4) / floors / 1.47, floor === 0 ? 1.82 : 1.15);
      const scale = .70 + .30 * Math.min(margin, 1.6);
      rows.push([offset, y, front + .15, scale, height, 1]);
      const r = random();
      const target = !lit || r >= (floor === 0 ? .92 : .58)
        ? darkWindows
        : (r < .28 ? holidayWindows : illuminated);
      target.push([offset, y + .018, front + .175, scale, height, 1]);
      ledges.push([offset, y - .035, front + .185, .89 * scale, .075, .14]);
      ledges.push([offset, y + height * .48, front + .192, .04, height * .89, .042]);
    }
    ledges.push([0, y + (h - .45) / floors - .18, front + .16, w + .08, .055, .15]);
  }
  for (let i = 0; i <= bays; i++) {
    pillars.push([i * margin - w / 2, h * .49, front + .161, .12, h * .92, .14]);
  }
  instances(group, portArch, detail, rows);
  if (illuminated.length) instances(group, archFill, brightWindowWarm, illuminated);
  if (holidayWindows.length) instances(group, archFill, brightWindowHoliday, holidayWindows);
  if (darkWindows.length) instances(group, archFill, mutedWindow, darkWindows);
  instances(group, cube, detail, [...ledges, ...pillars]);

  // Subtle warm roofline holiday bulb trim along the facade cornice
  const eaveBulbs = [];
  const bulbStep = Math.max(8, Math.round(w * 2.2));
  const cosY = Math.cos(group.rotation.y), sinY = Math.sin(group.rotation.y);
  for (let i = 0; i <= bulbStep; i++) {
    const lx = (i / bulbStep - .5) * (w + .1);
    const ly = h - .06;
    const lz = front + .17;
    eaveBulbs.push([lx, ly, lz, .75, .75, .75]);
    if (halo && i % 4 === 0) {
      const wx = x + lx * cosY + lz * sinY;
      const wz = z - lx * sinY + lz * cosY;
      halo.add(wx, ly, wz, 0xffcc80, false);
    }
  }
  instances(group, lightBead, fairy, eaveBulbs);
  return group;
}

const lampMetal = standard(0x213034, .32, .68);
const lampBrass = standard(0xb58a4b, .28, .72);
const bulb = flat(0xfff0c8);
const fairy = flat(0xffd07a);
const lampGlobe = new T.SphereGeometry(.16, 12, 9);
const lightBead = new T.SphereGeometry(.045, 7, 5);

// Sculpted Victorian cast-iron lamp post profile
const postProfile = [
  [0, 0], [.25, 0], [.23, .14], [.17, .24], [.18, .48], [.13, .62],
  [.075, .78], [.058, 1.85], [.085, 1.92], [.052, 2.02], [.044, 3.16],
  [.11, 3.24], [.14, 3.30], [.05, 3.34]
].map(([r, y]) => new T.Vector2(r, y));
const postGeo = new T.LatheGeometry(postProfile, 12);
const lanternCapGeo = new T.ConeGeometry(.27, .26, 6);
const lanternCageGeo = new T.CylinderGeometry(.22, .15, .44, 6, 1, true);
const lanternGlassMat = new T.MeshPhysicalMaterial({
  color: 0xffdfab, emissive: 0xffa84c, emissiveIntensity: .62,
  transparent: true, opacity: .48, roughness: .18, metalness: .08, side: T.DoubleSide
});

export function createHalo(root) {
  const smallDots = [], smallColors = [];
  const largeDots = [], largeColors = [];
  const tint = new T.Color();
  const texture = paintedTexture(128, (context, size) => {
    const half = size / 2;
    const g = context.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, '#ffffffea');
    g.addColorStop(.12, '#fff8e8a8');
    g.addColorStop(.32, '#ffd89844');
    g.addColorStop(.65, '#ffbe6614');
    g.addColorStop(1, '#ffbe6600');
    context.fillStyle = g;
    context.fillRect(0, 0, size, size);
  });
  const layers = [];
  return {
    add(x, y, z, color = 0xffce93, large = false) {
      tint.setHex(color);
      if (large) {
        largeDots.push(x, y, z);
        largeColors.push(tint.r, tint.g, tint.b);
      } else {
        smallDots.push(x, y, z);
        smallColors.push(tint.r, tint.g, tint.b);
      }
    },
    finish() {
      const addLayer = (dots, colors, baseSize, opacity) => {
        if (!dots.length) return;
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(dots, 3));
        geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        const material = new T.PointsMaterial({
          vertexColors: true, map: texture, size: baseSize, transparent: true, opacity, depthWrite: false,
          blending: T.AdditiveBlending, sizeAttenuation: true
        });
        const points = new T.Points(geometry, material);
        points.frustumCulled = false;
        root.add(points);
        layers.push({ material, baseSize });
      };
      addLayer(smallDots, smallColors, .60, .78);
      addLayer(largeDots, largeColors, 1.18, .86);
    },
    setViewportScale(ratio) {
      for (const layer of layers) layer.material.size = layer.baseSize * ratio;
    }
  };
}

export function lantern(root, x, z, halo, reflect) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  root.add(g);

  const post = new T.Mesh(postGeo, lampMetal);
  post.frustumCulled = false;
  g.add(post);

  // Decorative brass collar and cross-arm bar
  box(g, lampBrass, 0, 3.05, 0, .58, .042, .042);
  for (const side of [-1, 1]) {
    const ball = new T.Mesh(lightBead, lampBrass);
    ball.position.set(side * .30, 3.05, 0);
    ball.scale.setScalar(1.2);
    g.add(ball);
  }

  // Hexagonal Victorian glass lantern cage + glowing Edison core + pointed cap & finial
  const cage = new T.Mesh(lanternCageGeo, lanternGlassMat);
  cage.position.y = 3.55;
  cage.frustumCulled = false;
  g.add(cage);

  // 6 slim iron corner ribs around glass lantern
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const rib = box(g, lampMetal, Math.cos(a) * .185, 3.55, Math.sin(a) * .185, .022, .46, .022);
    rib.rotation.z = -Math.cos(a) * .14;
    rib.rotation.x = Math.sin(a) * .14;
  }

  const cap = new T.Mesh(lanternCapGeo, lampMetal);
  cap.position.y = 3.90;
  cap.frustumCulled = false;
  g.add(cap);

  const finial = new T.Mesh(lightBead, lampBrass);
  finial.position.y = 4.05;
  finial.scale.set(1.1, 2.0, 1.1);
  g.add(finial);

  const globe = new T.Mesh(lampGlobe, bulb);
  globe.position.set(0, 3.56, 0);
  globe.scale.set(.68, .92, .68);
  g.add(globe);

  halo.add(x, 3.58, z, 0xffd18c, true);
  halo.add(x, 3.58, z, 0xfff3d4, false);
  reflect(x, z + .8, .55, 4.4, 0xffc688, .32);
}

const cable = new T.LineBasicMaterial({ color: 0x263539 });

export function stringLights(root, start, end, dip, halo, color = 0xffd19a) {
  const count = Math.max(13, Math.round(Math.hypot(end[0] - start[0], end[2] - start[2]) * 2.0));
  const samples = [], beads = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = new T.Vector3(...start).lerp(new T.Vector3(...end), t);
    p.y -= 4 * dip * t * (1 - t);
    samples.push(p);
    if (i % 2 === 0) {
      beads.push([p.x, p.y - .06, p.z]);
      halo.add(p.x, p.y - .06, p.z, color, i % 6 === 0);
    }
  }
  const wire = new T.Line(new T.BufferGeometry().setFromPoints(samples), cable);
  wire.frustumCulled = false;
  root.add(wire);
  instances(root, lightBead, flat(color), beads);
}
