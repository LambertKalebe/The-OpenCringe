import { topTerms } from '../metrics/rank';
import type { Metrics } from '../types';
import type { Harmony, HarmonyKey } from './types';

export const HARMONY_WEIGHTS: Record<HarmonyKey, number> = { talk: 20, starts: 20, speed: 20, length: 15, hours: 15, words: 10 };
const VOCABULARY = 150;

/** 100 quando os dois lados são iguais, 0 quando só um existe. */
const balance = (a: number, b: number) => (a + b === 0 ? 0 : (100 * Math.min(a, b)) / Math.max(a, b));

/** Sintonia: o quanto os dois lados se parecem no jeito de conversar. Não mede afeto. */
export function scoreHarmony(metrics: Metrics, hours: number[][], words: Map<string, number>[]): Harmony {
  const [a, b] = metrics.people;
  if (a.interest?.status !== 'ok' || a.replyMedianMinutes === null || b.replyMedianMinutes === null) return { status: 'insufficient' };

  let overlap = 0;
  for (let h = 0; h < 24; h++) overlap += Math.min(hours[0][h] / a.messages, hours[1][h] / b.messages);

  const [first, second] = words.map((m) => new Set(topTerms(m, VOCABULARY).map((t) => t.term)));
  let shared = 0;
  for (const w of first) if (second.has(w)) shared++;
  const smaller = Math.min(first.size, second.size);

  const scores: Record<HarmonyKey, number> = {
    talk: balance(a.messages, b.messages),
    starts: balance(a.starts, b.starts),
    // Um minuto a mais nos dois lados, para "na hora" contra "em 1 min" não virar abismo.
    speed: balance(Math.sqrt(a.replyMedianMinutes + 1), Math.sqrt(b.replyMedianMinutes + 1)),
    length: balance(a.medianWordsPerTurn ?? 0, b.medianWordsPerTurn ?? 0),
    hours: overlap * 100,
    // Metade das palavras em comum já é muito para duas pessoas.
    words: smaller ? Math.min(100, (200 * shared) / smaller) : 0,
  };
  const parts = (Object.keys(HARMONY_WEIGHTS) as HarmonyKey[]).map((key) => ({ key, score: scores[key] }));
  return { status: 'ok', score: Math.round(parts.reduce((sum, p) => sum + p.score * HARMONY_WEIGHTS[p.key], 0) / 100), parts };
}
