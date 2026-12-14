import { CarDesign, carProperties } from './car';
import { simulate } from './physics';
import { Track } from './track';
import { fillWeight, REAR_FIRST } from './rivals';
import { LocalRuleId, MAX_WEIGHT_OZ } from './rules';

export interface Tip {
  id: string;
  title: string;
  why: string;
  saves: number; // seconds
  variant: CarDesign;
}

interface TipDef {
  id: string;
  title: string;
  why: string;
  variant: (d: CarDesign, rules: Set<LocalRuleId>) => CarDesign | null;
}

const TIPS: TipDef[] = [
  {
    id: 'weight',
    title: 'Add weight up to 5 oz',
    why: 'A heavier car has more energy to push through friction and air.',
    variant: (d) => (carProperties(d).massOz < MAX_WEIGHT_OZ - 0.2 ? fillWeight(d, REAR_FIRST) : null),
  },
  {
    id: 'moveBack',
    title: 'Move your weight toward the tail',
    why: 'Weight in the back sits higher up the hill at the start, so it falls further and gives more speed.',
    variant: (d) => {
      const chips = d.weights.reduce((a, b) => a + b, 0);
      if (chips === 0 || carProperties(d).comX > 4.4) return null;
      const empty = { ...d, weights: d.weights.map(() => 0) };
      let out = empty;
      for (let i = 0; i < chips; i++) {
        const next = fillWeight(out, REAR_FIRST);
        // fillWeight adds as many as fit; add one at a time instead.
        const idx = REAR_FIRST.find((s) => next.weights[s] > out.weights[s]);
        if (idx === undefined) break;
        out = { ...out, weights: out.weights.map((w, s) => (s === idx ? w + 1 : w)) };
      }
      return out;
    },
  },
  {
    id: 'axles',
    title: 'Polish the axles and add graphite',
    why: 'Smooth, slippery axles waste less energy rubbing inside the wheels.',
    variant: (d) => (d.axlePrep === 'polished' && d.graphite ? null : { ...d, axlePrep: 'polished', graphite: true }),
  },
  {
    id: 'wheels',
    title: 'Sand the wheels smooth',
    why: 'Bumpy wheels lose energy every time they roll over a bump.',
    variant: (d) => (d.wheelPrep === 'stock' ? { ...d, wheelPrep: 'sanded' } : null),
  },
  {
    id: 'lightWheels',
    title: 'Use lightened wheels',
    why: 'Light wheels take less energy to get spinning, so more goes into moving forward.',
    variant: (d, rules) =>
      d.wheelPrep !== 'lightened' && !rules.has('stockWheels') ? fillWeight({ ...d, wheelPrep: 'lightened' }, REAR_FIRST) : null,
  },
  {
    id: 'railRider',
    title: 'Make it a rail rider',
    why: 'A car that steers gently into the rail rubs it in one smooth spot instead of bouncing side to side.',
    variant: (d) => (d.alignment === 'straight' ? { ...d, alignment: 'railRider' } : null),
  },
  {
    id: 'raised',
    title: 'Raise one front wheel',
    why: 'Only three wheels to spin means less energy spent spinning wheels.',
    variant: (d, rules) => (!d.raisedWheel && !rules.has('fourWheels') ? { ...d, raisedWheel: true } : null),
  },
  {
    id: 'shape',
    title: 'Try a sleeker shape like the Wedge',
    why: 'A sleek shape pushes less air out of the way.',
    variant: (d) => (d.shape === 'block' ? { ...d, shape: 'wedge' } : null),
  },
];

const EXPERT_ONLY = new Set(['wheels', 'lightWheels', 'railRider', 'raised']);

export function topTips(d: CarDesign, track: Track, rules: Set<LocalRuleId>, expert: boolean, count = 2): Tip[] {
  const base = simulate(d, track).finishTime;
  const out: Tip[] = [];
  for (const tip of TIPS) {
    if (!expert && EXPERT_ONLY.has(tip.id)) continue;
    const v = tip.variant(d, rules);
    if (!v || carProperties(v).massOz > MAX_WEIGHT_OZ + 1e-6) continue;
    const saves = base - simulate(v, track).finishTime;
    if (saves > 0.004) out.push({ id: tip.id, title: tip.title, why: tip.why, saves, variant: v });
  }
  return out.sort((a, b) => b.saves - a.saves).slice(0, count);
}
