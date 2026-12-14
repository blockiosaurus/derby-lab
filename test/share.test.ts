import { describe, it, expect } from 'vitest';
import { encodeCar, decodeCar } from '../src/share';
import { defaultDesign, CarDesign } from '../src/car';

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

  it('rejects junk', () => {
    expect(decodeCar('#hello')).toBeNull();
    expect(decodeCar('#car-zzzzzzzzzzzzzzzzzzzz')).toBeNull();
  });
});
