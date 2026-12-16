import { describe, it, expect } from 'vitest';
import { encodeCar, decodeCar } from '../src/share';
import { defaultDesign, CarDesign } from '../src/car';
import { STICKER_KINDS } from '../src/lab';

describe('share links', () => {
  it('round-trips a design without the racer name', () => {
    const d: CarDesign = {
      ...defaultDesign(),
      driverName: 'Secret Name',
      carName: 'Zoom Zoom ⚡',
      shape: 'rocket',
      weights: [0, 1, 2, 0, 1, 1, 1],
      axlePrep: 'polished',
      graphite: true,
      wheelPrep: 'lightened',
      alignment: 'railRider',
      raisedWheel: true,
      color: '#3a86ff',
      accent: '#22223b',
      number: 42,
      decal: 'flames',
    };
    const code = encodeCar(d);
    expect(code).toMatch(/^car-[0-9a-z-]+$/);
    const back = decodeCar('#' + code)!;
    expect({ ...back, driverName: d.driverName }).toEqual(d);
    expect(back.driverName).toBe('');
  });

  it('keeps the pack sticker, and older sticker kinds keep their codes', () => {
    const d: CarDesign = {
      ...defaultDesign(),
      paint: { stripe: 'none', stickers: [{ kind: 'pack', place: 'side', x: 3.5, y: 0.3, size: 0.5, color: '#3a86ff', flip: false }] },
    };
    const back = decodeCar('#' + encodeCar(d))!;
    expect(back.paint?.stickers[0].kind).toBe('pack');
    expect(STICKER_KINDS.indexOf('bolt')).toBe(9);
  });

  it('rejects junk', () => {
    expect(decodeCar('#hello')).toBeNull();
    expect(decodeCar('#car-zzzzzzzzzzzzzzzzzzzz')).toBeNull();
  });
});
