import { DEFAULT_CRITERIA, type Criteria, type SignalKey } from '../types';

export const SILENCE_HOURS_MIN = 2;
export const SILENCE_HOURS_MAX = 24;
export const DOUBLE_MINUTES_MIN = 15;
export const SIGNAL_KEYS: readonly SignalKey[] = ['initiative', 'speed', 'consistency', 'length', 'questions'];

export function isValidCriteria(c: Criteria): boolean {
  if (!Number.isFinite(c.silenceHours) || !Number.isFinite(c.doubleMinutes)) return false;
  if (c.silenceHours < SILENCE_HOURS_MIN || c.silenceHours > SILENCE_HOURS_MAX) return false;
  if (c.doubleMinutes < DOUBLE_MINUTES_MIN || c.doubleMinutes >= c.silenceHours * 60) return false;
  let sum = 0;
  for (const key of SIGNAL_KEYS) {
    const w = c.weights[key];
    if (!Number.isInteger(w) || w < 0) return false;
    sum += w;
  }
  return sum === 100;
}

/** Ajusta os pesos, na mesma proporção, para inteiros que somam 100. Tudo zero volta ao padrão. */
export function normaliseWeights(weights: Record<SignalKey, number>): Record<SignalKey, number> {
  const values = SIGNAL_KEYS.map((key) => (Number.isFinite(weights[key]) ? Math.max(0, weights[key]) : 0));
  const total = values.reduce((s, v) => s + v, 0);
  if (total === 0) return { ...DEFAULT_CRITERIA.weights };
  const exact = values.map((v) => (v * 100) / total);
  const result = exact.map(Math.floor);
  const left = 100 - result.reduce((s, v) => s + v, 0);
  // As sobras vão para as maiores frações; empate segue a ordem dos sinais.
  const order = exact.map((_, i) => i).sort((x, y) => exact[y] - result[y] - (exact[x] - result[x]) || x - y);
  for (let i = 0; i < left; i++) result[order[i]]++;
  const out = { ...DEFAULT_CRITERIA.weights };
  SIGNAL_KEYS.forEach((key, i) => { out[key] = result[i]; });
  return out;
}
