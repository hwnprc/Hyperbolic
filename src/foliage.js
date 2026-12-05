import * as T from 'three';
import { paintedTexture, seededRandom } from './architecture.js';

// Sharp, feathery 1024x1024 Western Red Cedar / Cypress lace spray texture.
// Tapered, pointed tips and fine open needle lacework (zero rounded wreath-like leaves).
function createCedarSprayTexture() {
  const random = seededRandom(937);
  const texture = paintedTexture(1024, (c, w, h) => {
    c.clearRect(0, 0, w, h);

    function drawCedarSpray(x0, y0, angle, length, needleLen, depth, shadeShift) {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const nx = -dy;
      const ny = dx;
      const curveAmt = (random() - 0.5) * 0.24;
      const stepPx = depth === 0 ? 12 : (depth === 1 ? 7.5 : 5.5);
      const steps = Math.max(6, Math.round(length / stepPx));

      // Slender dark wet-bark woody twig
      c.beginPath();
      c.moveTo(x0, y0);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const bend = Math.sin(t * Math.PI) * curveAmt * length * 0.22;
        c.lineTo(x0 + dx * length * t + nx * bend, y0 + dy * length * t + ny * bend);
      }
      c.strokeStyle = depth === 0 ? '#422314' : (depth === 1 ? '#332013' : '#233817');
      c.lineWidth = depth === 0 ? 4.4 : (depth === 1 ? 2.1 : 1.1);
      c.lineCap = 'round';
      c.stroke();

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const bend = Math.sin(t * Math.PI) * curveAmt * length * 0.22;
        const px = x0 + dx * length * t + nx * bend;
        const py = y0 + dy * length * t + ny * bend;
        // Sharp triangular taper toward a fine pointed tip (never blunt or rounded!)
        const taper = Math.pow(1 - t, 0.72) * Math.min(1, t * 4.5);

        // Airy alternating pointed sub-sprays
        if (depth === 0 && i >= 2 && i <= steps - 3 && i % 3 === 0) {
          for (const side of [-1, 1]) {
            if (random() < 0.14) continue;
            const stag = side > 0 ? 0.015 : -0.015;
            const subAngle = angle + side * (0.48 + 0.18 * (1 - t) + (random() - 0.5) * 0.12);
            const subLen = length * 0.42 * (0.24 + 0.82 * taper) * (0.82 + 0.36 * random());
            if (subLen > 38) {
              drawCedarSpray(px + dx * stag * length, py + dy * stag * length, subAngle, subLen, needleLen * 0.72, 1, shadeShift + (random() - 0.45) * 18);
            }
          }
        } else if (depth === 1 && i >= 2 && i <= steps - 2 && i % 3 === 0) {
          const side = (i % 6 === 0 ? 1 : -1);
          const subAngle = angle + side * (0.42 + (random() - 0.5) * 0.14);
          const subLen = length * 0.38 * (0.25 + 0.75 * taper);
          if (subLen > 20) {
            drawCedarSpray(px, py, subAngle, subLen, needleLen * 0.68, 2, shadeShift + (random() - 0.4) * 14);
          }
        }

        // Fine, sharp-angled individual conifer needles
        for (const side of [-1, 1]) {
          const na = angle + side * (0.30 + 0.22 * random());
          const nl = needleLen * (0.32 + 0.76 * taper) * (0.74 + 0.48 * random());
          const tipX = px + Math.cos(na) * nl;
          const tipY = py + Math.sin(na) * nl;

          const r = Math.min(255, Math.max(10, Math.round(22 + shadeShift + t * 30 + random() * 20)));
          const g = Math.min(255, Math.max(34, Math.round(70 + shadeShift * 1.3 + t * 60 + random() * 34)));
          const b = Math.min(255, Math.max(10, Math.round(16 + shadeShift * 0.35 + t * 14 + random() * 14)));

          c.beginPath();
          c.moveTo(px, py);
          c.lineTo(tipX, tipY);
          c.strokeStyle = `rgb(${r},${g},${b})`;
          c.lineWidth = depth === 2 ? 1.35 : (depth === 1 ? 1.65 : 1.85);
          c.lineCap = 'round';
          c.stroke();

          if (t > 0.38 && random() > 0.74) {
            c.beginPath();
            c.moveTo(px + (tipX - px) * 0.52, py + (tipY - py) * 0.52);
            c.lineTo(tipX, tipY);
            c.strokeStyle = 'rgba(182, 224, 128, 0.58)';
            c.lineWidth = 0.85;
            c.stroke();
          }
        }
      }
    }

    drawCedarSpray(w * 0.50, h - 20, -Math.PI / 2 - 0.04, h * 0.94, 24, 0, 6);
    drawCedarSpray(w * 0.50, h - 85, -Math.PI / 2 - 0.54, h * 0.48, 18, 1, -6);
    drawCedarSpray(w * 0.50, h - 115, -Math.PI / 2 + 0.50, h * 0.46, 18, 1, 6);
  });
  texture.anisotropy = 8;
  return texture;
}

// Crisp spiky 1024x1024 coastal redwood / Douglas fir needle-shoot texture
// (slender dark twigs bristling with sharp individual radiating needles — matches lower shoots & treetops!)
function createRedwoodShootTexture() {
  const random = seededRandom(773);
  const texture = paintedTexture(1024, (c, w, h) => {
    c.clearRect(0, 0, w, h);

    function drawShoot(x0, y0, angle, length, maxNeedle, depth, shade) {
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const nx = -dy, ny = dx;
      const bend = (random() - 0.5) * 0.20;
      const steps = Math.max(12, Math.round(length / 5.2));

      c.beginPath();
      c.moveTo(x0, y0);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const off = Math.sin(t * Math.PI) * bend * length * 0.18;
        c.lineTo(x0 + dx * length * t + nx * off, y0 + dy * length * t + ny * off);
      }
      c.strokeStyle = depth === 0 ? '#452414' : '#322014';
      c.lineWidth = depth === 0 ? 4.8 : 2.3;
      c.lineCap = 'round';
      c.stroke();

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const off = Math.sin(t * Math.PI) * bend * length * 0.18;
        const px = x0 + dx * length * t + nx * off;
        const py = y0 + dy * length * t + ny * off;
        const taper = Math.pow(1 - t * 0.82, 0.65) * Math.min(1, t * 5.0);

        if (depth === 0 && i > 8 && i < steps - 10 && i % 15 === 0) {
          for (const side of [-1, 1]) {
            if (random() < 0.20) continue;
            const sa = angle + side * (0.44 + 0.16 * (1 - t) + (random() - 0.5) * 0.14);
            const sl = length * 0.42 * (0.30 + 0.72 * (1 - t)) * (0.85 + 0.3 * random());
            if (sl > 48) drawShoot(px, py, sa, sl, maxNeedle * 0.80, 1, shade + (random() - 0.4) * 16);
          }
        }

        // Sharp bristling individual needles along both sides of twig
        for (const side of [-1, 1]) {
          const na = angle + side * (0.36 + 0.34 * random());
          const nl = maxNeedle * (0.36 + 0.72 * taper) * (0.76 + 0.48 * random());
          const tipX = px + Math.cos(na) * nl;
          const tipY = py + Math.sin(na) * nl;

          const r = Math.min(255, Math.max(12, Math.round(28 + shade + t * 28 + random() * 20)));
          const g = Math.min(255, Math.max(38, Math.round(78 + shade * 1.2 + t * 56 + random() * 32)));
          const b = Math.min(255, Math.max(12, Math.round(18 + shade * 0.35 + t * 14 + random() * 14)));

          c.beginPath();
          c.moveTo(px, py);
          c.lineTo(tipX, tipY);
          c.strokeStyle = `rgb(${r},${g},${b})`;
          c.lineWidth = 1.65 + random() * 0.85;
          c.lineCap = 'round';
          c.stroke();

          if (random() > 0.76) {
            c.beginPath();
            c.moveTo(px + (tipX - px) * 0.55, py + (tipY - py) * 0.55);
            c.lineTo(tipX, tipY);
            c.strokeStyle = 'rgba(192, 232, 138, 0.62)';
            c.lineWidth = 0.9;
            c.stroke();
          }
        }
      }
    }

    drawShoot(w * 0.50, h - 22, -Math.PI / 2 - 0.03, h * 0.92, 40, 0, 8);
    drawShoot(w * 0.50, h - 105, -Math.PI / 2 - 0.48, h * 0.54, 32, 1, -2);
    drawShoot(w * 0.50, h - 135, -Math.PI / 2 + 0.46, h * 0.50, 32, 1, 6);
  });
  texture.anisotropy = 8;
  return texture;
}

// Feathery Christmas fir / spruce bough spray (512x512) for plaza Christmas trees, wreaths & garlands
function createFirBoughTexture() {
  const random = seededRandom(421);
  const texture = paintedTexture(512, (c, w, h) => {
    c.clearRect(0, 0, w, h);

    function drawFirShoot(x0, y0, angle, len, needleLen, depth) {
      const steps = Math.max(10, Math.floor(len / 6.2));
      const dx = Math.cos(angle), dy = Math.sin(angle);

      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x0 + dx * len, y0 + dy * len);
      c.strokeStyle = depth === 0 ? '#3d2618' : '#2c2015';
      c.lineWidth = depth === 0 ? 4.0 : 2.1;
      c.lineCap = 'round';
      c.stroke();

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const px = x0 + dx * len * t;
        const py = y0 + dy * len * t;
        const taper = Math.sin(Math.pow(t, 0.68) * Math.PI * 0.94);

        if (depth === 0 && i > 2 && i < steps - 2 && i % 5 === 0) {
          for (const side of [-1, 1]) {
            const subA = angle + side * (0.56 + (random() - 0.5) * 0.14);
            const subL = len * (0.38 * (0.35 + 0.65 * taper));
            if (subL > 24) drawFirShoot(px, py, subA, subL, needleLen * 0.72, 1);
          }
        }

        for (const side of [-1, 1]) {
          const na = angle + side * (0.42 + random() * 0.48);
          const nl = needleLen * (0.45 + 0.62 * taper) * (0.74 + 0.44 * random());
          const g = Math.min(255, Math.round(58 + t * 56 + random() * 36));
          const r = Math.min(255, Math.round(18 + t * 24 + random() * 18));
          const b = Math.min(255, Math.round(28 + t * 18 + random() * 18));
          c.beginPath();
          c.moveTo(px, py);
          c.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl);
          c.strokeStyle = `rgb(${r},${g},${b})`;
          c.lineWidth = 1.9 + random() * 0.9;
          c.lineCap = 'round';
          c.stroke();
        }
      }
    }

    drawFirShoot(w * 0.5, h - 18, -Math.PI / 2, h * 0.88, 32, 0);
    drawFirShoot(w * 0.5, h - 54, -Math.PI / 2 - 0.52, h * 0.52, 24, 1);
    drawFirShoot(w * 0.5, h - 54, -Math.PI / 2 + 0.52, h * 0.52, 24, 1);
    drawFirShoot(w * 0.5, h - 165, -Math.PI / 2 - 0.46, h * 0.40, 20, 1);
    drawFirShoot(w * 0.5, h - 165, -Math.PI / 2 + 0.46, h * 0.40, 20, 1);
  });
  texture.anisotropy = 8;
  return texture;
}

// Wet furrowed coastal redwood / cedar bark texture
export function createBarkTexture() {
  const random = seededRandom(512);
  const texture = paintedTexture(256, (c, w, h) => {
    c.fillStyle = '#2b160e';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 3) {
      const shade = 24 + Math.floor(random() * 30);
      c.fillStyle = `rgb(${shade + 26},${shade + 6},${shade})`;
      c.fillRect(x, 0, 2 + random() * 3, h);
    }
    for (let i = 0; i < 650; i++) {
      const dark = random() > 0.42;
      c.fillStyle = dark ? 'rgba(10, 5, 2, 0.58)' : 'rgba(122, 74, 44, 0.34)';
      c.fillRect(random() * w, random() * h, 1.5 + random() * 4, 18 + random() * 68);
    }
  });
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(2, 5);
  return texture;
}

// Arched & slightly cupped 3D frond card rooted at (0, 0, 0) growing along +Z
function createCurvedFrondGeometry(width = 1, length = 1, droop = 0.14, cup = 0.08) {
  const geo = new T.PlaneGeometry(width, length, 4, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = (y / length) + 0.5;
    const nx = x / (width * 0.5);
    const archY = Math.sin(t * Math.PI * 0.85) * droop * 0.45 - t * t * droop + Math.abs(nx) * cup * t;
    pos.setXYZ(i, x, archY, t * length);
  }
  geo.computeVertexNormals();
  return geo;
}

// Tapered curved woody branch geometry along a CatmullRomCurve3
function taperedBranchGeometry(curve, rStart, rEnd, tubularSegments = 14, radialSegments = 6) {
  const geo = new T.TubeGeometry(curve, tubularSegments, 1, radialSegments, false);
  const pos = geo.attributes.position;
  const center = new T.Vector3();
  const v = new T.Vector3();
  const offset = new T.Vector3();
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const radius = rStart * (1 - t) + rEnd * t;
    curve.getPointAt(t, center);
    for (let j = 0; j <= radialSegments; j++) {
      const idx = i * (radialSegments + 1) + j;
      v.fromBufferAttribute(pos, idx);
      offset.subVectors(v, center).multiplyScalar(radius);
      pos.setXYZ(idx, center.x + offset.x, center.y + offset.y, center.z + offset.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Lazily cached shared foliage assets
let sharedAssets = null;
export function getFoliageAssets() {
  if (sharedAssets) return sharedAssets;
  const cedarMap = createCedarSprayTexture();
  const redwoodMap = createRedwoodShootTexture();
  const firMap = createFirBoughTexture();
  const barkMap = createBarkTexture();

  const cedarMaterial = new T.MeshStandardMaterial({
    map: cedarMap,
    alphaTest: 0.24,
    side: T.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
    emissive: new T.Color(0x08160a),
    emissiveIntensity: 0.58
  });

  const redwoodMaterial = new T.MeshStandardMaterial({
    map: redwoodMap,
    alphaTest: 0.24,
    side: T.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
    emissive: new T.Color(0x09190b),
    emissiveIntensity: 0.60
  });

  const firMaterial = new T.MeshStandardMaterial({
    map: firMap,
    alphaTest: 0.28,
    side: T.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
    emissive: new T.Color(0x0a1c10),
    emissiveIntensity: 0.52
  });

  const wetBarkMaterial = new T.MeshStandardMaterial({
    map: barkMap,
    color: 0x7a482e,
    roughness: 0.30,
    metalness: 0.10
  });

  const warmBulbGeo = new T.SphereGeometry(0.052, 8, 6);
  const warmBulbMat = new T.MeshBasicMaterial({ color: 0xfff8de, toneMapped: false });
  const goldenBulbMat = new T.MeshBasicMaterial({ color: 0xffcf6a, toneMapped: false });
  const rubyBulbMat = new T.MeshBasicMaterial({ color: 0xff6b5c, toneMapped: false });

  const cedarCardGeo = createCurvedFrondGeometry(1.0, 1.48, 0.16, 0.06);
  const redwoodCardGeo = createCurvedFrondGeometry(0.95, 1.52, 0.12, 0.05);
  const firCardGeo = createCurvedFrondGeometry(1.0, 1.25, 0.20, 0.05);

  sharedAssets = {
    cedarMap, redwoodMap, firMap, barkMap,
    cedarMaterial, redwoodMaterial, firMaterial, wetBarkMaterial,
    warmBulbGeo, warmBulbMat, goldenBulbMat, rubyBulbMat,
    cedarCardGeo, redwoodCardGeo, firCardGeo
  };
  return sharedAssets;
}

/**
 * Surrounds the glass house with a real towering grove of 3D coastal redwoods,
 * cedars, and Douglas firs rising from ground level up to pointed treetop spires
 * (y = 12m-22m) so looking up through the glass roof reads as standing inside a
 * living forest clearing in the rain—with dramatic vertical perspective convergence,
 * asymmetric overhanging boughs, warm fairy lights nestled along the lower limbs,
 * and dark lacy treetops silhouetted against the twilight sky.
 */
export function roofCanopy(root, halo) {
  const {
    cedarMaterial, redwoodMaterial, wetBarkMaterial,
    warmBulbGeo, warmBulbMat, goldenBulbMat, cedarCardGeo, redwoodCardGeo
  } = getFoliageAssets();
  const random = seededRandom(2029);
  const canopyGroup = new T.Group();
  canopyGroup.name = 'roof_canopy';
  root.add(canopyGroup);

  // Keep every canopy branch strictly outside the glass conservatory AND safely above
  // the plaza / arcade circular window sightlines so no foliage dangles over the windows!
  const roofClearanceY = (x, z) => {
    let minY = 6.25;
    if (Math.abs(x) < 6.2 && Math.abs(z) < 4.6) {
      minY = Math.max(minY, 5.59 - (1.55 / 4.21) * Math.min(Math.abs(z), 4.21) + 0.55);
    }
    if (z > 2.5 && Math.abs(x) < 6.4) {
      minY = Math.max(minY, 2.2 + (z - 1.72) * 0.72);
    } else if (z < -2.5 && Math.abs(x) < 6.6) {
      minY = Math.max(minY, 2.2 + (-z - 1.78) * 0.74);
    }
    return minY;
  };

  // Asymmetric organic central sky clearing in the roof view (keeps ~55% open twilight sky!)
  const clearingFactor = (x, y, z) => {
    const dy = Math.max(3.5, y - 1.92);
    // Normalized roof screen coordinates at this height
    const nx = x / (dy * 1.788);
    const nz = z / (dy * 0.7265);
    // Slightly asymmetric forest-clearing ellipse so the sky gap feels wild, not wreath-like
    return Math.hypot((nx - 0.04) / 0.52, (nz + 0.03) / 0.44);
  };

  // 5 independent gentle wind-sway clusters so different trees breathe asynchronously
  const swayClusters = Array.from({ length: 5 }, (_, i) => {
    const g = new T.Group();
    canopyGroup.add(g);
    return {
      group: g, phase: i * 1.35, speed: 0.56 + (i % 3) * 0.12,
      cedarFronds: [], redwoodFronds: [], warmBulbs: [], goldBulbs: []
    };
  });

  const pose = new T.Object3D();
  const upVec = new T.Vector3(0, 1, 0);
  const quat = new T.Quaternion();
  const lookMat = new T.Matrix4();
  const shadeColor = new T.Color();
  const warmBounce = new T.Color(0xeab840);
  const skyMist = new T.Color(0x315978);

  /**
   * Adds a real towering slender 3D coastal conifer rooted outside the glass house
   * climbing from ground level up to a pointed spire (H = 15m-24m), with tiered
   * radiating branch whorls, atmospheric altitude shading, and warm lower fairy lights.
   */
  function addToweringTree({
    x, z, height, baseRadius, startY = 6.5, leanX = 0, leanZ = 0,
    style = 'cedar', fairyDensity = 0.65, clusterIdx = 0
  }) {
    const cluster = swayClusters[clusterIdx];
    const targetList = style === 'redwood' ? cluster.redwoodFronds : cluster.cedarFronds;

    // Trunk rises vertically to eave height, then curves naturally toward upper crown spire
    const trunkCurve = new T.CatmullRomCurve3([
      new T.Vector3(x, 0, z),
      new T.Vector3(x + leanX * 0.12, Math.min(6.4, height * 0.34), z + leanZ * 0.12),
      new T.Vector3(x + leanX * 0.62, height * 0.68, z + leanZ * 0.62),
      new T.Vector3(x + leanX, height, z + leanZ)
    ]);
    const rTrunk = Math.min(0.32, height * 0.017);
    const trunkMesh = new T.Mesh(taperedBranchGeometry(trunkCurve, rTrunk, 0.014, 14, 7), wetBarkMaterial);
    trunkMesh.frustumCulled = false;
    canopyGroup.add(trunkMesh);

    const tiers = Math.round(14 + height * 0.52);
    for (let tier = 0; tier < tiers; tier++) {
      const t = tier / (tiers - 1);
      const y = startY + t * (height - startY);
      const tTrunk = Math.min(0.99, y / height);
      const trunkPt = trunkCurve.getPointAt(tTrunk);

      // Slender tall coastal redwood / fir taper -> crisp conical silhouette pointing to the zenith!
      const crownR = baseRadius * Math.pow(1 - t, 0.90) + 0.14;
      const branchesInTier = t > 0.80 ? 4 : Math.max(5, Math.round(6 + (1 - t) * 4));

      for (let b = 0; b < branchesInTier; b++) {
        const angle = (b / branchesInTier) * Math.PI * 2 + tier * 1.13 + (random() - 0.5) * 0.30;
        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);

        const towardCenter = -(dirX * trunkPt.x + dirZ * trunkPt.z) / (Math.hypot(trunkPt.x, trunkPt.z) + 0.01);
        let len = crownR * (towardCenter > 0.1 ? 1.12 : 0.85) * (0.82 + random() * 0.34);

        const liftEnd = -0.18 * (1 - t) + 0.65 * t + (random() - 0.5) * 0.16;
        let endX = trunkPt.x + dirX * len;
        let endZ = trunkPt.z + dirZ * len;
        let endY = Math.max(trunkPt.y + liftEnd * len, roofClearanceY(endX, endZ) + 0.08);

        // Preserve natural central sky clearing (crown shyness!) so tall treetops frame the sky clearly
        const clear = clearingFactor(endX, endY, endZ);
        if (clear < 1.0) {
          len *= Math.max(0.28, clear * 0.82);
          endX = trunkPt.x + dirX * len;
          endZ = trunkPt.z + dirZ * len;
          endY = Math.max(trunkPt.y + liftEnd * len, roofClearanceY(endX, endZ) + 0.08);
        }

        const midX = trunkPt.x + dirX * len * 0.54;
        const midZ = trunkPt.z + dirZ * len * 0.54;
        const midY = Math.max(trunkPt.y + liftEnd * len * 0.42, roofClearanceY(midX, midZ) + 0.10);

        if (t < 0.58 && towardCenter > -0.15 && len > 1.05) {
          const bCurve = new T.CatmullRomCurve3([
            trunkPt.clone(),
            new T.Vector3(midX, midY, midZ),
            new T.Vector3(endX, endY, endZ)
          ]);
          const limbR = Math.max(0.015, (1 - t) * 0.058 * (len / 3.2));
          const limbMesh = new T.Mesh(taperedBranchGeometry(bCurve, limbR, 0.007, 6, 5), wetBarkMaterial);
          limbMesh.frustumCulled = false;
          cluster.group.add(limbMesh);
        }

        // Warm golden fairy lights tucked along the underside of lower/mid inward tree limbs
        // (leaving upper spire tiers & delicate tips dark and crisp against the twilight sky!)
        const fairyPts = [];
        if (fairyDensity > 0 && t < 0.42 && y < 11.4 && towardCenter > -0.10 && random() < fairyDensity) {
          const bulbsOnLimb = Math.max(1, Math.round((1 - t * 1.5) * 3.4));
          for (let f = 0; f < bulbsOnLimb; f++) {
            const tf = 0.22 + (f / Math.max(1, bulbsOnLimb)) * 0.54 + (random() - 0.5) * 0.08;
            const fx = trunkPt.x + dirX * len * tf + (random() - 0.5) * 0.20;
            const fz = trunkPt.z + dirZ * len * tf + (random() - 0.5) * 0.20;
            const fy = Math.max(trunkPt.y + (endY - trunkPt.y) * tf - 0.26, roofClearanceY(fx, fz) - 0.08);
            fairyPts.push(new T.Vector3(fx, fy, fz));

            pose.position.set(fx, fy, fz);
            pose.rotation.set(0, 0, 0);
            pose.scale.setScalar(0.84 + random() * 0.52);
            pose.updateMatrix();
            if ((b + f) % 3 === 0) cluster.warmBulbs.push(pose.matrix.clone());
            else cluster.goldBulbs.push(pose.matrix.clone());

            const glowHex = (b + f) % 3 === 0 ? 0xffe494 : ((b + f) % 3 === 1 ? 0xffa02c : 0xffc04c);
            halo.add(fx, fy, fz, glowHex, (b + f) % 2 === 0);
          }
        }

        const sprays = t > 0.78 ? 2 : (len > 2.0 ? 4 : 3);
        const branchDir = new T.Vector3(endX - trunkPt.x, endY - trunkPt.y, endZ - trunkPt.z).normalize();
        for (let s = 0; s < sprays; s++) {
          const ts = sprays === 1 ? 0.6 : (0.18 + (s / (sprays - 1)) * 0.78);
          const sxPos = trunkPt.x + (endX - trunkPt.x) * ts;
          const syPos = trunkPt.y + (endY - trunkPt.y) * ts;
          const szPos = trunkPt.z + (endZ - trunkPt.z) * ts;
          const sideSign = s % 2 === 0 ? 1 : -1;

          const fanYaw = (s === sprays - 1 ? 0 : sideSign * (0.34 + 0.22 * random()));
          const sprayDir = branchDir.clone()
            .applyAxisAngle(upVec, fanYaw)
            .add(new T.Vector3(0, t * 0.42 + (random() - 0.5) * 0.16, 0))
            .normalize();

          const pt = new T.Vector3(sxPos, syPos, szPos);
          lookMat.lookAt(pt.clone().add(sprayDir), pt, upVec);
          pose.position.copy(pt);
          pose.quaternion.setFromRotationMatrix(lookMat);
          pose.rotateZ((random() - 0.5) * 0.70);

          const scaleBase = Math.max(0.34, (len * 0.42) * (1.02 - ts * 0.28) * (0.82 + random() * 0.32));
          pose.scale.set(scaleBase * 0.86, 1, scaleBase * 1.12);
          pose.updateMatrix();

          // Altitude-driven atmospheric haze: warm deep emerald below -> cool misty blue-pine spires above!
          const altitudeFade = Math.min(1, Math.max(0, (syPos - 8.5) / 11.5));
          shadeColor.setRGB(
            0.22 + 0.20 * ts + random() * 0.08,
            0.46 + 0.30 * ts + random() * 0.12,
            0.18 + 0.12 * ts + random() * 0.06
          );
          shadeColor.lerp(skyMist, altitudeFade * 0.65);

          let minD = 99;
          for (const fp of fairyPts) {
            const d = pt.distanceTo(fp);
            if (d < minD) minD = d;
          }
          if (minD < 1.05) shadeColor.lerp(warmBounce, (1 - minD / 1.05) * 0.56);

          targetList.push({ matrix: pose.matrix.clone(), color: shadeColor.clone() });
        }
      }
    }

    // Pointed conifer treetop spire pointing straight up into the sky!
    const topPt = trunkCurve.getPointAt(0.95);
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI / 2) + random() * 0.4;
      const leaderDir = new T.Vector3(Math.cos(a) * 0.22, 1.0, Math.sin(a) * 0.22).normalize();
      lookMat.lookAt(topPt.clone().add(leaderDir), topPt, upVec);
      pose.position.copy(topPt);
      pose.quaternion.setFromRotationMatrix(lookMat);
      const tipScale = 0.45 + height * 0.028;
      pose.scale.set(tipScale * 0.68, 1, tipScale * 1.24);
      pose.updateMatrix();
      shadeColor.setRGB(0.20, 0.42, 0.40).lerp(skyMist, 0.62);
      cluster.redwoodFronds.push({ matrix: pose.matrix.clone(), color: shadeColor.clone() });
    }
  }

  // --- 1. REAL TOWERING GROVE OF 16 SLENDER CONIFERS SURROUNDING THE GLASS HOUSE ---
  // All trunks stand cleanly outside the plaza/arcade window corridors (|x| >= 6.8),
  // while their upper crowns & pointed spires rise to 15m-24m around ALL FOUR edges of the roof!
  const groveSpecs = [
    // TOP (-Z): asymmetric towering cedars & redwoods framing upper sky with pointed spires
    { x: 7.4, z: -5.8, height: 18.6, baseRadius: 2.9, startY: 6.6, leanX: -3.2, leanZ: 0.4, style: 'cedar', fairyDensity: 0.85, clusterIdx: 0 },
    { x: 10.2, z: -5.2, height: 22.4, baseRadius: 3.6, startY: 6.8, leanX: -1.6, leanZ: 0.3, style: 'redwood', fairyDensity: 0.55, clusterIdx: 1 },
    { x: 8.2, z: -7.8, height: 20.5, baseRadius: 3.1, startY: 7.4, leanX: -6.2, leanZ: 1.0, style: 'cedar', fairyDensity: 0.40, clusterIdx: 2 },

    { x: -7.2, z: -5.9, height: 17.8, baseRadius: 2.8, startY: 6.6, leanX: 3.0, leanZ: 0.5, style: 'cedar', fairyDensity: 0.82, clusterIdx: 3 },
    { x: -10.0, z: -5.4, height: 21.8, baseRadius: 3.5, startY: 6.8, leanX: 1.5, leanZ: 0.3, style: 'redwood', fairyDensity: 0.52, clusterIdx: 4 },
    { x: -8.0, z: -8.0, height: 19.6, baseRadius: 3.0, startY: 7.6, leanX: 5.8, leanZ: 1.2, style: 'redwood', fairyDensity: 0.38, clusterIdx: 0 },

    // BOTTOM (+Z): spiky redwood & fir spires rising up from bottom-left & bottom-right (like reference photo!)
    { x: -7.3, z: 5.8, height: 17.6, baseRadius: 2.8, startY: 6.6, leanX: 3.4, leanZ: -0.5, style: 'redwood', fairyDensity: 0.88, clusterIdx: 1 },
    { x: -10.2, z: 5.3, height: 22.0, baseRadius: 3.6, startY: 6.8, leanX: 1.6, leanZ: -0.3, style: 'redwood', fairyDensity: 0.55, clusterIdx: 2 },
    { x: -8.1, z: 7.8, height: 19.4, baseRadius: 3.0, startY: 7.5, leanX: 6.0, leanZ: -1.1, style: 'redwood', fairyDensity: 0.42, clusterIdx: 3 },

    { x: 7.3, z: 5.9, height: 19.2, baseRadius: 2.9, startY: 6.6, leanX: -3.2, leanZ: -0.5, style: 'redwood', fairyDensity: 0.85, clusterIdx: 4 },
    { x: 10.3, z: 5.5, height: 23.0, baseRadius: 3.7, startY: 6.8, leanX: -1.5, leanZ: -0.3, style: 'cedar', fairyDensity: 0.50, clusterIdx: 0 },
    { x: 8.2, z: 7.9, height: 21.2, baseRadius: 3.1, startY: 7.5, leanX: -5.4, leanZ: -1.1, style: 'redwood', fairyDensity: 0.45, clusterIdx: 1 },

    // WEST & EAST FLANKS (-X / +X): towering misty coastal redwoods rising straight up on both sides
    { x: -10.8, z: -1.8, height: 20.4, baseRadius: 3.6, startY: 6.5, leanX: 1.2, leanZ: 0.2, style: 'cedar', fairyDensity: 0.72, clusterIdx: 2 },
    { x: -11.2, z: 1.9, height: 22.6, baseRadius: 3.8, startY: 6.6, leanX: 1.1, leanZ: -0.2, style: 'redwood', fairyDensity: 0.65, clusterIdx: 3 },
    { x: 10.8, z: -1.6, height: 21.0, baseRadius: 3.7, startY: 6.5, leanX: -1.2, leanZ: -0.1, style: 'cedar', fairyDensity: 0.74, clusterIdx: 4 },
    { x: 11.2, z: 2.1, height: 22.2, baseRadius: 3.7, startY: 6.6, leanX: -1.1, leanZ: -0.2, style: 'redwood', fairyDensity: 0.64, clusterIdx: 0 }
  ];

  for (const spec of groveSpecs) addToweringTree(spec);

  // --- 2. FOUR ASYMMETRIC CLOSE-UP FOREGROUND BOUGHS (thick wet redwood limbs near the roof edge!) ---
  // Anchored on the outer trees, sweeping over the eaves with warm golden fairy light clusters
  // while leaving the wide irregular sky clearing open in the center!
  const heroBoughs = [
    // Bold glossy wet diagonal limb sweeping in from upper-right edge
    { p0: [7.6, 7.2, -5.6], p1: [5.0, 6.7, -3.5], p2: [2.2, 6.45, -1.75], r: 0.095, style: 'cedar', lights: 10, clusterIdx: 0 },
    // Feathery cascading cedar spray dipping gently into upper-left sky
    { p0: [-7.4, 7.3, -5.7], p1: [-4.6, 6.8, -3.6], p2: [-2.25, 6.48, -1.68], r: 0.078, style: 'cedar', lights: 8, clusterIdx: 3 },
    // Fresh spiky upward-sweeping redwood bough on bottom-left
    { p0: [-7.5, 7.1, 5.6], p1: [-4.5, 6.65, 3.5], p2: [-1.45, 6.45, 1.72], r: 0.082, style: 'redwood', lights: 9, clusterIdx: 1 },
    // Warm lit redwood bough arching from bottom-right
    { p0: [7.6, 7.2, 5.6], p1: [5.1, 6.7, 3.5], p2: [2.55, 6.45, 1.82], r: 0.084, style: 'redwood', lights: 9, clusterIdx: 4 }
  ];

  heroBoughs.forEach(({ p0, p1, p2, r, style, lights, clusterIdx }) => {
    const cluster = swayClusters[clusterIdx];
    const targetList = style === 'redwood' ? cluster.redwoodFronds : cluster.cedarFronds;
    const v0 = new T.Vector3(...p0);
    const v1 = new T.Vector3(p1[0], Math.max(p1[1], roofClearanceY(p1[0], p1[2]) + 0.14), p1[2]);
    const v2 = new T.Vector3(p2[0], Math.max(p2[1], roofClearanceY(p2[0], p2[2]) + 0.10), p2[2]);
    const curve = new T.CatmullRomCurve3([v0, v1, v2]);

    const branchMesh = new T.Mesh(taperedBranchGeometry(curve, r, 0.010, 14, 7), wetBarkMaterial);
    branchMesh.frustumCulled = false;
    cluster.group.add(branchMesh);

    const fairyPts = [];
    for (let f = 0; f < lights; f++) {
      // Cluster warm fairy lights along the inner/mid 10%..70% of the limb so delicate outer tips stay silhouetted!
      const tf = 0.10 + (f / Math.max(1, lights - 1)) * 0.60 + (random() - 0.5) * 0.04;
      const pt = curve.getPointAt(tf);
      const tan = curve.getTangentAt(tf).normalize();
      const side = new T.Vector3().crossVectors(tan, upVec).normalize();
      pt.addScaledVector(side, (random() - 0.5) * 0.24);
      pt.y = Math.max(pt.y - 0.12, roofClearanceY(pt.x, pt.z) - 0.06);
      fairyPts.push(pt.clone());

      pose.position.copy(pt);
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar(0.80 + random() * 0.48);
      pose.updateMatrix();
      if (f % 3 === 0) cluster.warmBulbs.push(pose.matrix.clone());
      else cluster.goldBulbs.push(pose.matrix.clone());

      const glowHex = f % 3 === 0 ? 0xffe494 : (f % 3 === 1 ? 0xff9f28 : 0xffbe46);
      halo.add(pt.x, pt.y, pt.z, glowHex, f % 2 === 0);
    }

    const sprays = 15;
    for (let i = 0; i < sprays; i++) {
      const t = 0.14 + (i / (sprays - 1)) * 0.86;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const side = new T.Vector3().crossVectors(tan, upVec).normalize();
      const lr = i % 2 === 0 ? 1 : -1;
      const fanAngle = (0.34 + 0.40 * (1 - t * 0.55) + (random() - 0.5) * 0.20) * lr;
      const dir = tan.clone().applyAxisAngle(upVec, fanAngle).add(new T.Vector3(0, -0.05 + (random() - 0.5) * 0.14, 0)).normalize();

      lookMat.lookAt(pt.clone().add(dir), pt, upVec);
      pose.position.copy(pt).addScaledVector(side, lr * 0.05);
      pose.quaternion.setFromRotationMatrix(lookMat);
      pose.rotateZ((random() - 0.5) * 0.48);

      const sc = (0.96 - 0.40 * t) * (0.78 + random() * 0.30);
      pose.scale.set(sc * 0.84, 1, sc * 1.08);
      pose.updateMatrix();

      let minD = 99;
      for (const fp of fairyPts) {
        const d = pt.distanceTo(fp);
        if (d < minD) minD = d;
      }
      shadeColor.setRGB(0.24 + 0.22 * t, 0.48 + 0.34 * t, 0.18 + 0.12 * t);
      if (minD < 0.90) shadeColor.lerp(warmBounce, (1 - minD / 0.90) * 0.58);
      targetList.push({ matrix: pose.matrix.clone(), color: shadeColor.clone() });
    }
  });

  // Build InstancedMeshes per wind-sway cluster
  for (const c of swayClusters) {
    if (c.cedarFronds.length) {
      const batch = new T.InstancedMesh(cedarCardGeo, cedarMaterial, c.cedarFronds.length);
      c.cedarFronds.forEach(({ matrix, color }, i) => {
        batch.setMatrixAt(i, matrix);
        batch.setColorAt(i, color);
      });
      batch.instanceColor.needsUpdate = true;
      batch.frustumCulled = false;
      c.group.add(batch);
    }
    if (c.redwoodFronds.length) {
      const batch = new T.InstancedMesh(redwoodCardGeo, redwoodMaterial, c.redwoodFronds.length);
      c.redwoodFronds.forEach(({ matrix, color }, i) => {
        batch.setMatrixAt(i, matrix);
        batch.setColorAt(i, color);
      });
      batch.instanceColor.needsUpdate = true;
      batch.frustumCulled = false;
      c.group.add(batch);
    }
    if (c.warmBulbs.length) {
      const batch = new T.InstancedMesh(warmBulbGeo, warmBulbMat, c.warmBulbs.length);
      c.warmBulbs.forEach((m, i) => batch.setMatrixAt(i, m));
      batch.frustumCulled = false;
      c.group.add(batch);
    }
    if (c.goldBulbs.length) {
      const batch = new T.InstancedMesh(warmBulbGeo, goldenBulbMat, c.goldBulbs.length);
      c.goldBulbs.forEach((m, i) => batch.setMatrixAt(i, m));
      batch.frustumCulled = false;
      c.group.add(batch);
    }
  }

  // Gentle warm amber uplights nestled around the eaves so wet redwood limbs gleam warmly
  for (const [lx, ly, lz, energy] of [
    [-5.2, 5.8, -3.8, 5.2], [5.2, 5.8, -3.8, 5.2],
    [-5.2, 5.8, 3.8, 5.2], [5.2, 5.8, 3.8, 5.2],
    [-7.4, 6.4, 0.0, 4.5], [7.4, 6.4, 0.0, 4.5]
  ]) {
    const light = new T.PointLight(0xffb44c, energy, 11, 2);
    light.position.set(lx, ly, lz);
    canopyGroup.add(light);
  }

  return (time) => {
    for (const c of swayClusters) {
      c.group.position.x = Math.sin(time * c.speed + c.phase) * 0.036;
      c.group.position.z = Math.cos(time * c.speed * 0.83 + c.phase) * 0.026;
      c.group.position.y = Math.sin(time * c.speed * 1.17 + c.phase * 1.3) * 0.016;
    }
  };
}

// Sculpted 3D multi-pointed golden Bethlehem star topper
function starTopperGeometry() {
  const outer = 0.44, inner = 0.16, depth = 0.11;
  const positions = [];
  for (let i = 0; i < 10; i++) {
    const a0 = Math.PI / 2 + i * (Math.PI / 5);
    const a1 = Math.PI / 2 + (i + 1) * (Math.PI / 5);
    const r0 = i % 2 === 0 ? outer : inner;
    const r1 = i % 2 === 0 ? inner : outer;
    const x0 = Math.cos(a0) * r0, y0 = Math.sin(a0) * r0;
    const x1 = Math.cos(a1) * r1, y1 = Math.sin(a1) * r1;
    positions.push(0, 0, depth, x0, y0, 0, x1, y1, 0);
    positions.push(0, 0, -depth, x1, y1, 0, x0, y0, 0);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

const starGeo = starTopperGeometry();
const starMat = new T.MeshBasicMaterial({ color: 0xfff2c2, toneMapped: false });
const ornamentGeo = new T.SphereGeometry(0.088, 12, 10);
const ornamentMats = [
  new T.MeshStandardMaterial({ color: 0xd9363b, roughness: 0.18, metalness: 0.72 }),
  new T.MeshStandardMaterial({ color: 0xe6b85c, roughness: 0.16, metalness: 0.82 }),
  new T.MeshStandardMaterial({ color: 0x32948d, roughness: 0.20, metalness: 0.68 }),
  new T.MeshStandardMaterial({ color: 0xf5e5cc, roughness: 0.22, metalness: 0.64 })
];
const garlandBeadGeo = new T.SphereGeometry(0.032, 6, 5);
const garlandGoldMat = new T.MeshStandardMaterial({
  color: 0xf4c86a, roughness: 0.24, metalness: 0.84,
  emissive: 0x5c3a0a, emissiveIntensity: 0.35
});
const innerCoreMat = new T.MeshStandardMaterial({ color: 0x0b2419, roughness: 0.94 });

/**
 * Lush layered evergreen / Christmas tree with feathery pine bough sprays,
 * draped golden garlands, glossy metallic ornaments, warm fairy lights, and a 3D star.
 */
export function lushEvergreen(root, x, z, height, decorated, halo, reflect) {
  const { firMaterial, wetBarkMaterial, warmBulbGeo, warmBulbMat, goldenBulbMat, rubyBulbMat, firCardGeo } = getFoliageAssets();
  const tree = new T.Group();
  tree.position.set(x, 0, z);
  root.add(tree);
  const random = seededRandom(Math.floor(78 + x * 44 + z * 71));

  const trunk = new T.Mesh(new T.CylinderGeometry(height * 0.015, height * 0.044, height * 0.92, 9), wetBarkMaterial);
  trunk.position.y = height * 0.46;
  trunk.frustumCulled = false;
  tree.add(trunk);

  const core = new T.Mesh(new T.ConeGeometry(height * 0.18, height * 0.80, 16, 4), innerCoreMat);
  core.position.y = height * 0.56;
  core.frustumCulled = false;
  tree.add(core);

  const pose = new T.Object3D();
  const boughData = [];
  const tiers = decorated ? 22 : 16;
  const startY = decorated ? 0.165 : 0.12;
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / (tiers - 1);
    const y = height * (startY + t * (0.96 - startY));
    const baseRadius = height * (0.265 * Math.pow(1 - t, 0.90) + 0.030);
    const boughsInTier = Math.max(5, Math.round((decorated ? 17 : 12) * (1 - t * 0.54)));
    for (let j = 0; j < boughsInTier; j++) {
      const a = (j / boughsInTier) * Math.PI * 2 + tier * 0.618 + (random() - 0.5) * 0.22;
      const rIn = baseRadius * (0.16 + random() * 0.22);
      const boughLen = baseRadius * (0.86 + random() * 0.30);
      const boughW = boughLen * (0.60 + random() * 0.24);

      pose.position.set(Math.cos(a) * rIn, y + (random() - 0.5) * (height * 0.022), Math.sin(a) * rIn);
      pose.rotation.set(0, Math.atan2(Math.cos(a), Math.sin(a)), 0);
      pose.rotateX(0.30 * (1 - t) - 0.26 * t + (random() - 0.5) * 0.16);
      pose.rotateZ((random() - 0.5) * 0.36);
      pose.scale.set(boughW, 1, boughLen);
      pose.updateMatrix();

      const shade = 0.52 + 0.36 * t + (random() - 0.5) * 0.22;
      boughData.push({
        matrix: pose.matrix.clone(),
        color: new T.Color(shade * 0.68, shade * 0.98, shade * 0.72)
      });
    }
  }
  const boughBatch = new T.InstancedMesh(firCardGeo, firMaterial, boughData.length);
  boughData.forEach(({ matrix, color }, i) => {
    boughBatch.setMatrixAt(i, matrix);
    boughBatch.setColorAt(i, color);
  });
  boughBatch.instanceColor.needsUpdate = true;
  boughBatch.frustumCulled = false;
  tree.add(boughBatch);

  if (!decorated) return;

  const garlandMatrices = [];
  const turns = 5.5;
  const totalBeads = Math.floor(height * 44);
  for (let i = 0; i < totalBeads; i++) {
    const t = i / totalBeads;
    const angle = t * turns * Math.PI * 2;
    const radius = height * (0.278 * Math.pow(1 - t, 0.90) + 0.032);
    const swagDip = Math.abs(Math.sin(angle * 4.0)) * 0.13 * (1 - t * 0.5);
    const y = height * (0.18 + t * 0.77) - swagDip;
    pose.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    pose.rotation.set(0, 0, 0);
    pose.scale.setScalar(0.84 + 0.34 * (1 - t));
    pose.updateMatrix();
    garlandMatrices.push(pose.matrix.clone());
  }
  const garlandBatch = new T.InstancedMesh(garlandBeadGeo, garlandGoldMat, garlandMatrices.length);
  garlandMatrices.forEach((m, i) => garlandBatch.setMatrixAt(i, m));
  garlandBatch.frustumCulled = false;
  tree.add(garlandBatch);

  const ornamentBuckets = ornamentMats.map(() => []);
  const ornamentCount = Math.floor(height * 18);
  for (let i = 0; i < ornamentCount; i++) {
    const t = 0.04 + (i / ornamentCount) * 0.85;
    const a = i * 2.39996 + random() * 0.28;
    const radius = height * (0.270 * Math.pow(1 - t, 0.90) + 0.028) * (0.86 + random() * 0.20);
    const y = height * (0.175 + t * 0.775);
    const sc = (0.76 + random() * 0.52) * (1.10 - t * 0.34);
    pose.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
    pose.rotation.set(0, 0, 0);
    pose.scale.setScalar(sc);
    pose.updateMatrix();
    ornamentBuckets[i % ornamentMats.length].push(pose.matrix.clone());
  }
  ornamentBuckets.forEach((matrices, idx) => {
    const batch = new T.InstancedMesh(ornamentGeo, ornamentMats[idx], matrices.length);
    matrices.forEach((m, i) => batch.setMatrixAt(i, m));
    batch.frustumCulled = false;
    tree.add(batch);
  });

  const warmLights = [], goldLights = [], rubyLights = [];
  const lightCount = Math.floor(height * 88);
  for (let i = 0; i < lightCount; i++) {
    const t = i / lightCount;
    const a = i * 2.39996;
    const radius = height * (0.276 * Math.pow(1 - t, 0.90) + 0.026) * (0.86 + random() * 0.22);
    const px = Math.cos(a) * radius;
    const pz = Math.sin(a) * radius;
    const y = height * (0.17 + t * 0.80);
    const sc = (0.56 + random() * 0.48) * (1.05 - t * 0.24);
    pose.position.set(px, y, pz);
    pose.rotation.set(0, 0, 0);
    pose.scale.setScalar(sc);
    pose.updateMatrix();
    const m = pose.matrix.clone();
    if (i % 13 === 0) rubyLights.push(m);
    else if (i % 3 === 0) warmLights.push(m);
    else goldLights.push(m);

    if (i % 4 === 0) {
      const hColor = i % 13 === 0 ? 0xff7b66 : (i % 3 === 0 ? 0xffe6b3 : 0xffbe6b);
      halo.add(x + px, y, z + pz, hColor, i % 14 === 0);
    }
  }
  for (const [list, mat] of [[warmLights, warmBulbMat], [goldLights, goldenBulbMat], [rubyLights, rubyBulbMat]]) {
    if (!list.length) continue;
    const batch = new T.InstancedMesh(warmBulbGeo, mat, list.length);
    list.forEach((m, i) => batch.setMatrixAt(i, m));
    batch.frustumCulled = false;
    tree.add(batch);
  }

  const star = new T.Mesh(starGeo, starMat);
  star.position.y = height + 0.28;
  star.rotation.y = Math.atan2(-x, -z);
  star.frustumCulled = false;
  tree.add(star);
  halo.add(x, height + 0.28, z, 0xffe49c, true);
  halo.add(x, height + 0.28, z, 0xfff5d8, false);

  reflect(x, z - Math.sign(z) * 1.4, 2.2, 5.8, 0xf2aa63, 0.22);
}

/**
 * Draped evergreen garland swag studded with golden fairy lights & red berries.
 */
export function evergreenGarland(parent, start, end, sag, seed, halo, worldTransform = null) {
  const { firMaterial, warmBulbGeo, goldenBulbMat, rubyBulbMat, firCardGeo } = getFoliageAssets();
  const random = seededRandom(seed);
  const a = new T.Vector3(...start);
  const b = new T.Vector3(...end);
  const len = a.distanceTo(b);
  const count = Math.max(10, Math.round(len * 6.5));
  const pose = new T.Object3D();
  const fronds = [];
  const lights = [];
  const berries = [];
  const p = new T.Vector3();
  const wp = new T.Vector3();

  for (let i = 0; i <= count; i++) {
    const t = i / count;
    p.lerpVectors(a, b, t);
    p.y -= 4 * sag * t * (1 - t);

    for (let k = 0; k < 2; k++) {
      pose.position.copy(p).add(new T.Vector3((random() - 0.5) * 0.08, (random() - 0.5) * 0.06, (random() - 0.5) * 0.08));
      pose.rotation.set(0.35 + (random() - 0.5) * 0.7, random() * Math.PI * 2, (random() - 0.5) * 0.8);
      const sc = 0.24 + random() * 0.13;
      pose.scale.set(sc, 1, sc * 1.12);
      pose.updateMatrix();
      fronds.push(pose.matrix.clone());
    }

    if (i % 2 === 1) {
      pose.position.set(p.x, p.y - 0.04, p.z + 0.05);
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar(0.54);
      pose.updateMatrix();
      if (i % 6 === 1) berries.push(pose.matrix.clone());
      else {
        lights.push(pose.matrix.clone());
        if (halo && i % 4 === 1) {
          wp.copy(pose.position);
          if (worldTransform) worldTransform(wp);
          halo.add(wp.x, wp.y, wp.z, 0xffca7a, false);
        }
      }
    }
  }

  const frondBatch = new T.InstancedMesh(firCardGeo, firMaterial, fronds.length);
  fronds.forEach((m, i) => frondBatch.setMatrixAt(i, m));
  frondBatch.frustumCulled = false;
  parent.add(frondBatch);

  if (lights.length) {
    const lb = new T.InstancedMesh(warmBulbGeo, goldenBulbMat, lights.length);
    lights.forEach((m, i) => lb.setMatrixAt(i, m));
    lb.frustumCulled = false;
    parent.add(lb);
  }
  if (berries.length) {
    const rb = new T.InstancedMesh(warmBulbGeo, rubyBulbMat, berries.length);
    berries.forEach((m, i) => rb.setMatrixAt(i, m));
    rb.frustumCulled = false;
    parent.add(rb);
  }
}
