import { CarDesign, defaultDesign, carProperties, slotCapacity, SLOT_COUNT } from './car';
import { MAX_WEIGHT_OZ } from './rules';

/** Add weight chips in the given slot order until the next chip would go over 5 oz. */
export function fillWeight(d: CarDesign, order: number[]): CarDesign {
  const out: CarDesign = { ...d, weights: [...d.weights] };
  let added = true;
  while (added) {
    added = false;
    for (const slot of order) {
      if (out.weights[slot] >= slotCapacity(out.shape, slot)) continue;
      out.weights[slot]++;
      if (carProperties(out).massOz > MAX_WEIGHT_OZ) {
        out.weights[slot]--;
        continue;
      }
      added = true;
      break;
    }
  }
  return out;
}

export const REAR_FIRST = [6, 5, 4, 3, 2, 1, 0];
export const MIDDLE_FIRST = [3, 2, 4, 1, 5, 0, 6];

export function rivals(): CarDesign[] {
  const base = defaultDesign();
  return [
    {
      ...base,
      driverName: 'Pat',
      carName: 'The Brick',
      shape: 'block',
      color: '#8d99ae',
      accent: '#2b2d42',
      number: 12,
      weights: [0, 0, 0, 1, 0, 0, 0],
    },
    fillWeight(
      {
        ...base,
        driverName: 'Sam',
        carName: 'Blue Comet',
        shape: 'rocket',
        color: '#3a86ff',
        accent: '#ffffff',
        number: 3,
        weights: new Array(SLOT_COUNT).fill(0),
        axlePrep: 'sanded',
        graphite: true,
      },
      MIDDLE_FIRST,
    ),
    fillWeight(
      {
        ...base,
        driverName: 'Jo',
        carName: 'Lightning',
        shape: 'wedge',
        color: '#ffbe0b',
        accent: '#22223b',
        number: 21,
        weights: new Array(SLOT_COUNT).fill(0),
        axlePrep: 'polished',
        graphite: true,
        wheelPrep: 'sanded',
      },
      REAR_FIRST,
    ),
  ];
}

/** The expert car for the "Beat the Pro" challenge: every legal trick, within the pack rules in use. */
export function proCar(rules: Set<string>): CarDesign {
  return fillWeight(
    {
      ...defaultDesign(),
      driverName: 'Derby Pro',
      carName: 'The Pro',
      shape: 'wedge',
      color: '#22223b',
      accent: '#ffbe0b',
      number: 1,
      decal: 'bolt',
      weights: new Array(SLOT_COUNT).fill(0),
      axlePrep: 'polished',
      graphite: true,
      wheelPrep: rules.has('stockWheels') ? 'sanded' : 'lightened',
      alignment: 'railRider',
      raisedWheel: !rules.has('fourWheels'),
    },
    REAR_FIRST,
  );
}
