// Share links: a whole car design packed into the URL hash, like #car-1x9f3k2-5a6f6f6d.
// Only letters, digits and hyphens, so the link survives anywhere it is pasted.
// The racer's own name is never included, only the car's name.

import { CarDesign, defaultDesign, PALETTE, DECALS, PRESET_IDS, ShapeId, AxlePrep, WheelPrep, Alignment, SLOT_COUNT, STATIONS, Sticker, StripeId } from './car';
import { normalizeDesign, STRIPES, STICKER_KINDS, MAX_STICKERS } from './lab';

const SHAPE_IDS: ShapeId[] = [...PRESET_IDS, 'custom'];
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
  const lab = encodeLab(d);
  return `car-${v.toString(36)}${name || lab ? '-' + name : ''}${lab ? '-l' + lab : ''}`;
}

export function decodeCar(hash: string): CarDesign | null {
  const m = /^#?car-([0-9a-z]+)(?:-([0-9a-f]*))?(?:-l([0-9a-z]+))?$/.exec(hash.trim());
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
    const weights = f.slice(2, 2 + SLOT_COUNT);
    const k = 2 + SLOT_COUNT;
    const base = defaultDesign();
    const lab = m[3] ? decodeLab(m[3]) : {};
    if (shape === 'custom' && !lab.custom) return null;
    return normalizeDesign({
      ...lab,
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
    });
  } catch {
    return null;
  }
}

// ---- Design Lab extras: a drawn shape and a paint job, packed as bits after "-l". ----
const LAB_VERSION = 1;
const Q = 32; // shapes are stored in 1/32 in

function bitsOut() {
  let s = '1'; // leading 1 keeps leading zeros
  return {
    put(v: number, bits: number) {
      s += Math.max(0, Math.min((1 << bits) - 1, Math.round(v))).toString(2).padStart(bits, '0');
    },
    done: () => BigInt('0b' + s).toString(36),
  };
}

function bitsIn(code: string) {
  let v = 0n;
  for (const ch of code) v = v * 36n + BigInt(parseInt(ch, 36));
  const s = v.toString(2).slice(1);
  let i = 0;
  return {
    get(bits: number) {
      if (i + bits > s.length) throw new Error('short');
      const out = parseInt(s.slice(i, i + bits), 2);
      i += bits;
      return out;
    },
  };
}

function encodeLab(d: CarDesign): string {
  const custom = d.shape === 'custom' && d.custom;
  if (!custom && !d.paint) return '';
  const o = bitsOut();
  o.put(LAB_VERSION, 3);
  o.put(custom ? 1 : 0, 1);
  if (custom) {
    d.custom!.side.forEach((h) => o.put(h * Q, 6));
    d.custom!.top.forEach((w) => o.put(w * Q, 6));
  }
  o.put(d.paint ? 1 : 0, 1);
  if (d.paint) {
    o.put(Math.max(0, STRIPES.findIndex((x) => x.id === d.paint!.stripe)), 3);
    const list = d.paint.stickers.slice(0, MAX_STICKERS);
    o.put(list.length, 4);
    for (const s of list) {
      o.put(STICKER_KINDS.indexOf(s.kind), 4);
      o.put(s.place === 'top' ? 1 : 0, 1);
      o.put(s.x * 8, 6);
      o.put((s.place === 'top' ? s.y + 0.875 : s.y) * 16, 5);
      o.put((s.size - 0.25) * 8, 4);
      o.put(Math.max(0, PALETTE.indexOf(s.color)), 4);
      o.put(s.flip ? 1 : 0, 1);
    }
  }
  return o.done();
}

function decodeLab(code: string): Partial<CarDesign> {
  const r = bitsIn(code);
  if (r.get(3) !== LAB_VERSION) return {};
  const out: Partial<CarDesign> = {};
  if (r.get(1)) {
    const side = Array.from({ length: STATIONS }, () => r.get(6) / Q);
    const top = Array.from({ length: STATIONS }, () => r.get(6) / Q);
    out.custom = { side, top };
  }
  if (r.get(1)) {
    const stripe = (STRIPES[r.get(3)]?.id ?? 'none') as StripeId;
    const n = r.get(4);
    const stickers: Sticker[] = [];
    for (let i = 0; i < n; i++) {
      const kind = STICKER_KINDS[r.get(4)] ?? 'star';
      const place = r.get(1) ? 'top' : 'side';
      const x = r.get(6) / 8;
      const yq = r.get(5) / 16;
      const size = r.get(4) / 8 + 0.25;
      const color = PALETTE[r.get(4)] ?? PALETTE[7];
      const flip = r.get(1) === 1;
      stickers.push({ kind, place, x, y: place === 'top' ? yq - 0.875 : yq, size, color, flip });
    }
    out.paint = { stripe, stickers };
  }
  return out;
}
