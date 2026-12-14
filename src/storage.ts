import { CarDesign, defaultDesign, SHAPES, SLOT_COUNT } from './car';
import { LocalRuleId, LOCAL_RULES } from './rules';

// Everything is stored only in this browser (localStorage). Nothing leaves the device.
const KEY_DESIGN = 'derbylab.design.v1';
const KEY_RULES = 'derbylab.rules.v1';
const KEY_EXPERT = 'derbylab.expert.v1';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private browsing or storage full: the app still works, it just won't remember.
  }
}

export function loadDesign(): CarDesign | null {
  const d = read<Partial<CarDesign>>(KEY_DESIGN);
  if (!d) return null;
  const merged = { ...defaultDesign(), ...d };
  if (!(merged.shape in SHAPES)) merged.shape = 'wedge';
  if (!Array.isArray(merged.weights) || merged.weights.length !== SLOT_COUNT) merged.weights = defaultDesign().weights;
  return merged;
}

export function saveDesign(d: CarDesign) {
  write(KEY_DESIGN, d);
}

export function loadRules(): Set<LocalRuleId> {
  const ids = read<string[]>(KEY_RULES) ?? [];
  const valid = new Set(LOCAL_RULES.map((r) => r.id as string));
  return new Set(ids.filter((id) => valid.has(id)) as LocalRuleId[]);
}

export function saveRules(rules: Set<LocalRuleId>) {
  write(KEY_RULES, [...rules]);
}

export function loadExpert(): boolean {
  return read<boolean>(KEY_EXPERT) ?? false;
}

export function saveExpert(on: boolean) {
  write(KEY_EXPERT, on);
}

const KEY_LEVEL = 'derbylab.level.v1';
const KEY_MUTED = 'derbylab.muted.v1';

export function loadLevel(): 'young' | 'older' | null {
  const v = read<string>(KEY_LEVEL);
  if (v === 'young' || v === 'older') return v;
  // Older saves used an "expert" switch: treat it as the older level.
  return read<boolean>(KEY_EXPERT) ? 'older' : null;
}

export function saveLevel(level: 'young' | 'older') {
  write(KEY_LEVEL, level);
}

export function loadMuted(): boolean {
  return read<boolean>(KEY_MUTED) ?? false;
}

export function saveMuted(m: boolean) {
  write(KEY_MUTED, m);
}

// ---- Saved cars ("My Cars") ----
const KEY_SAVED = 'derbylab.saved.v1';
const KEY_CURRENT = 'derbylab.current.v1';
export const MAX_SAVED = 8;

export interface SavedCar {
  id: string;
  design: CarDesign;
  best: number | null; // best race time in seconds
  savedAt: number;
}

export function loadSaved(): SavedCar[] {
  const list = read<SavedCar[]>(KEY_SAVED);
  if (!Array.isArray(list)) return [];
  return list
    .filter((c) => c && typeof c.id === 'string' && c.design)
    .map((c) => ({ ...c, design: { ...defaultDesign(), ...c.design }, best: typeof c.best === 'number' ? c.best : null }));
}

export function saveSaved(list: SavedCar[]) {
  write(KEY_SAVED, list);
}

export function loadCurrentId(): string | null {
  return read<string>(KEY_CURRENT);
}

export function saveCurrentId(id: string | null) {
  write(KEY_CURRENT, id);
}
