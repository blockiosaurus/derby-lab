// Short physics lessons, written at two levels. One shows after each race,
// chosen by whatever would have helped the car most.

export type Level = 'young' | 'older';

export interface Lesson {
  id: string;
  title: string;
  young: string;
  older: string;
  /** Label for the "try it" button that applies the matching change. */
  tryIt: string;
}

export const LESSONS: Record<string, Lesson> = {
  weight: {
    id: 'weight',
    title: 'Heavier cars push harder',
    young: 'Gravity pulls heavy things down the hill harder. A heavier car has more push to beat the rubbing that slows it down.',
    older:
      'At the start your car has height energy: mass × gravity × height. More mass means more energy, but the friction that slows the car does not grow as fast, so a full 5 oz car keeps more of its speed.',
    tryIt: 'Add weight and race again',
  },
  moveBack: {
    id: 'moveBack',
    title: 'Weight in the back falls further',
    young: 'When the weight sits near the tail, it starts higher up the hill. Higher up means more falling, and more falling means more speed!',
    older:
      "What matters is how far the car's balance point (center of mass) drops. On the slope the tail sits higher than the nose, so weight near the tail drops a little further before the track flattens out. That extra drop is extra energy.",
    tryIt: 'Move weight back and race again',
  },
  axles: {
    id: 'axles',
    title: 'Friction steals speed',
    young: 'Your wheels spin on metal nails. Rough nails rub and slow you down. Shiny nails and slippery graphite let the wheels spin free.',
    older:
      'Friction is a force that turns motion energy into heat. Polishing the axles makes the surfaces smoother, and graphite powder lets them slide. That cuts the friction force, so less energy is wasted on the way down.',
    tryIt: 'Polish axles and race again',
  },
  wheels: {
    id: 'wheels',
    title: 'Smooth wheels roll easier',
    young: 'Tiny bumps on the wheels make them bounce and lose speed. Sanding them smooth helps them roll.',
    older:
      'Every time a bumpy wheel rolls over a bump, a little energy turns into vibration and heat. This is called rolling resistance. Smoother wheels lose less.',
    tryIt: 'Sand the wheels and race again',
  },
  lightWheels: {
    id: 'lightWheels',
    title: 'Spinning takes energy too',
    young: 'Some of your energy goes into making the wheels spin. Lighter wheels are easier to spin, so more energy makes the car go.',
    older:
      'A moving car has two kinds of motion energy: moving forward and spinning wheels. Heavy wheels soak up more spinning energy (rotational inertia). Lighter wheels leave more energy for forward speed.',
    tryIt: 'Lighten the wheels and race again',
  },
  railRider: {
    id: 'railRider',
    title: 'Bumping the rail slows you down',
    young: 'If your car wiggles and bumps the middle rail, it slows down. Steering gently into the rail keeps it steady.',
    older:
      'A car that drifts side to side keeps hitting the guide rail, and each hit wastes energy. A rail rider is aligned to steer slightly into the rail, so it touches in one smooth spot instead of bouncing.',
    tryIt: 'Make a rail rider and race again',
  },
  raised: {
    id: 'raised',
    title: 'Three wheels can beat four',
    young: 'Each wheel takes energy to spin. Lift one front wheel off the track and there is one less wheel to spin!',
    older:
      "Raising one front wheel means only three wheels spin up, so less energy goes into rotation. It also takes away one wheel's friction. Some packs ban this, so check the rules.",
    tryIt: 'Raise a wheel and race again',
  },
  shape: {
    id: 'shape',
    title: 'Air pushes back',
    young: 'Your car has to push air out of the way. A pointy, sleek shape slips through the air more easily than a big block.',
    older:
      'Air drag grows with speed squared: twice as fast means four times the push from the air. A low, smooth shape with less front area has less drag. It matters most on the fast, flat part of the track.',
    tryIt: 'Try the Wedge and race again',
  },
  energy: {
    id: 'energy',
    title: 'Where did the energy go?',
    young: 'Your car starts with energy from being up high. As it rolls down, the energy turns into speed. Some of it gets lost to rubbing and pushing air.',
    older:
      'Energy is never created or destroyed, only changed. The height energy at the start turns into motion, and some is changed into heat by friction, rolling and air drag. A fast car wastes as little as possible.',
    tryIt: '',
  },
};

export interface EnergySlice {
  label: string;
  young: string;
  joules: number;
  color: string;
}

export function energySlices(e: {
  kinetic: number;
  friction: number;
  rolling: number;
  rail: number;
  drag: number;
}): EnergySlice[] {
  return [
    { label: 'Speed at the finish', young: 'Speed!', joules: e.kinetic, color: '#2a9d8f' },
    { label: 'Axle friction', young: 'Axle rubbing', joules: e.friction, color: '#e63946' },
    { label: 'Rolling bumps', young: 'Wheel bumps', joules: e.rolling, color: '#fb8500' },
    { label: 'Rail rubbing', young: 'Rail bumps', joules: e.rail, color: '#ffb703' },
    { label: 'Air drag', young: 'Pushing air', joules: e.drag, color: '#8ecae6' },
  ];
}
