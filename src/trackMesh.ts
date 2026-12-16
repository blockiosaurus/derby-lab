import * as THREE from 'three';
import { Track } from './track';
import { PACK_NAME } from './pack';

const TRACK_THICK = 0.02;
const RAIL_W = 0.016;
const RAIL_H = 0.007;
const RUNOUT = 2.5;

/** Sweep an axis-aligned rectangle (in the track's cross-section) along the track. */
function sweep(
  track: Track,
  s0: number,
  s1: number,
  z0: number,
  z1: number,
  yBottom: number,
  yTop: number,
  steps: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];
  // Corners of the cross-section, counter-clockwise when looking down +x.
  const corners: [number, number][] = [
    [z0, yBottom],
    [z0, yTop],
    [z1, yTop],
    [z1, yBottom],
  ];
  for (let i = 0; i <= steps; i++) {
    const s = s0 + ((s1 - s0) * i) / steps;
    const p = track.at(s);
    const nx = Math.sin(p.angle); // track normal (pointing up and slightly forward on the slope)
    const ny = Math.cos(p.angle);
    for (const [z, h] of corners) {
      positions.push(p.x + nx * h, p.y + ny * h, z);
      uvs.push(s, z);
    }
  }
  // Each face uses its own copy of vertices so normals stay sharp.
  const faces: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
  ];
  const finalPos: number[] = [];
  const finalUv: number[] = [];
  for (const [a, b] of faces) {
    const base = finalPos.length / 3;
    for (let i = 0; i <= steps; i++) {
      for (const c of [a, b]) {
        const k = (i * 4 + c) * 3;
        finalPos.push(positions[k], positions[k + 1], positions[k + 2]);
        const u = (i * 4 + c) * 2;
        finalUv.push(uvs[u], uvs[u + 1]);
      }
    }
    for (let i = 0; i < steps; i++) {
      const r0 = base + i * 2;
      const r1 = base + (i + 1) * 2;
      indices.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(finalPos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(finalUv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function checkerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 4; x++) {
      g.fillStyle = (x + y) % 2 ? '#111' : '#fff';
      g.fillRect(x * 16, y * 16, 16, 16);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bannerTexture(text: string, from = '#ffbe0b', to = '#fb5607'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, from);
  grad.addColorStop(1, to);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 96);
  g.fillStyle = '#fff';
  let size = 64;
  g.font = `bold ${size}px system-ui, sans-serif`;
  while (size > 30 && g.measureText(text).width > 480) g.font = `bold ${(size -= 2)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface TrackMesh {
  group: THREE.Group;
  gate: THREE.Object3D;
}

export function buildTrackMesh(track: Track): TrackMesh {
  const group = new THREE.Group();
  const lanes = track.spec.lanes;
  const half = (lanes * track.spec.laneSpacing) / 2 + 0.02;
  const s0 = -track.backExtension;
  const s1 = track.finishS + RUNOUT;
  const steps = 260;

  const boardMat = new THREE.MeshStandardMaterial({ color: '#c9ccd3', metalness: 0.55, roughness: 0.35 });
  const board = new THREE.Mesh(sweep(track, s0, s1, -half, half, -TRACK_THICK, 0, steps), boardMat);
  board.receiveShadow = true;
  group.add(board);

  const railMat = new THREE.MeshStandardMaterial({ color: '#f1f1f4', roughness: 0.5 });
  const laneColors = ['#e63946', '#2a9d8f', '#ffb703', '#3a86ff', '#8338ec', '#fb5607'];
  for (let l = 0; l < lanes; l++) {
    const z = track.laneOffset(l);
    const rail = new THREE.Mesh(sweep(track, s0, s1, z - RAIL_W / 2, z + RAIL_W / 2, 0, RAIL_H, steps), railMat);
    rail.castShadow = true;
    group.add(rail);
    // Lane color stripe near each lane's outer edge, and lane numbers at the start.
    const stripeMat = new THREE.MeshBasicMaterial({ color: laneColors[l % laneColors.length] });
    const sz = z - track.spec.laneSpacing / 2 + 0.004;
    group.add(new THREE.Mesh(sweep(track, s0, s1, sz, sz + 0.004, 0, 0.0006, steps), stripeMat));
  }
  // Side walls.
  const wallMat = new THREE.MeshStandardMaterial({ color: '#4361ee', roughness: 0.6 });
  for (const side of [-1, 1]) {
    const z0 = side * half;
    const z1 = side * (half + 0.01);
    group.add(new THREE.Mesh(sweep(track, s0, s1, Math.min(z0, z1), Math.max(z0, z1), -TRACK_THICK, 0.012, steps), wallMat));
  }

  // Finish line.
  const checker = checkerTexture();
  const finishMat = new THREE.MeshBasicMaterial({ map: checker });
  const finish = new THREE.Mesh(sweep(track, track.finishS - 0.06, track.finishS, -half, half, 0, 0.0008, 4), finishMat);
  group.add(finish);

  // Finish banner arch.
  const fp = track.at(track.finishS);
  const postMat = new THREE.MeshStandardMaterial({ color: '#22223b', roughness: 0.5 });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.55, 0.04), postMat);
    post.position.set(fp.x, fp.y + 0.27, side * (half + 0.06));
    post.castShadow = true;
    group.add(post);
  }
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * half + 0.16, 0.16),
    new THREE.MeshBasicMaterial({ map: bannerTexture('FINISH'), side: THREE.DoubleSide }),
  );
  banner.position.set(fp.x, fp.y + 0.5, 0);
  banner.rotation.y = -Math.PI / 2;
  group.add(banner);

  // Start banner.
  const sp = track.at(-0.2);
  const startBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * half + 0.16, 0.13),
    new THREE.MeshBasicMaterial({ map: bannerTexture('DERBY LAB'), side: THREE.DoubleSide }),
  );
  startBanner.position.set(sp.x, sp.y + 0.38, 0);
  startBanner.rotation.y = Math.PI / 2; // faces down the track, toward the crowd
  group.add(startBanner);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.03), postMat);
    post.position.set(sp.x, sp.y + 0.19, side * (half + 0.05));
    group.add(post);
  }

  // Cheering banners for our home pack along the far side of the track, where the race cameras can see them.
  const packTex = bannerTexture(`★ GO ${PACK_NAME.toUpperCase()}! ★`, '#1d3c8f', '#3a86ff');
  const packMat = new THREE.MeshBasicMaterial({ map: packTex, side: THREE.DoubleSide });
  const packGeo = new THREE.PlaneGeometry(0.75, 0.14);
  const bz = -(half + 0.14);
  for (const s of [track.finishS * 0.45, track.finishS - 1.35]) {
    const p = track.at(s);
    const sign = new THREE.Mesh(packGeo, packMat);
    sign.position.set(p.x, p.y + 0.09, bz);
    sign.rotation.z = -p.angle;
    group.add(sign);
    for (const dx of [-0.36, 0.36]) {
      const q = track.at(s + dx);
      const h = q.y + 0.04;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.02, h, 0.02), postMat);
      post.position.set(q.x, h / 2, bz - 0.012);
      group.add(post);
    }
  }

  // Start gate: a bar with a pin in each lane that drops when the race starts.
  const gate = new THREE.Group();
  const gp = track.at(0.05);
  const pinMat = new THREE.MeshStandardMaterial({ color: '#ffb703', metalness: 0.4, roughness: 0.4 });
  for (let l = 0; l < lanes; l++) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 10), pinMat);
    pin.position.set(0, 0.02, track.laneOffset(l) + 0.025);
    gate.add(pin);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 2 * half), pinMat);
  bar.position.set(0, -0.02, 0);
  gate.add(bar);
  gate.position.set(gp.x + 0.006, gp.y, 0);
  gate.rotation.z = -track.theta;
  group.add(gate);

  // Legs down to the floor.
  const legMat = new THREE.MeshStandardMaterial({ color: '#6c757d', metalness: 0.5, roughness: 0.5 });
  for (let s = 0.2; s < s1; s += 1.2) {
    const p = track.at(s);
    const h = p.y - TRACK_THICK;
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.025, h, 0.025), legMat);
      leg.position.set(p.x, h / 2, side * (half - 0.03));
      leg.castShadow = true;
      group.add(leg);
    }
  }
  return { group, gate };
}
