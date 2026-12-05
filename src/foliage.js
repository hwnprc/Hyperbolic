import * as T from 'three';
import { paintedTexture, seededRandom } from './architecture.js';

// Ultra-crisp 1024x1024 lacy coastal cedar / redwood fern-like spray.
// Engineered with distinct airy corridors between alternating branchlets and crisp
// individual V-arranged needles (~55% open sky) so backlit branches silhouette like a photograph.
function createCedarFrondTexture() {
  const random = seededRandom(923);
  const texture = paintedTexture(1024, (c, w, h) => {
    c.clearRect(0, 0, w, h);

    // Draw a delicate individual needle feather along a curved vector
    function drawTwig(x0, y0, angle, length, needleLen, depth, shadeShift) {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const nx = -dy;
      const ny = dx;
      const curveAmt = (random() - 0.5) * 0.20;
      const stepPx = depth === 0 ? 14 : (depth === 1 ? 8.5 : 6.0);
      const steps = Math.max(6, Math.round(length / stepPx));

      // Slender dark wet-bark woody stem
      c.beginPath();
      c.moveTo(x0, y0);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const bend = Math.sin(t * Math.PI) * curveAmt * length * 0.24;
        c.lineTo(x0 + dx * length * t + nx * bend, y0 + dy * length * t + ny * bend);
      }
      c.strokeStyle = depth === 0 ? '#442616' : (depth === 1 ? '#362315' : '#273c18');
      c.lineWidth = depth === 0 ? 5.0 : (depth === 1 ? 2.4 : 1.3);
      c.lineCap = 'round';
      c.stroke();

      // Spawn cleanly spaced alternating side featherlets + individual crisp needles
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const bend = Math.sin(t * Math.PI) * curveAmt * length * 0.24;
        const px = x0 + dx * length * t + nx * bend;
        const py = y0 + dy * length * t + ny * bend;
        const env = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94);

        // Airy alternating lateral sub-twigs with generous open sky corridors between them
        if (depth === 0 && i >= 3 && i <= steps - 3 && i % 4 === 0) {
          for (const side of [-1, 1]) {
            const jitterT = (side > 0 ? 0.02 : -0.02);
            const sx = px + dx * jitterT * length;
            const sy = py + dy * jitterT * length;
            const subAngle = angle + side * (0.56 + 0.20 * (1 - t) + (random() - 0.5) * 0.10);
            const subLen = length * (0.36 * (0.28 + 0.80 * env)) * (0.86 + 0.28 * random());
            if (subLen > 45) {
              drawTwig(sx, sy, subAngle, subLen, needleLen * 0.72, 1, shadeShift + (random() - 0.45) * 16);
            }
          }
        } else if (depth === 1 && i >= 2 && i <= steps - 2 && i % 4 === 0) {
          const side = (i % 8 === 0 ? 1 : -1);
          const subAngle = angle + side * (0.48 + (random() - 0.5) * 0.14);
          const subLen = length * (0.36 * (0.35 + 0.65 * env));
          if (subLen > 24) {
            drawTwig(px, py, subAngle, subLen, needleLen * 0.68, 2, shadeShift + (random() - 0.4) * 14);
          }
        }

        // Crisp fine conifer needles sprouting at sharp V-angle along every twig (NEVER fused into a blob!)
        if (depth > 0 || t > 0.65 || i % 2 === 0) {
          for (const side of [-1, 1]) {
            const na = angle + side * (0.38 + 0.22 * random());
            const nl = needleLen * (0.44 + 0.66 * env) * (0.76 + 0.44 * random());
            const tipX = px + Math.cos(na) * nl;
            const tipY = py + Math.sin(na) * nl;

            const r = Math.min(255, Math.max(10, Math.round(24 + shadeShift + t * 34 + random() * 20)));
            const g = Math.min(255, Math.max(36, Math.round(74 + shadeShift * 1.35 + t * 62 + random() * 34)));
            const b = Math.min(255, Math.max(10, Math.round(18 + shadeShift * 0.4 + t * 14 + random() * 14)));

            c.beginPath();
            c.moveTo(px, py);
            c.lineTo(tipX, tipY);
            c.strokeStyle = `rgb(${r},${g},${b})`;
            c.lineWidth = depth === 2 ? 1.55 : (depth === 1 ? 1.85 : 2.0);
            c.lineCap = 'round';
            c.stroke();

            // Delicate bright olive-green wet tip sheen on outer needles
            if (t > 0.48 && random() > 0.72) {
              c.beginPath();
              c.moveTo(px + (tipX - px) * 0.58, py + (tipY - py) * 0.58);
              c.lineTo(tipX, tipY);
              c.strokeStyle = 'rgba(182, 224, 126, 0.62)';
              c.lineWidth = 0.95;
              c.stroke();
            }
          }
        }
      }
    }

    // Single elegant asymmetric redwood/cedar bough spray rooted at bottom center (zero muddy overlap!)
    drawTwig(w * 0.50, h - 22, -Math.PI / 2 - 0.03, h * 0.92, 23, 0, 8);
    // One lower-left and one lower-right delicate forked spray with clear sky space
    drawTwig(w * 0.50, h - 95, -Math.PI / 2 - 0.56, h * 0.46, 17, 1, -4);
    drawTwig(w * 0.50, h - 130, -Math.PI / 2 + 0.52, h * 0.44, 17, 1, 6);
  });
  texture.anisotropy = 8;
  return texture;
}

// Crisp feathery Christmas fir / spruce bough spray (512x512) with distinct bristling pine needles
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
    c.fillStyle = '#2d1810';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 3) {
      const shade = 24 + Math.floor(random() * 30);
      c.fillStyle = `rgb(${shade + 24},${shade + 6},${shade})`;
      c.fillRect(x, 0, 2 + random() * 3, h);
    }
    for (let i = 0; i < 650; i++) {
      const dark = random() > 0.42;
      c.fillStyle = dark ? 'rgba(12, 6, 3, 0.56)' : 'rgba(115, 72, 46, 0.30)';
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
function taperedBranchGeometry(curve, rStart, rEnd, tubularSegments = 16, radialSegments = 6) {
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
  const cedarMap = createCedarFrondTexture();
  const firMap = createFirBoughTexture();
  const barkMap = createBarkTexture();

  // Matte-botanical roughness (0.88) prevents flat specular whiteout while keeping rich wet color
  const cedarMaterial = new T.MeshStandardMaterial({
    map: cedarMap,
    alphaTest: 0.26,
    side: T.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
    emissive: new T.Color(0x09180a),
    emissiveIntensity: 0.62
  });

  const deepCanopyMaterial = new T.MeshStandardMaterial({
    map: cedarMap,
    alphaTest: 0.28,
    side: T.DoubleSide,
    color: 0x3b6778,
    roughness: 0.94,
    metalness: 0.0,
    emissive: new T.Color(0x0c1e2e),
    emissiveIntensity: 0.62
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
    color: 0x724833,
    roughness: 0.34,
    metalness: 0.08
  });

  const warmBulbGeo = new T.SphereGeometry(0.052, 8, 6);
  const warmBulbMat = new T.MeshBasicMaterial({ color: 0xfff8de, toneMapped: false });
  const goldenBulbMat = new T.MeshBasicMaterial({ color: 0xffd06e, toneMapped: false });
  const rubyBulbMat = new T.MeshBasicMaterial({ color: 0xff6b5c, toneMapped: false });

  const cedarCardGeo = createCurvedFrondGeometry(1.0, 1.44, 0.14, 0.06);
  const firCardGeo = createCurvedFrondGeometry(1.0, 1.25, 0.20, 0.05);

  sharedAssets = {
    cedarMap, firMap, barkMap,
    cedarMaterial, deepCanopyMaterial, firMaterial, wetBarkMaterial,
    warmBulbGeo, warmBulbMat, goldenBulbMat, rubyBulbMat,
    cedarCardGeo, firCardGeo
  };
  return sharedAssets;
}

/**
 * Builds coastal redwood / cedar trees standing outside the glass house whose slender
 * wet-bark limbs and feathery evergreen sprays frame ALL FOUR EDGES of the 32:13 glass roof,
 * leaving a generous open central twilight sky glowing through delicate needle tips
 * studded with crisp golden-amber Christmas fairy lights.
 */
export function roofCanopy(root, halo) {
  const {
    cedarMaterial, deepCanopyMaterial, wetBarkMaterial,
    warmBulbGeo, warmBulbMat, goldenBulbMat, cedarCardGeo
  } = getFoliageAssets();
  const random = seededRandom(2026);
  const canopyGroup = new T.Group();
  canopyGroup.name = 'roof_canopy';
  root.add(canopyGroup);

  // 1. Coastal redwood trunks rooted cleanly outside the roof viewport flanks so they
  // anchor the boughs without projecting bare straight poles across the sky view
  const trunkSpecs = [
    [-9.4, -5.6, 8.6, 0.34], [-10.2, -1.2, 8.8, 0.36], [-9.8, 3.0, 8.7, 0.34], [-9.0, 6.4, 8.5, 0.32],
    [9.4, -5.6, 8.6, 0.34], [10.2, -1.0, 8.8, 0.36], [9.8, 3.1, 8.7, 0.34], [9.0, 6.4, 8.5, 0.32],
    [-6.9, -7.4, 8.6, 0.30], [6.9, -7.4, 8.6, 0.30], [-6.9, 7.5, 8.6, 0.30], [6.9, 7.5, 8.6, 0.30]
  ];
  for (const [tx, tz, th, tr] of trunkSpecs) {
    const leanX = -Math.sign(tx) * (0.28 + random() * 0.22);
    const leanZ = -Math.sign(tz) * (0.18 + random() * 0.18);
    const trunkCurve = new T.CatmullRomCurve3([
      new T.Vector3(tx, 0, tz),
      new T.Vector3(tx + leanX * 0.45, th * 0.42, tz + leanZ * 0.45),
      new T.Vector3(tx + leanX * 0.85, th * 0.78, tz + leanZ * 0.85),
      new T.Vector3(tx + leanX, th, tz + leanZ)
    ]);
    const trunkMesh = new T.Mesh(taperedBranchGeometry(trunkCurve, tr, tr * 0.28, 10, 7), wetBarkMaterial);
    trunkMesh.frustumCulled = false;
    canopyGroup.add(trunkMesh);
  }

  // Strictly outside the sloped glass roof panes
  const roofClearanceY = (z) => 5.59 - (1.55 / 4.21) * Math.min(Math.abs(z), 4.21) + 0.56;

  // 2. Choreographed arching coastal redwood / cedar limbs framing all 4 edges + corners
  // while preserving a luminous open center cloudscape (~58% of the roof view).
  // [startPos, midPos, tipPos, rBase, frondScale, fairyCount, isHeroTip]
  const boughSpecs = [
    // --- TOP EDGE (-Z) framing upper border + graceful feathery hero boughs dipping inward ---
    [[-8.2, 7.4, -6.4], [-5.8, 6.95, -4.1], [-3.5, 6.65, -2.50], 0.084, 0.96, 9, false],
    [[-6.4, 7.6, -6.7], [-3.8, 7.05, -3.9], [-2.15, 6.58, -1.62], 0.072, 0.90, 9, true],   // hanging top-left hero spray
    [[-3.8, 7.9, -7.2], [-1.7, 7.35, -4.8], [-0.45, 7.05, -2.85], 0.074, 0.94, 9, false],
    [[3.8, 7.9, -7.1], [1.6, 7.30, -4.7], [0.35, 7.02, -2.75], 0.076, 0.94, 9, false],
    [[7.4, 7.2, -6.1], [4.8, 6.72, -3.5], [2.10, 6.45, -1.55], 0.092, 0.96, 12, true],    // dramatic warm top-right wet limb
    [[8.6, 7.1, -5.2], [6.6, 6.75, -3.4], [4.75, 6.50, -2.15], 0.082, 0.94, 9, false],
    [[-8.6, 7.0, -5.1], [-6.8, 6.68, -3.3], [-5.15, 6.45, -2.10], 0.082, 0.94, 9, false],

    // --- BOTTOM EDGE (+Z) framing lower border + upward-reaching pine/cedar shoots ---
    [[-8.2, 7.3, 6.4], [-5.8, 6.85, 3.9], [-3.3, 6.52, 2.15], 0.084, 0.96, 9, false],
    [[-6.2, 7.5, 6.8], [-3.2, 6.92, 3.8], [-1.35, 6.55, 1.68], 0.076, 0.90, 10, true],    // delicate bottom-left hero shoot
    [[-3.2, 7.9, 7.2], [-1.1, 7.40, 4.8], [0.25, 7.08, 2.75], 0.072, 0.92, 9, false],
    [[3.6, 7.9, 7.1], [1.8, 7.35, 4.7], [0.95, 6.98, 2.65], 0.076, 0.92, 9, false],
    [[7.4, 7.3, 6.3], [5.1, 6.78, 3.7], [2.85, 6.48, 1.88], 0.086, 0.96, 11, true],       // glowing bottom-right hero limb
    [[8.6, 7.0, 5.1], [6.6, 6.68, 3.3], [4.95, 6.45, 2.12], 0.082, 0.94, 8, false],
    [[-8.6, 7.0, 5.0], [-6.8, 6.68, 3.3], [-5.05, 6.45, 2.10], 0.082, 0.94, 8, false],

    // --- LEFT & RIGHT FLANKS (-X and +X) framing outer sides organically ---
    [[-9.8, 7.2, -2.3], [-7.9, 6.82, -1.6], [-6.15, 6.52, -0.95], 0.082, 0.98, 8, false],
    [[-10.0, 7.3, 0.2], [-8.1, 6.92, 0.15], [-6.55, 6.65, 0.05], 0.082, 0.96, 7, false],
    [[-9.6, 7.1, 2.4], [-7.7, 6.75, 1.75], [-6.05, 6.48, 1.05], 0.082, 0.98, 8, false],
    [[9.8, 7.2, -2.2], [7.9, 6.82, -1.55], [6.05, 6.52, -0.90], 0.082, 0.98, 8, false],
    [[10.0, 7.3, 0.3], [8.1, 6.92, 0.2], [6.45, 6.65, 0.10], 0.082, 0.96, 7, false],
    [[9.6, 7.1, 2.5], [7.7, 6.75, 1.8], [5.95, 6.48, 1.05], 0.082, 0.98, 8, false],

    // --- CORNERS (upper diagonal layer filling all 4 corners richly) ---
    [[-9.2, 8.0, -4.6], [-7.3, 7.55, -3.2], [-5.6, 7.20, -2.0], 0.074, 0.96, 7, false],
    [[9.2, 8.0, -4.6], [7.2, 7.55, -3.1], [5.4, 7.18, -1.9], 0.074, 0.96, 7, false],
    [[-9.2, 7.9, 4.6], [-7.2, 7.45, 3.2], [-5.5, 7.15, 2.0], 0.074, 0.96, 7, false],
    [[9.2, 7.9, 4.6], [7.2, 7.45, 3.2], [5.5, 7.15, 2.0], 0.074, 0.96, 7, false]
  ];

  const swayClusters = Array.from({ length: 6 }, (_, i) => {
    const g = new T.Group();
    canopyGroup.add(g);
    return { group: g, phase: i * 1.15, speed: 0.62 + (i % 3) * 0.14 };
  });

  const clusterFronds = swayClusters.map(() => []);
  const clusterWarmBulbs = swayClusters.map(() => []);
  const clusterGoldBulbs = swayClusters.map(() => []);
  const pose = new T.Object3D();
  const upVec = new T.Vector3(0, 1, 0);
  const quat = new T.Quaternion();
  const lookMat = new T.Matrix4();
  const baseGreen = new T.Color();
  const warmBounce = new T.Color(0xdcb448);

  boughSpecs.forEach(([p0, p1, p2, rBase, fScale, fairyCount, isHero], idx) => {
    const clusterIdx = idx % swayClusters.length;
    const cluster = swayClusters[clusterIdx].group;

    const v0 = new T.Vector3(...p0);
    const v1 = new T.Vector3(p1[0], Math.max(p1[1], roofClearanceY(p1[2]) + 0.18), p1[2]);
    const v2 = new T.Vector3(p2[0], Math.max(p2[1], roofClearanceY(p2[2]) + 0.10), p2[2]);
    const curve = new T.CatmullRomCurve3([v0, v1, v2]);

    const branchMesh = new T.Mesh(taperedBranchGeometry(curve, rBase, 0.010, 14, 6), wetBarkMaterial);
    branchMesh.frustumCulled = false;
    cluster.add(branchMesh);

    const twigCurves = [curve];
    for (let s = 0; s < 2; s++) {
      const tStart = 0.28 + s * 0.30;
      const origin = curve.getPointAt(tStart);
      const tangent = curve.getTangentAt(tStart).normalize();
      const sideDir = new T.Vector3().crossVectors(tangent, upVec).normalize();
      const sign = s % 2 === 0 ? 1 : -1;
      const twigDir = tangent.clone().multiplyScalar(0.76)
        .addScaledVector(sideDir, sign * (0.56 + random() * 0.24))
        .add(new T.Vector3(0, -0.08 + random() * 0.10, 0)).normalize();
      const twigLen = 1.15 + random() * 0.85;
      const tMid = origin.clone().addScaledVector(twigDir, twigLen * 0.52);
      const tEnd = origin.clone().addScaledVector(twigDir, twigLen);
      tMid.y = Math.max(tMid.y, roofClearanceY(tMid.z) + 0.08);
      tEnd.y = Math.max(tEnd.y, roofClearanceY(tEnd.z) + 0.05);
      const twigCurve = new T.CatmullRomCurve3([origin, tMid, tEnd]);
      const twigMesh = new T.Mesh(taperedBranchGeometry(twigCurve, rBase * 0.42, 0.006, 8, 5), wetBarkMaterial);
      twigMesh.frustumCulled = false;
      cluster.add(twigMesh);
      twigCurves.push(twigCurve);
    }

    // Crisp warm golden fairy lights tucked along the camera-facing underside of every branch & twig
    const fairyPositions = [];
    for (let f = 0; f < fairyCount; f++) {
      const tf = 0.14 + (f / Math.max(1, fairyCount - 1)) * 0.78 + (random() - 0.5) * 0.04;
      const srcCurve = twigCurves[f % 3 === 0 ? 0 : (random() > 0.45 ? 0 : (f % twigCurves.length))];
      const pt = srcCurve.getPointAt(Math.min(0.94, Math.max(0.08, tf)));
      const tan = srcCurve.getTangentAt(Math.min(0.94, Math.max(0.08, tf)));
      const side = new T.Vector3().crossVectors(tan, upVec).normalize();
      pt.addScaledVector(side, (random() - 0.5) * 0.26);
      pt.y -= 0.13 + random() * 0.08;
      pt.y = Math.max(pt.y, roofClearanceY(pt.z) - 0.08);
      fairyPositions.push(pt.clone());

      const bulbScale = 0.72 + random() * 0.52;
      pose.position.copy(pt);
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar(bulbScale);
      pose.updateMatrix();
      if (f % 3 === 0) clusterWarmBulbs[clusterIdx].push(pose.matrix.clone());
      else clusterGoldBulbs[clusterIdx].push(pose.matrix.clone());

      // Rich warm honey-amber & golden bokeh glints
      const glowColor = f % 3 === 0 ? 0xffdc84 : (f % 3 === 1 ? 0xff9b28 : 0xffb844);
      halo.add(pt.x, pt.y, pt.z, glowColor, f % 2 === 0);
      if (f % 3 === 0) halo.add(pt.x, pt.y - 0.015, pt.z, 0xfff3cc, false);
    }

    // Delicate layered cedar sprays fanning cleanly off each limb & twig
    twigCurves.forEach((cCurve, cIndex) => {
      const count = cIndex === 0 ? (isHero ? 20 : 16) : 9;
      for (let i = 0; i < count; i++) {
        const t = 0.12 + (i / (count - 1)) * 0.88;
        const pt = cCurve.getPointAt(t);
        const tan = cCurve.getTangentAt(t).normalize();
        const side = new T.Vector3().crossVectors(tan, upVec).normalize();

        const lr = (i % 2 === 0 ? 1 : -1);
        const fanAngle = (0.34 + 0.42 * (1 - t * 0.48) + (random() - 0.5) * 0.24) * lr;
        const frondDir = tan.clone()
          .applyAxisAngle(upVec, fanAngle)
          .add(new T.Vector3(0, -0.07 + (random() - 0.5) * 0.16, 0))
          .normalize();

        const target = pt.clone().add(frondDir);
        lookMat.lookAt(target, pt, upVec);
        quat.setFromRotationMatrix(lookMat);
        pose.position.copy(pt).addScaledVector(side, lr * (0.04 + random() * 0.06));
        pose.position.y += 0.04 + (random() - 0.5) * 0.14;
        pose.quaternion.copy(quat);
        pose.rotateZ((random() - 0.5) * 0.56);
        pose.rotateX((random() - 0.5) * 0.22);

        const taper = 1.12 - 0.44 * t;
        const sx = fScale * (cIndex === 0 ? 1.02 : 0.78) * taper * (0.82 + random() * 0.34);
        const sz = fScale * (cIndex === 0 ? 1.16 : 0.84) * taper * (0.84 + random() * 0.32);
        pose.scale.set(sx, 1, sz);
        pose.updateMatrix();

        let minLightDist = 99;
        for (const fp of fairyPositions) {
          const d = pt.distanceTo(fp);
          if (d < minLightDist) minLightDist = d;
        }
        const lightWarmth = Math.max(0, 1 - minLightDist / 0.88);
        baseGreen.setRGB(
          0.26 + 0.24 * t + random() * 0.10,
          0.50 + 0.34 * t + random() * 0.12,
          0.20 + 0.12 * t + random() * 0.08
        );
        baseGreen.lerp(warmBounce, lightWarmth * 0.56);
        clusterFronds[clusterIdx].push({ matrix: pose.matrix.clone(), color: baseGreen.clone() });
      }
    });
  });

  // Build InstancedMeshes per wind-sway cluster
  swayClusters.forEach(({ group }, idx) => {
    const fronds = clusterFronds[idx];
    if (fronds.length) {
      const batch = new T.InstancedMesh(cedarCardGeo, cedarMaterial, fronds.length);
      fronds.forEach(({ matrix, color }, i) => {
        batch.setMatrixAt(i, matrix);
        batch.setColorAt(i, color);
      });
      batch.instanceColor.needsUpdate = true;
      batch.frustumCulled = false;
      group.add(batch);
    }
    if (clusterWarmBulbs[idx].length) {
      const batch = new T.InstancedMesh(warmBulbGeo, warmBulbMat, clusterWarmBulbs[idx].length);
      clusterWarmBulbs[idx].forEach((m, i) => batch.setMatrixAt(i, m));
      batch.frustumCulled = false;
      group.add(batch);
    }
    if (clusterGoldBulbs[idx].length) {
      const batch = new T.InstancedMesh(warmBulbGeo, goldenBulbMat, clusterGoldBulbs[idx].length);
      clusterGoldBulbs[idx].forEach((m, i) => batch.setMatrixAt(i, m));
      batch.frustumCulled = false;
      group.add(batch);
    }
  });

  // 3. Soft misty twilight-blue background evergreens tucked around the outer border for dreamy depth
  const deepFronds = [];
  const ringCount = 52;
  for (let i = 0; i < ringCount; i++) {
    const angle = (i / ringCount) * Math.PI * 2 + (random() - 0.5) * 0.06;
    const rx = Math.cos(angle) * (11.2 + random() * 2.6);
    const rz = Math.sin(angle) * (5.35 + random() * 1.7);
    const ry = 9.0 + random() * 2.5;
    const inward = new T.Vector3(-rx, -0.22 + random() * 0.45, -rz).normalize();
    const pt = new T.Vector3(rx, ry, rz);
    lookMat.lookAt(pt.clone().add(inward), pt, upVec);
    pose.position.copy(pt);
    pose.quaternion.setFromRotationMatrix(lookMat);
    pose.rotateZ((random() - 0.5) * 0.65);
    const sc = 1.25 + random() * 0.85;
    pose.scale.set(sc * 1.05, 1, sc * 1.18);
    pose.updateMatrix();
    const shade = 0.55 + random() * 0.28;
    deepFronds.push({
      matrix: pose.matrix.clone(),
      color: new T.Color(shade * 0.44, shade * 0.78, shade * 0.90)
    });
  }
  const deepBatch = new T.InstancedMesh(cedarCardGeo, deepCanopyMaterial, deepFronds.length);
  deepFronds.forEach(({ matrix, color }, i) => {
    deepBatch.setMatrixAt(i, matrix);
    deepBatch.setColorAt(i, color);
  });
  deepBatch.instanceColor.needsUpdate = true;
  deepBatch.frustumCulled = false;
  canopyGroup.add(deepBatch);

  // 4. Gentle warm amber uplights nestled near the eaves so wet redwood bark gleams warmly
  for (const [lx, ly, lz, energy] of [
    [-5.4, 5.8, -3.6, 5.5], [5.4, 5.8, -3.6, 5.5],
    [-5.4, 5.8, 3.6, 5.5], [5.4, 5.8, 3.6, 5.5],
    [0.0, 6.2, -4.4, 4.5], [0.0, 6.2, 4.4, 4.5]
  ]) {
    const light = new T.PointLight(0xffb44c, energy, 10, 2);
    light.position.set(lx, ly, lz);
    canopyGroup.add(light);
  }

  return (time) => {
    for (const c of swayClusters) {
      c.group.position.x = Math.sin(time * c.speed + c.phase) * 0.032;
      c.group.position.z = Math.cos(time * c.speed * 0.83 + c.phase) * 0.024;
      c.group.position.y = Math.sin(time * c.speed * 1.17 + c.phase * 1.3) * 0.015;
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
