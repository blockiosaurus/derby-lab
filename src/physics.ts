// Race physics. The car is a rigid body riding on two axles along the track.
// Gravity acts on the real center of mass (so weight placement matters), and
// axle friction, rolling loss, rail rubbing and air drag take energy away.

import {
  CarDesign,
  CarProperties,
  carProperties,
  FRONT_AXLE_X,
  REAR_AXLE_X,
  WHEELBASE,
  WHEEL_RADIUS,
  AXLE_RADIUS,
  IN_TO_M,
} from './car';
import { Track } from './track';

const G = 9.81;
const AIR_DENSITY = 1.2;
const WHEEL_INERTIA_K = 0.75; // I = k m r^2, most of a wheel's mass is in the rim

export interface RaceTrace {
  dt: number; // seconds between samples
  /** Arc length of the car's nose along the track, per sample. */
  s: Float32Array;
  v: Float32Array;
  finishTime: number;
  topSpeed: number; // m/s
  /** Energy budget at the finish, in joules. */
  energy: { start: number; kinetic: number; friction: number; rolling: number; rail: number; drag: number };
}

export interface SimOptions {
  /** Multiplies all friction-type losses, for small race-to-race variation. */
  luck?: number;
  sampleHz?: number;
}

export const START_NOSE_S = 0.05;

function comHeight(track: Track, p: CarProperties, sFront: number): number {
  // Wheel centers sit one wheel radius above the track along its normal.
  const r = WHEEL_RADIUS * IN_TO_M;
  const wb = WHEELBASE * IN_TO_M;
  const pf = track.at(sFront);
  const pr = track.at(sFront - wb);
  const fy = pf.y + r * Math.cos(pf.angle);
  const fx = pf.x + r * Math.sin(pf.angle);
  const ry = pr.y + r * Math.cos(pr.angle);
  const rx = pr.x + r * Math.sin(pr.angle);
  const len = Math.hypot(fx - rx, fy - ry);
  const ux = (fx - rx) / len;
  const uy = (fy - ry) / len;
  // Up-normal of the car body (rotate u by +90 degrees).
  const ny = ux;
  const along = (REAR_AXLE_X - p.comX) * IN_TO_M; // from rear axle toward the nose
  const up = (p.comZ - WHEEL_RADIUS) * IN_TO_M;
  return ry + uy * along + ny * up;
}

export function simulate(design: CarDesign, track: Track, opts: SimOptions = {}): RaceTrace {
  const p = carProperties(design);
  const luck = opts.luck ?? 1;
  const sampleHz = opts.sampleHz ?? 120;
  const m = p.massG / 1000;
  const mWheel = p.wheelMassG / 1000;
  const mEff = m + p.spinningWheels * WHEEL_INERTIA_K * mWheel;
  const frontOffset = FRONT_AXLE_X * IN_TO_M; // nose is this far ahead of the front axle
  const axleRatio = AXLE_RADIUS / WHEEL_RADIUS;
  const dragK = 0.5 * AIR_DENSITY * p.dragCoefficient * p.frontalArea;

  const dt = 0.0005;
  const ds = 0.002;
  let sF = START_NOSE_S - frontOffset;
  let v = 0;
  let t = 0;
  const finishFront = track.finishS - frontOffset;
  const startHeight = comHeight(track, p, sF);
  const lost = { friction: 0, rolling: 0, rail: 0, drag: 0 };
  const samples: number[] = [];
  const speeds: number[] = [];
  let nextSample = 0;
  let topSpeed = 0;

  while (sF < finishFront && t < 30) {
    if (t >= nextSample) {
      samples.push(sF + frontOffset);
      speeds.push(v);
      nextSample += 1 / sampleHz;
    }
    // Gravity along the track from the slope of the center of mass's height.
    const gravityF = -m * G * (comHeight(track, p, sF + ds) - comHeight(track, p, sF - ds)) / (2 * ds);
    const mid = track.at(sF - (WHEELBASE * IN_TO_M) / 2);
    const normal = m * (G * Math.cos(mid.angle) + v * v * mid.curvature);
    const fFriction = normal * p.axleMu * axleRatio * luck;
    const fRolling = normal * p.rollingCoeff * luck;
    const fRail = normal * p.railCoeff * luck;
    const fDrag = dragK * v * v;
    const resist = v > 0 || gravityF > 0 ? fFriction + fRolling + fRail + fDrag : 0;
    const a = (gravityF - resist) / mEff;
    v = Math.max(0, v + a * dt);
    const step = v * dt;
    sF += step;
    lost.friction += fFriction * step;
    lost.rolling += fRolling * step;
    lost.rail += fRail * step;
    lost.drag += fDrag * step;
    topSpeed = Math.max(topSpeed, v);
    t += dt;
  }
  // Interpolate the exact moment the nose crossed the line.
  const overshoot = sF - finishFront;
  const finishTime = v > 0 ? t - overshoot / v : t;
  samples.push(track.finishS);
  speeds.push(v);

  const endHeight = comHeight(track, p, finishFront);
  return {
    dt: 1 / sampleHz,
    s: Float32Array.from(samples),
    v: Float32Array.from(speeds),
    finishTime,
    topSpeed,
    energy: {
      start: m * G * (startHeight - endHeight),
      kinetic: 0.5 * mEff * v * v,
      ...lost,
    },
  };
}

/** Where the nose is at time t, interpolating the trace. Stays at the line after finishing. */
export function noseAt(trace: RaceTrace, t: number): { s: number; v: number } {
  const i = t / trace.dt;
  const n = trace.s.length;
  if (i >= n - 1) return { s: trace.s[n - 1], v: trace.v[n - 1] };
  const i0 = Math.floor(i);
  const f = i - i0;
  return {
    s: trace.s[i0] * (1 - f) + trace.s[i0 + 1] * f,
    v: trace.v[i0] * (1 - f) + trace.v[i0 + 1] * f,
  };
}
