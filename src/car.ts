// The car a kid designs, and everything the physics needs to know about it.
// Design dimensions are in inches and ounces (what kids and pack rules use).

export type ShapeId = 'block' | 'wedge' | 'lowRacer' | 'rocket' | 'shark';
export type AxlePrep = 'stock' | 'sanded' | 'polished';
export type WheelPrep = 'stock' | 'sanded' | 'lightened';
export type Alignment = 'straight' | 'railRider';

export const SLOT_COUNT = 7;

/** Paint colors kids can pick. Share links store a color as its index here. */
export const PALETTE = ['#e63946', '#fb5607', '#ffbe0b', '#2a9d8f', '#3a86ff', '#8338ec', '#ff006e', '#22223b', '#ffffff', '#6c757d', '#d4a017', '#70e000', '#c0c6cf'];
/** The last three colors are unlocked by playing (see progress.ts). */
export const LOCKED_COLORS = new Set(['#d4a017', '#70e000', '#c0c6cf']);

export type Decal = 'none' | 'stars' | 'flames' | 'bolt';
export const DECALS: Decal[] = ['none', 'stars', 'flames', 'bolt'];
export const CHIP_OZ = 0.25;
export const MAX_CHIPS_PER_SLOT = 4;

export interface CarDesign {
  driverName: string;
  carName: string;
  shape: ShapeId;
  color: string;
  accent: string;
  number: number;
  decal: Decal;
  /** Weight chips per slot, slot 0 = nose, slot 6 = tail. */
  weights: number[];
  axlePrep: AxlePrep;
  graphite: boolean;
  wheelPrep: WheelPrep;
  alignment: Alignment;
  raisedWheel: boolean;
}

export const BODY_LENGTH = 7; // in
export const BODY_WIDTH = 1.75; // in
export const BODY_BOTTOM = 0.4; // in, underside of the body above the track
export const WHEEL_RADIUS = 0.59; // in
export const WHEEL_WIDTH = 0.38; // in
export const AXLE_RADIUS = 0.044; // in
export const FRONT_AXLE_X = 1.0; // in from the nose
export const WHEELBASE = 4.375; // in, kit axle slots
export const REAR_AXLE_X = FRONT_AXLE_X + WHEELBASE;
export const TRACK_WIDTH = 1.75 + 2 * 0.2 + WHEEL_WIDTH; // in, outside to outside
export const WOOD_G_PER_CUBIC_IN = 6.55; // pine, about 0.4 g/cm^3
export const OZ_TO_G = 28.3495;
export const IN_TO_M = 0.0254;

export interface ShapeInfo {
  id: ShapeId;
  label: string;
  blurb: string;
  dragCoefficient: number;
  /** Height of the body's top above BODY_BOTTOM at x inches from the nose. */
  profile: (x: number) => number;
  /** Optional fin on top (shark/rocket), height at x. Thin, so no mass to speak of. */
  fin?: (x: number) => number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

export const SHAPES: Record<ShapeId, ShapeInfo> = {
  block: {
    id: 'block',
    label: 'Classic Block',
    blurb: 'The kit block, untouched. Lots of wood, lots of air to push.',
    dragCoefficient: 0.55,
    profile: () => 1.25,
  },
  wedge: {
    id: 'wedge',
    label: 'Wedge',
    blurb: 'Thin nose, tall tail. A classic fast shape.',
    dragCoefficient: 0.38,
    profile: (x) => 0.25 + (1.0 * x) / BODY_LENGTH,
  },
  lowRacer: {
    id: 'lowRacer',
    label: 'Low Racer',
    blurb: 'Flat and sleek with a little cockpit.',
    dragCoefficient: 0.34,
    profile: (x) => 0.45 + 0.4 * smooth((x - 3.6) / 0.6) * (1 - smooth((x - 5.8) / 0.6)),
  },
  rocket: {
    id: 'rocket',
    label: 'Rocket',
    blurb: 'Pointy nose cone and tail fins. 3, 2, 1...',
    dragCoefficient: 0.4,
    profile: (x) => 0.35 + 0.6 * smooth(x / 2.2),
    fin: (x) => (x > 5.2 ? 0.8 * smooth((x - 5.2) / 1.6) : 0),
  },
  shark: {
    id: 'shark',
    label: 'Shark',
    blurb: 'Sneaky snout and a big dorsal fin.',
    dragCoefficient: 0.44,
    profile: (x) => 0.3 + 0.55 * smooth(x / 3) - 0.15 * smooth((x - 5.5) / 1.5),
    fin: (x) => 0.9 * smooth((x - 2.6) / 1.2) * (1 - smooth((x - 4.0) / 0.4)),
  },
};

export const AXLE_PREPS: Record<AxlePrep, { label: string; mu: number; wobble: number }> = {
  stock: { label: 'Straight from the box', mu: 0.3, wobble: 0.004 },
  sanded: { label: 'Sanded smooth', mu: 0.2, wobble: 0.002 },
  polished: { label: 'Polished shiny', mu: 0.12, wobble: 0.001 },
};

export const WHEEL_PREPS: Record<WheelPrep, { label: string; massG: number; crr: number }> = {
  stock: { label: 'Stock wheels', massG: 2.7, crr: 0.004 },
  sanded: { label: 'Sanded smooth', massG: 2.6, crr: 0.0025 },
  lightened: { label: 'Lightened', massG: 1.6, crr: 0.0025 },
};

export const ALIGNMENTS: Record<Alignment, { label: string; rail: number }> = {
  straight: { label: 'Rolls straight', rail: 0.005 },
  railRider: { label: 'Rail rider', rail: 0.0015 },
};

const AXLE_MASS_G = 1.2;
const CHIP_HEIGHT = 0.12; // in, per stacked chip

export function slotX(slot: number): number {
  return (slot + 0.5) * (BODY_LENGTH / SLOT_COUNT);
}

/** How many chips fit in a slot, limited by how tall the wood is there. */
export function slotCapacity(shape: ShapeId, slot: number): number {
  const h = SHAPES[shape].profile(slotX(slot));
  return clamp(Math.floor((h - 0.05) / CHIP_HEIGHT), 1, MAX_CHIPS_PER_SLOT);
}

export interface CarProperties {
  massG: number;
  massOz: number;
  woodG: number;
  weightG: number;
  /** Center of mass, inches from the nose. */
  comX: number;
  /** Center of mass, inches above the track. */
  comZ: number;
  maxHeight: number;
  frontalArea: number; // m^2
  dragCoefficient: number;
  wheelMassG: number;
  spinningWheels: number;
  axleMu: number;
  rollingCoeff: number;
  railCoeff: number;
}

export function carProperties(d: CarDesign): CarProperties {
  const shape = SHAPES[d.shape];
  const n = 140;
  const dx = BODY_LENGTH / n;
  let woodG = 0;
  let mx = 0;
  let mz = 0;
  let maxH = 0;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * dx;
    const h = shape.profile(x);
    const fin = shape.fin ? shape.fin(x) : 0;
    maxH = Math.max(maxH, BODY_BOTTOM + h + fin);
    const g = h * BODY_WIDTH * dx * WOOD_G_PER_CUBIC_IN;
    woodG += g;
    mx += g * x;
    mz += g * (BODY_BOTTOM + h / 2);
  }
  let weightG = 0;
  d.weights.forEach((count, slot) => {
    for (let k = 0; k < count; k++) {
      const g = CHIP_OZ * OZ_TO_G;
      weightG += g;
      mx += g * slotX(slot);
      mz += g * (BODY_BOTTOM + CHIP_HEIGHT * (k + 0.5));
    }
  });
  const wheel = WHEEL_PREPS[d.wheelPrep];
  const wheelAxleG = 4 * (wheel.massG + AXLE_MASS_G);
  mx += 2 * (wheel.massG + AXLE_MASS_G) * (FRONT_AXLE_X + REAR_AXLE_X);
  mz += wheelAxleG * WHEEL_RADIUS;
  const massG = woodG + weightG + wheelAxleG;

  const maxBody = Math.max(...Array.from({ length: 50 }, (_, i) => shape.profile((i / 49) * BODY_LENGTH)));
  const frontalIn2 = maxBody * BODY_WIDTH + 4 * WHEEL_RADIUS * WHEEL_WIDTH;
  const axle = AXLE_PREPS[d.axlePrep];

  return {
    massG,
    massOz: massG / OZ_TO_G,
    woodG,
    weightG,
    comX: mx / massG,
    comZ: mz / massG,
    maxHeight: maxH,
    frontalArea: frontalIn2 * IN_TO_M * IN_TO_M,
    dragCoefficient: shape.dragCoefficient,
    wheelMassG: wheel.massG,
    spinningWheels: d.raisedWheel ? 3 : 4,
    axleMu: axle.mu * (d.graphite ? 0.5 : 1),
    rollingCoeff: wheel.crr,
    railCoeff: ALIGNMENTS[d.alignment].rail + axle.wobble,
  };
}

export function defaultDesign(): CarDesign {
  return {
    driverName: '',
    carName: '',
    shape: 'wedge',
    color: '#e63946',
    accent: '#ffffff',
    number: 7,
    decal: 'none',
    weights: [0, 0, 0, 0, 0, 0, 0],
    axlePrep: 'stock',
    graphite: false,
    wheelPrep: 'stock',
    alignment: 'straight',
    raisedWheel: false,
  };
}
