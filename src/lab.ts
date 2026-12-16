// Design Lab rules: what a drawn shape and a paint job may look like, and how to start one.
import { PACK_NAME } from './pack';
import {
  CarDesign,
  CustomBody,
  Paint,
  Sticker,
  StickerKind,
  StripeId,
  PALETTE,
  SHAPES,
  PresetShape,
  STATIONS,
  stationX,
  BLOCK_HEIGHT,
  BODY_WIDTH,
  BODY_LENGTH,
  FRONT_AXLE_X,
  REAR_AXLE_X,
  SLOT_COUNT,
  slotCapacity,
  defaultDesign,
  Decal,
} from './car';

/** Thinnest the wood may be anywhere, so it does not snap. */
export const MIN_HEIGHT = 0.25;
/** Around the axles the wood must stay thick enough to hold the axle nails. */
export const AXLE_MIN_HEIGHT = 0.5;
/** Narrowest the car may be, so weights still fit inside. */
export const MIN_WIDTH = 0.75;
/** Distance either side of an axle where the block must keep its full width. */
export const AXLE_ZONE = 0.45;
export const MAX_STICKERS = 8;

const Q = 32; // shapes snap to 1/32 in
const snap = (v: number) => Math.round(v * Q) / Q;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const nearAxle = (x: number, zone: number) => Math.abs(x - FRONT_AXLE_X) <= zone || Math.abs(x - REAR_AXLE_X) <= zone;

export function heightLimits(i: number): [number, number] {
  return [nearAxle(stationX(i), 0.4) ? AXLE_MIN_HEIGHT : MIN_HEIGHT, BLOCK_HEIGHT];
}

export function widthLimits(i: number): [number, number] {
  return nearAxle(stationX(i), AXLE_ZONE) ? [BODY_WIDTH, BODY_WIDTH] : [MIN_WIDTH, BODY_WIDTH];
}

export function constrain(c: CustomBody): CustomBody {
  const fix = (arr: unknown, lim: (i: number) => [number, number], fallback: number) =>
    Array.from({ length: STATIONS }, (_, i) => {
      const v = Array.isArray(arr) && typeof arr[i] === 'number' && isFinite(arr[i]) ? arr[i] : fallback;
      const [a, b] = lim(i);
      return snap(clamp(v, a, b));
    });
  return { side: fix(c?.side, heightLimits, BLOCK_HEIGHT), top: fix(c?.top, widthLimits, BODY_WIDTH) };
}

/** Start a drawing from one of the ready-made shapes. Fins are not part of a drawing. */
export function presetToCustom(id: PresetShape): CustomBody {
  const s = SHAPES[id];
  return constrain({
    side: Array.from({ length: STATIONS }, (_, i) => s.profile(stationX(i))),
    top: Array(STATIONS).fill(BODY_WIDTH),
  });
}

/** Ready-made top-view outlines kids can start from. */
export const TOP_PRESETS: { id: string; label: string; widths: (x: number) => number }[] = [
  { id: 'full', label: 'Full block', widths: () => BODY_WIDTH },
  { id: 'pointy', label: 'Pointy nose', widths: (x) => MIN_WIDTH + (BODY_WIDTH - MIN_WIDTH) * Math.min(1, x / 1.2) },
  { id: 'arrow', label: 'Arrow', widths: (x) => (x < 0.6 ? 0.9 : x > 6 ? 1.1 : x > 2 && x < 4.6 ? 1.2 : BODY_WIDTH) },
  { id: 'coke', label: 'Hourglass', widths: (x) => BODY_WIDTH - 0.7 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - 1.5) / 3.4))) },
];

export function topPreset(id: string, c: CustomBody): CustomBody {
  const p = TOP_PRESETS.find((t) => t.id === id) ?? TOP_PRESETS[0];
  return constrain({ side: c.side, top: Array.from({ length: STATIONS }, (_, i) => p.widths(stationX(i))) });
}

/** Even out bumps: each point moves toward the average of its neighbours. */
export function smooth(values: number[]): number[] {
  return values.map((v, i) => {
    if (i === 0 || i === values.length - 1) return v;
    return (values[i - 1] + 2 * v + values[i + 1]) / 4;
  });
}

// ---------- Paint ----------

export const STRIPES: { id: StripeId; label: string }[] = [
  { id: 'none', label: 'Plain' },
  { id: 'racing', label: 'Racing stripes' },
  { id: 'center', label: 'Center stripe' },
  { id: 'side', label: 'Side stripe' },
  { id: 'twoTone', label: 'Two-tone' },
  { id: 'checker', label: 'Checkered tail' },
];

export interface StickerInfo {
  kind: StickerKind;
  label: string;
  /** Art that points somewhere (like flames) is mirrored on the other side of the car so it still points back. */
  directional: boolean;
  /** Unlock value from progress.ts, if the sticker has to be earned. */
  unlock?: string;
}

export const STICKERS: StickerInfo[] = [
  { kind: 'number', label: 'Number', directional: false },
  { kind: 'name', label: 'Car name', directional: false },
  { kind: 'heart', label: 'Heart', directional: false },
  { kind: 'paw', label: 'Paw', directional: true },
  { kind: 'chevrons', label: 'Arrows', directional: true },
  { kind: 'flag', label: 'Flag', directional: true },
  { kind: 'dot', label: 'Bullseye', directional: false },
  { kind: 'star', label: 'Star', directional: false, unlock: 'stars' },
  { kind: 'flames', label: 'Flames', directional: true, unlock: 'flames' },
  { kind: 'bolt', label: 'Lightning', directional: true, unlock: 'bolt' },
  // New stickers go at the end: share links store a sticker's place in this list.
  { kind: 'pack', label: PACK_NAME, directional: false },
];
export const STICKER_KINDS = STICKERS.map((s) => s.kind);
export const stickerInfo = (k: StickerKind) => STICKERS.find((s) => s.kind === k)!;
/** Stickers with words on them never flip, so the words stay readable. */
export const isTextSticker = (k: StickerKind) => k === 'name' || k === 'number' || k === 'pack';

export const MIN_STICKER = 0.25;
export const MAX_STICKER = 2;

export function stickerAspect(s: Pick<Sticker, 'kind'>, d: Pick<CarDesign, 'carName'>): number {
  if (s.kind === 'name') return Math.max(1.5, 0.62 * Math.max(1, (d.carName || 'Car').trim().length) + 0.4);
  if (s.kind === 'flames') return 2.2;
  if (s.kind === 'chevrons') return 1.6;
  if (s.kind === 'bolt') return 1.9;
  if (s.kind === 'pack') return 1.6;
  return 1;
}

/** Sticker width and height in inches. */
export function stickerBox(s: Sticker, d: Pick<CarDesign, 'carName'>): { w: number; h: number } {
  return { w: s.size * stickerAspect(s, d), h: s.size };
}

export function clampSticker(s: Sticker): Sticker {
  const place = s.place === 'top' ? 'top' : 'side';
  return {
    kind: STICKER_KINDS.includes(s.kind) ? s.kind : 'star',
    place,
    x: Math.round(clamp(Number(s.x) || 0, 0, BODY_LENGTH) * 8) / 8,
    y: Math.round((place === 'top' ? clamp(Number(s.y) || 0, -BODY_WIDTH / 2, BODY_WIDTH / 2) : clamp(Number(s.y) || 0, 0, BLOCK_HEIGHT)) * 16) / 16,
    size: Math.round(clamp(Number(s.size) || 0.6, MIN_STICKER, MAX_STICKER) * 8) / 8,
    color: PALETTE.includes(s.color) ? s.color : PALETTE[7],
    flip: !!s.flip,
  };
}

export function clampPaint(p: Paint): Paint {
  return {
    stripe: STRIPES.some((x) => x.id === p?.stripe) ? p.stripe : 'none',
    stickers: (Array.isArray(p?.stickers) ? p.stickers : []).slice(0, MAX_STICKERS).map(clampSticker),
  };
}

const DECAL_STICKER: Record<Decal, StickerKind | null> = { none: null, stars: 'star', flames: 'flames', bolt: 'bolt' };

/** Turn the simple paint (stripe + decal + number) into a Design Lab paint job that looks about the same. */
export function paintFromSimple(d: CarDesign): Paint {
  const stickers: Sticker[] = [];
  const kind = DECAL_STICKER[d.decal ?? 'none'];
  if (kind === 'flames') stickers.push({ kind, place: 'side', x: 1.7, y: 0.22, size: 0.4, color: '#fb5607', flip: false });
  if (kind === 'bolt') stickers.push({ kind, place: 'side', x: 5.4, y: 0.24, size: 0.4, color: '#ffbe0b', flip: false });
  if (kind === 'star') stickers.push({ kind, place: 'side', x: 1.4, y: 0.22, size: 0.35, color: d.accent, flip: false });
  stickers.push({ kind: 'number', place: 'side', x: 3.6, y: 0.22, size: 0.4, color: d.accent, flip: false });
  return clampPaint({ stripe: 'center', stickers });
}

/** Make a stored or shared design safe to use: fixes anything out of range. */
export function normalizeDesign(d: Partial<CarDesign>): CarDesign {
  const base = defaultDesign();
  const out: CarDesign = { ...base, ...d };
  if (out.shape === 'custom') {
    if (!out.custom) out.shape = 'wedge';
    else out.custom = constrain(out.custom);
  } else if (!(out.shape in SHAPES)) out.shape = 'wedge';
  if (out.shape !== 'custom') delete out.custom;
  if (out.paint) out.paint = clampPaint(out.paint);
  else delete out.paint;
  if (!Array.isArray(out.weights) || out.weights.length !== SLOT_COUNT) out.weights = base.weights;
  out.weights = out.weights.map((w, s) => clamp(Math.round(Number(w) || 0), 0, slotCapacity(out, s)));
  return out;
}

export function isLabCar(d: CarDesign): boolean {
  return d.shape === 'custom' || !!d.paint;
}

export const COLOR_NAMES: Record<string, string> = {
  '#e63946': 'Red',
  '#fb5607': 'Orange',
  '#ffbe0b': 'Yellow',
  '#2a9d8f': 'Teal',
  '#3a86ff': 'Blue',
  '#8338ec': 'Purple',
  '#ff006e': 'Pink',
  '#22223b': 'Navy',
  '#ffffff': 'White',
  '#6c757d': 'Gray',
  '#d4a017': 'Gold',
  '#70e000': 'Lime',
  '#c0c6cf': 'Silver',
};
