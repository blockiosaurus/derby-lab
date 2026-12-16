// The car a kid designs, and everything the physics needs to know about it.
// Design dimensions are in inches and ounces (what kids and pack rules use).

export type PresetShape = 'block' | 'wedge' | 'lowRacer' | 'rocket' | 'shark';
/** 'custom' is a shape the kid drew in the Design Lab (see design.custom). */
export type ShapeId = PresetShape | 'custom';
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
  /** A shape drawn in the Design Lab. Used when shape is 'custom'. */
  custom?: CustomBody;
  /** A paint job from the Design Lab (stripes and stickers). Replaces the simple stripe and decal. */
  paint?: Paint;
}

/** Number of evenly spaced points (every 1/2 in) that describe a drawn shape. */
export const STATIONS = 15;
export const BLOCK_HEIGHT = 1.25; // in, the kit block

export interface CustomBody {
  /** Height of the wood at each station, nose to tail, in inches. */
  side: number[];
  /** Width of the wood at each station, nose to tail, in inches. */
  top: number[];
}

export type StripeId = 'none' | 'racing' | 'center' | 'side' | 'twoTone' | 'checker';
export type StickerKind = 'number' | 'name' | 'star' | 'flames' | 'bolt' | 'heart' | 'paw' | 'flag' | 'chevrons' | 'dot' | 'pack';

export interface Sticker {
  kind: StickerKind;
  /** 'side' stickers go on both sides of the car; 'top' stickers go on top. */
  place: 'side' | 'top';
  /** Center, inches from the nose. */
  x: number;
  /** Center: inches above the bottom of the body (side), or across from the centerline (top). */
  y: number;
  /** Height in inches. */
  size: number;
  color: string;
  flip: boolean;
}

export interface Paint {
  stripe: StripeId;
  stickers: Sticker[];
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
  /** Width of the body at x. The kit block is BODY_WIDTH everywhere. */
  width?: (x: number) => number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

export const SHAPES: Record<PresetShape, ShapeInfo> = {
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

export const PRESET_IDS = Object.keys(SHAPES) as PresetShape[];

export const stationX = (i: number) => (i * BODY_LENGTH) / (STATIONS - 1);

/** Smooth curve through evenly spaced station values (Catmull-Rom). */
export function curve(values: number[], x: number): number {
  const n = values.length;
  const u = clamp(x / BODY_LENGTH, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(u));
  const t = u - i;
  const p0 = values[Math.max(0, i - 1)];
  const p1 = values[i];
  const p2 = values[i + 1];
  const p3 = values[Math.min(n - 1, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  const v = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  // Never overshoot past the neighbouring points (keeps flat parts flat).
  return clamp(v, Math.min(p1, p2), Math.max(p1, p2));
}

/** How hard the front of a drawn car pushes on the air: 0.30 for a needle, 0.55 for the plain block. */
export function customDrag(c: CustomBody): number {
  let blunt = 0;
  const n = 8;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (0.35 / n);
    blunt += (curve(c.side, x) * curve(c.top, x)) / (BLOCK_HEIGHT * BODY_WIDTH);
  }
  return 0.3 + 0.25 * (blunt / n);
}

/** The body for a design: one of the preset shapes, or the shape drawn in the Design Lab. */
export function bodyOf(d: Pick<CarDesign, 'shape' | 'custom'>): ShapeInfo {
  if (d.shape === 'custom' && d.custom) {
    const c = d.custom;
    return {
      id: 'custom',
      label: 'My Design',
      blurb: 'A shape you drew yourself in the Design Lab.',
      dragCoefficient: customDrag(c),
      profile: (x) => curve(c.side, x),
      width: (x) => curve(c.top, x),
    };
  }
  return SHAPES[(d.shape in SHAPES ? d.shape : 'wedge') as PresetShape];
}

export const widthAt = (b: ShapeInfo, x: number) => (b.width ? b.width(x) : BODY_WIDTH);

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
export function slotCapacity(d: Pick<CarDesign, 'shape' | 'custom'>, slot: number): number {
  const h = bodyOf(d).profile(slotX(slot));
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
  const shape = bodyOf(d);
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
    const g = h * widthAt(shape, x) * dx * WOOD_G_PER_CUBIC_IN;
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

  const frontBody = Math.max(
    ...Array.from({ length: 50 }, (_, i) => {
      const x = (i / 49) * BODY_LENGTH;
      return shape.profile(x) * widthAt(shape, x);
    }),
  );
  const frontalIn2 = frontBody + 4 * WHEEL_RADIUS * WHEEL_WIDTH;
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
