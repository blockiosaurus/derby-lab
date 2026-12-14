import { describe, it, expect } from 'vitest';
import { simulate } from '../src/physics';
import { Track } from '../src/track';
import { defaultDesign, carProperties, CarDesign } from '../src/car';
import { fillWeight, REAR_FIRST, MIDDLE_FIRST, rivals } from '../src/rivals';

const track = new Track();
const time = (d: CarDesign) => simulate(d, track).finishTime;
const withWeights = (d: CarDesign, w: number[]): CarDesign => ({ ...d, weights: w });

describe('physics', () => {
  it('gives realistic race times', () => {
    const stock = { ...defaultDesign(), shape: 'block' as const };
    const t = time(stock);
    expect(t).toBeGreaterThan(3.0);
    expect(t).toBeLessThan(4.2);
  });

  it('puts more speed in a car with weight at the tail than at the nose', () => {
    const rear = withWeights(defaultDesign(), [0, 0, 0, 1, 3, 3, 3]);
    const front = withWeights(defaultDesign(), [3, 3, 3, 1, 0, 0, 0]);
    expect(carProperties(rear).massOz).toBeCloseTo(carProperties(front).massOz);
    expect(time(rear)).toBeLessThan(time(front));
  });

  it('rewards a fully tuned car by a few tenths of a second', () => {
    const plain = fillWeight(defaultDesign(), MIDDLE_FIRST);
    const tuned = fillWeight(
      { ...defaultDesign(), axlePrep: 'polished', graphite: true, wheelPrep: 'lightened', alignment: 'railRider', raisedWheel: true },
      REAR_FIRST,
    );
    const gain = time(plain) - time(tuned);
    expect(gain).toBeGreaterThan(0.15);
    expect(gain).toBeLessThan(0.6);
  });

  it('keeps every rival car legal', () => {
    for (const r of rivals()) expect(carProperties(r).massOz).toBeLessThanOrEqual(5);
  });
});

import { proCar } from '../src/rivals';
describe('the Pro', () => {
  it('is legal and beats every regular rival', () => {
    const pro = proCar(new Set());
    expect(carProperties(pro).massOz).toBeLessThanOrEqual(5);
    for (const r of rivals()) expect(time(pro)).toBeLessThan(time(r));
  });
});
