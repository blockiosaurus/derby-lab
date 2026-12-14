import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CarDesign,
  defaultDesign,
  carProperties,
  SHAPES,
  ShapeId,
  AXLE_PREPS,
  WHEEL_PREPS,
  ALIGNMENTS,
  AxlePrep,
  WheelPrep,
  Alignment,
  SLOT_COUNT,
  slotCapacity,
  BODY_LENGTH,
  FRONT_AXLE_X,
  IN_TO_M,
} from './car';
import { buildCarMesh, CarMesh } from './carMesh';
import { Track } from './track';
import { buildTrackMesh, TrackMesh } from './trackMesh';
import { simulate, noseAt, RaceTrace } from './physics';
import { checkRules, LOCAL_RULES, LocalRuleId, MAX_WEIGHT_OZ } from './rules';
import { rivals, fillWeight, REAR_FIRST } from './rivals';
import { topTips } from './tips';
import { loadDesign, saveDesign, loadRules, saveRules, loadExpert, saveExpert } from './storage';

// ---------- State ----------
let design: CarDesign = loadDesign() ?? defaultDesign();
const rules: Set<LocalRuleId> = loadRules();
let expert = loadExpert();
type TabId = 'shape' | 'weight' | 'paint' | 'tune' | 'rules';
let tab: TabId = 'shape';
let xray = false;

const track = new Track();
const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const app = $('#app');

// ---------- Renderer ----------
const canvas = $<HTMLCanvasElement>('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 200);

function addLights(scene: THREE.Scene, target: THREE.Vector3, span: number) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#b7a99a', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(target.x - span * 0.3, target.y + span, target.z + span * 0.6);
  sun.target.position.copy(target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const c = sun.shadow.camera;
  c.left = -span;
  c.right = span;
  c.top = span;
  c.bottom = -span;
  c.near = 0.01;
  c.far = span * 4;
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  return sun;
}

// ---------- Garage scene ----------
const garage = new THREE.Scene();
const carCenter = new THREE.Vector3((FRONT_AXLE_X - BODY_LENGTH / 2) * IN_TO_M, 0.02, 0);
addLights(garage, carCenter, 0.4);
const stage = new THREE.Mesh(
  new THREE.CylinderGeometry(0.17, 0.18, 0.012, 64),
  new THREE.MeshStandardMaterial({ color: '#f8f9fa', roughness: 0.6 }),
);
stage.position.set(carCenter.x, -0.006, 0);
stage.receiveShadow = true;
garage.add(stage);
const stageRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.175, 0.003, 8, 96),
  new THREE.MeshStandardMaterial({ color: '#fb5607' }),
);
stageRing.rotation.x = Math.PI / 2;
stageRing.position.set(carCenter.x, 0, 0);
garage.add(stageRing);

let garageCar: CarMesh | null = null;
const controls = new OrbitControls(camera, canvas);
controls.enablePan = false;
controls.enableDamping = true;
controls.minDistance = 0.14;
controls.maxDistance = 0.6;
controls.maxPolarAngle = Math.PI * 0.49;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.2;
controls.target.copy(carCenter);
controls.addEventListener('start', () => (controls.autoRotate = false));

function resetGarageCamera() {
  camera.position.set(carCenter.x + 0.2, 0.17, 0.34);
  controls.target.copy(carCenter);
  controls.update();
}

function rebuildGarageCar() {
  if (garageCar) {
    garage.remove(garageCar.group);
    garageCar.dispose();
  }
  garageCar = buildCarMesh(design);
  garageCar.setXray(xray);
  garage.add(garageCar.group);
}

// ---------- Race scene ----------
const raceScene = new THREE.Scene();
raceScene.fog = new THREE.Fog('#e9f5ff', 8, 30);
let trackMesh: TrackMesh;
{
  trackMesh = buildTrackMesh(track);
  raceScene.add(trackMesh.group);
  const floorTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#c89f72' : '#bf9466';
      g.fillRect(0, i * 32, 256, 32);
      g.fillStyle = 'rgba(0,0,0,0.06)';
      g.fillRect(0, i * 32, 256, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(30, 30);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(8, 0, 0);
  floor.receiveShadow = true;
  raceScene.add(floor);
  // Gym lines and some bleachers for atmosphere.
  const lineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const z of [-3, 3]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(30, 0.06), lineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(7, 0.002, z);
    raceScene.add(line);
  }
  const benchMat = new THREE.MeshStandardMaterial({ color: '#6d6875', roughness: 0.7 });
  for (let row = 0; row < 4; row++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 0.6), benchMat);
    b.position.set(7, 0.18 + row * 0.35, -4.5 - row * 0.6);
    b.castShadow = true;
    raceScene.add(b);
  }
  addLights(raceScene, new THREE.Vector3(6, 0.5, 0), 9);
}

interface Racer {
  design: CarDesign;
  mesh: CarMesh;
  lane: number;
  trace: RaceTrace;
  isPlayer: boolean;
}
let racers: Racer[] = [];
let raceClock = 0;
let raceSpeed = 1;
let racePhase: 'idle' | 'countdown' | 'running' | 'done' | 'replay' = 'idle';
let countdownLeft = 0;
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();

const frontOffset = FRONT_AXLE_X * IN_TO_M;
const wheelbase = 4.375 * IN_TO_M;

function placeCar(r: Racer, nose: number) {
  const sF = nose - frontOffset;
  const pf = track.at(sF);
  const pr = track.at(sF - wheelbase);
  r.mesh.group.position.set(pf.x, pf.y, track.laneOffset(r.lane));
  r.mesh.group.rotation.z = Math.atan2(pf.y - pr.y, pf.x - pr.x);
  r.mesh.roll(nose);
}

function carWorldPos(r: Racer, out: THREE.Vector3) {
  return out.copy(r.mesh.group.position);
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function setupRace() {
  for (const r of racers) {
    raceScene.remove(r.mesh.group);
    r.mesh.dispose();
  }
  const field = [design, ...rivals()];
  const lanes = shuffle([0, 1, 2, 3]);
  racers = field.map((d, i) => {
    const mesh = buildCarMesh(d);
    raceScene.add(mesh.group);
    const luck = 1 + (Math.random() - 0.5) * 0.04;
    return { design: d, mesh, lane: lanes[i], trace: simulate(d, track, { luck }), isPlayer: i === 0 };
  });
  racers.forEach((r) => placeCar(r, 0.05));
}

function startCountdown() {
  racePhase = 'countdown';
  countdownLeft = 3.2;
  raceClock = 0;
  raceSpeed = 1;
  trackMesh.gate.rotation.z = -track.theta;
  trackMesh.gate.position.y = track.at(0.05).y;
  const p = carWorldPos(racers[0], new THREE.Vector3());
  const front = track.at(0.75);
  camPos.set(front.x, front.y + 0.32, 0.22);
  camLook.set(p.x - 0.05, p.y, 0);
  renderBoard();
}

function playerRacer() {
  return racers.find((r) => r.isPlayer)!;
}

function updateRaceCamera(dt: number) {
  const me = playerRacer();
  const p = carWorldPos(me, new THREE.Vector3());
  const nose = noseAt(me.trace, raceClock).s;
  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  if (racePhase === 'replay') {
    desiredPos.set(p.x - 0.05, p.y + 0.1, track.laneOffset(me.lane) + 0.45);
    desiredLook.set(p.x + 0.05, p.y + 0.02, track.laneOffset(me.lane));
  } else if (racePhase === 'countdown') {
    desiredPos.copy(camPos);
    desiredLook.copy(camLook);
  } else if (nose > track.finishS - 2.2) {
    const f = track.at(track.finishS);
    desiredPos.set(f.x + 0.5, f.y + 0.28, 0.75);
    desiredLook.set(f.x - 0.4, f.y, 0);
  } else {
    // Chase from behind and above, measured along the track so the camera never dips under it.
    const behind = track.at(nose - 0.5);
    const ahead = track.at(nose + 0.35);
    desiredPos.set(behind.x, behind.y + 0.19, track.laneOffset(me.lane) * 0.5 + 0.32);
    desiredLook.set(ahead.x, ahead.y + 0.02, track.laneOffset(me.lane) * 0.6);
  }
  const k = 1 - Math.exp(-dt * (racePhase === 'replay' ? 10 : 6));
  camPos.lerp(desiredPos, k);
  camLook.lerp(desiredLook, k);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

// ---------- HUD ----------
const hud = $('#hud');
const countdownEl = $('#countdown');
const timerEl = $('#timer');
const speedoEl = $('#speedo');
const boardEl = $('#board');

function mph(ms: number) {
  return ms * 2.23694;
}

function renderBoard() {
  const sorted = [...racers].sort((a, b) => {
    const fa = a.trace.finishTime <= raceClock ? a.trace.finishTime : Infinity;
    const fb = b.trace.finishTime <= raceClock ? b.trace.finishTime : Infinity;
    if (fa !== fb) return fa - fb;
    return noseAt(b.trace, raceClock).s - noseAt(a.trace, raceClock).s;
  });
  boardEl.innerHTML = sorted
    .map((r, i) => {
      const done = r.trace.finishTime <= raceClock;
      const name = r.isPlayer ? design.carName || 'You' : r.design.carName;
      return `<li class="${r.isPlayer ? 'me' : ''}"><span class="place">${i + 1}</span><span class="dot" style="background:${r.design.color}"></span>${esc(name)}<span class="t">${done ? r.trace.finishTime.toFixed(3) : ''}</span></li>`;
    })
    .join('');
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

let lastBoardUpdate = 0;
function updateHud() {
  if (racePhase === 'countdown') {
    const n = Math.ceil(countdownLeft - 0.2);
    const text = n > 0 ? String(n) : 'GO!';
    if (countdownEl.textContent !== text) {
      countdownEl.textContent = text;
      countdownEl.classList.remove('pop');
      void countdownEl.offsetWidth;
      countdownEl.classList.add('pop');
    }
    return;
  }
  if (racePhase === 'running' && raceClock > 0.6) countdownEl.textContent = '';
  const me = playerRacer();
  const t = Math.min(raceClock, Math.max(...racers.map((r) => r.trace.finishTime)));
  timerEl.textContent = `${t.toFixed(3)} s`;
  const v = me.trace.finishTime <= raceClock ? 0 : noseAt(me.trace, raceClock).v;
  speedoEl.innerHTML = v > 0 ? `<b>${mph(v).toFixed(1)} mph</b><br>Like ${Math.round(mph(v) * 24)} mph in a real car!` : '';
  if (performance.now() - lastBoardUpdate > 120) {
    renderBoard();
    lastBoardUpdate = performance.now();
  }
}

// ---------- Results ----------
const resultsEl = $('#results');
const medals = ['🥇', '🥈', '🥉', '4th'];

function showResults() {
  const order = [...racers].sort((a, b) => a.trace.finishTime - b.trace.finishTime);
  const me = playerRacer();
  const place = order.indexOf(me);
  const headline = ['You won!', 'Second place!', 'Third place!', 'Fourth place'][place];
  const sub =
    place === 0
      ? 'Your car was the fastest on the track.'
      : `${(me.trace.finishTime - order[0].trace.finishTime).toFixed(3)} s behind ${esc(order[0].design.carName)}.`;
  const tips = topTips(design, track, rules, expert);
  const p = carProperties(design);
  resultsEl.innerHTML = `
    <div class="card">
      <h2>${headline}</h2>
      <p class="sub">${sub}</p>
      <table class="podium">${order
        .map(
          (r, i) =>
            `<tr class="${r.isPlayer ? 'me' : ''}"><td class="place">${medals[i]}</td><td><b>${esc(
              r.isPlayer ? design.carName || 'Your car' : r.design.carName,
            )}</b><br><small>${esc(r.isPlayer ? design.driverName || 'You' : r.design.driverName)} · Lane ${r.lane + 1}</small></td><td class="time">${r.trace.finishTime.toFixed(3)} s</td></tr>`,
        )
        .join('')}</table>
      <div class="stats">
        <div class="stat"><b>${mph(me.trace.topSpeed).toFixed(1)} mph</b><span>Top speed (like ${Math.round(mph(me.trace.topSpeed) * 24)} mph in a real car)</span></div>
        <div class="stat"><b>${p.massOz.toFixed(2)} oz</b><span>Car weight</span></div>
      </div>
      <div class="tips">
        <h3>${tips.length ? 'Ideas to go faster' : 'Your car is super tuned!'}</h3>
        ${tips
          .map(
            (t) =>
              `<div class="tip"><span class="save">${t.saves >= 0.01 ? '−' + t.saves.toFixed(2) : '−' + t.saves.toFixed(3)} s</span><b>${t.title}</b><span>${t.why}</span></div>`,
          )
          .join('')}
      </div>
      <div class="actions">
        <button class="btn" data-act="replay">🎬 Slow-mo replay</button>
        <button class="btn btn-alt" data-act="again">Race again</button>
        <button class="btn btn-go" data-act="garage">Back to garage</button>
      </div>
    </div>`;
  resultsEl.hidden = false;
}

resultsEl.addEventListener('click', (e) => {
  const act = (e.target as HTMLElement).closest('button')?.dataset.act;
  if (!act) return;
  resultsEl.hidden = true;
  if (act === 'replay') {
    racePhase = 'replay';
    raceClock = 0;
    raceSpeed = 0.2;
    trackMesh.gate.position.y = track.at(0.05).y - 0.05;
    countdownEl.textContent = '';
  } else if (act === 'again') {
    setupRace();
    startCountdown();
  } else {
    enterGarage();
  }
});

$('#skipBtn').addEventListener('click', () => {
  if (racePhase === 'replay' || racePhase === 'running') {
    raceClock = Math.max(...racers.map((r) => r.trace.finishTime)) + 0.01;
    racers.forEach((r) => placeCar(r, noseAt(r.trace, raceClock).s));
    racePhase = 'done';
    renderBoard();
    showResults();
  } else if (racePhase === 'countdown') {
    countdownLeft = 0;
  }
});

// ---------- Mode switching ----------
let mode: 'garage' | 'race' = 'garage';

function enterGarage() {
  mode = 'garage';
  racePhase = 'idle';
  app.className = 'mode-garage';
  hud.hidden = true;
  resultsEl.hidden = true;
  controls.enabled = true;
  camera.fov = 38;
  camera.near = 0.01;
  camera.updateProjectionMatrix();
  resetGarageCamera();
  resize();
}

function enterRace() {
  mode = 'race';
  app.className = 'mode-race';
  hud.hidden = false;
  controls.enabled = false;
  camera.fov = 50;
  resize();
  setupRace();
  startCountdown();
}

$('#raceBtn').addEventListener('click', () => {
  const failing = checkRules(design, rules).filter((c) => !c.ok);
  if (failing.length) {
    tab = failing.some((c) => c.label.startsWith('Weight')) ? 'weight' : 'rules';
    renderPanel();
    return;
  }
  enterRace();
});

// ---------- Panel ----------
const TABS: { id: TabId; label: string; ico: string }[] = [
  { id: 'shape', label: 'Shape', ico: '🚗' },
  { id: 'weight', label: 'Weight', ico: '⚖️' },
  { id: 'paint', label: 'Paint', ico: '🎨' },
  { id: 'tune', label: 'Tune', ico: '🔧' },
  { id: 'rules', label: 'Rules', ico: '📋' },
];

const tabsEl = $('#tabs');
const bodyEl = $('#tabBody');
const meterEl = $('#weightMeter');
const raceBtn = $<HTMLButtonElement>('#raceBtn');
const xrayEl = $('#xrayToggle');

const COLORS = ['#e63946', '#fb5607', '#ffbe0b', '#2a9d8f', '#3a86ff', '#8338ec', '#ff006e', '#22223b', '#ffffff', '#6c757d'];

function shapeIcon(id: ShapeId): string {
  const s = SHAPES[id];
  const pts: string[] = [];
  const W = 100;
  const H = 40;
  const sc = W / BODY_LENGTH;
  pts.push(`0,${H}`);
  for (let i = 0; i <= 30; i++) {
    const x = (i / 30) * BODY_LENGTH;
    const h = s.profile(x) + (s.fin ? s.fin(x) : 0);
    pts.push(`${x * sc},${H - h * sc}`);
  }
  pts.push(`${W},${H}`);
  return `<svg viewBox="-2 0 104 46" aria-hidden="true"><polygon points="${pts.join(' ')}" fill="${design.color}" stroke="#22223b" stroke-width="1.5"/><circle cx="${FRONT_AXLE_X * sc}" cy="${H}" r="5" fill="#222"/><circle cx="${(FRONT_AXLE_X + 4.375) * sc}" cy="${H}" r="5" fill="#222"/></svg>`;
}

function choice(group: string, value: string, label: string, pressed: boolean, sub = '', disabled = false) {
  return `<button class="choice" data-group="${group}" data-value="${value}" aria-pressed="${pressed}" ${disabled ? 'disabled' : ''}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`;
}

function toggle(id: string, title: string, sub: string, on: boolean, disabled = false) {
  return `<div class="toggle"><div class="txt"><b>${title}</b><span>${sub}</span></div><button class="switch" role="switch" data-toggle="${id}" aria-checked="${on}" aria-label="${title}" ${disabled ? 'disabled' : ''}></button></div>`;
}

function renderPanel() {
  const checks = checkRules(design, rules);
  const failing = checks.filter((c) => !c.ok);
  const overweight = failing.some((c) => c.label.startsWith('Weight'));
  tabsEl.innerHTML = TABS.map(
    (t) =>
      `<button class="tab ${(t.id === 'rules' && failing.length && !overweight) || (t.id === 'weight' && overweight) ? 'bad' : ''}" role="tab" data-tab="${t.id}" aria-selected="${t.id === tab}"><span class="ico">${t.ico}</span>${t.label}</button>`,
  ).join('');

  const p = carProperties(design);
  let html = '';
  if (tab === 'shape') {
    html = `<h3>Pick a body shape</h3><p class="hint">Every car starts as the same 7 inch block of wood. How will you cut yours?</p>
      <div class="choices">${(Object.keys(SHAPES) as ShapeId[])
        .map((id) => `<button class="choice shape-card" data-group="shape" data-value="${id}" aria-pressed="${design.shape === id}">${shapeIcon(id)}${SHAPES[id].label}</button>`)
        .join('')}</div>
      <p class="hint" style="margin-top:12px">${SHAPES[design.shape].blurb}</p>
      <p class="hint">Wood left: ${(p.woodG / 28.3495).toFixed(2)} oz</p>`;
  } else if (tab === 'weight') {
    const slots = Array.from({ length: SLOT_COUNT }, (_, s) => {
      const cap = slotCapacity(design.shape, s);
      const n = design.weights[s];
      const chips = Array.from({ length: cap }, (_, k) => `<div class="chip ${k < n ? '' : 'empty'}"></div>`).join('');
      return `<div class="slot"><button class="add" data-slot="${s}" data-d="1" aria-label="Add weight to spot ${s + 1}" ${n >= cap ? 'disabled' : ''}>+</button><div class="stack">${chips}</div><button data-slot="${s}" data-d="-1" aria-label="Remove weight from spot ${s + 1}" ${n <= 0 ? 'disabled' : ''}>−</button><span class="slot-label">${s + 1}</span></div>`;
    }).join('');
    const balancePct = (p.comX / BODY_LENGTH) * 100;
    html = `<h3>Add weights</h3><p class="hint">Each weight is 1/4 oz. Get close to 5 oz without going over!</p>
      <div class="slots">${slots}</div>
      <div class="ends"><span>◀ Nose</span><span>Tail ▶</span></div>
      <div class="balance"><b>Balance point</b>
        <div class="balance-bar"><div class="balance-dot" style="left:${balancePct}%"></div></div>
        ${p.comX.toFixed(2)} in from the nose. ${p.comX > 4.5 ? 'Nice! Weight toward the tail helps your car go faster.' : 'Try moving weight toward the tail.'}</div>
      <div class="actions"><button class="btn btn-small" data-act="autofill">Fill to 5 oz</button><button class="btn btn-small" data-act="clear">Remove all</button></div>`;
  } else if (tab === 'paint') {
    html = `<div class="field">Racer name<input data-field="driverName" maxlength="16" value="${esc(design.driverName)}" placeholder="Your name"></div>
      <div class="field">Car name<input data-field="carName" maxlength="18" value="${esc(design.carName)}" placeholder="Name your car"></div>
      <p class="hint">Names are saved only on this device.</p>
      <h3>Body color</h3><div class="swatches">${COLORS.map((c) => `<button class="swatch" style="background:${c}" data-color="color" data-value="${c}" aria-pressed="${design.color === c}" aria-label="color ${c}"></button>`).join('')}</div>
      <h3>Stripe color</h3><div class="swatches">${COLORS.map((c) => `<button class="swatch" style="background:${c}" data-color="accent" data-value="${c}" aria-pressed="${design.accent === c}" aria-label="stripe ${c}"></button>`).join('')}</div>
      <h3>Car number</h3><div class="stepper"><button data-num="-1" aria-label="Lower number">−</button><output>${design.number}</output><button data-num="1" aria-label="Higher number">+</button></div>`;
  } else if (tab === 'tune') {
    html = `<h3>Axles</h3><p class="hint">The nails your wheels spin on. Smoother means less friction.</p>
      <div class="choices">${(Object.keys(AXLE_PREPS) as AxlePrep[]).map((a) => choice('axlePrep', a, AXLE_PREPS[a].label, design.axlePrep === a)).join('')}</div>
      ${toggle('graphite', 'Graphite', 'A slippery black powder for the axles.', design.graphite)}
      ${toggle('expert', 'Expert tuning', 'Wheels and alignment, for older racers.', expert)}
      ${
        expert
          ? `<h3>Wheels</h3><div class="choices">${(Object.keys(WHEEL_PREPS) as WheelPrep[])
              .map((w) => choice('wheelPrep', w, WHEEL_PREPS[w].label, design.wheelPrep === w, '', w === 'lightened' && rules.has('stockWheels')))
              .join('')}</div>
            <h3>Alignment</h3><div class="choices">${(Object.keys(ALIGNMENTS) as Alignment[])
              .map((a) => choice('alignment', a, ALIGNMENTS[a].label, design.alignment === a, a === 'railRider' ? 'steers gently into the rail' : ''))
              .join('')}</div>
            ${toggle('raisedWheel', 'Raise one front wheel', rules.has('fourWheels') ? 'Not allowed by your pack rules.' : 'Ride on three wheels.', design.raisedWheel, rules.has('fourWheels') && !design.raisedWheel)}`
          : ''
      }`;
  } else {
    html = `<h3>Official rules</h3>${checks
      .slice(0, 3)
      .map((c) => `<div class="check ${c.ok ? 'ok' : 'no'}"><span class="mark">${c.ok ? '✓' : '✗'}</span><div><b>${c.label}</b><span>${c.detail}</span></div></div>`)
      .join('')}
      <h3>Pack rules</h3><p class="hint">Some packs add their own rules. Turn on the ones yours uses.</p>
      ${LOCAL_RULES.map((r) => {
        const c = checks.find((x) => x.label === r.label);
        const bad = c && !c.ok;
        return toggle('rule:' + r.id, (bad ? '✗ ' : '') + r.label, bad ? c!.detail : r.explain, rules.has(r.id));
      }).join('')}`;
  }
  bodyEl.innerHTML = html;

  // Weight meter + race button.
  const over = p.massOz > MAX_WEIGHT_OZ + 1e-6;
  meterEl.classList.toggle('over', over);
  $('.meter-fill').style.width = `${Math.min(100, (p.massOz / MAX_WEIGHT_OZ) * 100)}%`;
  $('.meter-text').textContent = `${p.massOz.toFixed(2)} / 5.00 oz`;
  raceBtn.textContent = failing.length ? 'Fix rules' : 'Race!';

  xrayEl.innerHTML = `<button class="btn btn-small" data-act="xray">${xray ? '🙈 Hide inside' : '🔍 See inside'}</button>`;
}

function update(change: Partial<CarDesign>) {
  design = { ...design, ...change };
  saveDesign(design);
  rebuildGarageCar();
  renderPanel();
}

function setXray(on: boolean) {
  xray = on;
  garageCar?.setXray(on);
  renderPanel();
}

tabsEl.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]');
  if (!t) return;
  tab = t.dataset.tab as TabId;
  if (tab === 'weight' && !xray) setXray(true);
  else if (tab !== 'weight' && xray) setXray(false);
  else renderPanel();
  bodyEl.scrollTop = 0;
});

xrayEl.addEventListener('click', () => setXray(!xray));

bodyEl.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (!el) return;
  const ds = el.dataset;
  if (ds.group) {
    if (ds.group === 'shape') {
      // Keep weights that still fit in the new shape.
      const shape = ds.value as ShapeId;
      const weights = design.weights.map((w, s) => Math.min(w, slotCapacity(shape, s)));
      update({ shape, weights });
    } else {
      update({ [ds.group]: ds.value } as Partial<CarDesign>);
    }
  } else if (ds.slot !== undefined) {
    const s = Number(ds.slot);
    const weights = [...design.weights];
    weights[s] = Math.max(0, Math.min(slotCapacity(design.shape, s), weights[s] + Number(ds.d)));
    update({ weights });
  } else if (ds.color) {
    update({ [ds.color]: ds.value } as Partial<CarDesign>);
  } else if (ds.num) {
    update({ number: Math.max(0, Math.min(99, design.number + Number(ds.num))) });
  } else if (ds.toggle) {
    const id = ds.toggle;
    if (id === 'expert') {
      expert = !expert;
      saveExpert(expert);
      renderPanel();
    } else if (id.startsWith('rule:')) {
      const r = id.slice(5) as LocalRuleId;
      if (rules.has(r)) rules.delete(r);
      else rules.add(r);
      saveRules(rules);
      renderPanel();
    } else {
      update({ [id]: !(design as unknown as Record<string, boolean>)[id] } as Partial<CarDesign>);
    }
  } else if (ds.act === 'autofill') {
    update({ weights: fillWeight(design, REAR_FIRST).weights });
  } else if (ds.act === 'clear') {
    update({ weights: design.weights.map(() => 0) });
  }
});

bodyEl.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  const f = el.dataset.field as 'driverName' | 'carName' | undefined;
  if (!f) return;
  design = { ...design, [f]: el.value };
  saveDesign(design);
});

// ---------- Welcome ----------
function showWelcome() {
  const w = $('#welcome');
  w.innerHTML = `<div class="card">
    <h2>🏁 Welcome to Derby Lab!</h2>
    <p class="sub">Build a derby car, race it, and find out what makes it fast.</p>
    <div class="field">What's your racer name?<input id="wName" maxlength="16" placeholder="Your name"></div>
    <div class="field">Name your car<input id="wCar" maxlength="18" placeholder="Like Thunder Bolt"></div>
    <p class="hint">Names are saved only on this device.</p>
    <div class="actions"><button class="btn btn-go" id="wGo">Let's build!</button></div></div>`;
  w.hidden = false;
  $('#wGo').addEventListener('click', () => {
    design = {
      ...design,
      driverName: ($<HTMLInputElement>('#wName').value || 'Racer').trim(),
      carName: ($<HTMLInputElement>('#wCar').value || 'Speedy').trim(),
    };
    saveDesign(design);
    w.hidden = true;
    renderPanel();
  });
}

// ---------- Loop ----------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  // Shift the garage view so the car is not hidden behind the side panel.
  const panelW = w > 820 || (w > 600 && w > h) ? 400 : 0;
  const panelH = panelW ? 0 : h * 0.5;
  if (mode === 'garage') camera.setViewOffset(w, h, panelW / 2, panelH / 2, w, h);
  else camera.clearViewOffset();
}
window.addEventListener('resize', resize);

const clock = new THREE.Timer();
function frame() {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.05);
  if (mode === 'garage') {
    controls.update();
    renderer.render(garage, camera);
  } else {
    if (racePhase === 'countdown') {
      countdownLeft -= dt;
      if (countdownLeft <= 0) {
        racePhase = 'running';
        raceClock = 0;
      }
    } else if (racePhase === 'running' || racePhase === 'replay') {
      raceClock += dt * raceSpeed;
      // Drop the start gate.
      const g = trackMesh.gate;
      g.position.y = Math.max(track.at(0.05).y - 0.05, g.position.y - dt * 0.6);
      racers.forEach((r) => placeCar(r, noseAt(r.trace, raceClock).s));
      const last = Math.max(...racers.map((r) => r.trace.finishTime));
      if (raceClock > last + 0.8) {
        racePhase = 'done';
        renderBoard();
        showResults();
      }
    }
    updateRaceCamera(dt);
    updateHud();
    renderer.render(raceScene, camera);
  }
  requestAnimationFrame(frame);
}

// ---------- Boot ----------
rebuildGarageCar();
renderPanel();
enterGarage();
resize();
if (!design.driverName) showWelcome();
requestAnimationFrame(frame);
