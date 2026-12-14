import { CarDesign, carProperties, BODY_LENGTH, TRACK_WIDTH } from './car';

export type LocalRuleId =
  | 'clearance'
  | 'wheelGap'
  | 'kitSlots'
  | 'fourWheels'
  | 'stockWheels'
  | 'maxHeight';

export interface LocalRule {
  id: LocalRuleId;
  label: string;
  explain: string;
}

export const LOCAL_RULES: LocalRule[] = [
  {
    id: 'clearance',
    label: 'At least 3/8 in under the body',
    explain: 'So the car clears the center rail. Derby Lab cars always meet this.',
  },
  {
    id: 'wheelGap',
    label: 'At least 1-3/4 in between the wheels',
    explain: 'So the car fits over the rail. Derby Lab cars always meet this.',
  },
  {
    id: 'kitSlots',
    label: 'Wheels stay in the kit axle slots',
    explain: 'No moving the wheels further apart. Derby Lab cars always meet this.',
  },
  {
    id: 'fourWheels',
    label: 'All four wheels touch the track',
    explain: 'No raised wheel trick.',
  },
  {
    id: 'stockWheels',
    label: 'No lightened wheels',
    explain: 'Wheels can be cleaned up but not cut down to save weight.',
  },
  {
    id: 'maxHeight',
    label: 'No taller than 3 in',
    explain: 'Some packs limit height so cars fit the start gate.',
  },
];

export interface RuleCheck {
  ok: boolean;
  label: string;
  detail: string;
}

export const MAX_WEIGHT_OZ = 5;

export function checkRules(d: CarDesign, enabled: Set<LocalRuleId>): RuleCheck[] {
  const p = carProperties(d);
  const checks: RuleCheck[] = [
    {
      ok: p.massOz <= MAX_WEIGHT_OZ + 1e-6,
      label: 'Weight: 5 oz or less',
      detail: `Your car weighs ${p.massOz.toFixed(2)} oz.`,
    },
    { ok: BODY_LENGTH <= 7, label: 'Length: 7 in or less', detail: 'Your car is 7 in long.' },
    {
      ok: TRACK_WIDTH <= 2.75,
      label: 'Width: 2-3/4 in or less',
      detail: `Your car is ${TRACK_WIDTH.toFixed(2)} in wide.`,
    },
  ];
  for (const rule of LOCAL_RULES) {
    if (!enabled.has(rule.id)) continue;
    let ok = true;
    let detail = rule.explain;
    if (rule.id === 'fourWheels' && d.raisedWheel) {
      ok = false;
      detail = 'Your car has a raised wheel. Turn it off in Tuning.';
    }
    if (rule.id === 'stockWheels' && d.wheelPrep === 'lightened') {
      ok = false;
      detail = 'Your wheels are lightened. Pick sanded or stock in Tuning.';
    }
    if (rule.id === 'maxHeight') {
      ok = p.maxHeight <= 3;
      detail = `Your car is ${p.maxHeight.toFixed(2)} in tall.`;
    }
    checks.push({ ok, label: rule.label, detail });
  }
  return checks;
}
