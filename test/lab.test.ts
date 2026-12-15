import { describe, it, expect } from 'vitest';
import { defaultDesign, carProperties, CarDesign, STATIONS, BODY_WIDTH, bodyOf, SHAPES } from '../src/car';
import { presetToCustom, constrain, normalizeDesign, paintFromSimple, MIN_WIDTH, AXLE_MIN_HEIGHT } from '../src/lab';
import { encodeCar, decodeCar } from '../src/share';
import { buildSheets } from '../src/print';
import { sideView } from '../src/art';

const custom = (): CarDesign => ({
  ...defaultDesign(),
  carName: 'Zippy',
  shape: 'custom',
  custom: constrain({
    side: Array.from({ length: STATIONS }, (_, i) => 0.3 + i * 0.06),
    top: Array.from({ length: STATIONS }, (_, i) => (i < 2 ? 0.8 : 1.2)),
  }),
  paint: {
    stripe: 'racing',
    stickers: [
      { kind: 'number', place: 'side', x: 3.5, y: 0.25, size: 0.5, color: '#ffffff', flip: false },
      { kind: 'flames', place: 'side', x: 1.5, y: 0.2, size: 0.375, color: '#fb5607', flip: true },
      { kind: 'name', place: 'top', x: 4, y: -0.25, size: 0.25, color: '#22223b', flip: false },
    ],
  },
  weights: [0, 0, 0, 0, 1, 1, 1],
});

describe('design lab', () => {
  it('keeps the wood thick and wide around the axles', () => {
    const c = constrain({ side: Array(STATIONS).fill(0), top: Array(STATIONS).fill(0) });
    expect(Math.min(...c.top)).toBe(MIN_WIDTH);
    expect(c.top[2]).toBe(BODY_WIDTH); // station at 1.0 in = front axle
    expect(c.side[2]).toBe(AXLE_MIN_HEIGHT);
  });

  it('a drawn copy of a preset weighs about the same', () => {
    for (const id of ['block', 'wedge', 'lowRacer'] as const) {
      const a = carProperties({ ...defaultDesign(), shape: id });
      const b = carProperties({ ...defaultDesign(), shape: 'custom', custom: presetToCustom(id) });
      expect(Math.abs(a.woodG - b.woodG) / a.woodG).toBeLessThan(0.1);
    }
  });

  it('narrower cars weigh less and a block nose pushes the most air', () => {
    const d = custom();
    expect(carProperties(d).woodG).toBeLessThan(carProperties({ ...d, custom: { ...d.custom!, top: Array(STATIONS).fill(BODY_WIDTH) } }).woodG);
    const block = bodyOf({ shape: 'custom', custom: presetToCustom('block') }).dragCoefficient;
    expect(block).toBeCloseTo(SHAPES.block.dragCoefficient, 2);
    expect(bodyOf(d).dragCoefficient).toBeLessThan(0.4);
  });

  it('share links carry the drawing and the stickers', () => {
    const d = custom();
    const code = encodeCar(d);
    expect(code).toMatch(/^car-[0-9a-z-]+$/);
    const back = decodeCar('#' + code)!;
    expect(back).not.toBeNull();
    expect({ ...back, driverName: '' }).toEqual(normalizeDesign({ ...d, driverName: '' }));
  });

  it('paint-only cars on a preset shape round-trip, and old links still work', () => {
    const d = normalizeDesign({ ...defaultDesign(), shape: 'shark', carName: 'Fin', paint: paintFromSimple(defaultDesign()) });
    expect(decodeCar(encodeCar(d))).toEqual(d);
    const plain = { ...defaultDesign(), carName: 'Old' };
    expect(encodeCar(plain)).not.toContain('-l');
  });

  it('repairs bad saved data', () => {
    const d = normalizeDesign({ shape: 'custom' } as Partial<CarDesign>);
    expect(d.shape).toBe('wedge');
    const e = normalizeDesign({ ...custom(), paint: { stripe: 'nope' as never, stickers: [{ kind: 'x' as never, place: 'side', x: 99, y: -3, size: 9, color: 'red', flip: false }] } });
    expect(e.paint!.stripe).toBe('none');
    expect(e.paint!.stickers[0].x).toBe(7);
    expect(e.paint!.stickers[0].size).toBe(2);
  });

  it('builds printable pages', () => {
    const pages = buildSheets(custom(), ['cut', 'paint', 'stickers']);
    expect(pages).toHaveLength(3);
    for (const p of pages) expect(p).toContain('width="7.25in"');
    expect(sideView(custom())).toContain('clip-path');
  });
});
