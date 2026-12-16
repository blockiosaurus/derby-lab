import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CarDesign,
  defaultDesign,
  carProperties,
  SHAPES,
  PresetShape,
  PRESET_IDS,
  bodyOf,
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
  PALETTE,
  LOCKED_COLORS,
  DECALS,
  Decal,
} from './car';
import { buildCarMesh, CarMesh } from './carMesh';
import { Track } from './track';
import { buildTrackMesh, TrackMesh } from './trackMesh';
import { simulate, noseAt, RaceTrace } from './physics';
import { checkRules, LOCAL_RULES, LocalRuleId, MAX_WEIGHT_OZ } from './rules';
import { rivals, fillWeight, REAR_FIRST, proCar } from './rivals';
import { loadStats, bump, earned, UNLOCKS, Unlock } from './progress';
import { topTips, Tip } from './tips';
import { LESSONS, energySlices, Level } from './lessons';
import { unlock, setMuted, isMuted, countBeep, gateClack, startRumble, setRumble, stopRumble, cheer, fanfare, click, say, stopSpeech } from './sound';
import { confetti } from './confetti';
import { loadDesign, saveDesign, loadRules, saveRules, loadLevel, saveLevel, loadMuted, saveMuted, loadSaved, saveSaved, loadCurrentId, saveCurrentId, SavedCar, MAX_SAVED } from './storage';
import { encodeCar, decodeCar } from './share';
import { carIcon, packBadge } from './art';
import { PACK_NAME } from './pack';
import { icon, IconName, shapeIcon as shapeSilhouette } from './icons';
import { openLab, LabTab } from './labUi';
import { isLabCar, normalizeDesign } from './lab';

// ---------- State ----------
let design: CarDesign = loadDesign() ?? defaultDesign();
const rules: Set<LocalRuleId> = loadRules();
let level: Level = loadLevel() ?? 'older';
const firstVisit = loadLevel() === null;
setMuted(loadMuted());
type TabId = 'shape' | 'weight' | 'paint' | 'tune' | 'rules' | 'cars';
let saved: SavedCar[] = loadSaved();
let currentId: string | null = loadCurrentId();
let shareUrl = '';
let confirmDelete: string | null = null;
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
  /** The kid using the app in a quick race or Pro challenge (the camera follows this car). */
  isPlayer: boolean;
  /** Any human-entered car (highlighted on the board). */
  human: boolean;
}

type RaceKind = 'quick' | 'pro' | 'tournament';
let raceKind: RaceKind = 'quick';
interface Entry {
  driver: string;
  design: CarDesign;
  human: boolean;
}
interface Tournament {
  entries: Entry[];
  heat: number;
  totals: number[];
  heats: number[][]; // heats[h][entryIndex] = time
}
let tourney: Tournament | null = null;
const HEATS = 4;
const stats = loadStats();
let newUnlocks: Unlock[] = [];
let resultsCounted = false;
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
  resultsCounted = false;
  if (raceKind === 'tournament' && tourney) {
    // Every car runs once in every lane, like a real derby. Total time decides the winner.
    const t = tourney;
    racers = t.entries.map((e, i) => {
      const mesh = buildCarMesh(e.design);
      raceScene.add(mesh.group);
      const luck = 1 + (Math.random() - 0.5) * 0.02;
      const lane = (i + t.heat) % 4;
      return { design: e.design, mesh, lane, trace: simulate(e.design, track, { luck }), isPlayer: false, human: e.human };
    });
  } else {
    const others = rivals();
    if (raceKind === 'pro') others[0] = proCar(rules);
    const field = [design, ...others];
    const lanes = shuffle([0, 1, 2, 3]);
    racers = field.map((d, i) => {
      const mesh = buildCarMesh(d);
      raceScene.add(mesh.group);
      // Rivals vary a little from race to race; your car runs the same every time, so experiments are fair.
      const luck = i === 0 ? 1 : 1 + (Math.random() - 0.5) * 0.04;
      return { design: d, mesh, lane: lanes[i], trace: simulate(d, track, { luck }), isPlayer: i === 0, human: i === 0 };
    });
  }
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

function playerRacer(): Racer {
  const me = racers.find((r) => r.isPlayer);
  if (me) return me;
  // Tournament: follow whoever is in front.
  return racers.reduce((a, b) => {
    const fa = a.trace.finishTime <= raceClock;
    const fb = b.trace.finishTime <= raceClock;
    if (fa || fb) return fa && fb ? (a.trace.finishTime <= b.trace.finishTime ? a : b) : fa ? a : b;
    return noseAt(a.trace, raceClock).s >= noseAt(b.trace, raceClock).s ? a : b;
  });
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
      const name = r.design.carName || 'Your car';
      return `<li class="${r.human ? 'me' : ''}"><span class="place">${i + 1}</span><span class="dot" style="background:${r.design.color}"></span>${esc(name)}<span class="t">${done ? r.trace.finishTime.toFixed(3) : ''}</span></li>`;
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
      countBeep(text === 'GO!');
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

// ---------- Announcer ----------
const announcerEl = $('#announcer');
let announceTimer = 0;
function announce(text: string, speak = false) {
  announcerEl.textContent = text;
  announcerEl.classList.remove('show');
  void announcerEl.offsetWidth;
  announcerEl.classList.add('show');
  window.clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => announcerEl.classList.remove('show'), 2200);
  if (speak) say(text, { rate: 1.15, pitch: 1.0 });
}

const carLabel = (r: Racer) => r.design.carName || 'Your car';
let leader: Racer | null = null;
let lastLeadCall = 0;
let winnerCalled = false;

function raceEvents() {
  if (racePhase !== 'running') return;
  const me = playerRacer();
  const v = me.trace.finishTime <= raceClock ? 0 : noseAt(me.trace, raceClock).v;
  setRumble(v / 5.5);
  const unfinished = racers.filter((r) => r.trace.finishTime > raceClock);
  if (!winnerCalled) {
    const finished = racers.filter((r) => r.trace.finishTime <= raceClock);
    if (finished.length) {
      winnerCalled = true;
      const w = finished.sort((a, b) => a.trace.finishTime - b.trace.finishTime)[0];
      cheer(w.human);
      if (w.human) {
        fanfare();
        confetti();
        announce(`${carLabel(w)} wins!`, true);
      } else announce(`${carLabel(w)} wins it!`, true);
      return;
    }
    const front = unfinished.reduce((a, b) => (noseAt(a.trace, raceClock).s >= noseAt(b.trace, raceClock).s ? a : b));
    if (front !== leader && raceClock - lastLeadCall > 0.7 && raceClock > 0.5) {
      if (leader) announce(`${carLabel(front)} takes the lead!`);
      leader = front;
      lastLeadCall = raceClock;
    } else if (!leader) leader = front;
  }
  if (!unfinished.length) stopRumble();
}

// ---------- Results ----------
const resultsEl = $('#results');
const medals = ['🥇', '🥈', '🥉', '4th'];

let experiment: { label: string; before: number } | null = null;
let lastTips: Tip[] = [];

function unlockBanner(): string {
  if (!newUnlocks.length) return '';
  return `<div class="unlock">🎉 <b>You unlocked ${newUnlocks.map((u) => u.label).join(' and ')}!</b> Find ${newUnlocks.length > 1 ? 'them' : 'it'} on the Paint tab or in the Design Lab.</div>`;
}

function showResults() {
  if (raceKind === 'tournament') {
    showHeatResults();
    return;
  }
  const order = [...racers].sort((a, b) => a.trace.finishTime - b.trace.finishTime);
  const me = playerRacer();
  const place = order.indexOf(me);
  const young = level === 'young';
  const pro = raceKind === 'pro' ? racers.find((r) => !r.isPlayer && r.design.carName === 'The Pro') : undefined;
  const beatPro = !!pro && me.trace.finishTime < pro.trace.finishTime;
  if (!resultsCounted) {
    resultsCounted = true;
    newUnlocks = bump(stats, { races: 1, wins: place === 0 ? 1 : 0, proBeaten: beatPro ? 1 : 0, labRaces: isLabCar(design) ? 1 : 0 });
  }
  const challenge = pro
    ? `<div class="compare ${beatPro ? 'up' : 'down'}"><b>${beatPro ? '🏆 You beat the Pro!' : 'The Pro won this time.'}</b>${
        beatPro
          ? `Your car was ${(pro.trace.finishTime - me.trace.finishTime).toFixed(3)} s faster than a car with every trick.`
          : `The Pro was ${(me.trace.finishTime - pro.trace.finishTime).toFixed(3)} s faster. Use the ideas below to close the gap!`
      }</div>`
    : '';
  const headline = ['You won!', 'Second place!', 'Third place!', 'Fourth place'][place];
  const sub =
    place === 0
      ? 'Your car was the fastest on the track.'
      : `${(me.trace.finishTime - order[0].trace.finishTime).toFixed(3)} s behind ${esc(order[0].design.carName)}.`;
  lastTips = topTips(design, track, rules, level === 'older');
  recordBest(me.trace.finishTime);
  const p = carProperties(design);
  // Lesson: the idea behind the biggest improvement, or the energy lesson when the car is fully tuned.
  const top = lastTips[0];
  const lesson = LESSONS[top ? top.id : 'energy'];
  const slices = energySlices(me.trace.energy);
  const total = slices.reduce((a, b) => a + b.joules, 0);
  let compare = '';
  if (experiment) {
    const diff = experiment.before - me.trace.finishTime;
    compare = `<div class="compare ${diff > 0 ? 'up' : 'down'}"><b>${esc(experiment.label)}</b>
      Before: ${experiment.before.toFixed(3)} s → Now: ${me.trace.finishTime.toFixed(3)} s.
      ${diff > 0.0005 ? `You saved <b>${diff.toFixed(3)} s</b>!` : 'No faster this time. Not every change helps every car!'}</div>`;
    experiment = null;
  }
  resultsEl.innerHTML = `
    <div class="card">
      <h2>${headline}</h2>
      <p class="sub">${sub}</p>
      ${unlockBanner()}
      ${challenge}
      ${compare}
      <table class="podium">${order
        .map(
          (r, i) =>
            `<tr class="${r.human ? 'me' : ''}"><td class="place">${medals[i]}</td><td><b>${esc(carLabel(r))}</b><br><small>${esc(
              r.design.driverName || 'You',
            )} · Lane ${r.lane + 1}</small></td><td class="time">${r.trace.finishTime.toFixed(3)} s</td></tr>`,
        )
        .join('')}</table>
      <div class="stats">
        <div class="stat"><b>${mph(me.trace.topSpeed).toFixed(1)} mph</b><span>Top speed (like ${Math.round(mph(me.trace.topSpeed) * 24)} mph in a real car)</span></div>
        <div class="stat"><b>${p.massOz.toFixed(2)} oz</b><span>Car weight</span></div>
      </div>
      <div class="lesson">
        <div class="lesson-head"><span class="bulb">💡</span><h3>${lesson.title}</h3>
          <button class="btn btn-small" data-act="hear" aria-label="Read it to me">${icon('sound')}</button></div>
        <p>${young ? lesson.young : lesson.older}</p>
        ${top ? `<div class="tryit"><span>This could save about <b>${top.saves.toFixed(top.saves >= 0.01 ? 2 : 3)} s</b>.</span><button class="btn btn-go btn-small" data-act="try">${icon('flask')}${lesson.tryIt}</button></div>` : ''}
      </div>
      <div class="energy">
        <h3>${young ? 'Where your energy went' : 'Energy budget (start to finish)'}</h3>
        <div class="ebar">${slices
          .map((sl) => `<span style="width:${((sl.joules / total) * 100).toFixed(1)}%;background:${sl.color}" title="${sl.label}"></span>`)
          .join('')}</div>
        <ul class="elegend">${slices
          .map(
            (sl) =>
              `<li><i style="background:${sl.color}"></i>${young ? sl.young : sl.label} <b>${Math.round((sl.joules / total) * 100)}%</b>${young ? '' : ` <small>${sl.joules.toFixed(2)} J</small>`}</li>`,
          )
          .join('')}</ul>
      </div>
      ${
        lastTips.length > 1
          ? `<div class="tips"><h3>More ideas</h3>${lastTips
              .slice(1)
              .map((t) => `<div class="tip"><span class="save">−${t.saves.toFixed(t.saves >= 0.01 ? 2 : 3)} s</span><b>${t.title}</b><span>${t.why}</span></div>`)
              .join('')}</div>`
          : ''
      }
      <div class="actions">
        <button class="btn" data-act="replay">${icon('snail')}Slow-mo replay</button>
        <button class="btn btn-alt" data-act="again">${icon('again')}Race again</button>
        <button class="btn btn-go" data-act="garage">${icon('garage')}Back to garage</button>
      </div>
    </div>`;
  resultsEl.hidden = false;
  resultsEl.scrollTop = 0;
  if (young) say(`${headline} ${lesson.young}`);
}

resultsEl.addEventListener('click', (e) => {
  const act = (e.target as HTMLElement).closest('button')?.dataset.act;
  if (!act) return;
  unlock();
  click();
  if (act === 'hear') {
    const top = lastTips[0];
    const lesson = LESSONS[top ? top.id : 'energy'];
    say(`${lesson.title}. ${level === 'young' ? lesson.young : lesson.older}`);
    return;
  }
  stopSpeech();
  resultsEl.hidden = true;
  if (act === 'replay') {
    racePhase = 'replay';
    raceClock = 0;
    raceSpeed = 0.2;
    trackMesh.gate.position.y = track.at(0.05).y - 0.05;
    countdownEl.textContent = '';
    announce('Slow-motion replay!');
    startRumble();
  } else if (act === 'try' && lastTips[0]) {
    const tip = lastTips[0];
    experiment = { label: `Experiment: ${tip.title}`, before: playerRacer().trace.finishTime };
    newUnlocks = bump(stats, { experiments: 1 });
    if (newUnlocks.length) announce(`Unlocked ${newUnlocks.map((u) => u.label).join(' and ')}!`);
    newUnlocks = [];
    design = { ...tip.variant, driverName: design.driverName, carName: design.carName };
    saveDesign(design);
    rebuildGarageCar();
    renderPanel();
    setupRace();
    startCountdown();
  } else if (act === 'nextHeat' && tourney) {
    tourney.heat++;
    setupRace();
    startCountdown();
  } else if (act === 'final') {
    showChampion();
  } else if (act === 'again') {
    setupRace();
    startCountdown();
  } else {
    enterGarage();
  }
});

$('#skipBtn').innerHTML = `${icon('skip')}Skip`;
$('#skipBtn').addEventListener('click', () => {
  if (racePhase === 'replay' || racePhase === 'running') {
    raceClock = Math.max(...racers.map((r) => r.trace.finishTime)) + 0.01;
    stopRumble();
    racers.forEach((r) => placeCar(r, noseAt(r.trace, raceClock).s));
    racePhase = 'done';
    renderBoard();
    showResults();
  } else if (racePhase === 'countdown') {
    countdownLeft = 0;
  }
});

// ---------- Family tournament ----------
function standings(t: Tournament) {
  return t.entries
    .map((e, i) => ({ e, i, total: t.totals[i], heatsRun: t.heats.length }))
    .sort((a, b) => a.total - b.total);
}

function showHeatResults() {
  const t = tourney!;
  if (!resultsCounted) {
    resultsCounted = true;
    t.heats[t.heat] = racers.map((r) => r.trace.finishTime);
    t.heats[t.heat].forEach((time, i) => (t.totals[i] += time));
  }
  const heatOrder = racers.map((r, i) => ({ r, i })).sort((a, b) => a.r.trace.finishTime - b.r.trace.finishTime);
  const last = t.heat === HEATS - 1;
  const table = standings(t)
    .map(
      (row, place) =>
        `<tr class="${row.e.human ? 'me' : ''}"><td class="place">${place + 1}</td><td><b>${esc(row.e.design.carName)}</b><br><small>${esc(row.e.driver)}</small></td><td class="time">${row.total.toFixed(3)} s</td></tr>`,
    )
    .join('');
  resultsEl.innerHTML = `<div class="card">
    <h2>Heat ${t.heat + 1} of ${HEATS}</h2>
    <p class="sub">${esc(carLabel(heatOrder[0].r))} won this heat in ${heatOrder[0].r.trace.finishTime.toFixed(3)} s. Every car races once in every lane, and the lowest total time wins.</p>
    <h3>Standings after ${t.heat + 1} heat${t.heat ? 's' : ''}</h3>
    <table class="podium">${table}</table>
    <div class="actions">
      <button class="btn" data-act="replay">${icon('movie')}Replay</button>
      ${last ? `<button class="btn btn-go" data-act="final">${icon('trophy')}See the champion</button>` : `<button class="btn btn-go" data-act="nextHeat">${icon('next')}Next heat</button>`}
    </div></div>`;
  resultsEl.hidden = false;
}

function showChampion() {
  const t = tourney!;
  const rows = standings(t);
  const champ = rows[0];
  if (champ.e.human) {
    newUnlocks = bump(stats, { tournamentsWon: 1 });
    confetti();
    fanfare();
  } else newUnlocks = [];
  cheer(true);
  say(`${champ.e.driver} and ${champ.e.design.carName} are the champions!`);
  resultsEl.innerHTML = `<div class="card">
    <h2>🏆 ${esc(champ.e.driver)} wins!</h2>
    <p class="sub">${esc(champ.e.design.carName)} had the lowest total time: ${champ.total.toFixed(3)} s over ${HEATS} heats.</p>
    ${unlockBanner()}
    <table class="podium">${rows
      .map(
        (row, place) =>
          `<tr class="${row.e.human ? 'me' : ''}"><td class="place">${medals[place]}</td><td><b>${esc(row.e.design.carName)}</b><br><small>${esc(row.e.driver)}</small></td><td class="time">${row.total.toFixed(3)} s</td></tr>`,
      )
      .join('')}</table>
    <div class="actions"><button class="btn btn-go" data-act="garage">${icon('garage')}Back to garage</button></div></div>`;
  resultsEl.hidden = false;
  tourney = null;
}

function showTournamentSetup() {
  const w = $('#welcome');
  const cars = [{ id: 'current', label: `${design.carName || 'This car'} (on the stand)`, design }, ...saved.map((c) => ({ id: c.id, label: c.design.carName || 'Unnamed car', design: c.design }))];
  const options = cars.map((c) => `<option value="${c.id}">${esc(c.label)}</option>`).join('');
  const row = (i: number, name: string) =>
    `<div class="trow" data-row="${i}"><input class="tname" maxlength="16" placeholder="Racer ${i + 1}" value="${esc(name)}" aria-label="Racer ${i + 1} name"><select class="tcar" aria-label="Racer ${i + 1} car">${options}</select></div>`;
  w.innerHTML = `<div class="card">
    <h2>${icon('family')}Family tournament</h2>
    <p class="sub">Up to 4 racers. Each picks a car from My Cars. Computer cars fill any empty lanes. Every car races in every lane, and the lowest total time wins.</p>
    <div id="trows">${row(0, design.driverName)}</div>
    <p class="hint">Tip: save more cars on the My Cars tab so everyone can have their own.</p>
    <p class="terr" id="terr" hidden></p>
    <div class="actions"><button class="btn btn-small" id="tAdd">${icon('personAdd')}Add racer</button></div>
    <div class="actions"><button class="btn" id="tCancel">${icon('close')}Cancel</button><button class="btn btn-go" id="tGo">${icon('flag')}Start tournament</button></div></div>`;
  w.hidden = false;
  const rowsEl = $('#trows');
  $('#tAdd').addEventListener('click', () => {
    const n = rowsEl.children.length;
    if (n >= 4) return;
    rowsEl.insertAdjacentHTML('beforeend', row(n, ''));
    const sel = rowsEl.lastElementChild!.querySelector('select')!;
    sel.selectedIndex = Math.min(n, cars.length - 1);
    if (rowsEl.children.length >= 4) ($('#tAdd') as HTMLButtonElement).disabled = true;
  });
  $('#tCancel').addEventListener('click', () => (w.hidden = true));
  $('#tGo').addEventListener('click', () => {
    unlock();
    const entries: Entry[] = [];
    const err = $('#terr');
    for (const r of Array.from(rowsEl.children)) {
      const name = (r.querySelector('.tname') as HTMLInputElement).value.trim() || `Racer ${entries.length + 1}`;
      const car = cars.find((c) => c.id === (r.querySelector('.tcar') as HTMLSelectElement).value)!;
      const bad = checkRules(car.design, rules).filter((c) => !c.ok);
      if (bad.length) {
        err.textContent = `${car.label} breaks a rule: ${bad[0].label}. Fix it in the garage first.`;
        err.hidden = false;
        return;
      }
      entries.push({ driver: name, design: { ...car.design, driverName: name }, human: true });
    }
    for (const rival of rivals()) {
      if (entries.length >= 4) break;
      entries.push({ driver: rival.driverName, design: rival, human: false });
    }
    tourney = { entries, heat: 0, totals: entries.map(() => 0), heats: [] };
    raceKind = 'tournament';
    w.hidden = true;
    enterRace();
  });
}

function showRaceMenu() {
  const w = $('#welcome');
  w.innerHTML = `<div class="card">
    <h2>Pick a race</h2>
    <div class="menu">
      <button class="menu-item" data-kind="quick"><span>${icon('flag')}</span><b>Quick race</b><small>Race 3 computer cars.</small></button>
      <button class="menu-item" data-kind="pro"><span>${icon('trophy')}</span><b>Beat the Pro</b><small>Can you beat a car with every trick?${stats.proBeaten ? ' You have done it!' : ''}</small></button>
      <button class="menu-item" data-kind="tournament"><span>${icon('family')}</span><b>Family tournament</b><small>Up to 4 racers, every car in every lane.</small></button>
    </div>
    <div class="actions"><button class="btn" id="mCancel">${icon('back')}Back</button></div></div>`;
  w.hidden = false;
  if (level === 'young') say('Pick a race!');
  w.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach((b) =>
    b.addEventListener('click', () => {
      unlock();
      click();
      const kind = b.dataset.kind as RaceKind;
      if (kind === 'tournament') {
        showTournamentSetup();
        return;
      }
      raceKind = kind;
      w.hidden = true;
      enterRace();
    }),
  );
  $('#mCancel').addEventListener('click', () => (w.hidden = true));
}

// ---------- Mode switching ----------
let mode: 'garage' | 'race' = 'garage';

function setMode(m: 'garage' | 'race') {
  app.classList.remove('mode-garage', 'mode-race');
  app.classList.add('mode-' + m);
  app.classList.toggle('young', level === 'young');
}

function enterGarage() {
  mode = 'garage';
  racePhase = 'idle';
  stopRumble();
  setMode('garage');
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
  setMode('race');
  hud.hidden = false;
  controls.enabled = false;
  camera.fov = 50;
  resize();
  setupRace();
  startCountdown();
}

$('#raceBtn').addEventListener('click', () => {
  unlock();
  const failing = checkRules(design, rules).filter((c) => !c.ok);
  if (failing.length) {
    tab = failing.some((c) => c.label.startsWith('Weight')) ? 'weight' : 'rules';
    renderPanel();
    return;
  }
  showRaceMenu();
});

// ---------- Panel ----------
const TABS: { id: TabId; label: string; ico: IconName }[] = [
  { id: 'shape', label: 'Shape', ico: 'car' },
  { id: 'weight', label: 'Weight', ico: 'weight' },
  { id: 'paint', label: 'Paint', ico: 'brush' },
  { id: 'tune', label: 'Tune', ico: 'wrench' },
  { id: 'rules', label: 'Rules', ico: 'clipboard' },
  { id: 'cars', label: 'My Cars', ico: 'garage' },
];

const tabsEl = $('#tabs');
const bodyEl = $('#tabBody');
const meterEl = $('#weightMeter');
const raceBtn = $<HTMLButtonElement>('#raceBtn');
const xrayEl = $('#xrayToggle');

const COLORS = PALETTE;
const DECAL_LABELS: Record<Decal, string> = { none: 'None', stars: 'Stars', flames: 'Flames', bolt: 'Lightning' };
const DECAL_ICONS: Record<Decal, IconName> = { none: 'none', stars: 'star', flames: 'flame', bolt: 'bolt' };
const AXLE_ICONS: Record<AxlePrep, IconName> = { stock: 'axleStock', sanded: 'axleSanded', polished: 'axlePolished' };
const WHEEL_ICONS: Record<WheelPrep, IconName> = { stock: 'wheel', sanded: 'wheelSanded', lightened: 'wheelLight' };
const ALIGN_ICONS: Record<Alignment, IconName> = { straight: 'straight', railRider: 'railRider' };
const RULE_ICONS: Record<LocalRuleId, IconName> = {
  clearance: 'clearance',
  wheelGap: 'wheelGap',
  kitSlots: 'kitSlots',
  fourWheels: 'fourWheels',
  stockWheels: 'noLightWheels',
  maxHeight: 'maxHeight',
};

function shapeIcon(id: PresetShape, color = design.color): string {
  return shapeSilhouette(id, color);
}

function choice(group: string, value: string, label: string, pressed: boolean, sub = '', disabled = false, ico?: IconName) {
  return `<button class="choice${ico ? ' has-ico' : ''}" data-group="${group}" data-value="${value}" aria-pressed="${pressed}" ${disabled ? 'disabled' : ''}>${ico ? icon(ico, 'ico big') : ''}${label}${sub ? `<small>${sub}</small>` : ''}</button>`;
}

function toggle(id: string, title: string, sub: string, on: boolean, disabled = false, ico?: IconName) {
  return `<div class="toggle">${ico ? icon(ico, 'ico tico') : ''}<div class="txt"><b>${title}</b><span>${sub}</span></div><button class="switch" role="switch" data-toggle="${id}" aria-checked="${on}" aria-label="${title}" ${disabled ? 'disabled' : ''}></button></div>`;
}

function renderPanel() {
  const checks = checkRules(design, rules);
  const failing = checks.filter((c) => !c.ok);
  const overweight = failing.some((c) => c.label.startsWith('Weight'));
  tabsEl.innerHTML = TABS.map(
    (t) =>
      `<button class="tab ${(t.id === 'rules' && failing.length && !overweight) || (t.id === 'weight' && overweight) ? 'bad' : ''}" role="tab" data-tab="${t.id}" aria-selected="${t.id === tab}"><span class="ico">${icon(t.ico)}</span>${t.label}</button>`,
  ).join('');

  const p = carProperties(design);
  let html = '';
  if (tab === 'shape') {
    html = `<h3>Pick a body shape</h3><p class="hint">Every car starts as the same 7 inch block of wood. How will you cut yours?</p>
      <div class="choices">${PRESET_IDS.map(
        (id) => `<button class="choice shape-card" data-group="shape" data-value="${id}" aria-pressed="${design.shape === id}">${shapeIcon(id)}${SHAPES[id].label}</button>`,
      ).join('')}${
        design.shape === 'custom'
          ? `<button class="choice shape-card" data-act="lab" data-value="shape" aria-pressed="true">${carIcon(design)}My Design</button>`
          : ''
      }</div>
      <button class="btn btn-small lab-open" data-act="lab" data-value="shape">${icon('pencil')}${design.shape === 'custom' ? 'Change my drawing' : 'Draw my own shape'} in the Design Lab</button>
      <p class="hint" style="margin-top:12px">${bodyOf(design).blurb}</p>
      <p class="hint">Wood left: ${(p.woodG / 28.3495).toFixed(2)} oz</p>`;
  } else if (tab === 'weight') {
    const slots = Array.from({ length: SLOT_COUNT }, (_, s) => {
      const cap = slotCapacity(design, s);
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
        ${p.comX.toFixed(2)} in from the nose. ${design.weights.every((w) => w === 0) ? 'Add some weights and watch it move!' : p.comX > 4.5 ? 'Nice! Weight toward the tail helps your car go faster.' : 'Try moving weight toward the tail.'}</div>
      <div class="actions"><button class="btn btn-small" data-act="autofill">${icon('fill')}Fill to 5 oz</button><button class="btn btn-small" data-act="clear">${icon('empty')}Remove all</button></div>`;
  } else if (tab === 'paint') {
    const have = earned(stats);
    const swatches = (field: 'color' | 'accent') =>
      COLORS.map((c) => {
        const u = UNLOCKS.find((x) => x.value === c);
        const locked = LOCKED_COLORS.has(c) && !have.has(c);
        return `<button class="swatch ${locked ? 'locked' : ''}" style="background:${c}" data-color="${field}" data-value="${c}" aria-pressed="${design[field] === c}" aria-label="${locked ? `Locked: ${u?.how}` : `color ${c}`}" title="${locked ? `🔒 ${u?.how}` : ''}" ${locked ? 'disabled' : ''}></button>`;
      }).join('');
    html = `<div class="field"><span class="flabel">${icon('person')}Racer name</span><input data-field="driverName" maxlength="16" value="${esc(design.driverName)}" placeholder="Your name"></div>
      <div class="field"><span class="flabel">${icon('tag')}Car name</span><input data-field="carName" maxlength="18" value="${esc(design.carName)}" placeholder="Name your car"></div>
      <p class="hint">Names are saved only on this device.</p>
      <h3>Racer level</h3><div class="choices">${choice('level', 'young', 'Grades K-3', level === 'young', 'big buttons, read aloud', false, 'kidSmall')}${choice('level', 'older', 'Grades 4-8', level === 'older', 'expert tuning, more physics', false, 'kidBig')}</div>
      <h3>Body color</h3><div class="swatches">${swatches('color')}</div>
      <h3>Stripe color</h3><div class="swatches">${swatches('accent')}</div>
      ${
        design.paint
          ? `<h3>Stripes and stickers</h3><p class="hint">This car has a custom paint job from the Design Lab.</p>
            <div class="actions" style="margin-top:0"><button class="btn btn-small" data-act="lab" data-value="stickers">${icon('brush')}Edit in Design Lab</button><button class="btn btn-small" data-act="simplePaint">${icon('bucket')}Use simple paint</button></div>`
          : `<h3>Decals</h3><div class="choices">${DECALS.map((dc) => {
              const u = UNLOCKS.find((x) => x.value === dc);
              const locked = !!u && !have.has(dc);
              return choice('decal', dc, (locked ? '🔒 ' : '') + DECAL_LABELS[dc], design.decal === dc, locked ? u!.how : '', locked, DECAL_ICONS[dc]);
            }).join('')}</div>
            <button class="btn btn-small lab-open" data-act="lab" data-value="stickers">${icon('sticker')}More stripes and stickers in the Design Lab</button>`
      }
      <p class="hint">Win races and try experiments to unlock more paint and decals.</p>
      <h3>Car number</h3><div class="stepper"><button data-num="-1" aria-label="Lower number">−</button><output>${design.number}</output><button data-num="1" aria-label="Higher number">+</button></div>`;
  } else if (tab === 'tune') {
    html = `<h3>Axles</h3><p class="hint">The nails your wheels spin on. Smoother means less friction.</p>
      <div class="choices">${(Object.keys(AXLE_PREPS) as AxlePrep[]).map((a) => choice('axlePrep', a, AXLE_PREPS[a].label, design.axlePrep === a, '', false, AXLE_ICONS[a])).join('')}</div>
      ${toggle('graphite', 'Graphite', 'A slippery black powder for the axles.', design.graphite, false, 'graphite')}
      ${
        level === 'older'
          ? `<h3>Wheels</h3><div class="choices">${(Object.keys(WHEEL_PREPS) as WheelPrep[])
              .map((w) => choice('wheelPrep', w, WHEEL_PREPS[w].label, design.wheelPrep === w, '', w === 'lightened' && rules.has('stockWheels'), WHEEL_ICONS[w]))
              .join('')}</div>
            <h3>Alignment</h3><div class="choices">${(Object.keys(ALIGNMENTS) as Alignment[])
              .map((a) => choice('alignment', a, ALIGNMENTS[a].label, design.alignment === a, a === 'railRider' ? 'steers gently into the rail' : '', false, ALIGN_ICONS[a]))
              .join('')}</div>
            ${toggle('raisedWheel', 'Raise one front wheel', rules.has('fourWheels') ? 'Not allowed by your pack rules.' : 'Ride on three wheels.', design.raisedWheel, rules.has('fourWheels') && !design.raisedWheel, 'raisedWheel')}`
          : `<p class="hint" style="margin-top:14px">Older racers (grades 4-8) can also tune wheels and alignment. Change your level on the Paint tab.</p>`
      }`;
  } else if (tab === 'cars') {
    html = renderCarsTab();
  } else {
    html = `<h3>Official rules</h3>${checks
      .slice(0, 3)
      .map((c) => `<div class="check ${c.ok ? 'ok' : 'no'}"><span class="mark">${c.ok ? '✓' : '✗'}</span><div><b>${c.label}</b><span>${c.detail}</span></div></div>`)
      .join('')}
      <h3>Pack rules</h3><p class="hint">Some packs add their own rules. Turn on the ones yours uses.</p>
      ${LOCAL_RULES.map((r) => {
        const c = checks.find((x) => x.label === r.label);
        const bad = c && !c.ok;
        return toggle('rule:' + r.id, (bad ? '✗ ' : '') + r.label, bad ? c!.detail : r.explain, rules.has(r.id), false, RULE_ICONS[r.id]);
      }).join('')}`;
  }
  if (level === 'young') html = `<button class="btn btn-small hear" data-hear aria-label="Read it to me">${icon('sound')}Hear it</button>` + html;
  bodyEl.innerHTML = html;

  // Weight meter + race button.
  const over = p.massOz > MAX_WEIGHT_OZ + 1e-6;
  meterEl.classList.toggle('over', over);
  $('.meter-fill').style.width = `${Math.min(100, (p.massOz / MAX_WEIGHT_OZ) * 100)}%`;
  $('.meter-text').textContent = `${p.massOz.toFixed(2)} / 5.00 oz`;
  raceBtn.innerHTML = failing.length ? `${icon('wrench')}Fix rules` : `${icon('flag')}Race!`;

  xrayEl.innerHTML = `<button class="btn btn-small" data-act="xray">${xray ? `${icon('eyeClosed')}Hide inside` : `${icon('eye')}See inside`}</button><button class="btn btn-small" data-act="lab">${icon('pencil')}Design Lab</button>`;
}

const TAB_HINTS: Record<TabId, string> = {
  shape: 'Pick a shape for your car. Pointy shapes slice through the air!',
  weight: 'Tap plus to add weights. Try to get close to five ounces. Weights near the tail make your car faster!',
  paint: 'Pick colors for your car, and a number!',
  tune: 'Make the axles smooth and slippery so your wheels spin fast.',
  rules: 'These are the rules. Every car has to follow them to race.',
  cars: 'Save your car here, or share it with a friend!',
};

function setLevel(l: Level) {
  level = l;
  saveLevel(l);
  app.classList.toggle('young', l === 'young');
  renderPanel();
}

const sameCar = (a: CarDesign, b: CarDesign) =>
  JSON.stringify({ ...a, driverName: '' }) === JSON.stringify({ ...b, driverName: '' });

function currentSaved(): SavedCar | undefined {
  return saved.find((c) => c.id === currentId);
}

function renderCarsTab(): string {
  const cur = currentSaved();
  const isSaved = cur && sameCar(cur.design, design);
  const list = saved
    .map((c) => {
      const active = c.id === currentId;
      return `<div class="saved ${active ? 'active' : ''}">
        <div class="saved-ico">${carIcon(c.design)}</div>
        <div class="saved-txt"><b>${esc(c.design.carName || 'Unnamed car')}</b><span>${c.best ? 'Best: ' + c.best.toFixed(3) + ' s' : 'Not raced yet'}${active ? ' · on the stand' : ''}</span></div>
        ${active ? '' : `<button class="btn btn-small" data-load="${c.id}">${icon('load')}Load</button>`}
        <button class="btn btn-small ${confirmDelete === c.id ? 'danger' : ''}" data-del="${c.id}" aria-label="Delete ${esc(c.design.carName)}">${confirmDelete === c.id ? `${icon('trash')}Sure?` : icon('trash')}</button>
      </div>`;
    })
    .join('');
  return `<h3>This car</h3>
    <p class="hint">${isSaved ? 'Saved! Changes you make are not saved until you tap Save again.' : cur ? 'You changed this car since you saved it.' : 'This car is not saved yet.'}</p>
    <div class="actions" style="margin-top:0">
      <button class="btn btn-go btn-small" data-act="save" ${isSaved ? 'disabled' : ''}>${icon('save')}${cur ? 'Save changes' : 'Save car'}</button>
      <button class="btn btn-small" data-act="saveNew" ${saved.length >= MAX_SAVED ? 'disabled' : ''}>${icon('saveNew')}Save as new</button>
      <button class="btn btn-small" data-act="newCar">${icon('sparkle')}Start a new car</button>
    </div>
    <h3>Build it for real</h3>
    <p class="hint">Print a real-size cutting guide, paint guide and stickers for your wooden car.</p>
    <button class="btn btn-small" data-act="lab" data-value="print">${icon('printer')}Print templates</button>
    <h3>Share with a friend</h3>
    <p class="hint">Makes a link with your car's design and name. Your own name is not included.</p>
    <button class="btn btn-small" data-act="share">${icon('link')}Get share link</button>
    ${shareUrl ? `<div class="share"><input readonly value="${esc(shareUrl)}" aria-label="Share link" onfocus="this.select()"><button class="btn btn-small" data-act="copy">${icon('copy')}Copy</button></div>` : ''}
    <h3>My garage (${saved.length}/${MAX_SAVED})</h3>
    ${list || '<p class="hint">Saved cars show up here.</p>'}`;
}

function persistSaved() {
  saveSaved(saved);
  saveCurrentId(currentId);
}

function newId() {
  return Math.random().toString(36).slice(2, 10);
}

function saveCar(asNew: boolean) {
  const cur = currentSaved();
  if (cur && !asNew) {
    cur.design = { ...design };
    cur.savedAt = Date.now();
  } else {
    if (saved.length >= MAX_SAVED) return;
    const c: SavedCar = { id: newId(), design: { ...design }, best: null, savedAt: Date.now() };
    saved.push(c);
    currentId = c.id;
  }
  persistSaved();
}

function recordBest(time: number) {
  const cur = currentSaved();
  if (cur && sameCar(cur.design, design) && (cur.best === null || time < cur.best)) {
    cur.best = time;
    persistSaved();
  }
}

function update(change: Partial<CarDesign>) {
  design = normalizeDesign({ ...design, ...change });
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
  unlock();
  click();
  if (level === 'young') say(TAB_HINTS[tab]);
  if (tab === 'weight' && !xray) setXray(true);
  else if (tab !== 'weight' && xray) setXray(false);
  else renderPanel();
  bodyEl.scrollTop = 0;
});

xrayEl.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (!b) return;
  unlock();
  if (b.dataset.act === 'lab') showLab(tab === 'paint' ? 'paint' : tab === 'cars' ? 'print' : 'shape');
  else setXray(!xray);
});

function showLab(start: LabTab) {
  unlock();
  click();
  openLab(
    {
      design: () => design,
      earned: () => earned(stats),
      young: () => level === 'young',
      apply: (d) => {
        update({ ...d, driverName: design.driverName });
        shareUrl = '';
      },
      say,
      click,
    },
    start,
  );
}

const muteBtn = $<HTMLButtonElement>('#muteBtn');
function renderMute() {
  muteBtn.innerHTML = icon(isMuted() ? 'mute' : 'sound');
  muteBtn.setAttribute('aria-label', isMuted() ? 'Turn sound on' : 'Turn sound off');
}
muteBtn.addEventListener('click', () => {
  unlock();
  setMuted(!isMuted());
  saveMuted(isMuted());
  renderMute();
});
renderMute();

bodyEl.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (!el) return;
  const ds = el.dataset;
  unlock();
  click();
  if (!ds.del) confirmDelete = null;
  if (ds.group === 'level') {
    setLevel(ds.value as Level);
  } else if (ds.hear !== undefined) {
    say(TAB_HINTS[tab]);
  } else if (ds.group) {
    if (ds.group === 'shape') {
      // Keep weights that still fit in the new shape.
      const shape = ds.value as PresetShape;
      const weights = design.weights.map((w, s) => Math.min(w, slotCapacity({ shape }, s)));
      update({ shape, custom: undefined, weights });
    } else {
      update({ [ds.group]: ds.value } as Partial<CarDesign>);
    }
  } else if (ds.slot !== undefined) {
    const s = Number(ds.slot);
    const weights = [...design.weights];
    weights[s] = Math.max(0, Math.min(slotCapacity(design, s), weights[s] + Number(ds.d)));
    update({ weights });
  } else if (ds.color) {
    update({ [ds.color]: ds.value } as Partial<CarDesign>);
  } else if (ds.num) {
    update({ number: Math.max(0, Math.min(99, design.number + Number(ds.num))) });
  } else if (ds.toggle) {
    const id = ds.toggle;
    if (id.startsWith('rule:')) {
      const r = id.slice(5) as LocalRuleId;
      if (rules.has(r)) rules.delete(r);
      else rules.add(r);
      saveRules(rules);
      renderPanel();
    } else {
      update({ [id]: !(design as unknown as Record<string, boolean>)[id] } as Partial<CarDesign>);
    }
  } else if (ds.load) {
    const c = saved.find((x) => x.id === ds.load);
    if (c) {
      currentId = c.id;
      design = { ...c.design, driverName: design.driverName };
      saveDesign(design);
      persistSaved();
      shareUrl = '';
      rebuildGarageCar();
      renderPanel();
    }
  } else if (ds.del) {
    if (confirmDelete !== ds.del) {
      confirmDelete = ds.del;
    } else {
      saved = saved.filter((x) => x.id !== ds.del);
      if (currentId === ds.del) currentId = null;
      confirmDelete = null;
      persistSaved();
    }
    renderPanel();
    return;
  } else if (ds.act === 'save' || ds.act === 'saveNew') {
    saveCar(ds.act === 'saveNew');
    renderPanel();
  } else if (ds.act === 'newCar') {
    currentId = null;
    persistSaved();
    shareUrl = '';
    update({ ...defaultDesign(), driverName: design.driverName, carName: 'New car' });
    tab = 'shape';
    renderPanel();
  } else if (ds.act === 'share') {
    shareUrl = `${location.href.split('#')[0]}#${encodeCar(design)}`;
    renderPanel();
  } else if (ds.act === 'copy') {
    navigator.clipboard?.writeText(shareUrl).then(
      () => {
        el.innerHTML = `${icon('check')}Copied!`;
      },
      () => {
        (bodyEl.querySelector('.share input') as HTMLInputElement | null)?.select();
      },
    );
    return;
  } else if (ds.act === 'lab') {
    showLab((ds.value as LabTab) || 'shape');
    return;
  } else if (ds.act === 'simplePaint') {
    update({ paint: undefined });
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
    <p class="pack-shout">${packBadge()}<span><b>Go ${PACK_NAME}!</b> Find our pack sticker in the Design Lab.</span></p>
    <div class="field"><span class="flabel">${icon('person')}What's your racer name?</span><input id="wName" maxlength="16" placeholder="Your name"></div>
    <div class="field"><span class="flabel">${icon('tag')}Name your car</span><input id="wCar" maxlength="18" placeholder="Like Thunder Bolt" value="${esc(design.carName)}"></div>
    <p class="hint">Names are saved only on this device.</p>
    <div class="field">What grade are you in?</div>
    <div class="choices grade">
      <button class="choice has-ico" data-grade="young" aria-pressed="${level === 'young'}">${icon('kidSmall', 'ico big')}K to 3rd<small>Big buttons, read aloud</small></button>
      <button class="choice has-ico" data-grade="older" aria-pressed="${level === 'older'}">${icon('kidBig', 'ico big')}4th to 8th<small>Expert tuning, more physics</small></button>
    </div>
    <div class="actions"><button class="btn btn-go" id="wGo">${icon('hammer')}Let's build!</button></div></div>`;
  w.hidden = false;
  if (firstVisit && !design.driverName) level = 'young';
  w.querySelectorAll<HTMLButtonElement>('[data-grade]').forEach((b) =>
    b.addEventListener('click', () => {
      unlock();
      level = b.dataset.grade as Level;
      w.querySelectorAll('[data-grade]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (level === 'young') say('Welcome to Derby Lab! Type your name, then tap the orange button.');
    }),
  );
  w.querySelectorAll('[data-grade]').forEach((x) => x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.grade === level)));
  $('#wGo').addEventListener('click', () => {
    unlock();
    setLevel(level);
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

function showSharedCar(car: CarDesign) {
  const w = $('#welcome');
  w.innerHTML = `<div class="card">
    <h2>🎁 A friend shared a car!</h2>
    <div class="shared-preview">${carIcon(car)}</div>
    <p class="sub"><b>${esc(car.carName)}</b> · ${bodyOf(car).label} · ${carProperties(car).massOz.toFixed(2)} oz</p>
    <p class="hint">Add it to your garage to look inside, race it, or change it.</p>
    <div class="actions"><button class="btn" id="sNo">${icon('close')}No thanks</button><button class="btn btn-go" id="sYes">${icon('garageAdd')}Add to my garage</button></div></div>`;
  w.hidden = false;
  const clearHash = () => {
    try {
      history.replaceState(null, '', location.href.split('#')[0]);
    } catch {
      // ignore: some embedded viewers block this
    }
  };
  $('#sNo').addEventListener('click', () => {
    clearHash();
    w.hidden = true;
    if (!design.driverName) showWelcome();
  });
  $('#sYes').addEventListener('click', () => {
    unlock();
    clearHash();
    design = { ...car, driverName: design.driverName };
    saveDesign(design);
    currentId = null;
    saveCar(true);
    rebuildGarageCar();
    tab = 'cars';
    renderPanel();
    w.hidden = true;
    if (!design.driverName) showWelcome();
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
        leader = null;
        lastLeadCall = 0;
        winnerCalled = false;
        gateClack();
        startRumble();
        announce("And they're off!", true);
      }
    } else if (racePhase === 'running' || racePhase === 'replay') {
      raceClock += dt * raceSpeed;
      // Drop the start gate.
      const g = trackMesh.gate;
      g.position.y = Math.max(track.at(0.05).y - 0.05, g.position.y - dt * 0.6);
      racers.forEach((r) => placeCar(r, noseAt(r.trace, raceClock).s));
      const last = Math.max(...racers.map((r) => r.trace.finishTime));
      raceEvents();
      if (racePhase === 'replay') setRumble(noseAt(playerRacer().trace, raceClock).v / 5.5);
      if (raceClock > last + 0.8) {
        stopRumble();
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
const incoming = decodeCar(location.hash);
if (incoming) showSharedCar(incoming);
else if (!design.driverName) showWelcome();
requestAnimationFrame(frame);
