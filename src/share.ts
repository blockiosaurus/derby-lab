// Share links: a whole car design packed into the URL hash, like #car-1x9f3k2-5a6f6f6d.
// Only letters, digits and hyphens, so the link survives anywhere it is pasted.
// The racer's own name is never included, only the car's name.

import { CarDesign, defaultDesign, PALETTE, DECALS, SHAPES, ShapeId, AxlePrep, WheelPrep, Alignment, SLOT_COUNT, slotCapacity } from './car';

const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
const AXLES: AxlePrep[] = ['stock', 'sanded', 'polished'];
const WHEELS: WheelPrep[] = ['stock', 'sanded', 'lightened'];
const ALIGNS: Alignment[] = ['straight', 'railRider'];
const VERSION = 2n;

function pack(fields: [number, number][]): bigint {
  let v = 0n;
  for (const [value, bits] of fields) v = (v << BigInt(bits)) | BigInt(value & ((1 << bits) - 1));
  return v;
}

function unpack(v: bigint, sizes: number[]): number[] {
  const out: number[] = [];
  for (let i = sizes.length - 1; i >= 0; i--) {
    const bits = BigInt(sizes[i]);
    out[i] = Number(v & ((1n << bits) - 1n));
    v >>= bits;
  }
  return out;
}

const SIZES_V1 = [3, 3, ...Array(SLOT_COUNT).fill(3), 2, 1, 2, 1, 1, 4, 4, 7];
const SIZES_V2 = [...SIZES_V1, 2];

function toHex(s: string): string {
  return Array.from(new TextEncoder().encode(s.slice(0, 18)), (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(h: string): string {
  const bytes = h.match(/../g)?.map((x) => parseInt(x, 16)) ?? [];
  return new TextDecoder().decode(new Uint8Array(bytes));
}

export function encodeCar(d: CarDesign): string {
  const colorIdx = (c: string) => Math.max(0, PALETTE.indexOf(c));
  const v = pack([
    [Number(VERSION), 3],
    [SHAPE_IDS.indexOf(d.shape), 3],
    ...d.weights.map((w) => [w, 3] as [number, number]),
    [AXLES.indexOf(d.axlePrep), 2],
    [d.graphite ? 1 : 0, 1],
    [WHEELS.indexOf(d.wheelPrep), 2],
    [ALIGNS.indexOf(d.alignment), 1],
    [d.raisedWheel ? 1 : 0, 1],
    [colorIdx(d.color), 4],
    [colorIdx(d.accent), 4],
    [d.number, 7],
    [Math.max(0, DECALS.indexOf(d.decal)), 2],
  ]);
  const name = toHex(d.carName.trim());
  return `car-${v.toString(36)}${name ? '-' + name : ''}`;
}

export function decodeCar(hash: string): CarDesign | null {
  const m = /^#?car-([0-9a-z]+)(?:-([0-9a-f]*))?$/.exec(hash.trim());
  if (!m) return null;
  try {
    let v = 0n;
    for (const ch of m[1]) v = v * 36n + BigInt(parseInt(ch, 36));
    // The version sits in the top bits; try the newest layout first.
    let f = unpack(v, SIZES_V2);
    if (f[0] !== 2) {
      f = unpack(v, SIZES_V1);
      if (f[0] !== 1) return null;
    }
    const shape = SHAPE_IDS[f[1]];
    if (!shape) return null;
    const weights = f.slice(2, 2 + SLOT_COUNT).map((w, s) => Math.min(w, slotCapacity(shape, s)));
    const k = 2 + SLOT_COUNT;
    const base = defaultDesign();
    return {
      ...base,
      shape,
      weights,
      axlePrep: AXLES[f[k]] ?? 'stock',
      graphite: f[k + 1] === 1,
      wheelPrep: WHEELS[f[k + 2]] ?? 'stock',
      alignment: ALIGNS[f[k + 3]] ?? 'straight',
      raisedWheel: f[k + 4] === 1,
      color: PALETTE[f[k + 5]] ?? base.color,
      accent: PALETTE[f[k + 6]] ?? base.accent,
      number: Math.min(99, f[k + 7]),
      decal: DECALS[f[k + 8] ?? 0] ?? 'none',
      carName: m[2] ? fromHex(m[2]).slice(0, 18) : 'Shared car',
    };
  } catch {
    return null;
  }
}
