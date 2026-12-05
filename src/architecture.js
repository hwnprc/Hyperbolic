import * as T from 'three';

const cube = new T.BoxGeometry(1, 1, 1, 3, 4, 3);
const standard = (color, roughness = .72, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
const flat = (color) => new T.MeshBasicMaterial({ color });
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

function materialGlazing(name, color) {
  const material = new T.MeshPhysicalMaterial({
    name, color, transparent: true, opacity: .11, metalness: .15,
    roughness: .23, side: T.DoubleSide, depthWrite: false
  });
  return material;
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
  fieldUnit: 4.10, dropSize: [.79, 1], runoff: .31, bend: .52, dispersion: .24, glint: 1.15
};
const roofRain = {
  fieldUnit: 1.25, dropSize: [.51, 1.68], runoff: .22, bend: .075, dispersion: .27, glint: .65,
  smallDrops: true
};

export function glassHouse(scene, rain) {
  const house = new T.Group();
  house.name = 'glass_house';
  scene.add(house);
  const steel = standard(0x26403f, .39, .32);
  const trim = standard(0xab8258, .39, .38);
  const concrete = standard(0x564747);
  const dark = standard(0x242628);
  const w = 11.2, d = 8.1, h = 3.95;
  const eave = 4.04, floorHeight = .16;
  box(house, concrete, 0, .025, 0, w + 1, .15, d + .75);
  box(house, dark, 0, .115, 0, w, .09, d);
  for (const s of [-1, 1]) {
    for (const z of [-2.65, 0, 2.65]) box(house, steel, s * w / 2, h / 2, z, .12, h, .1);
    box(house, steel, s * w / 2, .23, 0, .135, .12, d);
    box(house, steel, s * w / 2, h, 0, .135, .12, d);
    glass(house, s < 0 ? 'glass_end_west' : 'glass_end_east', d, 3.7, [s * w / 2, 2.08, 0], [0, s * Math.PI / 2, 0], 0x80bec9);
  }
  const glazingHeight = eave - floorHeight;
  const glazingCenter = floorHeight + glazingHeight / 2;
  const plazaPane = glass(house, 'glass_window_plaza', w, glazingHeight, [0, glazingCenter, d / 2], [0, 0, 0], 0x8ac5c9);
  const arcadePane = glass(house, 'glass_window_arcade', w, glazingHeight, [0, glazingCenter, -d / 2], [0, Math.PI, 0], 0x8ac5c9);
  rain.attach(plazaPane, w, glazingHeight, 2, windowRain);
  rain.attach(arcadePane, w, glazingHeight, 5, windowRain);

  const roof = new T.Group();
  roof.name = 'glass_roof';
  house.add(roof);
  const rise = 1.55;
  const run = d / 2 + .16;
  const slopeLength = Math.hypot(run, rise);
  const uphill = rise / slopeLength;
  const along = run / slopeLength;
  box(roof, trim, 0, eave + rise, 0, w + .33, .12, .13);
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
    for (const x of [-5.68, -2.94, 2.94, 5.68]) box(slope, steel, x, 0, 0, .085, slopeLength, .11);
    box(slope, trim, 0, -slopeLength / 2, 0, w + .30, .076, .09);
    box(slope, steel, 0, -.45, 0, w + .28, .068, .108);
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

function stoneMap() {
  const random = seededRandom(62);
  const map = paintedTexture(512, (context) => {
    context.fillStyle = '#465568';
    context.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 16; row++) {
      for (let col = -1; col < 9; col++) {
        const x = col * 64 + (row % 2) * 32;
        const base = 67 + Math.floor(random() * 29);
        context.fillStyle = `rgb(${base},${base + 12},${base + 19})`;
        context.fillRect(x + 1, row * 32 + 1, 62, 30);
        context.fillStyle = '#bcc2b412';
        context.fillRect(x + 2, row * 32 + 1, 61, 2);
      }
    }
    for (let i = 0; i < 12000; i++) {
      context.fillStyle = random() > .5 ? '#e2d7c717' : '#111b2455';
      context.fillRect(random() * 512, random() * 512, 1 + random() * 4, 1);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(12, 12);
  map.anisotropy = 4;
  return map;
}

function boardwalkMap() {
  const random = seededRandom(254);
  const map = paintedTexture(512, (c, w, h) => {
    c.fillStyle = '#302d35';
    c.fillRect(0, 0, w, h);
    for (let row = 0; row < 24; row++) {
      for (let bay = -1; bay < 4; bay++) {
        const x = bay * w / 4 + row % 4 * w / 16, y = row * h / 24;
        const tone = 66 + Math.floor(random() * 26);
        c.fillStyle = `rgb(${tone + 13},${tone + 3},${tone})`;
        c.fillRect(x + 1, y + 1, w / 4 - 2, h / 24 - 2);
        c.fillStyle = '#d3a97a45';
        c.fillRect(x + 1, y + 2, w / 4 - 2, 1);
        c.fillStyle = '#211c2490';
        c.fillRect(x + 5, y + 7, 2, 2);
        c.fillRect(x + 5, y + 14, 2, 2);
        for (let i = 0; i < 19; i++) {
          c.fillStyle = i % 2 ? '#c0906124' : '#261c253b';
          c.fillRect(x + 3 + random() * 95, y + 3 + random() * 14, 4 + random() * 24, 1);
        }
      }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = 8;
  return map;
}

export function wetPaving(root) {
  const material = standard(0xe5eaf3, .48, .15);
  material.map = stoneMap();
  const paving = new T.Mesh(new T.PlaneGeometry(120, 120, 75, 75), material);
  paving.rotation.x = -Math.PI / 2;
  paving.frustumCulled = false;
  root.add(paving);
  const decking = standard(0xc9bec0, .32, .11);
  decking.map = boardwalkMap();
  const deck = new T.PlaneGeometry(36, 22, 60, 36);
  for (const z of [-17, 17]) {
    const boards = new T.Mesh(deck, decking);
    boards.position.set(0, .006, z);
    boards.rotation.x = -Math.PI / 2;
    root.add(boards);
  }
  const random = seededRandom(147);
  const reflection = paintedTexture(128, (c, w, h) => {
    const shape = c.createRadialGradient(w / 2, h * .47, 0, w / 2, h / 2, w / 2);
    shape.addColorStop(0, '#fff7eddb');
    shape.addColorStop(.28, '#f7f3ebae');
    shape.addColorStop(.65, '#e6eee924');
    shape.addColorStop(1, '#e6eee900');
    c.fillStyle = shape;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 75; i++) {
      c.fillStyle = `rgba(0,0,0,${random() * .58})`;
      c.fillRect(random() * w, random() * h, 2 + 38 * random(), 1 + random() * 2);
    }
  });
  return (x, z, width, length, color = 0xffa758, opacity = .46) => {
    const material = new T.MeshBasicMaterial({
      color, map: reflection, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -1
    });
    const patch = new T.Mesh(new T.PlaneGeometry(width, length, 6, 9), material);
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

const brightWindow = new T.MeshBasicMaterial({
  map: paintedTexture(64, (context, w, h) => {
    const glow = context.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, '#8e7467');
    glow.addColorStop(.45, '#ecc591');
    glow.addColorStop(.72, '#c18e67');
    glow.addColorStop(1, '#945b50');
    context.fillStyle = glow;
    context.fillRect(0, 0, w, h);
    context.fillStyle = '#51382b';
    context.fillRect(w * .48, 0, w * .042, h);
    context.fillRect(0, h * .46, w, h * .024);
    context.fillRect(0, h * .71, w, h * .019);
  }, 128),
  color: 0xffe2c2
});
const mutedWindow = flat(0x263b49);
const portArch = archGeometry(.83, 1.20);
const archFill = archGeometry(.83, 1.20, .055);

export function building(root, { x, z, w, h, d, color, trim = 0x71625a, floors = 2, lit = true }) {
  const group = new T.Group();
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(-x, -z);
  root.add(group);
  const wall = standard(color);
  const detail = standard(trim, .59);
  const front = d / 2;
  box(group, wall, 0, h / 2, 0, w, h, d);
  box(group, detail, 0, .21, front + .013, w + .14, .19, .14);
  box(group, detail, 0, h, 0, w + .2, .2, d + .24);
  box(group, wall, 0, h + .20, 0, w * .92, .28, d * .92);
  const rows = [], illuminated = [], darkWindows = [], ledges = [], pillars = [];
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
      const target = lit && random() < (floor === 0 ? .9 : .5) ? illuminated : darkWindows;
      target.push([offset, y + .018, front + .175, scale, height, 1]);
      ledges.push([offset, y - .035, front + .185, .87 * scale, .07, .13]);
      ledges.push([offset, y + height * .48, front + .192, .04, height * .89, .042]);
    }
    ledges.push([0, y + (h - .45) / floors - .18, front + .16, w, .045, .13]);
  }
  for (let i = 0; i <= bays; i++) {
    pillars.push([i * margin - w / 2, h * .49, front + .161, .11, h * .91, .13]);
  }
  instances(group, portArch, detail, rows);
  if (illuminated.length) instances(group, archFill, brightWindow, illuminated);
  if (darkWindows.length) instances(group, archFill, mutedWindow, darkWindows);
  instances(group, cube, detail, [...ledges, ...pillars]);
  return group;
}

const lampMetal = standard(0x2d3e40, .37, .57);
const bulb = flat(0xffd999);
const fairy = flat(0xffca78);
const redBulb = flat(0xe57259);
const lampGlobe = new T.SphereGeometry(.18, 10, 8);
const lightBead = new T.SphereGeometry(.047, 7, 5);

export function createHalo(root) {
  const dots = [];
  const colors = [];
  const tint = new T.Color();
  const texture = paintedTexture(64, (context, size) => {
    const g = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#ffffffa4');
    g.addColorStop(.18, '#ffffff5e');
    g.addColorStop(.42, '#ffffff23');
    g.addColorStop(1, '#ffffff00');
    context.fillStyle = g;
    context.fillRect(0, 0, size, size);
  });
  return {
    add(x, y, z, color = 0xffce93) {
      dots.push(x, y, z);
      tint.setHex(color);
      colors.push(tint.r, tint.g, tint.b);
    },
    finish() {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(dots, 3));
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      const points = new T.Points(geometry, new T.PointsMaterial({
        vertexColors: true, map: texture, size: .64, transparent: true, opacity: .74, depthWrite: false,
        blending: T.AdditiveBlending, sizeAttenuation: true
      }));
      points.frustumCulled = false;
      root.add(points);
    }
  };
}

export function lantern(root, x, z, halo, reflect) {
  box(root, lampMetal, x, .15, z, .43, .30, .43);
  box(root, lampMetal, x, 1.65, z, .083, 3.3, .083);
  box(root, lampMetal, x, 3.41, z, .44, .085, .44);
  box(root, lampMetal, x, 3.77, z, .43, .08, .43);
  const globe = new T.Mesh(lampGlobe, bulb);
  globe.position.set(x, 3.59, z);
  root.add(globe);
  halo.add(x, 3.58, z);
  reflect(x, z + .8, .58, 4.0, 0xffcb97, .40);
}

const cable = new T.LineBasicMaterial({ color: 0x344345 });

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
      halo.add(p.x, p.y - .06, p.z, color);
    }
  }
  const wire = new T.Line(new T.BufferGeometry().setFromPoints(samples), cable);
  wire.frustumCulled = false;
  root.add(wire);
  instances(root, lightBead, flat(color), beads);
}

function starGeometry() {
  const shape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .19 : .46;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return new T.ExtrudeGeometry(shape, { depth: .06, bevelEnabled: false });
}

export function evergreen(root, x, z, height, decorated, halo, reflect) {
  const tree = new T.Group();
  tree.position.set(x, 0, z);
  root.add(tree);
  const random = seededRandom(Math.floor(78 + x * 44 + z * 71));
  const cone = new T.ConeGeometry(1, 1, 14, 2);
  const foliage = new T.ConeGeometry(1, 1, 6, 1);
  const greens = [standard(0x10372c), standard(0x1b5538), standard(0x32754e)];
  const layer = [[], [], []];
  const boughs = [[], [], []];
  box(tree, standard(0x462f20), 0, .31, 0, .25, .64, .22);
  for (let i = 0; i < 17; i++) {
    const t = i / 17, width = height * (.25 * (1 - t) + .012);
    layer[i % 3].push([0, height * (.196 + .79 * t), 0, width, height * (.26 - .20 * t), width, random() * 6.28]);
    for (let j = 0; j < 22; j++) {
      const angle = j * Math.PI / 11 + i * .40 + random() * .17;
      const reach = width * (.72 + random() * .28);
      const tip = width * (.12 + random() * .14);
      boughs[j % 3].push([Math.cos(angle) * reach, height * (.146 + .81 * t) - tip * .26,
        Math.sin(angle) * reach, tip, tip * (1.6 + random()), tip * .82, angle]);
    }
  }
  greens.forEach((color, i) => {
    instances(tree, cone, color, layer[i]);
    instances(tree, foliage, color, boughs[i]);
  });
  if (!decorated) return;
  const gold = [], ruby = [];
  const count = Math.floor(height * 89);
  for (let i = 0; i < count; i++) {
    const t = i / count, a = i * 2.39996, radius = height * (.25 * (1 - t) + .014) * (.88 + random() * .24);
    const px = Math.cos(a) * radius, pz = Math.sin(a) * radius;
    const y = height * (.125 + t * .835), size = .49 + .54 * random();
    const ornament = i % 17 === 0;
    const scale = ornament ? size * 2.03 : size;
    (ornament ? ruby : gold).push([px, y, pz, scale, scale, scale]);
    if (i % 5 === 0) halo.add(x + px, y, z + pz);
  }
  instances(tree, lightBead, fairy, gold);
  instances(tree, lightBead, redBulb, ruby);
  const star = new T.Mesh(starGeometry(), bulb);
  star.position.y = height + .37;
  tree.add(star);
  halo.add(x, height + .37, z);
  reflect(x, z - .26, 2.7, 5.7, 0xfdb478, .36);
}
