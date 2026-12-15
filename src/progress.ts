// Race stats and the paint colors and decals they unlock. Stored only on this device.

export interface Stats {
  races: number;
  wins: number;
  proBeaten: number;
  experiments: number;
  tournamentsWon: number;
  /** Races with a car shaped or painted in the Design Lab. */
  labRaces: number;
}

export interface Unlock {
  id: string;
  kind: 'color' | 'decal' | 'stripe';
  /** Color hex for colors, decal id for decals. */
  value: string;
  label: string;
  how: string;
  earned: (s: Stats) => boolean;
}

export const UNLOCKS: Unlock[] = [
  { id: 'gold', kind: 'color', value: '#d4a017', label: 'Gold paint', how: 'Win a race', earned: (s) => s.wins >= 1 },
  { id: 'stars', kind: 'decal', value: 'stars', label: 'Star decals', how: 'Race 5 times', earned: (s) => s.races >= 5 },
  { id: 'lime', kind: 'color', value: '#70e000', label: 'Lime paint', how: 'Try 3 experiments', earned: (s) => s.experiments >= 3 },
  { id: 'flames', kind: 'decal', value: 'flames', label: 'Flame decals', how: 'Win 3 races', earned: (s) => s.wins >= 3 },
  { id: 'silver', kind: 'color', value: '#c0c6cf', label: 'Silver paint', how: 'Beat the Pro', earned: (s) => s.proBeaten >= 1 },
  { id: 'bolt', kind: 'decal', value: 'bolt', label: 'Lightning decals', how: 'Win a family tournament', earned: (s) => s.tournamentsWon >= 1 },
  { id: 'checker', kind: 'stripe', value: 'checker', label: 'Checkered tail stripes', how: 'Race a car from the Design Lab', earned: (s) => s.labRaces >= 1 },
];

const KEY = 'derbylab.stats.v1';

export function loadStats(): Stats {
  const base: Stats = { races: 0, wins: 0, proBeaten: 0, experiments: 0, tournamentsWon: 0, labRaces: 0 };
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...base, ...JSON.parse(raw) } : base;
  } catch {
    return base;
  }
}

export function saveStats(s: Stats) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

export function earned(s: Stats): Set<string> {
  return new Set(UNLOCKS.filter((u) => u.earned(s)).map((u) => u.value));
}

/** Apply a change to the stats and return the unlocks it newly earned. */
export function bump(s: Stats, change: Partial<Record<keyof Stats, number>>): Unlock[] {
  const before = earned(s);
  for (const k of Object.keys(change) as (keyof Stats)[]) s[k] += change[k] ?? 0;
  saveStats(s);
  return UNLOCKS.filter((u) => u.earned(s) && !before.has(u.value));
}
