import * as THREE from 'three';
import {
  CarDesign,
  bodyOf,
  widthAt,
  BLOCK_HEIGHT,
  BODY_LENGTH,
  BODY_WIDTH,
  BODY_BOTTOM,
  WHEEL_RADIUS,
  WHEEL_WIDTH,
  FRONT_AXLE_X,
  REAR_AXLE_X,
  SLOT_COUNT,
  slotX,
  carProperties,
  IN_TO_M,
} from './car';
import { sideView, topView, svgToCanvas } from './art';
import { isLabCar } from './lab';

// Car local frame (meters): origin at the front axle, on the track surface.
// +x points toward the nose, +y up, z across the car.
const I = IN_TO_M;
const toLocalX = (xFromNose: number) => (FRONT_AXLE_X - xFromNose) * I;
const CHIP_H = 0.12;
const WHEEL_Z = (BODY_WIDTH / 2 + 0.12 + WHEEL_WIDTH / 2) * I;

export interface CarMesh {
  group: THREE.Group;
  body: THREE.Mesh;
  wheels: THREE.Mesh[];
  setXray(on: boolean): void;
  /** Spin the wheels by the distance rolled (m). */
  roll(distance: number): void;
  dispose(): void;
}

function numberTexture(num: number, color: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = accent;
  g.beginPath();
  g.arc(64, 64, 58, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = color;
  g.font = 'bold 76px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(num), 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function decalTexture(kind: string, accent: string): THREE.CanvasTexture | null {
  if (kind === 'none') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  if (kind === 'flames') {
    // Flames lick back from the nose (left of the canvas = nose).
    for (const [col, scale] of [['#ff6d00', 1], ['#ffd60a', 0.62]] as [string, number][]) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, 128);
      g.lineTo(0, 128 - 110 * scale);
      const tips = 6;
      for (let i = 0; i < tips; i++) {
        const x0 = 20 + i * 70 * scale + i * 10;
        g.quadraticCurveTo(x0 + 30, 128 - 120 * scale, x0 + 60 + 40 * scale, 128 - (100 - i * 12) * scale);
        g.quadraticCurveTo(x0 + 40, 128 - 50 * scale, x0 + 50, 128 - 70 * scale);
      }
      g.lineTo(512 * scale, 128);
      g.closePath();
      g.fill();
    }
  } else if (kind === 'stars') {
    g.fillStyle = accent;
    const star = (cx: number, cy: number, r: number) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.45 : r;
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    };
    [[60, 60, 30], [150, 80, 20], [390, 50, 26], [470, 85, 18], [300, 95, 14]].forEach(([x, y, r]) => star(x, y, r));
  } else if (kind === 'bolt') {
    g.fillStyle = '#ffd60a';
    g.strokeStyle = '#22223b';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(20, 70);
    g.lineTo(200, 30);
    g.lineTo(180, 62);
    g.lineTo(380, 20);
    g.lineTo(300, 70);
    g.lineTo(500, 64);
    g.lineTo(160, 112);
    g.lineTo(190, 82);
    g.closePath();
    g.fill();
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function stripeTexture(color: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = accent;
  g.fillRect(0, 26, 256, 12);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Paint as a texture drawn from the same SVG the Design Lab shows. Filled with the base color until it loads. */
function paintTexture(inner: string, viewBox: string, w: number, h: number, base: string): THREE.CanvasTexture {
  let tex: THREE.CanvasTexture | null = null;
  const canvas = svgToCanvas(inner, viewBox, w, h, () => {
    if (tex) tex.needsUpdate = true;
  });
  const g = canvas.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * A body lofted from the side and top outlines: four painted faces plus end caps.
 * Side A (the -z side) shows the nose on the left, like the Design Lab's side view.
 */
function buildLabBody(d: CarDesign, mats: THREE.MeshStandardMaterial[], disposables: { dispose(): void }[]): THREE.Mesh {
  const b = bodyOf(d);
  const L = BODY_LENGTH;
  const H = BLOCK_HEIGHT;
  const W = BODY_WIDTH;
  const n = 96;
  const pos: number[] = [];
  const uv: number[] = [];
  const geo = new THREE.BufferGeometry();
  let count = 0;
  type Edge = [number[], number[], number[], number[]];
  // Each strip is a run of quads between two edges sampled along the car.
  const strip = (edge: (x: number) => Edge, group: number) => {
    const start = count;
    for (let i = 0; i < n; i++) {
      const [a0, b0, ua0, ub0] = edge((i / n) * L);
      const [a1, b1, ua1, ub1] = edge(((i + 1) / n) * L);
      const quad: [number[], number[]][] = [[a0, ua0], [b0, ub0], [b1, ub1], [a0, ua0], [b1, ub1], [a1, ua1]];
      for (const [p, t] of quad) {
        pos.push(...p);
        uv.push(...t);
        count++;
      }
    }
    geo.addGroup(start, count - start, group);
  };
  const P = (x: number, y: number, z: number) => [toLocalX(x), y * I, z * I];
  strip((x) => {
    const h = b.profile(x);
    const w = widthAt(b, x) / 2;
    return [P(x, BODY_BOTTOM, -w), P(x, BODY_BOTTOM + h, -w), [x / L, 0], [x / L, h / H]];
  }, 0);
  strip((x) => {
    const h = b.profile(x);
    const w = widthAt(b, x) / 2;
    return [P(x, BODY_BOTTOM + h, w), P(x, BODY_BOTTOM, w), [1 - x / L, h / H], [1 - x / L, 0]];
  }, 1);
  strip((x) => {
    const h = b.profile(x);
    const w = widthAt(b, x) / 2;
    return [P(x, BODY_BOTTOM + h, -w), P(x, BODY_BOTTOM + h, w), [x / L, 0.5 - w / W], [x / L, 0.5 + w / W]];
  }, 2);
  strip((x) => {
    const w = widthAt(b, x) / 2;
    return [P(x, BODY_BOTTOM, w), P(x, BODY_BOTTOM, -w), [0, 0], [0, 0]];
  }, 3);
  for (const x of [0, L]) {
    const h = b.profile(x);
    const w = widthAt(b, x) / 2;
    const c = [P(x, BODY_BOTTOM, -w), P(x, BODY_BOTTOM + h, -w), P(x, BODY_BOTTOM + h, w), P(x, BODY_BOTTOM, w)];
    const start = count;
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(...c[k]);
      uv.push(0, 0);
      count++;
    }
    geo.addGroup(start, 6, 3);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();

  const px = 220; // texture pixels per inch
  const sideBox = `0 0 ${L} ${H}`;
  const sideA = paintTexture(sideView(d), sideBox, Math.round(L * px), Math.round(H * px), d.color);
  const sideB = paintTexture(sideView(d, { sideB: true }), sideBox, Math.round(L * px), Math.round(H * px), d.color);
  const top = paintTexture(topView(d), `0 ${-W / 2} ${L} ${W}`, Math.round(L * px), Math.round(W * px), d.color);
  const mk = (map?: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ map: map ?? null, color: map ? '#ffffff' : d.color, roughness: 0.35, metalness: 0.1, side: THREE.DoubleSide });
  const list = [mk(sideA), mk(sideB), mk(top), mk()];
  mats.push(...list);
  disposables.push(geo, sideA, sideB, top, ...list);
  const mesh = new THREE.Mesh(geo, list);
  mesh.castShadow = true;
  return mesh;
}

function addSimpleDecals(d: CarDesign, group: THREE.Group, disposables: { dispose(): void }[]) {
  const shape = bodyOf(d);
  // Number roundels on both sides.
  const numTex = numberTexture(d.number, d.color, d.accent);
  const numMat = new THREE.MeshBasicMaterial({ map: numTex, transparent: true });
  const midX = 3.6;
  const midH = shape.profile(midX);
  const size = Math.min(0.9, midH * 0.85) * I;
  const numGeo = new THREE.PlaneGeometry(size, size);
  for (const side of [1, -1]) {
    const m = new THREE.Mesh(numGeo, numMat);
    m.position.set(toLocalX(midX), (BODY_BOTTOM + midH / 2) * I, side * ((BODY_WIDTH / 2) * I + 0.0004));
    if (side < 0) m.rotation.y = Math.PI;
    group.add(m);
  }
  disposables.push(numTex, numMat, numGeo);

  // Decals along both sides, sized to the lowest part of the body they cover.
  const decalTex = decalTexture(d.decal ?? 'none', d.accent);
  if (decalTex) {
    const x0 = 0.6;
    const x1 = BODY_LENGTH - 0.4;
    let minH = Infinity;
    for (let i = 0; i <= 20; i++) minH = Math.min(minH, shape.profile(x0 + ((x1 - x0) * i) / 20));
    const dh = minH * 0.9 * I;
    const decalMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, depthWrite: false });
    const decalGeo = new THREE.PlaneGeometry((x1 - x0) * I, dh);
    for (const side of [1, -1]) {
      const m = new THREE.Mesh(decalGeo, decalMat);
      m.position.set(toLocalX((x0 + x1) / 2), (BODY_BOTTOM + minH * 0.05) * I + dh / 2, side * ((BODY_WIDTH / 2) * I + 0.0002));
      // Keep the nose end of the art at the nose on both sides.
      if (side < 0) m.rotation.y = Math.PI;
      else m.scale.x = -1;
      group.add(m);
    }
    disposables.push(decalTex, decalMat, decalGeo);
  }

}

export function buildCarMesh(d: CarDesign): CarMesh {
  const group = new THREE.Group();
  const shape = bodyOf(d);
  const disposables: { dispose(): void }[] = [];

  const bodyMats: THREE.MeshStandardMaterial[] = [];
  let body: THREE.Mesh;
  if (isLabCar(d)) {
    body = buildLabBody(d, bodyMats, disposables);
  } else {
    // Body: side profile extruded across the width.
    const outline = new THREE.Shape();
    const n = 60;
    outline.moveTo(toLocalX(0), BODY_BOTTOM * I);
    outline.lineTo(toLocalX(BODY_LENGTH), BODY_BOTTOM * I);
    for (let i = n; i >= 0; i--) {
      const x = (i / n) * BODY_LENGTH;
      outline.lineTo(toLocalX(x), (BODY_BOTTOM + shape.profile(x)) * I);
    }
    outline.closePath();
    const bevel = 0.04 * I;
    const bodyGeo = new THREE.ExtrudeGeometry(outline, {
      depth: BODY_WIDTH * I - 2 * bevel,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 4,
    });
    bodyGeo.translate(0, 0, -(BODY_WIDTH * I) / 2 + bevel);
    // Map UVs along the car's length so the stripe texture runs nose to tail.
    const pos = bodyGeo.attributes.position;
    const uv = bodyGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (FRONT_AXLE_X * I - pos.getX(i)) / (BODY_LENGTH * I), (pos.getZ(i) / (BODY_WIDTH * I)) + 0.5);
    }
    const stripe = stripeTexture(d.color, d.accent);
    const bodyMat = new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.35, metalness: 0.1 });
    body = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMats.push(bodyMat);
    body.castShadow = true;
    disposables.push(bodyGeo, bodyMat, stripe);
  }
  group.add(body);

  const n = 60;
  if (shape.fin) {
    const finShape = new THREE.Shape();
    let started = false;
    const pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * BODY_LENGTH;
      const f = shape.fin(x);
      if (f > 0.01) pts.push([x, BODY_BOTTOM + shape.profile(x) + f]);
    }
    if (pts.length > 1) {
      const first = pts[0][0];
      const last = pts[pts.length - 1][0];
      finShape.moveTo(toLocalX(first), (BODY_BOTTOM + shape.profile(first) - 0.05) * I);
      for (const [x, y] of pts) {
        finShape.lineTo(toLocalX(x), y * I);
        started = true;
      }
      finShape.lineTo(toLocalX(last), (BODY_BOTTOM + shape.profile(last) - 0.05) * I);
      finShape.closePath();
    }
    if (started) {
      const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.12 * I, bevelEnabled: false });
      finGeo.translate(0, 0, -0.06 * I);
      const finMat = new THREE.MeshStandardMaterial({ color: d.accent, roughness: 0.4 });
      const fin = new THREE.Mesh(finGeo, finMat);
      fin.castShadow = true;
      group.add(fin);
      disposables.push(finGeo, finMat);
    }
  }

  if (!isLabCar(d)) addSimpleDecals(d, group, disposables);

  // Weight chips (tungsten), placed where they really sit inside the body.
  const chipGeo = new THREE.CylinderGeometry(0.3 * I, 0.3 * I, CHIP_H * I * 0.92, 20);
  const chipMat = new THREE.MeshStandardMaterial({ color: '#8a8f98', metalness: 0.85, roughness: 0.3 });
  disposables.push(chipGeo, chipMat);
  const chips: THREE.Mesh[] = [];
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    for (let k = 0; k < d.weights[slot]; k++) {
      const chip = new THREE.Mesh(chipGeo, chipMat);
      chip.position.set(toLocalX(slotX(slot)), (BODY_BOTTOM + CHIP_H * (k + 0.5)) * I, 0);
      chip.visible = false;
      group.add(chip);
      chips.push(chip);
    }
  }

  // Center of mass marker (shown in x-ray view).
  const props = carProperties(d);
  const comTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#111';
    g.fillRect(0, 0, 32, 32);
    g.fillRect(32, 32, 32, 32);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const comGeo = new THREE.SphereGeometry(0.22 * I, 24, 16);
  const comMat = new THREE.MeshBasicMaterial({ map: comTex, depthTest: false });
  const com = new THREE.Mesh(comGeo, comMat);
  com.position.set(toLocalX(props.comX), props.comZ * I, 0);
  com.renderOrder = 10;
  com.visible = false;
  group.add(com);
  disposables.push(comGeo, comMat, comTex);

  // Wheels and axles.
  const tireGeo = new THREE.CylinderGeometry(WHEEL_RADIUS * I, WHEEL_RADIUS * I, WHEEL_WIDTH * I, 32);
  tireGeo.rotateX(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1b1b1f', roughness: 0.6 });
  const hubGeo = new THREE.CylinderGeometry(0.3 * I, 0.3 * I, WHEEL_WIDTH * I * 1.02, 6);
  hubGeo.rotateX(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({ color: '#d9d9de', metalness: 0.6, roughness: 0.3 });
  disposables.push(tireGeo, tireMat, hubGeo, hubMat);
  const wheels: THREE.Mesh[] = [];
  const axleXs = [toLocalX(FRONT_AXLE_X), toLocalX(REAR_AXLE_X)];
  axleXs.forEach((ax, ai) => {
    for (const side of [1, -1]) {
      const w = new THREE.Mesh(tireGeo, tireMat);
      const raised = d.raisedWheel && ai === 0 && side === 1;
      w.position.set(ax, WHEEL_RADIUS * I + (raised ? 0.06 * I : 0), side * WHEEL_Z);
      w.castShadow = true;
      w.add(new THREE.Mesh(hubGeo, hubMat));
      group.add(w);
      wheels.push(w);
    }
  });

  return {
    group,
    body,
    wheels,
    setXray(on: boolean) {
      for (const m of bodyMats) {
        m.transparent = on;
        m.opacity = on ? 0.28 : 1;
        m.depthWrite = !on;
        m.needsUpdate = true;
      }
      chips.forEach((c) => (c.visible = on));
      com.visible = on;
    },
    roll(distance: number) {
      const angle = distance / (WHEEL_RADIUS * I);
      wheels.forEach((w) => (w.rotation.z = -angle));
    },
    dispose() {
      disposables.forEach((x) => x.dispose());
    },
  };
}
